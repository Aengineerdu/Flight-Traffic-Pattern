// Main Application Controller for MSFS Traffic Pattern & Timing Simulator
(function () {
  const { SM_PER_NM, formatHdg, computePattern, samplePattern } = window.PatternPhysics;
  const { renderPlanView, renderVerticalView, renderWindDial } = window.PatternRenderers;
  const AIRCRAFT = window.AIRCRAFT_PROFILES;

  const state = {
    aircraftId: AIRCRAFT[0].id,
    mode: 'circuit',        // 'circuit' | 'entry45'
    side: 'left',           // 'left' | 'right'
    tpaAgl: 1000,
    fieldElevFt: 500,
    widthNm: AIRCRAFT[0].defaultWidthNm,
    rwyLenFt: 4000,
    rwyNum: 36,
    bankAngleDeg: 25,
    windDirRel: 0,
    windSpeedKt: 0,
    verticalAxis: 'distance', // 'distance' | 'time'
    showRings: true,
    showCues: true,
    showCrab: true,
    showLegBadges: true,
    showCumTime: true,
    playing: false,
    speedMult: 1,
    currentTimeSec: 0,
    lastFrameTs: null
  };

  let pattern = null;

  // DOM References
  const el = {
    aircraftSelect: document.getElementById('aircraftSelect'),
    windDial: document.getElementById('windDial'),
    windSummaryBadge: document.getElementById('windSummaryBadge'),
    windRelReadout: document.getElementById('windRelReadout'),
    windMagReadout: document.getElementById('windMagReadout'),
    windHeadReadout: document.getElementById('windHeadReadout'),
    windCrossReadout: document.getElementById('windCrossReadout'),
    windDirSlider: document.getElementById('windDirSlider'),
    windDirVal: document.getElementById('windDirVal'),
    windSpeedSlider: document.getElementById('windSpeedSlider'),
    windSpeedVal: document.getElementById('windSpeedVal'),
    tpaSlider: document.getElementById('tpaSlider'),
    tpaVal: document.getElementById('tpaVal'),
    fieldElevSlider: document.getElementById('fieldElevSlider'),
    fieldElevVal: document.getElementById('fieldElevVal'),
    widthSlider: document.getElementById('widthSlider'),
    widthVal: document.getElementById('widthVal'),
    rwyLenSlider: document.getElementById('rwyLenSlider'),
    rwyLenVal: document.getElementById('rwyLenVal'),
    rwyNumSlider: document.getElementById('rwyNumSlider'),
    rwyNumVal: document.getElementById('rwyNumVal'),
    bankAngleSlider: document.getElementById('bankAngleSlider'),
    bankAngleVal: document.getElementById('bankAngleVal'),
    toggleRings: document.getElementById('toggleRings'),
    toggleCues: document.getElementById('toggleCues'),
    toggleCrab: document.getElementById('toggleCrab'),
    toggleLegBadges: document.getElementById('toggleLegBadges'),
    toggleCumTime: document.getElementById('toggleCumTime'),
    playPauseBtn: document.getElementById('playPauseBtn'),
    resetBtn: document.getElementById('resetBtn'),
    timeScrubber: document.getElementById('timeScrubber'),
    elapsedLabel: document.getElementById('elapsedLabel'),
    totalTimeLabel: document.getElementById('totalTimeLabel'),
    currentLegTimerBadge: document.getElementById('currentLegTimerBadge'),
    calloutBanner: document.getElementById('calloutBanner'),
    calloutDot: document.getElementById('calloutDot'),
    calloutLegName: document.getElementById('calloutLegName'),
    calloutCountdown: document.getElementById('calloutCountdown'),
    calloutInstruction: document.getElementById('calloutInstruction'),
    cfgPower: document.getElementById('cfgPower'),
    cfgFlaps: document.getElementById('cfgFlaps'),
    cfgIas: document.getElementById('cfgIas'),
    cfgVsi: document.getElementById('cfgVsi'),
    teleSpeed: document.getElementById('teleSpeed'),
    teleAlt: document.getElementById('teleAlt'),
    teleVsi: document.getElementById('teleVsi'),
    teleHdg: document.getElementById('teleHdg'),
    teleDistCenter: document.getElementById('teleDistCenter'),
    teleOffset: document.getElementById('teleOffset'),
    planCanvas: document.getElementById('planCanvas'),
    verticalCanvas: document.getElementById('verticalCanvas'),
    legTableBody: document.getElementById('legTableBody')
  };

  function getAircraft() {
    return AIRCRAFT.find((a) => a.id === state.aircraftId) || AIRCRAFT[0];
  }

  function formatMinSec(sec) {
    const s = Math.max(0, Math.round(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m}:${String(r).padStart(2, '0')}`;
  }

  function formatSigned(val, suffix = '') {
    const r = Math.round(val);
    if (r === 0) return `0${suffix}`;
    return `${r > 0 ? '+' : ''}${r}${suffix}`;
  }

  function formatCrab(wcaDeg) {
    const r = Math.round(wcaDeg);
    if (r === 0) return '0°';
    return r > 0 ? `${r}° R` : `${Math.abs(r)}° L`;
  }

  function populateAircraftSelect() {
    el.aircraftSelect.innerHTML = '';
    for (const ac of AIRCRAFT) {
      const opt = document.createElement('option');
      opt.value = ac.id;
      opt.textContent = ac.name;
      el.aircraftSelect.appendChild(opt);
    }
    el.aircraftSelect.value = state.aircraftId;
  }

  function syncControlLabels() {
    el.windDirSlider.value = state.windDirRel;
    el.windDirVal.textContent = `${state.windDirRel}°`;
    el.windSpeedSlider.value = state.windSpeedKt;
    el.windSpeedVal.textContent = `${state.windSpeedKt} kt`;

    el.tpaSlider.value = state.tpaAgl;
    el.tpaVal.textContent = `${state.tpaAgl.toLocaleString()} ft`;
    el.fieldElevVal.textContent = `${state.fieldElevFt.toLocaleString()} ft`;
    el.widthSlider.value = state.widthNm.toFixed(2);
    el.widthVal.textContent = `${state.widthNm.toFixed(2)} NM (${(state.widthNm * SM_PER_NM).toFixed(2)} SM)`;
    el.rwyLenSlider.value = state.rwyLenFt;
    el.rwyLenVal.textContent = `${state.rwyLenFt.toLocaleString()} ft`;
    el.rwyNumVal.textContent = `RWY ${String(state.rwyNum).padStart(2, '0')} (${formatHdg(state.rwyNum * 10)})`;
    el.bankAngleVal.textContent = `${state.bankAngleDeg}°`;
  }

  function recompute(preserveFraction = true) {
    const prevFrac = pattern && pattern.totalTimeSec > 0
      ? state.currentTimeSec / pattern.totalTimeSec
      : 0;

    pattern = computePattern({
      aircraft: getAircraft(),
      mode: state.mode,
      side: state.side,
      tpaAgl: state.tpaAgl,
      fieldElevFt: state.fieldElevFt,
      widthNm: state.widthNm,
      rwyLenFt: state.rwyLenFt,
      rwyNum: state.rwyNum,
      bankAngleDeg: state.bankAngleDeg,
      windDirRel: state.windDirRel,
      windSpeedKt: state.windSpeedKt
    });

    if (preserveFraction) {
      state.currentTimeSec = prevFrac * pattern.totalTimeSec;
    } else {
      state.currentTimeSec = 0;
    }

    el.timeScrubber.max = pattern.totalTimeSec.toFixed(1);
    el.totalTimeLabel.textContent = formatMinSec(pattern.totalTimeSec);

    updateWindReadouts();
    buildLegTable();
    renderFrame();
  }

  function updateWindReadouts() {
    const { wind } = pattern;
    if (wind.speedKt === 0) {
      el.windSummaryBadge.textContent = 'Calm';
    } else if (Math.abs(wind.crosswindKt) < 2) {
      el.windSummaryBadge.textContent = wind.headwindKt >= 0 ? `Headwind ${wind.speedKt} kt` : `Tailwind ${wind.speedKt} kt`;
    } else {
      const sideTxt = wind.crosswindKt > 0 ? 'Right' : 'Left';
      el.windSummaryBadge.textContent = `${sideTxt} X-Wind`;
    }

    el.windRelReadout.textContent = `${formatHdg(wind.dirRelDeg)} rel`;
    el.windMagReadout.textContent = `${formatHdg(wind.dirMagDeg)} / ${wind.speedKt} kt`;

    const hw = Math.round(wind.headwindKt);
    el.windHeadReadout.textContent = hw === 0
      ? '0 kt'
      : (hw > 0 ? `${hw} kt Head` : `${Math.abs(hw)} kt Tail`);

    const cw = Math.round(wind.crosswindKt);
    el.windCrossReadout.textContent = cw === 0
      ? '0 kt'
      : (cw > 0 ? `${cw} kt from R` : `${Math.abs(cw)} kt from L`);
  }

  function buildLegTable() {
    el.legTableBody.innerHTML = '';
    pattern.legs.forEach((leg, idx) => {
      const tr = document.createElement('tr');
      tr.dataset.legIndex = idx;
      if (leg.isTurn) tr.classList.add('turn-row');
      const glideNote = leg.glideAngleDeg ? ` (${leg.glideAngleDeg.toFixed(1)}°)` : '';
      tr.innerHTML = `
        <td>
          <div class="leg-name-cell">
            <span class="leg-swatch" style="background:${leg.color}"></span>
            <span>${leg.name}${glideNote}</span>
          </div>
        </td>
        <td class="dur-strong">${Math.round(leg.durationSec)} s</td>
        <td>${formatMinSec(leg.tEnd)} (${Math.round(leg.tEnd)}s)</td>
        <td>${leg.distNm.toFixed(2)} NM / ${leg.distSm.toFixed(2)} SM</td>
        <td>${leg.iasKt} kt</td>
        <td>${leg.gsKt} kt</td>
        <td>${formatHdg(leg.hdgMagDeg)} (${formatCrab(leg.wcaDeg)})</td>
        <td>${formatSigned(leg.vsiFpm, ' fpm')}</td>
        <td>${Math.round(leg.alt0)} → ${Math.round(leg.alt1)} ft</td>
        <td>${leg.power} • Flaps ${leg.flaps}</td>
      `;
      tr.addEventListener('click', () => {
        state.currentTimeSec = leg.tStart + 0.05;
        renderFrame();
      });
      el.legTableBody.appendChild(tr);
    });
  }

  function renderFrame() {
    if (!pattern) return;
    const sample = samplePattern(pattern, state.currentTimeSec);
    const { leg } = sample;

    // Scrubber & timer labels
    el.timeScrubber.value = sample.t.toFixed(1);
    el.elapsedLabel.textContent = formatMinSec(sample.t);
    el.currentLegTimerBadge.textContent =
      `${leg.shortName}: ${Math.round(sample.legElapsed)}s / ${Math.round(leg.durationSec)}s`;

    // Callout Banner
    el.calloutBanner.style.borderLeftColor = leg.color;
    el.calloutDot.style.background = leg.color;
    el.calloutLegName.textContent = leg.name;
    el.calloutCountdown.textContent = `${Math.ceil(sample.legRemaining)}s remaining on leg`;
    el.calloutInstruction.textContent = leg.note;
    el.cfgPower.textContent = leg.power;
    el.cfgFlaps.textContent = leg.flaps;
    el.cfgIas.textContent = `${leg.iasKt} kt`;
    el.cfgVsi.textContent = formatSigned(sample.vsiFpm, ' fpm');

    // Live Telemetry Strip
    el.teleSpeed.textContent = `${sample.iasKt} / ${sample.gsKt} kt`;
    el.teleAlt.textContent = `${Math.round(sample.altAgl).toLocaleString()} / ${Math.round(sample.altMsl).toLocaleString()} ft`;
    el.teleVsi.textContent = formatSigned(sample.vsiFpm, ' fpm');
    el.teleHdg.textContent = `${formatHdg(sample.hdgMagDeg)} (${formatCrab(sample.wcaDeg)})`;
    el.teleDistCenter.textContent = `${sample.distFromCenterNm.toFixed(2)} NM / ${sample.distFromCenterSm.toFixed(2)} SM`;
    el.teleOffset.textContent = `${sample.offsetNm.toFixed(2)} NM / ${sample.offsetSm.toFixed(2)} SM`;

    // Highlight active row in table
    const rows = el.legTableBody.querySelectorAll('tr');
    rows.forEach((r, idx) => {
      r.classList.toggle('active-leg', idx === sample.legIndex);
    });

    // Render all 3 canvases
    renderWindDial(el.windDial, state.windDirRel, state.windSpeedKt, state.rwyNum);
    renderPlanView(el.planCanvas, pattern, sample, {
      showRings: state.showRings,
      showCues: state.showCues,
      showCrab: state.showCrab,
      showLegBadges: state.showLegBadges,
      showCumTime: state.showCumTime
    });
    renderVerticalView(el.verticalCanvas, pattern, sample, state.verticalAxis, state.showCumTime);
  }

  function tick(ts) {
    if (state.playing) {
      if (state.lastFrameTs !== null) {
        const dtSec = Math.min(0.1, (ts - state.lastFrameTs) / 1000);
        state.currentTimeSec += dtSec * state.speedMult;
        if (state.currentTimeSec >= pattern.totalTimeSec) {
          state.currentTimeSec = pattern.totalTimeSec;
          state.playing = false;
          el.playPauseBtn.textContent = '▶ Replay';
        }
        renderFrame();
      }
      state.lastFrameTs = ts;
      requestAnimationFrame(tick);
    } else {
      state.lastFrameTs = null;
    }
  }

  function setPlaying(shouldPlay) {
    if (shouldPlay && state.currentTimeSec >= pattern.totalTimeSec - 0.1) {
      state.currentTimeSec = 0;
    }
    state.playing = shouldPlay;
    el.playPauseBtn.textContent = state.playing ? '⏸ Pause' : '▶ Play';
    if (state.playing) {
      state.lastFrameTs = null;
      requestAnimationFrame(tick);
    }
  }

  // Interactive Wind Compass Dial Pointer Handler
  function setupWindDialInteraction() {
    let dragging = false;
    function updateFromPointer(evt) {
      const rect = el.windDial.getBoundingClientRect();
      const cx = rect.width * 0.5;
      const cy = rect.height * 0.5;
      const dx = evt.clientX - rect.left - cx;
      const dy = evt.clientY - rect.top - cy;
      let deg = (Math.atan2(dx, -dy) * 180) / Math.PI;
      if (deg < 0) deg += 360;
      state.windDirRel = (Math.round(deg / 5) * 5) % 360;
      if (state.windSpeedKt === 0) {
        state.windSpeedKt = 10;
      }
      syncControlLabels();
      recompute(true);
    }

    el.windDial.addEventListener('pointerdown', (e) => {
      dragging = true;
      el.windDial.setPointerCapture(e.pointerId);
      updateFromPointer(e);
    });
    el.windDial.addEventListener('pointermove', (e) => {
      if (dragging) updateFromPointer(e);
    });
    el.windDial.addEventListener('pointerup', () => { dragging = false; });
    el.windDial.addEventListener('pointercancel', () => { dragging = false; });
  }

  function bindEvents() {
    el.aircraftSelect.addEventListener('change', (e) => {
      state.aircraftId = e.target.value;
      const ac = getAircraft();
      state.widthNm = ac.defaultWidthNm;
      if (ac.defaultTpaAgl) state.tpaAgl = ac.defaultTpaAgl;
      if (ac.defaultRwyLenFt) state.rwyLenFt = ac.defaultRwyLenFt;
      syncControlLabels();
      recompute(true);
    });

    // Pattern mode buttons
    document.querySelectorAll('[data-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-mode]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.mode = btn.dataset.mode;
        recompute(false);
      });
    });

    // Traffic side buttons
    document.querySelectorAll('[data-side]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-side]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.side = btn.dataset.side;
        recompute(true);
      });
    });

    // Vertical axis toggle
    document.querySelectorAll('[data-vaxis]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-vaxis]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.verticalAxis = btn.dataset.vaxis;
        renderFrame();
      });
    });

    // Wind controls
    el.windDirSlider.addEventListener('input', (e) => {
      state.windDirRel = Number(e.target.value);
      syncControlLabels();
      recompute(true);
    });
    el.windSpeedSlider.addEventListener('input', (e) => {
      state.windSpeedKt = Number(e.target.value);
      syncControlLabels();
      recompute(true);
    });

    document.querySelectorAll('.preset-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.windDirRel = Number(btn.dataset.wdir);
        state.windSpeedKt = Number(btn.dataset.wspd);
        syncControlLabels();
        recompute(true);
      });
    });

    // Geometry sliders
    el.tpaSlider.addEventListener('input', (e) => {
      state.tpaAgl = Number(e.target.value);
      syncControlLabels();
      recompute(true);
    });
    el.fieldElevSlider.addEventListener('input', (e) => {
      state.fieldElevFt = Number(e.target.value);
      syncControlLabels();
      recompute(true);
    });
    el.widthSlider.addEventListener('input', (e) => {
      state.widthNm = Number(e.target.value);
      syncControlLabels();
      recompute(true);
    });
    el.rwyLenSlider.addEventListener('input', (e) => {
      state.rwyLenFt = Number(e.target.value);
      syncControlLabels();
      recompute(true);
    });
    el.rwyNumSlider.addEventListener('input', (e) => {
      state.rwyNum = Number(e.target.value);
      syncControlLabels();
      recompute(true);
    });
    el.bankAngleSlider.addEventListener('input', (e) => {
      state.bankAngleDeg = Number(e.target.value);
      syncControlLabels();
      recompute(true);
    });

    // Checkboxes
    el.toggleRings.addEventListener('change', (e) => { state.showRings = e.target.checked; renderFrame(); });
    el.toggleCues.addEventListener('change', (e) => { state.showCues = e.target.checked; renderFrame(); });
    el.toggleCrab.addEventListener('change', (e) => { state.showCrab = e.target.checked; renderFrame(); });
    el.toggleLegBadges.addEventListener('change', (e) => { state.showLegBadges = e.target.checked; renderFrame(); });
    el.toggleCumTime.addEventListener('change', (e) => { state.showCumTime = e.target.checked; renderFrame(); });

    // Playback
    el.playPauseBtn.addEventListener('click', () => setPlaying(!state.playing));
    el.resetBtn.addEventListener('click', () => {
      setPlaying(false);
      state.currentTimeSec = 0;
      renderFrame();
    });

    document.querySelectorAll('.speed-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.speed-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.speedMult = Number(btn.dataset.speed);
      });
    });

    el.timeScrubber.addEventListener('input', (e) => {
      state.currentTimeSec = Number(e.target.value);
      renderFrame();
    });

    setupWindDialInteraction();
    window.addEventListener('resize', () => renderFrame());
  }

  // Initialize
  populateAircraftSelect();
  syncControlLabels();
  bindEvents();
  recompute(false);
})();
