package main

import (
	"errors"
	"math"
	"strings"
)

type Source interface {
	Read() (*Frame, error)
	Name() string
}

// LMUSource legge la memoria condivisa ufficiale "LMU_Data".
type LMUSource struct {
	m *shm
}

func (s *LMUSource) Name() string { return "lmu" }

func (s *LMUSource) Reset() {
	s.m.close()
	s.m = nil
}

var errNoCar = errors.New("nessuna auto in pista")

func (s *LMUSource) Read() (*Frame, error) {
	if s.m == nil {
		m, err := openShm("LMU_Data", SizeObjectOut)
		if err != nil {
			return nil, err
		}
		s.m = m
	}
	mem := raw(s.m.data)
	if !mem.bl(OffPlayerHas) {
		return nil, errNoCar
	}
	idx := mem.u8(OffPlayerIdx)
	if idx >= MaxVehicles {
		return nil, errNoCar
	}
	// copia locale per coerenza
	t := make(raw, SizeTelem)
	copy(t, mem[OffTelemInfo+idx*SizeTelem:])
	info := make(raw, OffVehScoring-OffScoringInfo)
	copy(info, mem[OffScoringInfo:])
	n := clampi(info.i32(S_mNumVehicles), 0, MaxVehicles)
	vs := make(raw, n*SizeVehScoring)
	copy(vs, mem[OffVehScoring:])

	tid := t.i32(T_mID)
	meIdx := -1
	for i := 0; i < n; i++ {
		if vs.bl(i*SizeVehScoring + V_mIsPlayer) {
			meIdx = i
			break
		}
	}
	if meIdx < 0 {
		for i := 0; i < n; i++ {
			if vs.i32(i*SizeVehScoring+V_mID) == tid {
				meIdx = i
				break
			}
		}
	}
	if meIdx < 0 {
		return nil, errNoCar
	}
	me := vs[meIdx*SizeVehScoring : (meIdx+1)*SizeVehScoring]
	return buildFrame(t, info, vs, n, raw(me)), nil
}

