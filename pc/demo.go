package main

import (
	"math"
	"math/rand"
	"sort"
	"time"
)

// DemoSource simula una gara di 6 ore a Le Mans con una Hypercar.
type DemoSource struct {
	L, speedup, dist, fuel, ve, lapStart, last, best, et, speed, inPit, rain float64
	lap, stops                                                               int
	wear                                                                     [4]float64
	prev                                                                     time.Time
	opp                                                                      []demoOpp
}

type demoOpp struct {
	name, cls string
	pace, d   float64
	lap       int
}

func NewDemo(speedup float64) *DemoSource {
	d := &DemoSource{L: 13626, speedup: speedup, fuel: 85, ve: 100, last: -1, best: -1, speed: 200, prev: time.Now()}
	d.wear = [4]float64{1, 1, 1, 1}
	for _, o := range []struct {
		n, c string
		p    float64
	}{{"M. Rossi", "Hypercar", 0.995}, {"L. Bianchi", "Hypercar", 1.004}, {"A. Verdi", "Hypercar", 1.01},
		{"K. Weber", "Hypercar", 0.998}, {"J. Dupont", "LMP2", 1.07}, {"T. Smith", "LMP2", 1.075},
		{"P. Costa", "GT3", 1.16}, {"H. Sato", "GT3", 1.17}} {
		d.opp = append(d.opp, demoOpp{name: o.n, cls: o.c, pace: o.p, d: rand.Float64()*12000 - 6000})
	}
	return d
}

func (d *DemoSource) Name() string { return "demo" }

// demoPos: la pista finta della demo (stessa forma per tutte le auto)
func (d *DemoSource) demoPos(dist float64) (x, y, z float64) {
	ang := dist / d.L * 2 * math.Pi
	return math.Cos(ang)*2100 + math.Cos(ang*3)*400, 25 * math.Sin(ang*2), math.Sin(ang)*1300 + math.Sin(ang*2)*500
}

func (d *DemoSource) target(x float64) float64 {
	x = math.Mod(x+d.L, d.L)
	corners := [][2]float64{{800, 120}, {2100, 280}, {3300, 95}, {5100, 100}, {6700, 90}, {8200, 85},
		{9500, 160}, {10900, 175}, {12300, 70}, {13100, 90}}
	v := 330.0
	for _, c := range corners {
		dd := math.Abs(x - c[0])
		dd = math.Min(dd, d.L-dd)
		v = math.Min(v, c[1]+dd*0.3)
	}
	return v
}

