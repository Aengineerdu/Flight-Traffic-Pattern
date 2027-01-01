// Traffic Pattern Wind-Triangle & Kinematics Engine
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
    rollout:   '#94a3b8'
  };

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function normDeg(d) {
    let r = d % 360;
    if (r < 0) r += 360;
    return r;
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
      windSpeedKt   // kt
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

    const legs = [];

    // Helper to push a straight leg
    function addLeg(cfg) {
      const dx = cfg.x1 - cfg.x0;
      const dy = cfg.y1 - cfg.y0;
      const distNm = Math.hypot(dx, dy);
      const trackDeg = normDeg(Math.atan2(dx, dy) * RAD2DEG);
      const avgAltMsl = fieldElevFt + (cfg.alt0 + cfg.alt1) * 0.5;

      let windSol;
      let durationSec;
      if (cfg.isGroundRoll) {
        const avgGs = Math.max(18, cfg.avgGroundSpeedKt);
        durationSec = (distNm / avgGs) * 3600;
        windSol = {
          iasKt: cfg.iasKt,
          tasKt: cfg.iasKt,
          gsKt: avgGs,
          wAlong: -rwyHeadwindKt,
          wCrossRight: rwyCrosswindKt,
          wcaDeg: 0,
          trackDeg,
          hdgRelDeg: trackDeg,
          hdgMagDeg: normDeg(rwyHdgDeg + trackDeg)
        };
      } else {
        windSol = solveWindLeg(trackDeg, cfg.iasKt, avgAltMsl, wx, wy, rwyHdgDeg);
        durationSec = (distNm / windSol.gsKt) * 3600;
      }

      const vsiFpm = cfg.vsiFpm !== undefined
        ? cfg.vsiFpm
        : (durationSec > 0 ? ((cfg.alt1 - cfg.alt0) / (durationSec / 60)) : 0);

      const acCfg = aircraft.config[cfg.key] || { power: '—', flaps: '—', note: '' };

      legs.push({
        key: cfg.key,
        name: cfg.name,
        shortName: cfg.shortName,
        color: LEG_COLORS[cfg.key] || '#38bdf8',
        x0: cfg.x0, y0: cfg.y0,
        x1: cfg.x1, y1: cfg.y1,
        alt0: cfg.alt0,
        alt1: cfg.alt1,
        levelAtFrac: cfg.levelAtFrac !== undefined ? cfg.levelAtFrac : 1,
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
        vsiFpm: Math.round(vsiFpm),
        glideAngleDeg: cfg.glideAngleDeg || null,
        power: acCfg.power,
        flaps: acCfg.flaps,
        note: acCfg.note
      });
    }

    // 1. Takeoff & Departure (if Full Circuit)
    let yCrosswind = yDer + 0.35;
    if (mode === 'circuit') {
      // Takeoff roll shortened by headwind, lengthened by tailwind
      const windRatio = clamp(rwyHeadwindKt / aircraft.vrKias, -0.35, 0.5);
      const rollFactor = Math.pow(1 - windRatio, 1.85);
      const rollNm = clamp((aircraft.takeoffRollFt * rollFactor) / FT_PER_NM, 0.08, Math.max(0.12, halfRwyNm * 1.55));
      const yVr = Math.min(yDer - 0.04, yThr + rollNm);

      const avgToGs = Math.max(20, (aircraft.vrKias - rwyHeadwindKt) * 0.55);
      addLeg({
        key: 'takeoff',
        name: 'Takeoff Roll',
        shortName: 'Takeoff',
        x0: 0, y0: yThr,
        x1: 0, y1: yVr,
        alt0: 0, alt1: 0,
        iasKt: aircraft.vrKias,
        avgGroundSpeedKt: avgToGs,
        isGroundRoll: true,
        vsiFpm: 0
      });

      // Upwind: climb to TPA - 300 ft (and at least 0.18 NM past departure end)
      const targetUpwindAlt = Math.max(300, tpaAgl - 300);
      const upwindWind = solveWindLeg(0, aircraft.vyKias, fieldElevFt + targetUpwindAlt * 0.5, wx, wy, rwyHdgDeg);
      const climbTimeSec = (targetUpwindAlt / effClimbFpm) * 60;
      const climbDistNm = upwindWind.gsKt * (climbTimeSec / 3600);

      yCrosswind = Math.max(yDer + 0.18, yVr + climbDistNm);
      const actualUpwindDist = yCrosswind - yVr;
      const actualUpwindTimeSec = (actualUpwindDist / upwindWind.gsKt) * 3600;
      const altAtCrossTurn = Math.min(tpaAgl, (actualUpwindTimeSec / 60) * effClimbFpm);

      addLeg({
        key: 'upwind',
        name: 'Upwind (Departure)',
        shortName: 'Upwind',
        x0: 0, y0: yVr,
        x1: 0, y1: yCrosswind,
        alt0: 0, alt1: altAtCrossTurn,
        iasKt: aircraft.vyKias,
        vsiFpm: effClimbFpm
      });

      // Crosswind: finish climbing to TPA, then level off
      const remClimbFt = Math.max(0, tpaAgl - altAtCrossTurn);
      const cwTrack = s < 0 ? 270 : 90;
      const cwWind = solveWindLeg(cwTrack, (aircraft.vyKias + aircraft.downwindKias) * 0.5, fieldElevFt + tpaAgl - remClimbFt * 0.5, wx, wy, rwyHdgDeg);
      const cwDurSec = (widthNm / cwWind.gsKt) * 3600;
      const cwClimbSec = remClimbFt > 0 ? (remClimbFt / effClimbFpm) * 60 : 0;
      const levelAtFrac = remClimbFt > 0 ? clamp(cwClimbSec / Math.max(1, cwDurSec), 0.05, 1) : 0;

      addLeg({
        key: 'crosswind',
        name: 'Crosswind',
        shortName: 'Crosswind',
        x0: 0, y0: yCrosswind,
        x1: s * widthNm, y1: yCrosswind,
        alt0: altAtCrossTurn, alt1: tpaAgl,
        levelAtFrac,
        iasKt: Math.round((aircraft.vyKias + aircraft.downwindKias) * 0.5),
        vsiFpm: remClimbFt > 0 ? effClimbFpm : 0
      });
    } else {
      // 45° Downwind Entry: approach midfield (s * widthNm, 0) from outside at 45°
      const entryDistNm = Math.max(1.0, widthNm * 1.25);
      const d = entryDistNm * Math.SQRT1_2;
      const xStart = s * (widthNm + d);
      const yStart = d;
      yCrosswind = 0;

      addLeg({
        key: 'entry45',
        name: '45° Downwind Entry',
        shortName: '45° Entry',
        x0: xStart, y0: yStart,
        x1: s * widthNm, y1: 0,
        alt0: tpaAgl, alt1: tpaAgl,
        iasKt: aircraft.entryKias,
        vsiFpm: 0
      });
    }

    // Downwind Part 1: From Crosswind/Midfield to Abeam the Numbers (yThr)
    addLeg({
      key: 'downwind1',
      name: mode === 'circuit' ? 'Downwind (to Abeam)' : 'Downwind (Midfield → Abeam)',
      shortName: 'Downwind',
      x0: s * widthNm, y0: yCrosswind,
      x1: s * widthNm, y1: yThr,
      alt0: tpaAgl, alt1: tpaAgl,
      iasKt: aircraft.downwindKias,
      vsiFpm: 0
    });

    // Downwind Part 2: Abeam the Numbers to 45° Base Turn (yBase = yThr - widthNm)
    const yBase = yThr - widthNm;
    const dw2Wind = solveWindLeg(180, aircraft.abeamKias, fieldElevFt + tpaAgl * 0.85, wx, wy, rwyHdgDeg);
    const dw2DurSec = (widthNm / dw2Wind.gsKt) * 3600;
    const dw2AltDrop = Math.min(tpaAgl * 0.42, Math.abs(aircraft.descentFpm) * (dw2DurSec / 60));
    const altAtBaseTurn = Math.max(Math.round(tpaAgl * 0.55), tpaAgl - dw2AltDrop);

    addLeg({
      key: 'downwind2',
      name: 'Downwind (Abeam → Base)',
      shortName: 'Abeam→Base',
      x0: s * widthNm, y0: yThr,
      x1: s * widthNm, y1: yBase,
      alt0: tpaAgl, alt1: altAtBaseTurn,
      iasKt: aircraft.abeamKias
    });

    // Base Leg: (s * widthNm, yBase) -> (0, yBase)
    const baseTrack = s < 0 ? 90 : 270;
    const baseWind = solveWindLeg(baseTrack, aircraft.baseKias, fieldElevFt + altAtBaseTurn * 0.7, wx, wy, rwyHdgDeg);
    const baseDurSec = (widthNm / baseWind.gsKt) * 3600;
    const finalDistNm = yTdz - yBase;

    // Ensure final turn altitude stays near a flyable glidepath (at least 2.6° above TDZ)
    const minFinalAlt = Math.max(220, finalDistNm * FT_PER_NM * Math.tan(2.6 * DEG2RAD));
    const desiredBaseDrop = Math.abs(aircraft.descentFpm) * (baseDurSec / 60);
    const altAtFinalTurn = Math.max(minFinalAlt, altAtBaseTurn - desiredBaseDrop);

    addLeg({
      key: 'base',
      name: 'Base Leg',
      shortName: 'Base',
      x0: s * widthNm, y0: yBase,
      x1: 0, y1: yBase,
      alt0: altAtBaseTurn, alt1: altAtFinalTurn,
      iasKt: aircraft.baseKias
    });

    // Final Approach: (0, yBase) -> (0, yTdz)
    const glideAngleDeg = Math.atan(altAtFinalTurn / (finalDistNm * FT_PER_NM)) * RAD2DEG;
    addLeg({
      key: 'final',
      name: 'Final Approach',
      shortName: 'Final',
      x0: 0, y0: yBase,
      x1: 0, y1: yTdz,
      alt0: altAtFinalTurn, alt1: 0,
      iasKt: aircraft.finalKias,
      glideAngleDeg
    });

    // Touchdown & Rollout
    const rolloutDistNm = Math.min(0.18, Math.max(0.08, yDer - yTdz - 0.04));
    const avgRolloutGs = Math.max(18, (aircraft.finalKias - rwyHeadwindKt) * 0.45);
    addLeg({
      key: 'rollout',
      name: 'Touchdown & Rollout',
      shortName: 'Rollout',
      x0: 0, y0: yTdz,
      x1: 0, y1: yTdz + rolloutDistNm,
      alt0: 0, alt1: 0,
      iasKt: Math.round(aircraft.finalKias * 0.5),
      avgGroundSpeedKt: avgRolloutGs,
      isGroundRoll: true,
      vsiFpm: 0
    });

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

    return {
      params,
      legs,
      totalTimeSec: cumTime,
      totalDistNm: cumDistNm,
      totalDistSm: cumDistNm * SM_PER_NM,
      geometry: {
        s,
        widthNm,
        halfRwyNm,
        yThr,
        yDer,
        yTdz,
        yCrosswind,
        yBase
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

  // Sample exact aircraft state at elapsed time `tSec`
  function samplePattern(pattern, tSec) {
    const t = clamp(tSec, 0, pattern.totalTimeSec);
    const { legs, params } = pattern;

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

    const x = leg.x0 + (leg.x1 - leg.x0) * frac;
    const y = leg.y0 + (leg.y1 - leg.y0) * frac;

    // Altitude interpolation (handles crosswind level-off cleanly)
    let altAgl;
    let instantVsi = leg.vsiFpm;
    if (leg.levelAtFrac > 0 && leg.levelAtFrac < 1) {
      if (frac <= leg.levelAtFrac) {
        altAgl = leg.alt0 + (leg.alt1 - leg.alt0) * (frac / leg.levelAtFrac);
      } else {
        altAgl = leg.alt1;
        instantVsi = 0;
      }
    } else {
      altAgl = leg.alt0 + (leg.alt1 - leg.alt0) * frac;
    }

    const altMsl = params.fieldElevFt + altAgl;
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
      gsKt: leg.gsKt,
      hdgRelDeg: leg.hdgRelDeg,
      hdgMagDeg: leg.hdgMagDeg,
      wcaDeg: leg.wcaDeg,
      trackDeg: leg.trackDeg,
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