func buildFrame(t, info, vs raw, n int, me raw) *Frame {
	f := &Frame{}
	vx, vy, vz := t.f64(T_mLocalVel+X_x), t.f64(T_mLocalVel+X_y), t.f64(T_mLocalVel+X_z)
	f.Speed = F(math.Sqrt(float64(vx*vx+vy*vy+vz*vz))) * 3.6
	f.Gear = t.i32(T_mGear)
	f.Rpm = t.f64(T_mEngineRPM)
	f.MaxRpm = t.f64(T_mEngineMaxRPM)
	f.Thr = t.f64(T_mUnfilteredThrottle)
	f.Brk = t.f64(T_mUnfilteredBrake)
	f.Steer = t.f64(T_mUnfilteredSteering)
	f.Clutch = t.f64(T_mUnfilteredClutch)
	f.Fuel = t.f64(T_mFuel)
	f.FuelCap = t.f64(T_mFuelCapacity)
	f.VE = pct(t.f32(T_mVirtualEnergy))
	f.SOC = pct(t.f64(T_mBatteryChargeFraction))
	f.DeltaBest = t.f64(T_mDeltaBest)
	f.Water = t.f64(T_mEngineWaterTemp)
	f.Oil = t.f64(T_mEngineOilTemp)
	f.Overheat = t.bl(T_mOverheating)
	f.Dents = make([]int, 8)
	for i := 0; i < 8; i++ {
		f.Dents[i] = t.u8(T_mDentSeverity + i)
	}
	rb := t.f64(T_mRearBrakeBias)
	f.Bias = NaN
	if rb > 0 && rb < 1 {
		f.Bias = (1 - rb) * 100
	}
	f.TC, f.TCMax, f.TCCut, f.TCSlip = t.u8(T_mTC), t.u8(T_mTCMax), t.u8(T_mTCCut), t.u8(T_mTCSlip)
	f.ABS, f.ABSMax = t.u8(T_mABS), t.u8(T_mABSMax)
	f.Map, f.MapMax = t.u8(T_mMotorMap), t.u8(T_mMotorMapMax)
	f.Migration = t.u8(T_mMigration)
	f.ArbF, f.ArbR = t.u8(T_mFrontAntiSway), t.u8(T_mRearAntiSway)
	f.ABSOn, f.TCOn = t.bl(T_mABSActive), t.bl(T_mTCActive)
	f.Limiter = t.bl(T_mSpeedLimiterActive)
	f.LapInvalid = t.bl(T_mLapInvalidated)
	f.TrackLimits = t.u8(T_mTrackLimitsSteps)
	f.GapAhead = t.f32(T_mTimeGapCarAhead)
	f.GapBehind = t.f32(T_mTimeGapCarBehind)
	f.CompF = t.str(T_mFrontTireCompoundName, 18)
	f.CompR = t.str(T_mRearTireCompoundName, 18)
	f.Car = t.str(T_mVehicleName, 64)
	f.Model = t.str(T_mVehicleModel, 30)
	f.PosX = t.f64(T_mPos + X_x)
	f.PosY = t.f64(T_mPos + X_y)
	f.LatG = t.f64(T_mLocalAccel+X_x) / 9.81
	f.LonG = -t.f64(T_mLocalAccel+X_z) / 9.81
	f.PosZ = t.f64(T_mPos + X_z)
	f.Stamp = t.f64(T_mElapsedTime)
	for i := 0; i < 4; i++ {
		w := raw(t[T_mWheels+i*SizeWheel:])
		wh := Wheel{}
		for z := 0; z < 3; z++ {
			wh.Temp[z] = k2c(w.f64(W_mTemperature + z*8))
			wh.Inner[z] = k2c(w.f64(W_mTireInnerLayerTemperature + z*8))
		}
		wh.Carcass = k2c(w.f64(W_mTireCarcassTemperature))
		wh.Press = w.f64(W_mPressure)
		wh.Wear = w.f64(W_mWear)
		wh.Brake = k2c(w.f64(W_mBrakeTemp))
		opt := w.f32(W_mOptimalTemp)
		wh.Optimal = NaN
		if opt > 0 {
			wh.Optimal = k2c(opt)
		}
		wh.Flat = w.bl(W_mFlat)
		wh.Ride = w.f64(W_mRideHeight) * 1000
		wh.Load = w.f64(W_mTireLoad)
		wh.Grip = w.f64(W_mGripFract)
		f.Wheels[i] = wh
	}
	// sessione
	f.Track = info.str(S_mTrackName, 64)
	f.TrackLen = info.f64(S_mLapDist)
	f.Session = info.i32(S_mSession)
	endET, curET := info.f64(S_mEndET), info.f64(S_mCurrentET)
	rem := info.f32(S_mSessionTimeRemaining)
	if rem <= 0 {
		rem = -1
		if endET > 0 {
			rem = endET - curET
		}
	}
	f.Remaining = rem
	f.MaxLaps = info.i32(S_mMaxLaps)
	f.Phase = info.u8(S_mGamePhase)
	f.ET = curET
	f.Ambient = info.f64(S_mAmbientTemp)
	f.TrackTemp = info.f64(S_mTrackTemp)
	f.Rain = info.f64(S_mRaining)
	f.Wet = info.f64(S_mAvgPathWetness)
	f.Cloud = info.f64(S_mDarkCloud)
	// pilota
	f.LapDist = me.f64(V_mLapDist)
	f.Lap = me.i16(V_mTotalLaps)
	f.Place = me.u8(V_mPlace)
	f.Cls = me.str(V_mVehicleClass, 32)
	f.Last = me.f64(V_mLastLapTime)
	f.Best = me.f64(V_mBestLapTime)
	f.S1, f.S2 = me.f64(V_mCurSector1), me.f64(V_mCurSector2)
	f.Sector = me.i8(V_mSector)
	f.LastS1, f.LastS2 = me.f64(V_mLastSector1), me.f64(V_mLastSector2)
	f.BestS1, f.BestS2 = me.f64(V_mBestSector1), me.f64(V_mBestSector2)
	f.InPits = me.bl(V_mInPits)
	f.Stops = me.i16(V_mNumPitstops)
	f.Penalties = me.i16(V_mNumPenalties)
	f.TimeIntoLap = me.f64(V_mTimeIntoLap)
	f.EstLap = me.f64(V_mEstimatedLapTime)
	f.Flag = me.u8(V_mFlag)
	f.UnderYellow = me.bl(V_mUnderYellow)
	f.Standings = make([]Standing, 0, n)
	for i := 0; i < n; i++ {
		v := raw(vs[i*SizeVehScoring:])
		lx, ly, lz := v.f64(V_mLocalVel+X_x), v.f64(V_mLocalVel+X_y), v.f64(V_mLocalVel+X_z)
		car := v.str(V_mVehicleName, 64)
		f.Standings = append(f.Standings, Standing{
			ID: int(v.i32(V_mID)), Num: carNum(car), Dist: v.f64(V_mLapDist),
			X: v.f64(V_mPos + X_x), Y: v.f64(V_mPos + X_y), Z: v.f64(V_mPos + X_z),
			Spd: F(math.Sqrt(float64(lx*lx+ly*ly+lz*lz))) * 3.6,
			Pos: v.u8(V_mPlace), Name: v.str(V_mDriverName, 32), Car: car,
			Cls: v.str(V_mVehicleClass, 32), Laps: v.i16(V_mTotalLaps), Best: v.f64(V_mBestLapTime),
			Last: v.f64(V_mLastLapTime), GapLeader: v.f64(V_mTimeBehindLeader), LapsLeader: v.i32(V_mLapsBehindLeader),
			GapNext: v.f64(V_mTimeBehindNext), LapsNext: v.i32(V_mLapsBehindNext), Pit: v.bl(V_mInPits),
			Stops: v.i16(V_mNumPitstops), Me: v.bl(V_mIsPlayer),
		})
	}
	return f
}

// carNum: il numero di gara dal nome dell'auto (es. "Ferrari AF Corse #51" -> "51")
func carNum(name string) string {
	i := strings.LastIndex(name, "#")
	if i < 0 {
		return ""
	}
	j := i + 1
	for j < len(name) && name[j] >= '0' && name[j] <= '9' {
		j++
	}
	return name[i+1 : j]
}
