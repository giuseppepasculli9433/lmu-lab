package main

import (
	"encoding/csv"
	"fmt"
	"math"
	"os"
	"path/filepath"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"
	"unicode"
)

type Alert struct {
	ID    int    `json:"id"`
	T     string `json:"t"`
	Level string `json:"level"`
	Text  string `json:"text"`
}

type Lap struct {
	Lap       int  `json:"lap"`
	Time      F    `json:"time"`
	Fuel      F    `json:"fuel"`
	VE        F    `json:"ve"`
	Wear      []F  `json:"wear"`
	TyreAvg   []F  `json:"tyreAvg"`
	PressAvg  []F  `json:"pressAvg"`
	MaxSpeed  F    `json:"maxSpeed"`
	Invalid   bool `json:"invalid"`
	Pit       bool `json:"pit"`
	FuelLeft  F    `json:"fuelLeft"`
	VELeft    F    `json:"veLeft"`
	Place     int  `json:"place"`
	WearLeft  []F  `json:"wearLeft"`
	TrackTemp F    `json:"trackTemp"`
	Rain      F    `json:"rain"`
}

type curLap struct {
	num                           int
	fuelStart, veStart            F
	wearStart                     [4]F
	invalid, pit, refuel          bool
	maxSpeed                      F
	tempSum, pressSum             [4]F
	n                             int
	fuelPrev, vePrev, lastAtStart F
}

type pending struct {
	lap        *curLap
	t          time.Time
	lastBefore F
	end        *Frame
}

type Strategy struct {
	FuelPerLap     F      `json:"fuelPerLap"`
	VEPerLap       F      `json:"vePerLap"`
	AvgLap         F      `json:"avgLap"`
	LapsToGo       F      `json:"lapsToGo"`
	LapsFuel       F      `json:"lapsFuel"`
	LapsVE         F      `json:"lapsVE"`
	LapsLeft       F      `json:"lapsLeft"`
	Limit          string `json:"limit"`
	FuelToEnd      F      `json:"fuelToEnd"`
	FuelToAdd      F      `json:"fuelToAdd"`
	VEToEnd        F      `json:"veToEnd"`
	Stops          *int   `json:"stops"`
	PitLap         *int   `json:"pitLap"`
	WearPerLap     []F    `json:"wearPerLap"`
	WearAtStintEnd []F    `json:"wearAtStintEnd"`
	FuelTarget     F      `json:"fuelTarget"`
}

type Engineer struct {
	mu                             sync.Mutex
	laps                           []Lap
	cur                            *curLap
	alerts                         []Alert
	seq                            int
	cool                           map[string]time.Time
	traceCur, traceLast, traceBest [][]F
	trackMap                       [][]F
	lastLapNum                     int
	haveLap                        bool
	track, car                     string
	pend                           *pending
	frame                          *Frame
	csvPath                        string
	sessDir                        string
	started                        time.Time // inizio della sessione, per la squadra
}

func NewEngineer(sessDir string) *Engineer {
	e := &Engineer{sessDir: sessDir}
	e.reset()
	return e
}

func (e *Engineer) reset() {
	e.laps = nil
	e.cur = nil
	e.alerts = nil
	e.seq = 0
	e.cool = map[string]time.Time{}
	e.traceCur, e.traceLast, e.traceBest, e.trackMap = nil, nil, nil, nil
	e.haveLap = false
	e.track, e.car = "", ""
	e.pend = nil
	e.frame = nil
	e.csvPath = ""
}

func (e *Engineer) say(key, text, level string, cooldown float64) {
	now := time.Now()
	if t, ok := e.cool[key]; ok && now.Sub(t).Seconds() < cooldown {
		return
	}
	e.cool[key] = now
	e.seq++
	e.alerts = append(e.alerts, Alert{ID: e.seq, T: now.Format("15:04:05"), Level: level, Text: text})
	if len(e.alerts) > 60 {
		e.alerts = e.alerts[len(e.alerts)-60:]
	}
}

// Radio: un messaggio dell'ingegnere, tra i messaggi della radio (livello "radio")
func (e *Engineer) Radio(text string) {
	e.mu.Lock()
	defer e.mu.Unlock()
	e.say("radio:"+strconv.Itoa(e.seq+1), text, "radio", 0)
}

