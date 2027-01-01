// Traffic Pattern Wind-Triangle, Turn-Radius & Kinematics Engine
(function () {
  const FT_PER_NM = 6076.12;
  const SM_PER_NM = 1.15078;
  const DEG2RAD = Math.PI / 180;
  const RAD2DEG = 180 / Math.PI;

  const LEG_COLORS = {
    takeoff:   '#64748b',
    upwind:    '#38bdf8',
    crosswind: '#a78bfa',
    entry45:   '#2dd4bf',
    downwind1: '#34d399',
    downwind2: '#fbbf24',
    base:      '#fb923c',
    final:     '#f43f5e',
    rollout:   '#94a3b8',
    turn:      '#38bdf8'
  };

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function normDeg(d) {
    let r = d % 360;
    if (r < 0) r += 360;
    return r;
  }

  // Shortest signed angular difference from aDeg to bDeg in (-180, 180]
  function signedAngleDiffDeg(aDeg, bDeg) {
    let diff = ((bDeg - aDeg + 540) % 360) - 180;
    if (diff === -180) diff = 180;
    return diff;
  }

  function formatHdg(deg) {
    const r = Math.round(normDeg(deg));
    const v = r === 0 ? 360 : r;
    return String(v).padStart(3, '0') + '°';
  }

  // Solve wind triangle for a desired ground track
  // trackDeg: 0 = +Y (runway up), 90 = +X (right), 180 = -Y, 270 = -X
  function solveWindLeg(trackDeg, iasKt, avgAltMsl, wx, wy, rwyHdgDeg) {
    const tasKt = iasKt * (1 + 0.00002 * Math.max(0, avgAltMsl));
    const trkRad = trackDeg * DEG2RAD;
    const ux = Math.sin(trkRad);
    const uy = Math.cos(trkRad);

    // Along-track wind (+ tailwind, - headwind)
    const wAlong = wx * ux + wy * uy;
    // Cross-track wind from right (+ means wind blowing from right to left, so nose crabs right +WCA)
    const wCrossRight = -wx * uy + wy * ux;

    const sinWca = clamp(wCrossRight / Math.max(tasKt, 15), -0.85, 0.85);
    const wcaRad = Math.asin(sinWca);
    const wcaDeg = wcaRad * RAD2DEG;
    const gsKt = Math.max(15, tasKt * Math.cos(wcaRad) + wAlong);

    const hdgRelDeg = normDeg(trackDeg + wcaDeg);
    const hdgMagDeg = normDeg(rwyHdgDeg + hdgRelDeg);

    return {
      iasKt,
      tasKt,
      gsKt,
      wAlong,
      wCrossRight,
      wcaDeg,
      trackDeg: normDeg(trackDeg),
      hdgRelDeg,
      hdgMagDeg
    };
  }

  // Aerodynamic rate of turn (deg/s) for a coordinated turn at bankDeg and tasKt:
  // omega (deg/s) = 1091 * tan(bank) / TAS_kt
  function calcTurnRateDegPerSec(tasKt, bankDeg) {
    const tanBank = Math.tan(clamp(bankDeg, 10, 45) * DEG2RAD);
    return (1091 * tanBank) / Math.max(30, tasKt);
  }

  function computePattern(params) {
    const {
      aircraft,
      mode,         // 'circuit' | 'entry45'
      side,         // 'left' | 'right'
      tpaAgl,       // ft
      fieldElevFt,  // ft MSL
      widthNm,      // NM
      rwyLenFt,     // ft
      rwyNum,       // 1..36
      windDirRel,   // 0..359 deg relative to runway heading (0 = direct headwind)
      windSpeedKt,  // kt
      bankAngleDeg = 25
    } = params;

    const s = side === 'left' ? -1 : 1;
    const rwyHdgDeg = rwyNum * 10;
    const halfRwyNm = (rwyLenFt / 2) / FT_PER_NM;
    const yThr = -halfRwyNm;
    const yDer = halfRwyNm;
    const tdzOffsetFt = Math.min(450, rwyLenFt * 0.14);
    const yTdz = yThr + tdzOffsetFt / FT_PER_NM;

    // Wind air-velocity vector in runway-up frame (knots)
    const windRad = windDirRel * DEG2RAD;
    const wx = -windSpeedKt * Math.sin(windRad);
    const wy = -windSpeedKt * Math.cos(windRad);

    // Runway wind components (for display & takeoff roll)
    const rwyHeadwindKt = windSpeedKt * Math.cos(windRad); // + headwind, - tailwind
    const rwyCrosswindKt = windSpeedKt * Math.sin(windRad); // + from right, - from left

    // Climb rate adjusted for field elevation (density altitude)
    const climbFactor = Math.max(0.55, 1 - 0.000045 * fieldElevFt);
    const effClimbFpm = Math.round(aircraft.climbRateFpm * climbFactor);

    // ---------------------------------------------------------
    // STEP 1: Build Ideal Corner-to-Corner Skeleton Legs
    // ---------------------------------------------------------
    const rawLegs = [];

    let yCrosswind = yDer + 0.35;
    if (mode === 'circuit') {
      const windRatio = clamp(rwyHeadwindKt / aircraft.vrKias, -0.35, 0.5);
      const rollFactor = Math.pow(1 - windRatio, 1.85);
      const rollNm = clamp((aircraft.takeoffRollFt * rollFactor) / FT_PER_NM, 0.08, Math.max(0.12, halfRwyNm * 1.55));
      const yVr = Math.min(yDer - 0.04, yThr + rollNm);

      const avgToGs = Math.max(20, (aircraft.vrKias - rwyHeadwindKt) * 0.55);
      rawLegs.push({
        key: 'takeoff',
        name: 'Takeoff Roll',
        shortName: 'Takeoff',
        x0: 0, y0: yThr,
        x1: 0, y1: yVr,
        iasKt: aircraft.vrKias,
        avgGroundSpeedKt: avgToGs,
        isGroundRoll: true,
        canTurnAfter: false
      });

      const targetUpwindAlt = Math.max(300, tpaAgl - 300);
      const upwindWind = solveWindLeg(0, aircraft.vyKias, fieldElevFt + targetUpwindAlt * 0.5, wx, wy, rwyHdgDeg);
      const climbTimeSec = (targetUpwindAlt / effClimbFpm) * 60;
      const climbDistNm = upwindWind.gsKt * (climbTimeSec / 3600);

      yCrosswind = Math.max(yDer + 0.18, yVr + climbDistNm);

      rawLegs.push({
        key: 'upwind',
        name: 'Upwind (Departure)',
        shortName: 'Upwind',
        x0: 0, y0: yVr,
        x1: 0, y1: yCrosswind,
        iasKt: aircraft.vyKias,
        canTurnAfter: true
      });

      rawLegs.push({
        key: 'crosswind',
        name: 'Crosswind',
        shortName: 'Crosswind',
        x0: 0, y0: yCrosswind,
        x1: s * widthNm, y1: yCrosswind,
        iasKt: Math.round((aircraft.vyKias + aircraft.downwindKias) * 0.5),
        canTurnAfter: true
      });
    } else {
      const entryDistNm = Math.max(1.0, widthNm * 1.25);
      const d = entryDistNm * Math.SQRT1_2;
      const xStart = s * (widthNm + d);
      const yStart = d;
      yCrosswind = 0;

      rawLegs.push({
        key: 'entry45',
        name: '45° Downwind Entry',
        shortName: '45° Entry',
        x0: xStart, y0: yStart,
        x1: s * widthNm, y1: 0,
        iasKt: aircraft.entryKias,
        canTurnAfter: true
      });
    }

    rawLegs.push({
      key: 'downwind1',
      name: mode === 'circuit' ? 'Downwind (to Abeam)' : 'Downwind (Midfield → Abeam)',
      shortName: 'Downwind',
      x0: s * widthNm, y0: yCrosswind,
      x1: s * widthNm, y1: yThr,
      iasKt: aircraft.downwindKias,
      canTurnAfter: false // Collinear with downwind2 (Abeam the Numbers)
    });

    const yBase = yThr - widthNm;
    rawLegs.push({
      key: 'downwind2',
      name: 'Downwind (Abeam → Base)',
      shortName: 'Abeam→Base',
      x0: s * widthNm, y0: yThr,
      x1: s * widthNm, y1: yBase,
      iasKt: aircraft.abeamKias,
      canTurnAfter: true
    });

    rawLegs.push({
      key: 'base',
      name: 'Base Leg',
      shortName: 'Base',
      x0: s * widthNm, y0: yBase,
      x1: 0, y1: yBase,
      iasKt: aircraft.baseKias,
      canTurnAfter: true
    });

    rawLegs.push({
      key: 'final',
      name: 'Final Approach',
      shortName: 'Final',
      x0: 0, y0: yBase,
      x1: 0, y1: yTdz,
      iasKt: aircraft.finalKias,
      canTurnAfter: false
    });

    const rolloutTargetNm = (aircraft.rolloutFt || 1000) / FT_PER_NM;
    const rolloutDistNm = Math.min(rolloutTargetNm, Math.max(0.08, yDer - yTdz - 0.04));
    const avgRolloutGs = Math.max(18, (aircraft.finalKias - rwyHeadwindKt) * 0.45);
    rawLegs.push({
      key: 'rollout',
      name: 'Touchdown & Rollout',
      shortName: 'Rollout',
      x0: 0, y0: yTdz,
      x1: 0, y1: yTdz + rolloutDistNm,
      iasKt: Math.round(aircraft.finalKias * 0.5),
      avgGroundSpeedKt: avgRolloutGs,
      isGroundRoll: true,
      canTurnAfter: false
    });

    // Compute raw geometry (length & track) for each skeleton leg
    for (const r of rawLegs) {
      r.dx = r.x1 - r.x0;
      r.dy = r.y1 - r.y0;
      r.rawDistNm = Math.hypot(r.dx, r.dy);
      r.trackDeg = normDeg(Math.atan2(r.dx, r.dy) * RAD2DEG);
      r.ux = r.rawDistNm > 0 ? r.dx / r.rawDistNm : 0;
      r.uy = r.rawDistNm > 0 ? r.dy / r.rawDistNm : 1;
      r.trimStartNm = 0;
      r.trimEndNm = 0;
    }

    // ---------------------------------------------------------
    // STEP 2: Compute Realistic Banked Turn Arcs Between Legs
    // ---------------------------------------------------------
    const turnSpecs = new Array(rawLegs.length).fill(null);

    for (let i = 0; i < rawLegs.length - 1; i++) {
      const a = rawLegs[i];
      const b = rawLegs[i + 1];
      if (!a.canTurnAfter) continue;

      const deltaDeg = signedAngleDiffDeg(a.trackDeg, b.trackDeg);
      const absDeltaDeg = Math.abs(deltaDeg);
      if (absDeltaDeg < 5) continue;

      const turnIas = (a.iasKt + b.iasKt) * 0.5;
      const approxAltMsl = fieldElevFt + tpaAgl * 0.75;
      const midTrackDeg = normDeg(a.trackDeg + deltaDeg * 0.5);
      const midWind = solveWindLeg(midTrackDeg, turnIas, approxAltMsl, wx, wy, rwyHdgDeg);

      const omegaDegSec = calcTurnRateDegPerSec(midWind.tasKt, bankAngleDeg);
      const omegaRadSec = omegaDegSec * DEG2RAD;

      // Effective ground turn radius R = GS_nm_per_sec / omega_rad_per_sec
      const rawRadiusNm = (midWind.gsKt / 3600) / omegaRadSec;
      const tanHalf = Math.tan((absDeltaDeg * 0.5) * DEG2RAD);
      const desiredLeadNm = rawRadiusNm * tanHalf;

      // Clamp lead distance so adjacent turns never overlap on tight patterns
      const maxLeadA = a.rawDistNm * 0.42;
      const maxLeadB = b.rawDistNm * 0.42;
      const leadNm = Math.min(desiredLeadNm, maxLeadA, maxLeadB);
      const radiusNm = leadNm / tanHalf;

      a.trimEndNm = leadNm;
      b.trimStartNm = leadNm;

      const turnSign = deltaDeg >= 0 ? 1 : -1; // +1 = right turn (CW), -1 = left turn (CCW)

      // Start & end points of the circular arc
      const sx = a.x1 - a.ux * leadNm;
      const sy = a.y1 - a.uy * leadNm;
      const ex = b.x0 + b.ux * leadNm;
      const ey = b.y0 + b.uy * leadNm;

      // Perpendicular unit vector pointing toward turn center:
      // For right turn (+1): right of (ux, uy) is (uy, -ux)
      // For left turn (-1): left of (ux, uy) is (-uy, ux)
      const nx = turnSign * a.uy;
      const ny = -turnSign * a.ux;
      const cx = sx + nx * radiusNm;
      const cy = sy + ny * radiusNm;

      const startAngleMath = Math.atan2(sy - cy, sx - cx);
      // In standard math (Y up): CW (right turn, +1) decreases angle; CCW (left turn, -1) increases angle
      const sweepMath = -turnSign * (absDeltaDeg * DEG2RAD);
      const arcDistNm = radiusNm * (absDeltaDeg * DEG2RAD);

      // Integrate wind-corrected groundspeed over 12 sub-steps along the turn arc
      const steps = 12;
      const dsNm = arcDistNm / steps;
      let turnDurSec = 0;
      let gsSum = 0;
      for (let k = 0; k < steps; k++) {
        const f = (k + 0.5) / steps;
        const trk = normDeg(a.trackDeg + deltaDeg * f);
        const sol = solveWindLeg(trk, turnIas, approxAltMsl, wx, wy, rwyHdgDeg);
        turnDurSec += (dsNm / sol.gsKt) * 3600;
        gsSum += sol.gsKt;
      }

      turnSpecs[i] = {
        fromLeg: a,
        toLeg: b,
        deltaDeg,
        absDeltaDeg,
        turnSign,
        bankAngleDeg,
        radiusNm,
        leadNm,
        cx, cy,
        sx, sy,
        ex, ey,
        startAngleMath,
        sweepMath,
        arcDistNm,
        durationSec: turnDurSec,
        iasKt: Math.round(turnIas),
        avgGsKt: Math.round(gsSum / steps),
        midSol: midWind
      };
    }

    // ---------------------------------------------------------
    // STEP 3: Assemble Full Sequence of Straight + Turn Legs
    // ---------------------------------------------------------
    const legs = [];

    function pushStraightLeg(r) {
      const x0 = r.x0 + r.ux * r.trimStartNm;
      const y0 = r.y0 + r.uy * r.trimStartNm;
      const x1 = r.x1 - r.ux * r.trimEndNm;
      const y1 = r.y1 - r.uy * r.trimEndNm;
      const distNm = Math.max(0.01, Math.hypot(x1 - x0, y1 - y0));

      let windSol;
      let durationSec;
      if (r.isGroundRoll) {
        const avgGs = Math.max(18, r.avgGroundSpeedKt);
        durationSec = (distNm / avgGs) * 3600;
        windSol = {
          iasKt: r.iasKt,
          tasKt: r.iasKt,
          gsKt: avgGs,
          wcaDeg: 0,
          trackDeg: r.trackDeg,
          hdgRelDeg: r.trackDeg,
          hdgMagDeg: normDeg(rwyHdgDeg + r.trackDeg)
        };
      } else {
        windSol = solveWindLeg(r.trackDeg, r.iasKt, fieldElevFt + tpaAgl * 0.75, wx, wy, rwyHdgDeg);
        durationSec = (distNm / windSol.gsKt) * 3600;
      }

      const acCfg = aircraft.config[r.key] || { power: '—', flaps: '—', note: '' };
      legs.push({
        key: r.key,
        name: r.name,
        shortName: r.shortName,
        isTurn: false,
        color: LEG_COLORS[r.key] || '#38bdf8',
        x0, y0, x1, y1,
        alt0: 0, alt1: 0,
        levelAtFrac: 1,
        distNm,
        distSm: distNm * SM_PER_NM,
        durationSec,
        iasKt: Math.round(windSol.iasKt),
        tasKt: Math.round(windSol.tasKt),
        gsKt: Math.round(windSol.gsKt),
        wcaDeg: windSol.wcaDeg,
        trackDeg: windSol.trackDeg,
        hdgRelDeg: windSol.hdgRelDeg,
        hdgMagDeg: windSol.hdgMagDeg,
        vsiFpm: 0,
        glideAngleDeg: null,
        power: acCfg.power,
        flaps: acCfg.flaps,
        note: acCfg.note
      });
    }

    function pushTurnLeg(tSpec) {
      const toKey = tSpec.toLeg.key;
      const toCfg = aircraft.config[toKey] || aircraft.config.turn;
      const dirWord = tSpec.turnSign > 0 ? 'Right' : 'Left';
      const turnColor = LEG_COLORS[toKey] || '#38bdf8';

      legs.push({
        key: `turn_${tSpec.fromLeg.key}_${toKey}`,
        name: `↳ Turn: ${tSpec.fromLeg.shortName} → ${tSpec.toLeg.shortName} (${tSpec.bankAngleDeg}°)`,
        shortName: `${Math.round(tSpec.absDeltaDeg)}° Turn`,
        isTurn: true,
        turn: tSpec,
        color: turnColor,
        x0: tSpec.sx, y0: tSpec.sy,
        x1: tSpec.ex, y1: tSpec.ey,
        alt0: 0, alt1: 0,
        levelAtFrac: 1,
        distNm: tSpec.arcDistNm,
        distSm: tSpec.arcDistNm * SM_PER_NM,
        durationSec: tSpec.durationSec,
        iasKt: tSpec.iasKt,
        tasKt: Math.round(tSpec.midSol.tasKt),
        gsKt: tSpec.avgGsKt,
        wcaDeg: tSpec.midSol.wcaDeg,
        trackDeg: tSpec.midSol.trackDeg,
        hdgRelDeg: tSpec.midSol.hdgRelDeg,
        hdgMagDeg: tSpec.midSol.hdgMagDeg,
        vsiFpm: 0,
        glideAngleDeg: null,
        power: toCfg.power,
        flaps: toCfg.flaps,
        note: `${dirWord} ${Math.round(tSpec.absDeltaDeg)}° turn at ${tSpec.bankAngleDeg}° bank (~${Math.round(tSpec.durationSec)}s, R = ${tSpec.radiusNm.toFixed(2)} NM). Lead rollout onto ${tSpec.toLeg.name}.`
      });
    }

    for (let i = 0; i < rawLegs.length; i++) {
      pushStraightLeg(rawLegs[i]);
      if (turnSpecs[i]) {
        pushTurnLeg(turnSpecs[i]);
      }
    }

    // ---------------------------------------------------------
    // STEP 4: Compute Continuous Altitude Profile Across All Legs & Turns
    // ---------------------------------------------------------
    let curAlt = mode === 'circuit' ? 0 : tpaAgl;

    // Identify final approach leg to protect minimum glidepath altitude
    const finalLegObj = legs.find((l) => l.key === 'final');
    const finalStartDistToTdz = finalLegObj ? finalLegObj.distNm : widthNm;
    const minFinalTurnAlt = Math.max(200, finalStartDistToTdz * FT_PER_NM * Math.tan(2.6 * DEG2RAD));

    for (let i = 0; i < legs.length; i++) {
      const leg = legs[i];
      leg.alt0 = curAlt;

      if (leg.key === 'takeoff' || leg.key === 'rollout') {
        leg.alt1 = 0;
        leg.vsiFpm = 0;
      } else if (
        leg.key === 'upwind' ||
        leg.key === 'turn_upwind_crosswind' ||
        leg.key === 'crosswind' ||
        leg.key === 'turn_crosswind_downwind1'
      ) {
        // Climb continuously until reaching TPA, then level off
        const remClimb = Math.max(0, tpaAgl - curAlt);
        if (remClimb <= 0) {
          leg.alt1 = tpaAgl;
          leg.vsiFpm = 0;
          leg.levelAtFrac = 0;
        } else {
          const possibleClimb = effClimbFpm * (leg.durationSec / 60);
          if (possibleClimb >= remClimb) {
            leg.alt1 = tpaAgl;
            leg.levelAtFrac = clamp(remClimb / possibleClimb, 0.05, 1);
            leg.vsiFpm = effClimbFpm;
          } else {
            leg.alt1 = curAlt + possibleClimb;
            leg.levelAtFrac = 1;
            leg.vsiFpm = effClimbFpm;
          }
        }
      } else if (
        leg.key === 'entry45' ||
        leg.key === 'turn_entry45_downwind1' ||
        leg.key === 'downwind1'
      ) {
        leg.alt1 = tpaAgl;
        leg.vsiFpm = 0;
      } else if (
        leg.key === 'downwind2' ||
        leg.key === 'turn_downwind2_base' ||
        leg.key === 'base' ||
        leg.key === 'turn_base_final'
      ) {
        // Smooth descent from Abeam the Numbers through Base and Turn-to-Final
        const desiredDrop = Math.abs(aircraft.descentFpm) * (leg.durationSec / 60);
        const floorAlt = (leg.key === 'base' || leg.key === 'turn_base_final')
          ? minFinalTurnAlt
          : Math.max(minFinalTurnAlt + 120, tpaAgl * 0.55);
        leg.alt1 = Math.max(floorAlt, curAlt - desiredDrop);
        leg.vsiFpm = Math.round((leg.alt1 - leg.alt0) / (leg.durationSec / 60));
      } else if (leg.key === 'final') {
        leg.alt1 = 0;
        leg.vsiFpm = Math.round((0 - leg.alt0) / (leg.durationSec / 60));
        leg.glideAngleDeg = Math.atan(leg.alt0 / (leg.distNm * FT_PER_NM)) * RAD2DEG;
      } else {
        leg.alt1 = curAlt;
        leg.vsiFpm = 0;
      }

      curAlt = leg.alt1;
    }

    // Accumulate cumulative start/end time & distance
    let cumTime = 0;
    let cumDistNm = 0;
    for (const leg of legs) {
      leg.tStart = cumTime;
      leg.tEnd = cumTime + leg.durationSec;
      leg.dStartNm = cumDistNm;
      leg.dEndNm = cumDistNm + leg.distNm;
      cumTime = leg.tEnd;
      cumDistNm = leg.dEndNm;
    }

    // ---------------------------------------------------------
    // STEP 5: Smooth Altitude & VSI Profile (Realistic Pitch Inertia)
    // ---------------------------------------------------------
    // Sample raw piecewise altitude at 0.5s intervals, then apply
    // two-pass moving average so climb-out, TPA level-off, descent
    // initiation, and landing flare transition smoothly over ~7-9s.
    const dtGrid = 0.5;
    const nGrid = Math.max(4, Math.ceil(cumTime / dtGrid) + 1);
    const rawAlts = new Float64Array(nGrid);

    const takeoffLeg = legs.find((l) => l.key === 'takeoff');
    const finalLegForSmooth = legs.find((l) => l.key === 'final');
    const tLiftoff = takeoffLeg ? takeoffLeg.tEnd : -1;
    const tTouchdown = finalLegForSmooth ? finalLegForSmooth.tEnd : cumTime;

    function evalRawAlt(tSec) {
      let lg = legs[legs.length - 1];
      for (let i = 0; i < legs.length; i++) {
        if (tSec <= legs[i].tEnd || i === legs.length - 1) {
          lg = legs[i];
          break;
        }
      }
      const f = lg.durationSec > 0 ? clamp((tSec - lg.tStart) / lg.durationSec, 0, 1) : 1;
      if (lg.levelAtFrac > 0 && lg.levelAtFrac < 1) {
        if (f <= lg.levelAtFrac) return lg.alt0 + (lg.alt1 - lg.alt0) * (f / lg.levelAtFrac);
        return lg.alt1;
      }
      return lg.alt0 + (lg.alt1 - lg.alt0) * f;
    }

    for (let k = 0; k < nGrid; k++) {
      rawAlts[k] = evalRawAlt(Math.min(cumTime, k * dtGrid));
    }

    function smoothPass(src, halfWin) {
      const dst = new Float64Array(src.length);
      for (let k = 0; k < src.length; k++) {
        const t = k * dtGrid;
        // Keep ground roll strictly at 0 ft AGL
        if (tLiftoff > 0 && t <= tLiftoff) {
          dst[k] = 0;
          continue;
        }
        if (t >= tTouchdown) {
          dst[k] = 0;
          continue;
        }
        let sum = 0;
        let cnt = 0;
        const lo = Math.max(0, k - halfWin);
        const hi = Math.min(src.length - 1, k + halfWin);
        for (let j = lo; j <= hi; j++) {
          sum += src[j];
          cnt++;
        }
        dst[k] = cnt > 0 ? sum / cnt : src[k];
      }
      return dst;
    }

    // Two passes with halfWin = 7 (3.5s) gives ~7-9s smooth pitch-rate transitions
    const smoothAlts = smoothPass(smoothPass(rawAlts, 7), 7);

    // Pin liftoff & touchdown cleanly to 0 ft and ease first/last 2.5s
    for (let k = 0; k < nGrid; k++) {
      const t = k * dtGrid;
      if (tLiftoff > 0 && t > tLiftoff && t < tLiftoff + 3.0) {
        const u = (t - tLiftoff) / 3.0;
        smoothAlts[k] *= u * u * (3 - 2 * u);
      }
      if (t < tTouchdown && t > tTouchdown - 3.0) {
        const u = (tTouchdown - t) / 3.0;
        smoothAlts[k] *= u * u * (3 - 2 * u);
      }
    }

    const smoothVsi = new Float64Array(nGrid);
    for (let k = 0; k < nGrid; k++) {
      const kPrev = Math.max(0, k - 1);
      const kNext = Math.min(nGrid - 1, k + 1);
      const dt = (kNext - kPrev) * dtGrid;
      smoothVsi[k] = dt > 0 ? ((smoothAlts[kNext] - smoothAlts[kPrev]) / dt) * 60 : 0;
    }

    // Overall pattern bounding dimensions
    const patternTopY = mode === 'circuit' ? yCrosswind : Math.max(yDer, yCrosswind);
    const patternLengthNm = patternTopY - yBase;
    const patternWidthNm = widthNm;

    return {
      params,
      legs,
      totalTimeSec: cumTime,
      totalDistNm: cumDistNm,
      totalDistSm: cumDistNm * SM_PER_NM,
      altProfile: {
        dtGrid,
        alts: smoothAlts,
        vsis: smoothVsi
      },
      geometry: {
        s,
        widthNm,
        halfRwyNm,
        yThr,
        yDer,
        yTdz,
        yCrosswind,
        yBase,
        patternTopY,
        patternLengthNm,
        patternLengthSm: patternLengthNm * SM_PER_NM,
        patternWidthNm,
        patternWidthSm: patternWidthNm * SM_PER_NM
      },
      wind: {
        wx,
        wy,
        speedKt: windSpeedKt,
        dirRelDeg: windDirRel,
        dirMagDeg: normDeg(rwyHdgDeg + windDirRel),
        headwindKt: rwyHeadwindKt,
        crosswindKt: rwyCrosswindKt
      }
    };
  }

  // Sample exact aircraft state at elapsed time `tSec` (including smooth curved turns!)
  function samplePattern(pattern, tSec) {
    const t = clamp(tSec, 0, pattern.totalTimeSec);
    const { legs, params, wind } = pattern;

    let leg = legs[legs.length - 1];
    for (let i = 0; i < legs.length; i++) {
      if (t <= legs[i].tEnd || i === legs.length - 1) {
        leg = legs[i];
        break;
      }
    }

    const legElapsed = t - leg.tStart;
    const legRemaining = Math.max(0, leg.tEnd - t);
    const frac = leg.durationSec > 0 ? clamp(legElapsed / leg.durationSec, 0, 1) : 1;

    // Smooth altitude & VSI interpolation from the filtered profile
    let altAgl;
    let instantVsi;
    if (pattern.altProfile) {
      const { dtGrid, alts, vsis } = pattern.altProfile;
      const idxF = clamp(t / dtGrid, 0, alts.length - 1);
      const i0 = Math.floor(idxF);
      const i1 = Math.min(alts.length - 1, i0 + 1);
      const w = idxF - i0;
      altAgl = alts[i0] + (alts[i1] - alts[i0]) * w;
      instantVsi = vsis[i0] + (vsis[i1] - vsis[i0]) * w;
    } else {
      altAgl = leg.alt0 + (leg.alt1 - leg.alt0) * frac;
      instantVsi = leg.vsiFpm;
    }

    const altMsl = params.fieldElevFt + altAgl;

    let x, y, trackDeg, hdgRelDeg, hdgMagDeg, wcaDeg, gsKt;

    if (leg.isTurn && leg.turn) {
      const tr = leg.turn;
      const ang = tr.startAngleMath + tr.sweepMath * frac;
      x = tr.cx + Math.cos(ang) * tr.radiusNm;
      y = tr.cy + Math.sin(ang) * tr.radiusNm;

      trackDeg = normDeg(tr.fromLeg.trackDeg + tr.deltaDeg * frac);
      const sol = solveWindLeg(trackDeg, leg.iasKt, altMsl, wind.wx, wind.wy, params.rwyNum * 10);
      hdgRelDeg = sol.hdgRelDeg;
      hdgMagDeg = sol.hdgMagDeg;
      wcaDeg = sol.wcaDeg;
      gsKt = Math.round(sol.gsKt);
    } else {
      x = leg.x0 + (leg.x1 - leg.x0) * frac;
      y = leg.y0 + (leg.y1 - leg.y0) * frac;
      trackDeg = leg.trackDeg;
      hdgRelDeg = leg.hdgRelDeg;
      hdgMagDeg = leg.hdgMagDeg;
      wcaDeg = leg.wcaDeg;
      gsKt = leg.gsKt;
    }

    const distFromCenterNm = Math.hypot(x, y);
    const distFromCenterSm = distFromCenterNm * SM_PER_NM;
    const offsetNm = Math.abs(x);
    const offsetSm = offsetNm * SM_PER_NM;
    const cumDistNm = leg.dStartNm + leg.distNm * frac;

    return {
      t,
      leg,
      legIndex: legs.indexOf(leg),
      legElapsed,
      legRemaining,
      frac,
      x,
      y,
      altAgl,
      altMsl,
      vsiFpm: instantVsi,
      iasKt: leg.iasKt,
      gsKt,
      hdgRelDeg,
      hdgMagDeg,
      wcaDeg,
      trackDeg,
      distFromCenterNm,
      distFromCenterSm,
      offsetNm,
      offsetSm,
      cumDistNm,
      cumDistSm: cumDistNm * SM_PER_NM
    };
  }

  window.PatternPhysics = {
    FT_PER_NM,
    SM_PER_NM,
    LEG_COLORS,
    normDeg,
    formatHdg,
    computePattern,
    samplePattern
  };
})();
