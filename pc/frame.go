package main

import (
	"encoding/binary"
	"math"
	"strconv"
	"strings"
)

// F e' un float che in JSON diventa arrotondato a 3 decimali, oppure null se NaN/Inf.
type F float64

var NaN = F(math.NaN())

func (f F) MarshalJSON() ([]byte, error) {
	v := float64(f)
	if math.IsNaN(v) || math.IsInf(v, 0) {
		return []byte("null"), nil
	}
	return []byte(strconv.FormatFloat(math.Round(v*1000)/1000, 'f', -1, 64)), nil
}

func ok(f F) bool { return !math.IsNaN(float64(f)) && !math.IsInf(float64(f), 0) }

type Wheel struct {
	Temp    [3]F `json:"temp"`
	Inner   [3]F `json:"inner"`
	Carcass F    `json:"carcass"`
	Press   F    `json:"press"`
	Wear    F    `json:"wear"`
	Brake   F    `json:"brake"`
	Optimal F    `json:"optimal"`
	Flat    bool `json:"flat"`
	Ride    F    `json:"ride"`
	Load    F    `json:"load"`
	Grip    F    `json:"grip"`
}

type Standing struct {
	ID         int    `json:"id"`
	Num        string `json:"num"`
	Pos        int    `json:"pos"`
	Name       string `json:"name"`
	Car        string `json:"car"`
	Cls        string `json:"cls"`
	Laps       int    `json:"laps"`
	Best       F      `json:"best"`
	Last       F      `json:"last"`
	GapLeader  F      `json:"gapLeader"`
	LapsLeader int    `json:"lapsLeader"`
	GapNext    F      `json:"gapNext"`
	LapsNext   int    `json:"lapsNext"`
	Pit        bool   `json:"pit"`
	Stops      int    `json:"stops"`
	Me         bool   `json:"me"`
	Dist       F      `json:"dist"` // metri dal traguardo, nel giro
	X          F      `json:"x"`    // posizione nel mondo del gioco (metri)
	Y          F      `json:"y"`
	Z          F      `json:"z"`
	Spd        F      `json:"spd"` // km/h
}

type Frame struct {
	Speed       F          `json:"speed"`
	Gear        int        `json:"gear"`
	Rpm         F          `json:"rpm"`
	MaxRpm      F          `json:"maxRpm"`
	Thr         F          `json:"thr"`
	Brk         F          `json:"brk"`
	Steer       F          `json:"steer"`
	Clutch      F          `json:"clutch"`
	Fuel        F          `json:"fuel"`
	FuelCap     F          `json:"fuelCap"`
	VE          F          `json:"ve"`
	SOC         F          `json:"soc"`
	DeltaBest   F          `json:"deltaBest"`
	Water       F          `json:"water"`
	Oil         F          `json:"oil"`
	Overheat    bool       `json:"overheat"`
	Dents       []int      `json:"dents"`
	Bias        F          `json:"bias"`
	TC          int        `json:"tc"`
	TCMax       int        `json:"tcMax"`
	TCCut       int        `json:"tcCut"`
	TCSlip      int        `json:"tcSlip"`
	ABS         int        `json:"abs"`
	ABSMax      int        `json:"absMax"`
	Map         int        `json:"map"`
	MapMax      int        `json:"mapMax"`
	Migration   int        `json:"migration"`
	ArbF        int        `json:"arbF"`
	ArbR        int        `json:"arbR"`
	ABSOn       bool       `json:"absOn"`
	TCOn        bool       `json:"tcOn"`
	Limiter     bool       `json:"limiter"`
	LapInvalid  bool       `json:"lapInvalid"`
	TrackLimits int        `json:"trackLimits"`
	GapAhead    F          `json:"gapAhead"`
	GapBehind   F          `json:"gapBehind"`
	CompF       string     `json:"compF"`
	CompR       string     `json:"compR"`
	Car         string     `json:"car"`
	Model       string     `json:"model"`
	PosX        F          `json:"posX"`
	PosY        F          `json:"posY"`
	LatG        F          `json:"latG"`
	LonG        F          `json:"lonG"`
	PosZ        F          `json:"posZ"`
	Wheels      [4]Wheel   `json:"-"`
	Track       string     `json:"track"`
	TrackLen    F          `json:"trackLen"`
	Session     int        `json:"session"`
	Remaining   F          `json:"remaining"`
	MaxLaps     int        `json:"maxLaps"`
	Phase       int        `json:"phase"`
	ET          F          `json:"et"`
	Ambient     F          `json:"ambient"`
	TrackTemp   F          `json:"trackTemp"`
	Rain        F          `json:"rain"`
	Wet         F          `json:"wet"`
	Cloud       F          `json:"cloud"`
	LapDist     F          `json:"lapDist"`
	Lap         int        `json:"lap"`
	Place       int        `json:"place"`
	Cls         string     `json:"cls"`
	Last        F          `json:"last"`
	Best        F          `json:"best"`
	S1          F          `json:"s1"`
	S2          F          `json:"s2"`
	Sector      int        `json:"sector"`
	LastS1      F          `json:"lastS1"`
	LastS2      F          `json:"lastS2"`
	BestS1      F          `json:"bestS1"`
	BestS2      F          `json:"bestS2"`
	InPits      bool       `json:"inPits"`
	Stops       int        `json:"stops"`
	Penalties   int        `json:"penalties"`
	TimeIntoLap F          `json:"timeIntoLap"`
	EstLap      F          `json:"estLap"`
	Flag        int        `json:"flag"`
	UnderYellow bool       `json:"underYellow"`
	Standings   []Standing `json:"-"`
	Stamp       F          `json:"-"` // tempo trascorso telemetria (per rilevare pausa/chiusura)
}

// ---- lettura binaria (little endian, layout pack=4 del gioco) ----
type raw []byte

func (b raw) f64(o int) F   { return F(math.Float64frombits(binary.LittleEndian.Uint64(b[o:]))) }
func (b raw) f32(o int) F   { return F(math.Float32frombits(binary.LittleEndian.Uint32(b[o:]))) }
func (b raw) i32(o int) int { return int(int32(binary.LittleEndian.Uint32(b[o:]))) }
func (b raw) i16(o int) int { return int(int16(binary.LittleEndian.Uint16(b[o:]))) }
func (b raw) u8(o int) int  { return int(b[o]) }
func (b raw) i8(o int) int  { return int(int8(b[o])) }
func (b raw) bl(o int) bool { return b[o] != 0 }
func (b raw) str(o, n int) string {
	s := b[o : o+n]
	if i := indexZero(s); i >= 0 {
		s = s[:i]
	}
	// cp1252 ~ latin1 per i caratteri comuni
	r := make([]rune, len(s))
	for i, c := range s {
		r[i] = rune(c)
	}
	return strings.TrimSpace(string(r))
}

func indexZero(b []byte) int {
	for i, c := range b {
		if c == 0 {
			return i
		}
	}
	return -1
}

func k2c(v F) F {
	if v > 150 {
		return v - 273.15
	}
	return v
}

// pct normalizza valori che il gioco puo' dare come 0-1 o 0-100
func pct(v F) F {
	if v >= -0.01 && v <= 1.0001 {
		return v * 100
	}
	return v
}

func clampi(v, lo, hi int) int {
	if v < lo {
		return lo
	}
	if v > hi {
		return hi
	}
	return v
}