func (e *Engineer) Update(f *Frame) {
	e.mu.Lock()
	defer e.mu.Unlock()
	if f == nil {
		e.frame = nil
		return
	}
	if f.Track != e.track || f.Car != e.car {
		alerts, seq := e.alerts, e.seq
		e.reset()
		e.alerts, e.seq = alerts, seq
		e.track, e.car = f.Track, f.Car
		e.started = time.Now()
		os.MkdirAll(e.sessDir, 0o755)
		name := time.Now().Format("20060102_1504") + "_" + safeName(f.Track)
		e.csvPath = filepath.Join(e.sessDir, name+".csv")
		e.say("start", fmt.Sprintf("Ingegnere collegato. %s a %s.", f.Car, f.Track), "ok", 5)
	}
	e.frame = f
	teamFrame(f)
	e.lapTracking(f)
	e.trace(f)
	e.checkAlerts(f)
}

func safeName(s string) string {
	if s == "" {
		s = "pista"
	}
	var b strings.Builder
	for _, r := range s {
		if r < 128 && (unicode.IsLetter(r) || unicode.IsDigit(r)) {
			b.WriteRune(r)
		} else {
			b.WriteRune('_')
		}
	}
	out := b.String()
	if len(out) > 30 {
		out = out[:30]
	}
	return out
}

func avg3(t [3]F) F { return (t[0] + t[1] + t[2]) / 3 }

func (e *Engineer) lapTracking(f *Frame) {
	if e.cur == nil || !e.haveLap {
		e.lastLapNum = f.Lap
		e.haveLap = true
		e.newLap(f)
		return
	}
	c := e.cur
	c.invalid = c.invalid || f.LapInvalid
	c.pit = c.pit || f.InPits
	if f.Speed > c.maxSpeed {
		c.maxSpeed = f.Speed
	}
	for i := 0; i < 4; i++ {
		c.tempSum[i] += avg3(f.Wheels[i].Temp)
		c.pressSum[i] += f.Wheels[i].Press
	}
	c.n++
	if f.Fuel > c.fuelPrev+0.5 || f.VE > c.vePrev+1 {
		c.refuel = true
	}
	c.fuelPrev, c.vePrev = f.Fuel, f.VE
	if f.Lap != e.lastLapNum {
		e.lastLapNum = f.Lap
		e.pend = &pending{lap: c, t: time.Now(), lastBefore: c.lastAtStart, end: f}
		e.traceLast = e.traceCur
		e.newLap(f)
	}
	if e.pend != nil {
		if f.Last != e.pend.lastBefore || time.Since(e.pend.t).Seconds() > 4 {
			e.closeLap(e.pend.lap, e.pend.end, f.Last)
			e.pend = nil
		}
	}
}

func (e *Engineer) newLap(f *Frame) {
	c := &curLap{num: f.Lap + 1, fuelStart: f.Fuel, veStart: f.VE, pit: f.InPits, fuelPrev: f.Fuel,
		vePrev: f.VE, lastAtStart: f.Last}
	for i := 0; i < 4; i++ {
		c.wearStart[i] = f.Wheels[i].Wear
	}
	e.cur = c
	e.traceCur = nil
}

