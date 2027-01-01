// High-DPI Canvas Renderers: Plan View, Vertical Profile, and Wind Compass Dial
(function () {
  const { FT_PER_NM, SM_PER_NM, formatHdg } = window.PatternPhysics;

  function fitCanvas(canvas) {
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(100, Math.round(rect.width));
    const h = Math.max(100, Math.round(rect.height));
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h };
  }

  function formatMinSec(sec) {
    const s = Math.max(0, Math.round(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m}:${String(r).padStart(2, '0')}`;
  }

  // Draw aircraft-specific top-down silhouette centered at (0,0), pointing UP (-Y on canvas)
  function drawAirplaneIcon(ctx, px, py, headingRelDeg, color, aircraftId) {
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate((headingRelDeg * Math.PI) / 180);

    ctx.shadowColor = color;
    ctx.shadowBlur = 11;
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.25;

    if (aircraftId === 'b738') {
      // Boeing 737-800: Long fuselage, swept wings with winglets, twin underwing engines, swept tail
      ctx.scale(1.28, 1.28);

      // Twin engine nacelles (underwing, forward of leading edge)
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.roundRect(-7.2, -5.8, 2.6, 5.2, 1.1);
      ctx.roundRect(4.6, -5.8, 2.6, 5.2, 1.1);
      ctx.fill();
      ctx.stroke();

      // Main fuselage, swept wings & swept tailplane
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(0, -15.5);            // Radome nose
      ctx.quadraticCurveTo(2.1, -13, 2.1, -9);
      ctx.lineTo(2.1, -4.5);           // Right wing root LE
      ctx.lineTo(14.5, 3.2);           // Right wingtip LE (swept back)
      ctx.lineTo(14.8, 5.2);           // Blended winglet tip
      ctx.lineTo(13.2, 5.4);           // Right wingtip TE
      ctx.lineTo(2.1, 1.4);            // Right wing root TE
      ctx.lineTo(1.8, 10.2);           // Tailcone to right stab
      ctx.lineTo(6.8, 13.6);           // Right stab tip LE
      ctx.lineTo(6.8, 15.1);           // Right stab tip TE
      ctx.lineTo(1.1, 13.5);
      ctx.lineTo(0, 15.2);             // APU tailcone
      ctx.lineTo(-1.1, 13.5);
      ctx.lineTo(-6.8, 15.1);          // Left stab tip TE
      ctx.lineTo(-6.8, 13.6);          // Left stab tip LE
      ctx.lineTo(-1.8, 10.2);
      ctx.lineTo(-2.1, 1.4);           // Left wing root TE
      ctx.lineTo(-13.2, 5.4);          // Left wingtip TE
      ctx.lineTo(-14.8, 5.2);          // Left winglet tip
      ctx.lineTo(-14.5, 3.2);          // Left wingtip LE
      ctx.lineTo(-2.1, -4.5);          // Left wing root LE
      ctx.lineTo(-2.1, -9);
      ctx.quadraticCurveTo(-2.1, -13, 0, -15.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Subtle cockpit windscreen accent
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.moveTo(-1.3, -12.2);
      ctx.lineTo(0, -13.1);
      ctx.lineTo(1.3, -12.2);
      ctx.lineTo(1.0, -11.4);
      ctx.lineTo(0, -12.0);
      ctx.lineTo(-1.0, -11.4);
      ctx.closePath();
      ctx.fill();
    } else if (aircraftId === 'g36') {
      // Beechcraft Bonanza G36: Sleek long nose, tapered low wing, straight tail
      ctx.scale(1.15, 1.15);
      ctx.beginPath();
      ctx.moveTo(0, -14.2);            // Long spinner & cowling
      ctx.lineTo(1.9, -9.5);
      ctx.lineTo(2.2, -3.5);           // Wing root LE
      ctx.lineTo(13.2, -0.5);          // Tapered wingtip LE
      ctx.lineTo(13.2, 2.2);           // Wingtip TE
      ctx.lineTo(2.2, 3.0);            // Wing root TE
      ctx.lineTo(1.5, 10.0);
      ctx.lineTo(5.8, 11.4);           // Tapered horiz stab
      ctx.lineTo(5.8, 13.0);
      ctx.lineTo(0, 12.6);
      ctx.lineTo(-5.8, 13.0);
      ctx.lineTo(-5.8, 11.4);
      ctx.lineTo(-1.5, 10.0);
      ctx.lineTo(-2.2, 3.0);
      ctx.lineTo(-13.2, 2.2);
      ctx.lineTo(-13.2, -0.5);
      ctx.lineTo(-2.2, -3.5);
      ctx.lineTo(-1.9, -9.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (aircraftId === 'sr22') {
      // Cirrus SR22: Wide sculpted cabin, cuffed/stepped modern wing with swept tips
      ctx.scale(1.15, 1.15);
      ctx.beginPath();
      ctx.moveTo(0, -13.5);
      ctx.quadraticCurveTo(2.5, -10.5, 2.6, -4.0);
      ctx.lineTo(8.0, -2.5);           // Inner wing LE
      ctx.lineTo(8.4, -3.1);           // Characteristic Cirrus cuffed step
      ctx.lineTo(13.6, -0.8);          // Outer wingtip LE
      ctx.lineTo(14.0, 2.2);           // Swept wingtip TE
      ctx.lineTo(2.5, 2.8);            // Wing root TE
      ctx.lineTo(1.6, 10.2);
      ctx.lineTo(5.6, 11.6);
      ctx.lineTo(5.4, 13.2);
      ctx.lineTo(0, 12.5);
      ctx.lineTo(-5.4, 13.2);
      ctx.lineTo(-5.6, 11.6);
      ctx.lineTo(-1.6, 10.2);
      ctx.lineTo(-2.5, 2.8);
      ctx.lineTo(-14.0, 2.2);
      ctx.lineTo(-13.6, -0.8);
      ctx.lineTo(-8.4, -3.1);
      ctx.lineTo(-8.0, -2.5);
      ctx.lineTo(-2.6, -4.0);
      ctx.quadraticCurveTo(-2.5, -10.5, 0, -13.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      // Cessna 172 Skyhawk: Classic rectangular high-wing trainer silhouette
      ctx.scale(1.12, 1.12);
      ctx.beginPath();
      ctx.moveTo(0, -12.8);            // Nose spinner
      ctx.lineTo(2.0, -9.2);
      ctx.lineTo(2.2, -3.2);           // Straight wing LE
      ctx.lineTo(13.6, -2.6);          // Rectangular wingtip LE
      ctx.lineTo(13.6, 1.6);           // Rectangular wingtip TE
      ctx.lineTo(2.2, 1.8);            // Straight wing TE
      ctx.lineTo(1.5, 9.6);
      ctx.lineTo(5.8, 10.4);           // Straight rectangular tailplane
      ctx.lineTo(5.8, 12.6);
      ctx.lineTo(0, 12.0);
      ctx.lineTo(-5.8, 12.6);
      ctx.lineTo(-5.8, 10.4);
      ctx.lineTo(-1.5, 9.6);
      ctx.lineTo(-2.2, 1.8);
      ctx.lineTo(-13.6, 1.6);
      ctx.lineTo(-13.6, -2.6);
      ctx.lineTo(-2.2, -3.2);
      ctx.lineTo(-2.0, -9.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }

  // =========================================================
  // 1. PLAN VIEW RENDERER (Top-Down Map, Runway-Up)
  // =========================================================
  function renderPlanView(canvas, pattern, sample, options) {
    const { ctx, w, h } = fitCanvas(canvas);
    const { legs, geometry, wind, params } = pattern;

    ctx.clearRect(0, 0, w, h);

    // Subtle radial background
    const bgGrad = ctx.createRadialGradient(w * 0.5, h * 0.5, 20, w * 0.5, h * 0.5, Math.max(w, h) * 0.7);
    bgGrad.addColorStop(0, '#0d1628');
    bgGrad.addColorStop(1, '#060a13');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Compute world bounding box in NM (always include runway center (0,0))
    let minX = -0.5, maxX = 0.5, minY = -0.8, maxY = 0.8;
    for (const leg of legs) {
      minX = Math.min(minX, leg.x0, leg.x1);
      maxX = Math.max(maxX, leg.x0, leg.x1);
      minY = Math.min(minY, leg.y0, leg.y1);
      maxY = Math.max(maxY, leg.y0, leg.y1);
    }

    const padNm = Math.max(0.42, geometry.widthNm * 0.42);
    minX -= padNm; maxX += padNm;
    minY -= padNm; maxY += padNm;

    const spanX = maxX - minX;
    const spanY = maxY - minY;
    const marginPx = 44;
    const scale = Math.min((w - marginPx * 2) / spanX, (h - marginPx * 2) / spanY);

    const midX = (minX + maxX) * 0.5;
    const midY = (minY + maxY) * 0.5;

    const toPx = (xNm) => w * 0.5 + (xNm - midX) * scale;
    const toPy = (yNm) => h * 0.5 - (yNm - midY) * scale;

    const cx = toPx(0);
    const cy = toPy(0);

    // Distance rings from Runway Center (0, 0) in BOTH NM & SM
    if (options.showRings) {
      const ringsNm = scale < 75
        ? [1.0, 2.0, 3.0, 4.0, 5.0]
        : [0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 4.0];
      ctx.save();
      for (const rNm of ringsNm) {
        const rPx = rNm * scale;
        if (rPx < 24 || rPx > Math.max(w, h) * 1.1) continue;

        ctx.beginPath();
        ctx.arc(cx, cy, rPx, 0, Math.PI * 2);
        ctx.strokeStyle = rNm % 1 === 0 ? 'rgba(56, 189, 248, 0.22)' : 'rgba(148, 163, 184, 0.14)';
        ctx.lineWidth = rNm % 1 === 0 ? 1.2 : 1;
        ctx.setLineDash(rNm % 1 === 0 ? [5, 5] : [3, 6]);
        ctx.stroke();

        // Dual-unit label placed on open side away from top HUD cards
        const ang = geometry.s < 0 ? Math.PI * 0.22 : Math.PI * 0.78;
        const lx = cx + Math.cos(ang) * rPx;
        const ly = cy + Math.sin(ang) * rPx;
        const label = `${rNm.toFixed(1)} NM / ${(rNm * SM_PER_NM).toFixed(2)} SM`;
        ctx.setLineDash([]);
        ctx.font = '600 10px ui-monospace, Menlo, monospace';
        const tw = ctx.measureText(label).width;
        if (lx - tw * 0.5 > 8 && lx + tw * 0.5 < w - 8 && ly > 72 && ly < h - 22) {
          ctx.fillStyle = 'rgba(8, 13, 24, 0.88)';
          ctx.fillRect(lx - tw * 0.5 - 4, ly - 7, tw + 8, 14);
          ctx.fillStyle = rNm % 1 === 0 ? '#7dd3fc' : '#94a3b8';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(label, lx, ly);
        }
      }
      ctx.restore();
    }

    // Extended runway centerline
    ctx.save();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 1;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(cx, toPy(minY));
    ctx.lineTo(cx, toPy(maxY));
    ctx.stroke();
    ctx.restore();

    // Visual Pilot Reference Cues
    if (options.showCues) {
      ctx.save();
      const s = geometry.s;
      const xDw = toPx(s * geometry.widthNm);
      const yThrPx = toPy(geometry.yThr);
      const yBasePx = toPy(geometry.yBase);

      // 1. Abeam the Numbers horizontal dashed sightline
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
      ctx.lineWidth = 1.25;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(cx, yThrPx);
      ctx.lineTo(xDw, yThrPx);
      ctx.stroke();

      // Label "Abeam Numbers" centered along the dashed line
      ctx.setLineDash([]);
      ctx.font = '600 10px -apple-system, BlinkMacSystemFont, sans-serif';
      const abMx = (cx + xDw) * 0.5;
      ctx.fillStyle = 'rgba(8, 13, 24, 0.85)';
      ctx.fillRect(abMx - 44, yThrPx - 16, 88, 14);
      ctx.fillStyle = '#fbbf24';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Abeam Numbers', abMx, yThrPx - 9);

      // 2. 45° Turn-to-Base sightline from threshold to base-turn corner
      ctx.strokeStyle = 'rgba(251, 146, 60, 0.55)';
      ctx.lineWidth = 1.3;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(cx, yThrPx);
      ctx.lineTo(xDw, yBasePx);
      ctx.stroke();

      // Label "45° Sightline" along midpoint
      const mx = (cx + xDw) * 0.5;
      const my = (yThrPx + yBasePx) * 0.5;
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(8, 13, 24, 0.85)';
      ctx.fillRect(mx - 38, my - 8, 76, 15);
      ctx.fillStyle = '#fb923c';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('45° Base Cue', mx, my);

      // 3. Overall Pattern Width dimension bar (bottom, below Base leg)
      const wBarY = Math.min(h - 16, toPy(geometry.yBase) + 34);
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(cx, wBarY);
      ctx.lineTo(xDw, wBarY);
      // End ticks
      ctx.moveTo(cx, wBarY - 4);
      ctx.lineTo(cx, wBarY + 4);
      ctx.moveTo(xDw, wBarY - 4);
      ctx.lineTo(xDw, wBarY + 4);
      ctx.stroke();

      const wLabel = `W: ${geometry.patternWidthNm.toFixed(2)} NM / ${geometry.patternWidthSm.toFixed(2)} SM`;
      ctx.font = '600 10px ui-monospace, Menlo, monospace';
      const wTw = ctx.measureText(wLabel).width;
      const wMx = Math.max(wTw * 0.5 + 10, Math.min(w - wTw * 0.5 - 10, (cx + xDw) * 0.5));
      ctx.fillStyle = 'rgba(8, 13, 24, 0.9)';
      ctx.fillRect(wMx - wTw * 0.5 - 4, wBarY - 8, wTw + 8, 15);
      ctx.fillStyle = '#34d399';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(wLabel, wMx, wBarY);

      // 4. Overall Pattern Length dimension bar (cleanly offset on opposite side of runway)
      const lBarX = Math.max(66, Math.min(w - 66, cx - s * Math.max(76, Math.min(110, geometry.widthNm * scale * 0.55))));
      const lTopY = toPy(geometry.patternTopY);
      const lBotY = toPy(geometry.yBase);
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.5)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(lBarX, lTopY);
      ctx.lineTo(lBarX, lBotY);
      ctx.moveTo(lBarX - 4, lTopY);
      ctx.lineTo(lBarX + 4, lTopY);
      ctx.moveTo(lBarX - 4, lBotY);
      ctx.lineTo(lBarX + 4, lBotY);
      ctx.stroke();

      const lLabel = `L: ${geometry.patternLengthNm.toFixed(2)} NM / ${geometry.patternLengthSm.toFixed(2)} SM`;
      const lTw = ctx.measureText(lLabel).width;
      const lMy = (lTopY + lBotY) * 0.5;
      const lBx = Math.max(lTw * 0.5 + 8, Math.min(w - lTw * 0.5 - 8, lBarX));
      ctx.fillStyle = 'rgba(8, 13, 24, 0.9)';
      ctx.fillRect(lBx - lTw * 0.5 - 4, lMy - 8, lTw + 8, 15);
      ctx.fillStyle = '#7dd3fc';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(lLabel, lBx, lMy);

      ctx.restore();
    }

    // Draw Runway (to scale!)
    const rwyTopY = toPy(geometry.yDer);
    const rwyBotY = toPy(geometry.yThr);
    const rwyH = Math.max(28, rwyBotY - rwyTopY);
    const rwyW = 18;

    ctx.save();
    // Asphalt
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.2;
    ctx.fillRect(cx - rwyW * 0.5, rwyTopY, rwyW, rwyH);
    ctx.strokeRect(cx - rwyW * 0.5, rwyTopY, rwyW, rwyH);

    // Threshold piano keys
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(cx - rwyW * 0.5 + 2, rwyBotY - 5, rwyW - 4, 3);
    ctx.fillRect(cx - rwyW * 0.5 + 2, rwyTopY + 2, rwyW - 4, 3);

    // Centerline dashes
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(cx, rwyTopY + 7);
    ctx.lineTo(cx, rwyBotY - 7);
    ctx.stroke();

    // PAPI lights (left of approach threshold)
    ctx.setLineDash([]);
    const papiY = toPy(geometry.yTdz);
    const papiColors = ['#ffffff', '#ffffff', '#ef4444', '#ef4444'];
    papiColors.forEach((c, idx) => {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(cx - rwyW * 0.5 - 5 - idx * 3.5, papiY, 1.4, 0, Math.PI * 2);
      ctx.fill();
    });

    // Runway number label
    ctx.font = '700 10px ui-monospace, Menlo, monospace';
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const rwyStr = String(params.rwyNum).padStart(2, '0');
    ctx.fillText(`RWY ${rwyStr}`, cx, rwyBotY + 5);

    // Center of Runway crosshair dot
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(cx, cy, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Draw Pattern Legs (Straight + Curved Banked Turns)
    for (let i = 0; i < legs.length; i++) {
      const leg = legs[i];
      const isActive = i === sample.legIndex;

      if (leg.isTurn && leg.turn) {
        const tr = leg.turn;
        const arcSteps = 24;
        ctx.save();
        ctx.strokeStyle = leg.color;
        ctx.lineWidth = isActive ? 4.4 : 2.8;
        ctx.globalAlpha = isActive ? 1 : 0.88;
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (let k = 0; k <= arcSteps; k++) {
          const f = k / arcSteps;
          const ang = tr.startAngleMath + tr.sweepMath * f;
          const px = toPx(tr.cx + Math.cos(ang) * tr.radiusNm);
          const py = toPy(tr.cy + Math.sin(ang) * tr.radiusNm);
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();

        // Roll-in point marker (where pilot initiates bank)
        const sxPx = toPx(tr.sx);
        const syPx = toPy(tr.sy);
        ctx.fillStyle = isActive ? '#ffffff' : leg.color;
        ctx.beginPath();
        ctx.arc(sxPx, syPx, isActive ? 3.5 : 2.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Compact turn-time badge on outside of curve
        if (options.showLegBadges) {
          const midAng = tr.startAngleMath + tr.sweepMath * 0.5;
          const mx = toPx(tr.cx + Math.cos(midAng) * tr.radiusNm);
          const my = toPy(tr.cy + Math.sin(midAng) * tr.radiusNm);
          const ox = Math.cos(midAng) * 24;
          const oy = -Math.sin(midAng) * 24;
          const text = options.showCumTime
            ? `↻ ${Math.round(leg.durationSec)}s (${formatMinSec(leg.tEnd)})`
            : `↻ ${Math.round(leg.durationSec)}s`;

          ctx.save();
          ctx.font = '700 9.5px ui-monospace, Menlo, monospace';
          const tw = ctx.measureText(text).width;
          const rx = Math.max(8, Math.min(w - tw - 16, mx + ox - tw * 0.5 - 4));
          const ry = Math.max(8, Math.min(h - 22, my + oy - 7));
          ctx.fillStyle = isActive ? 'rgba(15, 23, 42, 0.96)' : 'rgba(8, 13, 24, 0.84)';
          ctx.strokeStyle = isActive ? leg.color : 'rgba(148, 163, 184, 0.3)';
          ctx.lineWidth = isActive ? 1.4 : 1;
          ctx.beginPath();
          ctx.roundRect(rx, ry, tw + 8, 15, 4);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = isActive ? '#ffffff' : '#cbd5e1';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(text, rx + (tw + 8) * 0.5, ry + 7.5);
          ctx.restore();
        }
        continue;
      }

      const x0 = toPx(leg.x0), y0 = toPy(leg.y0);
      const x1 = toPx(leg.x1), y1 = toPy(leg.y1);

      ctx.save();
      ctx.strokeStyle = leg.color;
      ctx.lineWidth = isActive ? 4.2 : 2.6;
      ctx.globalAlpha = isActive ? 1 : 0.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();

      // Directional chevron at midpoint
      const mx = (x0 + x1) * 0.5;
      const my = (y0 + y1) * 0.5;
      const ang = Math.atan2(y1 - y0, x1 - x0);
      if (Math.hypot(x1 - x0, y1 - y0) > 22) {
        ctx.translate(mx, my);
        ctx.rotate(ang);
        ctx.fillStyle = leg.color;
        ctx.beginPath();
        ctx.moveTo(5, 0);
        ctx.lineTo(-4, -4);
        ctx.lineTo(-4, 4);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Leg timing badge
      if (options.showLegBadges && leg.key !== 'takeoff' && leg.key !== 'rollout') {
        const bx = (x0 + x1) * 0.5;
        const by = (y0 + y1) * 0.5;
        const text = options.showCumTime
          ? `${leg.shortName} • ${Math.round(leg.durationSec)}s (${formatMinSec(leg.tEnd)})`
          : `${leg.shortName} • ${Math.round(leg.durationSec)}s`;

        // Offset badge slightly outward so it doesn't sit directly on the line
        let ox = 0, oy = 0;
        if (leg.key === 'downwind1' || leg.key === 'downwind2') {
          ox = geometry.s * 54;
        } else if (leg.key === 'crosswind') {
          oy = -16;
        } else if (leg.key === 'base') {
          oy = 16;
        } else if (leg.key === 'upwind') {
          ox = -geometry.s * 48;
        } else if (leg.key === 'final') {
          ox = -geometry.s * 46;
        } else if (leg.key === 'entry45') {
          oy = -16;
        }

        ctx.save();
        ctx.font = '700 10px ui-monospace, Menlo, monospace';
        const tw = ctx.measureText(text).width;
        const rx = Math.max(8, Math.min(w - tw - 18, bx + ox - tw * 0.5 - 5));
        const ry = Math.max(8, Math.min(h - 24, by + oy - 8));
        ctx.fillStyle = isActive ? 'rgba(15, 23, 42, 0.96)' : 'rgba(8, 13, 24, 0.84)';
        ctx.strokeStyle = isActive ? leg.color : 'rgba(148, 163, 184, 0.3)';
        ctx.lineWidth = isActive ? 1.5 : 1;
        ctx.beginPath();
        ctx.roundRect(rx, ry, tw + 10, 16, 4);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = isActive ? '#ffffff' : leg.color;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, rx + (tw + 10) * 0.5, ry + 8);
        ctx.restore();
      }
    }

    // Draw Aircraft & Wind Crab Vector
    const acPx = toPx(sample.x);
    const acPy = toPy(sample.y);

    if (options.showCrab && sample.leg.key !== 'takeoff' && sample.leg.key !== 'rollout') {
      const vecLen = 34;
      // Ground track dashed vector
      const trkRad = (sample.trackDeg * Math.PI) / 180;
      ctx.save();
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.45)';
      ctx.lineWidth = 1.3;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(acPx, acPy);
      ctx.lineTo(acPx + Math.sin(trkRad) * vecLen, acPy - Math.cos(trkRad) * vecLen);
      ctx.stroke();

      // Crabbed heading solid vector
      const hdgRad = (sample.hdgRelDeg * Math.PI) / 180;
      ctx.setLineDash([]);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(acPx, acPy);
      ctx.lineTo(acPx + Math.sin(hdgRad) * vecLen, acPy - Math.cos(hdgRad) * vecLen);
      ctx.stroke();
      ctx.restore();
    }

    drawAirplaneIcon(ctx, acPx, acPy, sample.hdgRelDeg, sample.leg.color, params.aircraft.id);

    // Live Cumulative Time Clock Badge next to the Aircraft (when toggled on)
    if (options.showCumTime) {
      const cumText = `T+${formatMinSec(sample.t)} (${Math.round(sample.t)}s)`;
      ctx.save();
      ctx.font = '700 10.5px ui-monospace, Menlo, monospace';
      const cTw = ctx.measureText(cumText).width;
      const cBx = Math.max(8, Math.min(w - cTw - 18, acPx + 16));
      const cBy = Math.max(8, Math.min(h - 24, acPy - 18));
      ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(cBx, cBy, cTw + 10, 18, 4);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fde68a';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(cumText, cBx + 5, cBy + 9);
      ctx.restore();
    }

    // Top-right Pattern Overall Dimensions HUD
    ctx.save();
    const hudW = 166;
    const hudH = 68;
    const hudX = w - hudW - 12;
    const hudY = 12;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.3)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(hudX, hudY, hudW, hudH, 7);
    ctx.fill();
    ctx.stroke();

    ctx.font = '700 9.5px -apple-system, sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.textAlign = 'left';
    ctx.fillText('PATTERN DIMENSIONS', hudX + 10, hudY + 14);

    ctx.font = '600 10.5px ui-monospace, Menlo, monospace';
    ctx.fillStyle = '#34d399';
    ctx.fillText(`W: ${geometry.patternWidthNm.toFixed(2)} NM / ${geometry.patternWidthSm.toFixed(2)} SM`, hudX + 10, hudY + 30);
    ctx.fillStyle = '#7dd3fc';
    ctx.fillText(`L: ${geometry.patternLengthNm.toFixed(2)} NM / ${geometry.patternLengthSm.toFixed(2)} SM`, hudX + 10, hudY + 45);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(`Σ: ${pattern.totalDistNm.toFixed(2)} NM • ${formatMinSec(pattern.totalTimeSec)}`, hudX + 10, hudY + 60);
    ctx.restore();

    // Top-left Wind Overlay Badge on Plan View
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(12, 12, 118, 44, 7);
    ctx.fill();
    ctx.stroke();

    ctx.font = '700 10px -apple-system, sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.textAlign = 'left';
    ctx.fillText('WIND (REL)', 22, 25);

    ctx.font = '700 12px ui-monospace, Menlo, monospace';
    ctx.fillStyle = wind.speedKt > 0 ? '#38bdf8' : '#64748b';
    ctx.fillText(
      wind.speedKt > 0 ? `${formatHdg(wind.dirRelDeg)} / ${wind.speedKt}kt` : 'CALM',
      22, 42
    );

    // Wind arrow inside badge
    if (wind.speedKt > 0) {
      const ax = 112, ay = 34;
      const blowRad = ((wind.dirRelDeg + 180) * Math.PI) / 180; // direction wind blows TO
      ctx.translate(ax, ay);
      ctx.rotate(blowRad);
      ctx.strokeStyle = '#38bdf8';
      ctx.fillStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 10);
      ctx.lineTo(0, -10);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -12);
      ctx.lineTo(-4, -5);
      ctx.lineTo(4, -5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // =========================================================
  // 2. VERTICAL PROFILE RENDERER (Altitude vs Distance or Time)
  // =========================================================
  function renderVerticalView(canvas, pattern, sample, axisMode, showCumTime) {
    const { ctx, w, h } = fitCanvas(canvas);
    const { legs, params, totalDistNm, totalTimeSec } = pattern;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#070c15';
    ctx.fillRect(0, 0, w, h);

    const pad = { top: 28, right: 64, bottom: 44, left: 56 };
    const plotW = Math.max(80, w - pad.left - pad.right);
    const plotH = Math.max(80, h - pad.top - pad.bottom);

    const maxAltAgl = Math.ceil((params.tpaAgl + 250) / 200) * 200;
    const xMax = axisMode === 'distance' ? Math.max(0.5, totalDistNm) : Math.max(10, totalTimeSec);

    const xToPx = (val) => pad.left + (val / xMax) * plotW;
    const altToPy = (agl) => pad.top + plotH - (agl / maxAltAgl) * plotH;

    // Horizontal altitude gridlines (AGL on left, MSL on right)
    const stepFt = maxAltAgl > 1800 ? 500 : (maxAltAgl > 1400 ? 300 : 200);
    ctx.save();
    for (let agl = 0; agl <= maxAltAgl; agl += stepFt) {
      const y = altToPy(agl);
      ctx.strokeStyle = agl === 0 ? 'rgba(148, 163, 184, 0.4)' : 'rgba(148, 163, 184, 0.12)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(pad.left + plotW, y);
      ctx.stroke();

      // Left axis: AGL
      ctx.font = '600 10px ui-monospace, Menlo, monospace';
      ctx.fillStyle = '#94a3b8';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${agl} ft`, pad.left - 8, y);

      // Right axis: MSL
      ctx.fillStyle = '#64748b';
      ctx.textAlign = 'left';
      ctx.fillText(`${agl + params.fieldElevFt}`, pad.left + plotW + 8, y);
    }

    // Axis titles
    ctx.font = '700 10px -apple-system, sans-serif';
    ctx.fillStyle = '#7dd3fc';
    ctx.textAlign = 'left';
    ctx.fillText('AGL', 8, 14);
    ctx.fillStyle = '#64748b';
    ctx.textAlign = 'right';
    ctx.fillText('MSL (ft)', w - 8, 14);

    // TPA Reference Line
    const tpaY = altToPy(params.tpaAgl);
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(pad.left, tpaY);
    ctx.lineTo(pad.left + plotW, tpaY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#34d399';
    ctx.font = '700 10px ui-monospace, Menlo, monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`TPA ${params.tpaAgl} ft AGL (${params.tpaAgl + params.fieldElevFt} MSL)`, pad.left + 6, tpaY - 8);

    // TPA - 300 ft crosswind turn reference (circuit mode)
    if (params.mode === 'circuit' && params.tpaAgl >= 600) {
      const cwTurnAlt = Math.max(300, params.tpaAgl - 300);
      const cwY = altToPy(cwTurnAlt);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
      ctx.setLineDash([3, 5]);
      ctx.beginPath();
      ctx.moveTo(pad.left, cwY);
      ctx.lineTo(pad.left + plotW, cwY);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Leg boundary vertical lines & bottom leg labels
    for (let i = 0; i < legs.length; i++) {
      const leg = legs[i];
      const x0 = xToPx(axisMode === 'distance' ? leg.dStartNm : leg.tStart);
      const x1 = xToPx(axisMode === 'distance' ? leg.dEndNm : leg.tEnd);

      // Subtle active leg band
      if (i === sample.legIndex) {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
        ctx.fillRect(x0, pad.top, x1 - x0, plotH);
      }

      if (i > 0) {
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 4]);
        ctx.beginPath();
        ctx.moveTo(x0, pad.top);
        ctx.lineTo(x0, pad.top + plotH);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Leg label at top if wide enough (skip narrow turn arcs)
      const segW = x1 - x0;
      if (segW > 36 && !leg.isTurn && leg.key !== 'takeoff' && leg.key !== 'rollout') {
        ctx.font = '700 9.5px -apple-system, sans-serif';
        ctx.fillStyle = leg.color;
        ctx.textAlign = 'center';
        ctx.fillText(leg.shortName, (x0 + x1) * 0.5, pad.top + 10);
      }
    }

    // Ideal 3° PAPI Glideslope Reference Line on Final
    const finalLeg = legs.find((l) => l.key === 'final');
    if (finalLeg) {
      const tdXVal = axisMode === 'distance' ? finalLeg.dEndNm : finalLeg.tEnd;
      const finStartVal = axisMode === 'distance' ? finalLeg.dStartNm : finalLeg.tStart;
      const gs3AltAtStart = finalLeg.distNm * FT_PER_NM * Math.tan((3 * Math.PI) / 180);

      ctx.strokeStyle = 'rgba(244, 63, 94, 0.45)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(xToPx(finStartVal), altToPy(Math.min(maxAltAgl, gs3AltAtStart)));
      ctx.lineTo(xToPx(tdXVal), altToPy(0));
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.font = '600 9.5px ui-monospace, Menlo, monospace';
      ctx.fillStyle = '#fda4af';
      ctx.textAlign = 'right';
      ctx.fillText('3.0° Ref', xToPx(finStartVal) - 4, altToPy(Math.min(maxAltAgl, gs3AltAtStart)) + 4);
    }

    // Draw Smoothed Altitude Profile Curve (per leg using filtered profile!)
    for (let i = 0; i < legs.length; i++) {
      const leg = legs[i];
      const v0 = axisMode === 'distance' ? leg.dStartNm : leg.tStart;
      const v1 = axisMode === 'distance' ? leg.dEndNm : leg.tEnd;
      const isActive = i === sample.legIndex;

      ctx.strokeStyle = leg.color;
      ctx.lineWidth = isActive ? 4 : 2.6;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();

      if (pattern.altProfile) {
        const { dtGrid, alts } = pattern.altProfile;
        const steps = Math.max(6, Math.ceil(leg.durationSec / 1.0));
        for (let k = 0; k <= steps; k++) {
          const f = k / steps;
          const tSample = leg.tStart + leg.durationSec * f;
          const idxF = Math.max(0, Math.min(alts.length - 1, tSample / dtGrid));
          const i0 = Math.floor(idxF);
          const i1 = Math.min(alts.length - 1, i0 + 1);
          const alt = alts[i0] + (alts[i1] - alts[i0]) * (idxF - i0);
          const xVal = v0 + (v1 - v0) * f;
          const px = xToPx(xVal);
          const py = altToPy(alt);
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
      } else {
        ctx.moveTo(xToPx(v0), altToPy(leg.alt0));
        ctx.lineTo(xToPx(v1), altToPy(leg.alt1));
      }
      ctx.stroke();
    }

    // X-axis ticks
    const tickCount = 6;
    ctx.font = '600 10px ui-monospace, Menlo, monospace';
    ctx.fillStyle = '#94a3b8';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (let i = 0; i <= tickCount; i++) {
      const val = (xMax * i) / tickCount;
      const px = xToPx(val);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.beginPath();
      ctx.moveTo(px, pad.top + plotH);
      ctx.lineTo(px, pad.top + plotH + 5);
      ctx.stroke();

      if (axisMode === 'distance') {
        ctx.fillText(`${val.toFixed(1)} NM`, px, pad.top + plotH + 8);
        ctx.fillStyle = '#64748b';
        ctx.fillText(`${(val * SM_PER_NM).toFixed(1)} SM`, px, pad.top + plotH + 21);
        ctx.fillStyle = '#94a3b8';
      } else {
        const m = Math.floor(val / 60);
        const s = Math.round(val % 60);
        ctx.fillText(`${Math.round(val)}s`, px, pad.top + plotH + 8);
        ctx.fillStyle = '#64748b';
        ctx.fillText(`${m}:${String(s).padStart(2, '0')}`, px, pad.top + plotH + 21);
        ctx.fillStyle = '#94a3b8';
      }
    }

    // Live Aircraft Marker on Vertical Profile
    const curXVal = axisMode === 'distance' ? sample.cumDistNm : sample.t;
    const curPx = xToPx(curXVal);
    const curPy = altToPy(sample.altAgl);

    // Vertical drop line
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 3]);
    ctx.beginPath();
    ctx.moveTo(curPx, pad.top);
    ctx.lineTo(curPx, pad.top + plotH);
    ctx.stroke();
    ctx.setLineDash([]);

    // Marker circle
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = sample.leg.color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(curPx, curPy, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Floating VSI / Alt pill near marker
    const cumPrefix = showCumTime ? `T+${formatMinSec(sample.t)} • ` : '';
    const vsiText = `${cumPrefix}${Math.round(sample.altAgl)}ft • ${sample.vsiFpm >= 0 ? '+' : ''}${Math.round(sample.vsiFpm)} fpm`;
    ctx.font = '700 10px ui-monospace, Menlo, monospace';
    const tw = ctx.measureText(vsiText).width;
    const bx = Math.min(pad.left + plotW - tw - 12, Math.max(pad.left + 4, curPx - tw * 0.5 - 5));
    const by = curPy > pad.top + 36 ? curPy - 26 : curPy + 14;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
    ctx.strokeStyle = sample.leg.color;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(bx, by, tw + 10, 18, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(vsiText, bx + 5, by + 9);

    ctx.restore();
  }

  // =========================================================
  // 3. INTERACTIVE WIND COMPASS DIAL
  // =========================================================
  function renderWindDial(canvas, windDirRel, windSpeedKt, rwyNum) {
    const { ctx, w, h } = fitCanvas(canvas);
    const cx = w * 0.5;
    const cy = h * 0.5;
    const r = Math.min(w, h) * 0.42;

    ctx.clearRect(0, 0, w, h);

    // Outer compass ring
    ctx.save();
    ctx.fillStyle = '#070c15';
    ctx.strokeStyle = '#23324d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Ticks every 30°
    for (let d = 0; d < 360; d += 30) {
      const rad = (d * Math.PI) / 180;
      const inner = d % 90 === 0 ? r - 8 : r - 5;
      ctx.strokeStyle = d === 0 ? '#38bdf8' : '#475569';
      ctx.lineWidth = d % 90 === 0 ? 1.8 : 1;
      ctx.beginPath();
      ctx.moveTo(cx + Math.sin(rad) * inner, cy - Math.cos(rad) * inner);
      ctx.lineTo(cx + Math.sin(rad) * r, cy - Math.cos(rad) * r);
      ctx.stroke();
    }

    // Mini runway in center (always vertical)
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1;
    ctx.fillRect(cx - 5, cy - 22, 10, 44);
    ctx.strokeRect(cx - 5, cy - 22, 10, 44);

    // Mini runway number at bottom
    ctx.font = '700 9px ui-monospace, Menlo, monospace';
    ctx.fillStyle = '#cbd5e1';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(rwyNum).padStart(2, '0'), cx, cy + 31);

    // Wind arrow (originating from windDirRel on the rim, pointing toward center)
    const wRad = (windDirRel * Math.PI) / 180;
    const ox = cx + Math.sin(wRad) * (r - 2);
    const oy = cy - Math.cos(wRad) * (r - 2);
    const ix = cx + Math.sin(wRad) * 14;
    const iy = cy - Math.cos(wRad) * 14;

    if (windSpeedKt > 0) {
      ctx.strokeStyle = '#38bdf8';
      ctx.fillStyle = '#38bdf8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(ix, iy);
      ctx.stroke();

      // Arrowhead pointing inward
      const headAng = Math.atan2(iy - oy, ix - ox);
      ctx.beginPath();
      ctx.moveTo(ix, iy);
      ctx.lineTo(ix - Math.cos(headAng - 0.5) * 9, iy - Math.sin(headAng - 0.5) * 9);
      ctx.lineTo(ix - Math.cos(headAng + 0.5) * 9, iy - Math.sin(headAng + 0.5) * 9);
      ctx.closePath();
      ctx.fill();
    }

    // Draggable handle dot on rim
    ctx.fillStyle = windSpeedKt > 0 ? '#38bdf8' : '#64748b';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ox, oy, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  window.PatternRenderers = {
    renderPlanView,
    renderVerticalView,
    renderWindDial
  };
})();
