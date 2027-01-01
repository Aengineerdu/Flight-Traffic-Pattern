// Authentic MSFS / POH Traffic Pattern Profiles
window.AIRCRAFT_PROFILES = [
  {
    id: 'c172',
    name: 'Cessna 172 Skyhawk (G1000)',
    shortName: 'C172',
    defaultWidthNm: 0.75,
    takeoffRollFt: 960,
    vrKias: 55,
    vyKias: 74,
    climbRateFpm: 700,
    entryKias: 90,
    downwindKias: 90,
    abeamKias: 80,
    baseKias: 75,
    finalKias: 65,
    descentFpm: -500,
    config: {
      takeoff:   { power: 'Full (2300+ RPM)', flaps: '0°',  note: 'Track runway centerline. Rotate smoothly at 55 KIAS.' },
      upwind:    { power: 'Full Throttle',    flaps: '0°',  note: 'Pitch for 74 KIAS (Vy). Turn crosswind within 300 ft of TPA and past departure end.' },
      crosswind: { power: 'Full → 2100 RPM',  flaps: '0°',  note: 'Finish climb to TPA, level off, and accelerate to 90 KIAS while watching for wind drift.' },
      entry45:   { power: '2100 RPM',         flaps: '0°',  note: 'Maintain TPA and 90 KIAS on a 45° intercept toward midfield downwind. Scan for pattern traffic.' },
      downwind1: { power: '2100 RPM',         flaps: '0°',  note: 'Hold TPA and 90 KIAS parallel to runway. Crab into crosswind to keep constant lateral distance.' },
      downwind2: { power: '1500 RPM',         flaps: '10°', note: 'ABEAM THE NUMBERS: Reduce power to 1500 RPM, Flaps 10°, slow to 80 KIAS, descend -500 fpm. Turn base when threshold is 45° behind your shoulder.' },
      base:      { power: '1500 RPM',         flaps: '20°', note: 'Add Flaps 20°, trim for 75 KIAS, maintain -500 fpm. Judge wind so you do not overshoot final.' },
      final:     { power: 'Adjust (~1400 RPM)', flaps: '30°', note: 'Align with centerline, Flaps 30°, pitch for 65 KIAS. Control glideslope with power, airspeed with pitch.' },
      rollout:   { power: 'Idle',             flaps: '30°', note: 'Flare over aiming point, touch down on main wheels, hold centerline during rollout.' }
    }
  },
  {
    id: 'g36',
    name: 'Beechcraft Bonanza G36',
    shortName: 'G36',
    defaultWidthNm: 1.0,
    takeoffRollFt: 1200,
    vrKias: 70,
    vyKias: 100,
    climbRateFpm: 1050,
    entryKias: 115,
    downwindKias: 115,
    abeamKias: 100,
    baseKias: 90,
    finalKias: 80,
    descentFpm: -550,
    config: {
      takeoff:   { power: 'Full / 2700 RPM',  flaps: '0°',        note: 'Track centerline, rotate at 70 KIAS, positive rate → Gear Up.' },
      upwind:    { power: 'Full / 2700 RPM',  flaps: '0°',        note: 'Climb at 100 KIAS (Vy). Turn crosswind within 300 ft of TPA and past departure end.' },
      crosswind: { power: '25" → 20" MP',     flaps: '0°',        note: 'Level at TPA, reduce to 20" MP / 2500 RPM, stabilize at 115 KIAS.' },
      entry45:   { power: '20" MP / 2500 RPM',flaps: '0°',        note: 'Hold TPA and 115 KIAS on 45° entry to midfield downwind. Complete GUMPS check.' },
      downwind1: { power: '20" MP / 2500 RPM',flaps: '0°',        note: 'Fly parallel to runway at 115 KIAS and TPA. Prepare for gear extension abeam numbers.' },
      downwind2: { power: '15" MP',           flaps: 'App (12°)', note: 'ABEAM THE NUMBERS: Gear Down (3 green!), Flaps Approach (12°), 15" MP, slow to 100 KIAS, descend -550 fpm.' },
      base:      { power: '14" MP',           flaps: 'App (12°)', note: 'Slow to 90 KIAS, maintain -550 fpm. Verify gear down and locked before turning final.' },
      final:     { power: '12–14" MP',        flaps: 'Full (30°)',note: 'Full Flaps (30°), pitch for 80 KIAS on 3° glidepath. Smooth power adjustments.' },
      rollout:   { power: 'Idle',             flaps: 'Full (30°)',note: 'Smooth roundout, touch down on mains, maintain directional control.' }
    }
  },
  {
    id: 'sr22',
    name: 'Cirrus SR22 GTS',
    shortName: 'SR22',
    defaultWidthNm: 1.0,
    takeoffRollFt: 1100,
    vrKias: 73,
    vyKias: 101,
    climbRateFpm: 1200,
    entryKias: 110,
    downwindKias: 110,
    abeamKias: 95,
    baseKias: 88,
    finalKias: 80,
    descentFpm: -550,
    config: {
      takeoff:   { power: 'Full (100%)',      flaps: '50%',       note: 'Rotate at 73 KIAS. Retract flaps to 0% above 85 KIAS and 400 ft AGL.' },
      upwind:    { power: 'Full (100%)',      flaps: '0%',        note: 'Climb at 101 KIAS (Vy). Turn crosswind within 300 ft of TPA and past departure end.' },
      crosswind: { power: '100% → 45%',       flaps: '0%',        note: 'Level at TPA, reduce power to ~45% to hold 110 KIAS.' },
      entry45:   { power: '45% Power',        flaps: '0%',        note: 'Intercept midfield downwind at 45°, maintaining TPA and 110 KIAS.' },
      downwind1: { power: '45% Power',        flaps: '0%',        note: 'Hold TPA and 110 KIAS parallel to runway. Prepare for Flaps 50% (<119 KIAS).' },
      downwind2: { power: '30% Power',        flaps: '50%',       note: 'ABEAM THE NUMBERS: Power 30%, Flaps 50%, slow to 95 KIAS, start -550 fpm descent. Turn base at 45° sightline.' },
      base:      { power: '25% Power',        flaps: '50%',       note: 'Trim for 88 KIAS, hold -550 fpm. Watch groundspeed closely in a tailwind.' },
      final:     { power: '20% Power',        flaps: '100%',      note: 'Flaps 100% (<104 KIAS), fly 80 KIAS down 3° glidepath. Cross threshold ~75 KIAS.' },
      rollout:   { power: 'Idle',             flaps: '100%',      note: 'Avoid floating—smooth flare, hold nose slightly up on touchdown.' }
    }
  }
];