func (e *Engineer) closeLap(c *curLap, f *Frame, lapTime F) {
	n := F(max(1, c.n))
	l := Lap{Lap: c.num, Time: NaN, Fuel: NaN, VE: NaN, MaxSpeed: c.maxSpeed, Invalid: c.invalid,
		Pit: c.pit || c.refuel, FuelLeft: f.Fuel, VELeft: f.VE, Place: f.Place, TrackTemp: f.TrackTemp, Rain: f.Rain}
	if lapTime > 0 {
		l.Time = lapTime
	}
	if !c.refuel {
		l.Fuel = c.fuelStart - f.Fuel
		l.VE = c.veStart - f.VE
		l.Wear = make([]F, 4)
		for i := 0; i < 4; i++ {
			l.Wear[i] = (c.wearStart[i] - f.Wheels[i].Wear) * 100
		}
	}
	for i := 0; i < 4; i++ {
		l.TyreAvg = append(l.TyreAvg, c.tempSum[i]/n)
		l.PressAvg = append(l.PressAvg, c.pressSum[i]/n)
		l.WearLeft = append(l.WearLeft, f.Wheels[i].Wear*100)
	}
	isBest := false
	if ok(l.Time) && !l.Invalid && !l.Pit {
		isBest = true
		for _, x := range e.laps {
			if ok(x.Time) && !x.Invalid && !x.Pit && x.Time < l.Time {
				isBest = false
			}
		}
	}
	e.laps = append(e.laps, l)
	teamLapDone(l, f, e.started, e.traceLast)
	if isBest && len(e.traceLast) > 0 {
		e.traceBest = e.traceLast
	}
	if ok(l.Time) {
		txt := fmt.Sprintf("Giro %d: %s", l.Lap, fmtLap(l.Time))
		if isBest {
			txt += ", miglior giro!"
		}
		if ok(l.Fuel) && l.Fuel > 0 {
			txt += fmt.Sprintf(" Consumo %.2f litri.", l.Fuel)
		}
		lv := "info"
		if isBest {
			lv = "ok"
		}
		e.say("lap", txt, lv, 0)
	}
	e.writeCSV(l)
}

func fmtLap(t F) string {
	if !ok(t) || t <= 0 {
		return "-"
	}
	m := int(t / 60)
	return fmt.Sprintf("%d:%06.3f", m, float64(t)-float64(m)*60)
}

func (e *Engineer) writeCSV(l Lap) {
	if e.csvPath == "" {
		return
	}
	_, err := os.Stat(e.csvPath)
	isNew := os.IsNotExist(err)
	fh, err := os.OpenFile(e.csvPath, os.O_APPEND|os.O_CREATE|os.O_WRONLY, 0o644)
	if err != nil {
		return
	}
	defer fh.Close()
	w := csv.NewWriter(fh)
	w.Comma = ';'
	if isNew {
		fh.Write([]byte{0xEF, 0xBB, 0xBF}) // BOM per Excel
		w.Write([]string{"giro", "tempo", "carburante_usato", "ve_usata", "usura_AS", "usura_AD", "usura_PS", "usura_PD",
			"temp_AS", "temp_AD", "temp_PS", "temp_PD", "press_AS", "press_AD", "press_PS", "press_PD", "vmax",
			"invalido", "box", "carburante_rimasto", "ve_rimasta", "posizione", "temp_pista", "pioggia"})
	}
	g := func(v F, d int) string {
		if !ok(v) {
			return ""
		}
		return strings.Replace(strconv.FormatFloat(float64(v), 'f', d, 64), ".", ",", 1)
	}
	b2s := func(b bool) string {
		if b {
			return "1"
		}
		return "0"
	}
	row := []string{strconv.Itoa(l.Lap), "", g(l.Fuel, 3), g(l.VE, 3)}
	if ok(l.Time) {
		row[1] = fmtLap(l.Time)
	}
	for i := 0; i < 4; i++ {
		if l.Wear != nil {
			row = append(row, g(l.Wear[i], 3))
		} else {
			row = append(row, "")
		}
	}
	for _, x := range l.TyreAvg {
		row = append(row, g(x, 1))
	}
	for _, x := range l.PressAvg {
		row = append(row, g(x, 1))
	}
	row = append(row, g(l.MaxSpeed, 1), b2s(l.Invalid), b2s(l.Pit), g(l.FuelLeft, 2), g(l.VELeft, 1),
		strconv.Itoa(l.Place), g(l.TrackTemp, 1), g(l.Rain, 2))
	w.Write(row)
	w.Flush()
}

func (e *Engineer) trace(f *Frame) {
	d := f.LapDist
	if d < 0 {
		return
	}
	tc := e.traceCur
	if len(tc) == 0 || d-tc[len(tc)-1][0] >= 8 {
		if len(tc) > 0 && d < tc[len(tc)-1][0]-100 {
			tc = nil
		}
		tc = append(tc, []F{d, f.Speed, f.Thr, f.Brk, F(f.Gear), f.Steer, f.PosX, f.PosZ, f.TimeIntoLap})
		e.traceCur = tc
		if len(e.trackMap) < 4000 && f.TrackLen > 0 {
			m := e.trackMap
			if len(m) == 0 || (math.Abs(float64(d-m[len(m)-1][0])) >= 25 && d > m[len(m)-1][0]) {
				e.trackMap = append(m, []F{d, f.PosX, f.PosZ})
			}
		}
	}
}