func (d *DemoSource) Read() (*Frame, error) {
	now := time.Now()
	dt := now.Sub(d.prev).Seconds() * d.speedup
	d.prev = now
	d.et += dt
	tgt := d.target(d.dist)
	ahead := d.target(d.dist + d.speed*1.1)
	if ahead < d.speed && ahead < tgt {
		tgt = ahead
	}
	if d.inPit > 0 {
		tgt = 60
		d.inPit -= dt
		if d.inPit <= 0 {
			d.fuel, d.ve = 85, 100
			if d.stops%2 == 0 {
				d.wear = [4]float64{1, 1, 1, 1}
			}
		}
	}
	acc := tgt - d.speed
	thr, brk := 0.0, 0.0
	if acc > -5 {
		thr = math.Max(0, math.Min(1, acc/25+0.6))
	} else {
		brk = math.Max(0, math.Min(1, -acc/60))
	}
	d.speed += math.Max(-60, math.Min(32, acc*1.6)) * dt
	d.speed = math.Max(55, d.speed)
	ms := d.speed / 3.6 * dt
	d.dist += ms
	d.fuel -= thr * 0.0042 * ms * 0.18
	d.ve -= thr * 0.0042 * ms * 0.26
	for i := 0; i < 4; i++ {
		k := 0.0000007
		if i < 2 {
			k = 0.00000085
		}
		d.wear[i] -= k * ms * (1 + brk)
	}
	if d.dist >= d.L {
		d.dist -= d.L
		d.lap++
		lt := d.et - d.lapStart
		d.lapStart = d.et
		d.last = lt
		if d.best < 0 || lt < d.best {
			d.best = lt
		}
		if d.fuel < 85/13.6*1.2 || d.ve < 8 {
			d.inPit = 35
			d.stops++
		}
	}
	d.rain = math.Max(0, math.Min(1, 0.5+0.5*math.Sin(d.et/2400-1.6))-0.35)
	ref := 225.0
	for i := range d.opp {
		o := &d.opp[i]
		o.d += d.L / (ref * o.pace) * dt
		if o.d >= d.L {
			o.d -= d.L
			o.lap++
		}
	}
	type row struct {
		name, cls, num        string
		prog, best, last, spd float64
		me, pit               bool
		stops, laps, id       int
	}
	rows := []row{{name: demoMe(), cls: "Hypercar", num: "50", prog: float64(d.lap)*d.L + d.dist, me: true, pit: d.inPit > 0,
		stops: d.stops, best: d.best, last: d.last, laps: d.lap, spd: d.speed}}
	for i, o := range d.opp {
		rows = append(rows, row{name: o.name, cls: o.cls, num: []string{"7", "8", "51", "6", "22", "28", "92", "54"}[i%8], prog: float64(o.lap)*d.L + o.d, best: ref * o.pace * 0.99,
			last: ref * o.pace, laps: o.lap, id: i + 1, spd: d.target(o.d) / o.pace})
	}
	sort.Slice(rows, func(a, b int) bool { return rows[a].prog > rows[b].prog })
	sec := d.L / 225.0
	st := make([]Standing, len(rows))
	place := 1
	for i, r := range rows {
		gap := rows[0].prog - r.prog
		nxt := 0.0
		if i > 0 {
			nxt = rows[i-1].prog - r.prog
		}
		ld := math.Mod(r.prog, d.L)
		px, py, pz := d.demoPos(ld)
		st[i] = Standing{ID: r.id, Num: r.num, Dist: F(ld), X: F(px), Y: F(py), Z: F(pz), Spd: F(r.spd),
			Pos: i + 1, Name: r.name, Cls: r.cls, Laps: r.laps, Best: F(r.best), Last: F(r.last),
			GapLeader: F(gap / sec), LapsLeader: int(gap / d.L), GapNext: F(nxt / sec), LapsNext: int(nxt / d.L),
			Pit: r.pit, Stops: r.stops, Me: r.me}
		if r.me {
			place = i + 1
		}
	}
	gapA, gapB := 0.0, 0.0
	if place > 1 {
		gapA = float64(st[place-1].GapNext)
	}
	if place < len(st) {
		gapB = float64(st[place].GapNext)
	}
	heat := thr*6 + brk*10
	f := &Frame{}
	for i := 0; i < 4; i++ {
		front := 0.0
		if i < 2 {
			front = 1
		}
		base := 86 + heat + 4*front + rand.Float64()*1.2 - 0.6 - d.rain*18
		sgn := 1.0
		if i%2 == 0 {
			sgn = -1
		}
		temps := [3]F{F(base - sgn*4), F(base + 2.5), F(base + sgn*4)}
		w := Wheel{Temp: temps, Carcass: F(base + 4), Press: F(166 + heat*0.6 + 2*front), Wear: F(d.wear[i]),
			Brake: F(420 + brk*360 + rand.Float64()*20 - 10 + 60*front), Optimal: 90,
			Ride: F(52 - d.speed*0.05 + 12*(1-front)), Load: 4000, Grip: 1}
		for z := 0; z < 3; z++ {
			w.Inner[z] = temps[z] + 6
		}
		f.Wheels[i] = w
	}
	ang := d.dist / d.L * 2 * math.Pi
	cs := d.dist / d.L
	comp := "Medium"
	if d.rain >= 0.3 {
		comp = "Wet"
	}
	steer := 0.05
	if tgt < 200 {
		steer = 0.4
	}
	sector := 0
	if cs < 0.33 {
		sector = 1
	} else if cs < 0.66 {
		sector = 2
	}
	*f = Frame{
		Speed: F(d.speed), Gear: max(1, min(7, int(d.speed/45)+1)), Rpm: F(4500 + math.Mod(d.speed, 45)/45*4000), MaxRpm: 9000,
		Thr: F(thr), Brk: F(brk), Steer: F(math.Sin(ang*9) * steer),
		Fuel: F(math.Max(0, d.fuel)), FuelCap: 90, VE: F(math.Max(0, d.ve)), SOC: F(55 + 30*math.Sin(d.et/7)),
		DeltaBest: F(math.Sin(d.et/13) * 0.6), Water: 88, Oil: 101, Dents: make([]int, 8),
		Bias: 54.5, TC: 4, TCMax: 11, TCCut: 3, TCSlip: 5, Map: 2, MapMax: 5, Migration: 3, ArbF: 4, ArbR: 3,
		TCOn: thr > 0.9 && d.speed < 150, Limiter: d.inPit > 0, GapAhead: F(gapA), GapBehind: F(gapB),
		CompF: comp, CompR: comp, Car: "Demo Hypercar #50", Model: "Demo Hypercar",
		PosX: F(math.Cos(ang)*2100 + math.Cos(ang*3)*400), PosZ: F(math.Sin(ang)*1300 + math.Sin(ang*2)*500), PosY: F(25 * math.Sin(ang*2)),
		LatG: F(math.Sin(ang*9) * steer * 4), LonG: F(thr*0.6 - brk*2.2),
		Wheels: f.Wheels, Track: "Circuit de la Sarthe (demo)", TrackLen: F(d.L), Session: 10,
		Remaining: F(6*3600 - d.et), Phase: 5, ET: F(d.et), Ambient: 24, TrackTemp: F(34 - d.rain*10),
		Rain: F(d.rain), Wet: F(d.rain * 0.8), Cloud: F(d.rain), LapDist: F(d.dist), Lap: d.lap, Place: place,
		Cls: "Hypercar", Last: F(d.last), Best: F(d.best), S1: -1, S2: -1, Sector: sector,
		LastS1: -1, LastS2: -1, BestS1: -1, BestS2: -1, InPits: d.inPit > 0, Stops: d.stops,
		TimeIntoLap: F(d.et - d.lapStart), EstLap: 225, Standings: st, Stamp: F(d.et),
	}
	return f, nil
}

// in demo il pilota ha il nome dell'utente del PC (come quando si collega), se no "TU"
func demoMe() string {
	if u := pcUser(); u != "" {
		return u
	}
	return "TU"
}