func mean(v []F) F {
	s := F(0)
	for _, x := range v {
		s += x
	}
	return s / F(len(v))
}

func median(v []F) F {
	c := append([]F(nil), v...)
	sort.Slice(c, func(a, b int) bool { return c[a] < c[b] })
	n := len(c)
	if n%2 == 1 {
		return c[n/2]
	}
	return (c[n/2-1] + c[n/2]) / 2
}

func lastN(l []Lap, n int) []Lap {
	if len(l) > n {
		return l[len(l)-n:]
	}
	return l
}

func (e *Engineer) strategy(f *Frame) Strategy {
	var green, greenAny []Lap
	for _, x := range e.laps {
		if ok(x.Time) && !x.Pit {
			greenAny = append(greenAny, x)
			if !x.Invalid {
				green = append(green, x)
			}
		}
	}
	green, greenAny = lastN(green, 5), lastN(greenAny, 5)
	var fuelL, veL, times []F
	for _, x := range greenAny {
		if ok(x.Fuel) && x.Fuel > 0.05 {
			fuelL = append(fuelL, x.Fuel)
		}
		if ok(x.VE) && x.VE > 0.05 {
			veL = append(veL, x.VE)
		}
	}
	src := green
	if len(src) == 0 {
		src = greenAny
	}
	for _, x := range src {
		times = append(times, x.Time)
	}
	s := Strategy{FuelPerLap: NaN, VEPerLap: NaN, AvgLap: NaN, LapsToGo: NaN, LapsFuel: NaN, LapsVE: NaN,
		LapsLeft: NaN, FuelToEnd: NaN, FuelToAdd: NaN, VEToEnd: NaN, FuelTarget: NaN}
	if len(fuelL) > 0 {
		s.FuelPerLap = mean(fuelL)
	}
	if len(veL) > 0 {
		s.VEPerLap = mean(veL)
	}
	if len(times) > 0 {
		s.AvgLap = median(times)
	} else if f.Best > 0 {
		s.AvgLap = f.Best
	} else if f.EstLap > 0 {
		s.AvgLap = f.EstLap
	}
	lapfrac := F(0)
	if f.TrackLen > 0 {
		lapfrac = F(math.Max(0, math.Min(0.999, float64(f.LapDist/f.TrackLen))))
	}
	if f.MaxLaps > 0 && f.MaxLaps < 10000 {
		s.LapsToGo = F(math.Max(0, float64(F(f.MaxLaps-f.Lap)-lapfrac)))
	} else if f.Remaining > 0 && ok(s.AvgLap) && s.AvgLap > 0 {
		s.LapsToGo = F(math.Ceil(float64(lapfrac+f.Remaining/s.AvgLap))) - lapfrac
	}
	if ok(s.FuelPerLap) {
		s.LapsFuel = f.Fuel / s.FuelPerLap
	}
	if ok(s.VEPerLap) {
		s.LapsVE = f.VE / s.VEPerLap
	}
	if ok(s.LapsFuel) || ok(s.LapsVE) {
		if ok(s.LapsFuel) && (!ok(s.LapsVE) || s.LapsFuel <= s.LapsVE) {
			s.LapsLeft, s.Limit = s.LapsFuel, "carburante"
		} else {
			s.LapsLeft, s.Limit = s.LapsVE, "Virtual Energy"
		}
		p := f.Lap + 1 + int(math.Max(0, math.Floor(float64(s.LapsLeft-(1-lapfrac)))))
		s.PitLap = &p
	}
	if ok(s.LapsToGo) {
		margin := F(0.3)
		stops := 0
		if ok(s.FuelPerLap) {
			s.FuelToEnd = (s.LapsToGo + margin) * s.FuelPerLap
			s.FuelToAdd = F(math.Max(0, float64(s.FuelToEnd-f.Fuel)))
			if f.FuelCap > 0 {
				if need := s.FuelToEnd - f.Fuel; need > 0 {
					stops = max(stops, int(math.Ceil(float64(need/(f.FuelCap*0.98)))))
				}
			}
		}
		if ok(s.VEPerLap) {
			s.VEToEnd = (s.LapsToGo + margin) * s.VEPerLap
			if need := s.VEToEnd - f.VE; need > 0 {
				stops = max(stops, int(math.Ceil(float64(need/98))))
			}
		}
		if ok(s.FuelPerLap) || ok(s.VEPerLap) {
			s.Stops = &stops
		}
		if ok(s.FuelPerLap) && s.LapsToGo > 0 && s.FuelToAdd > 0 && s.FuelToAdd < s.FuelPerLap*1.5 {
			s.FuelTarget = f.Fuel / s.LapsToGo
		}
	}
	var wl [][]F
	for _, x := range greenAny {
		if x.Wear != nil {
			wl = append(wl, x.Wear)
		}
	}
	if len(wl) > 0 {
		s.WearPerLap = make([]F, 4)
		for i := 0; i < 4; i++ {
			col := make([]F, len(wl))
			for k, w := range wl {
				col[k] = w[i]
			}
			s.WearPerLap[i] = mean(col)
		}
		if ok(s.LapsLeft) {
			s.WearAtStintEnd = make([]F, 4)
			for i := 0; i < 4; i++ {
				s.WearAtStintEnd[i] = f.Wheels[i].Wear*100 - s.WearPerLap[i]*s.LapsLeft
			}
		}
	}
	return s
}

var tyreNames = [4]string{"anteriore sinistra", "anteriore destra", "posteriore sinistra", "posteriore destra"}

func capFirst(s string) string {
	if s == "" {
		return s
	}
	return strings.ToUpper(s[:1]) + s[1:]
}

func (e *Engineer) checkAlerts(f *Frame) {
	st := e.strategy(f)
	if f.InPits {
		return
	}
	if ok(st.LapsLeft) {
		if st.LapsLeft < 1.2 {
			e.say("box", fmt.Sprintf("Box, box! %s finito, rientra questo giro.", capFirst(st.Limit)), "crit", 45)
		} else if st.LapsLeft < 2.5 {
			e.say("fuel2", fmt.Sprintf("%s per %.1f giri. Prepara il pit stop.", capFirst(st.Limit), st.LapsLeft), "warn", 90)
		}
	}
	if ok(st.FuelTarget) {
		e.say("save", fmt.Sprintf("Risparmio: con %.2f litri al giro arrivi senza fermarti.", st.FuelTarget), "warn", 180)
	}
	for i, w := range f.Wheels {
		a := avg3(w.Temp)
		opt := F(90)
		if ok(w.Optimal) && w.Optimal > 40 && w.Optimal < 150 {
			opt = w.Optimal
		}
		if f.Speed > 80 {
			if a > opt+18 {
				e.say(fmt.Sprintf("hot%d", i), fmt.Sprintf("Gomma %s surriscaldata: %.0f gradi.", tyreNames[i], a), "warn", 120)
			} else if a < opt-25 && len(e.laps) >= 2 {
				e.say(fmt.Sprintf("cold%d", i), fmt.Sprintf("Gomma %s fredda: %.0f gradi.", tyreNames[i], a), "info", 180)
			}
		}
		if w.Flat {
			e.say(fmt.Sprintf("flat%d", i), fmt.Sprintf("Foratura %s! Rientra ai box.", tyreNames[i]), "crit", 30)
		}
		if w.Brake > 900 {
			e.say(fmt.Sprintf("brk%d", i), fmt.Sprintf("Freno %s a %.0f gradi, attenzione.", tyreNames[i], w.Brake), "warn", 120)
		}
	}
	if st.WearAtStintEnd != nil {
		worst := 0
		for i := 1; i < 4; i++ {
			if st.WearAtStintEnd[i] < st.WearAtStintEnd[worst] {
				worst = i
			}
		}
		if v := st.WearAtStintEnd[worst]; v < 25 {
			e.say("wear", fmt.Sprintf("Gomma %s a fine stint al %.0f%%. Valuta il cambio.", tyreNames[worst], math.Max(0, float64(v))), "warn", 300)
		}
	}
	if f.Rain > 0.25 && !strings.Contains(strings.ToLower(f.CompF), "wet") {
		e.say("rain", fmt.Sprintf("Pioggia in pista (%.0f%%). Valuta gomme da bagnato.", f.Rain*100), "warn", 240)
	}
	if f.Overheat || f.Water > 115 {
		e.say("engine", "Motore in temperatura critica, alza il piede e cerca aria pulita.", "crit", 60)
	}
	for _, d := range f.Dents {
		if d > 0 {
			e.say("dmg", "Danno alla vettura rilevato. Controlla la telemetria.", "warn", 300)
			break
		}
	}
	if f.Session >= 10 && f.GapBehind > 0.05 && f.GapBehind < 0.8 {
		e.say("defend", fmt.Sprintf("Macchina dietro a %.1f secondi. Difendi.", f.GapBehind), "info", 60)
	}
	if f.Session >= 10 && f.GapAhead > 0.05 && f.GapAhead < 0.8 {
		e.say("attack", fmt.Sprintf("Sei a %.1f dalla macchina davanti. Attacca.", f.GapAhead), "info", 60)
	}
	if f.TrackLimits >= 3 {
		e.say("tl", "Attenzione ai limiti della pista, sei vicino alla penalita'.", "warn", 120)
	}
}

// ---------------- output ----------------

type WheelOut struct {
	Wheel
	Wear F `json:"wear"`
}

type Live struct {
	*Frame
	Connected   bool       `json:"connected"`
	Wheels      []WheelOut `json:"wheels"`
	SessionName string     `json:"sessionName"`
	Strategy    Strategy   `json:"strategy"`
	Alerts      []Alert    `json:"alerts"`
	LapsCount   int        `json:"lapsCount"`
	Status      string     `json:"status"`
}

func sessionName(s int) string {
	switch {
	case s == 0:
		return "Test"
	case s >= 1 && s <= 4:
		return "Prove libere"
	case s >= 5 && s <= 8:
		return "Qualifica"
	case s == 9:
		return "Warm-up"
	case s >= 10 && s <= 13:
		return "Gara"
	}
	return "Sessione"
}

func lastAlerts(a []Alert) []Alert {
	if len(a) > 20 {
		a = a[len(a)-20:]
	}
	return append([]Alert{}, a...)
}

func (e *Engineer) Live(status string) any {
	e.mu.Lock()
	defer e.mu.Unlock()
	if e.frame == nil {
		return map[string]any{"connected": false, "alerts": lastAlerts(e.alerts), "status": status}
	}
	f := e.frame
	l := Live{Frame: f, Connected: true, SessionName: sessionName(f.Session), Strategy: e.strategy(f),
		Alerts: lastAlerts(e.alerts), LapsCount: len(e.laps), Status: status}
	for _, w := range f.Wheels {
		l.Wheels = append(l.Wheels, WheelOut{Wheel: w, Wear: w.Wear * 100})
	}
	return l
}

func (e *Engineer) StandingsOut() []Standing {
	e.mu.Lock()
	defer e.mu.Unlock()
	if e.frame == nil {
		return []Standing{}
	}
	rows := append([]Standing(nil), e.frame.Standings...)
	sort.Slice(rows, func(a, b int) bool {
		pa, pb := rows[a].Pos, rows[b].Pos
		if pa == 0 {
			pa = 999
		}
		if pb == 0 {
			pb = 999
		}
		return pa < pb
	})
	return rows
}

func (e *Engineer) LapsOut() []Lap {
	e.mu.Lock()
	defer e.mu.Unlock()
	return append([]Lap{}, e.laps...)
}

func nz(v [][]F) [][]F {
	if v == nil {
		return [][]F{}
	}
	return v
}

func (e *Engineer) TracesOut() map[string]any {
	e.mu.Lock()
	defer e.mu.Unlock()
	tl := F(0)
	if e.frame != nil {
		tl = e.frame.TrackLen
	}
	return map[string]any{"current": nz(e.traceCur), "last": nz(e.traceLast), "best": nz(e.traceBest),
		"map": nz(e.trackMap), "trackLen": tl}
}

func (e *Engineer) CSVPath() string {
	e.mu.Lock()
	defer e.mu.Unlock()
	return e.csvPath
}
