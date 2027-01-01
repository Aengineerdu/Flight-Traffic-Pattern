// KPHL (Philadelphia International Airport) Real-Map Plan View Renderer
// Projects runway-relative traffic pattern onto greyed-down Esri / OSM map tiles (North-Up)
(function () {
  const { SM_PER_NM, formatHdg, normDeg } = window.PatternPhysics;

  // Official FAA / AirNav KPHL Runway Data
  const KPHL_RUNWAYS = {
    '27R': {
      id: '27R',
      label: 'RWY 27R',
      recipLabel: '09L',
      rwyNum: 27,
      lengthFt: 9500,
      widthFt: 150,
      magHdgDeg: 267,
      trueHdgDeg: 255.4,
      thrLat: 39.875220,
      thrLon: -75.222897,
      derLat: 39.868683,
      derLon: -75.255661,
      centerLat: 39.871952,
      centerLon: -75.239279
    },
    '35': {
      id: '35',
      label: 'RWY 35',
      recipLabel: '17',
      rwyNum: 35,
      lengthFt: 6500,
      widthFt: 150,
      magHdgDeg: 351,
      trueHdgDeg: 339.1,
      thrLat: 39.870994,
      thrLon: -75.227814,
      derLat: 39.887659,
      derLon: -75.236091,
      centerLat: 39.879327,
      centerLon: -75.231953
    }
  };

  // Web Mercator tile cache
  const tileCache = new Map();
  let onTileLoadedCallback = null;

  function setTileLoadCallback(cb) {
    onTileLoadedCallback = cb;
  }

  function getTileUrl(basemap, z, x, y) {
    if (basemap === 'streets') {
      return `https://tile.openstreetmap.org/${z}/${x}/${y}.png`;
    }
    return `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`;
  }

  function requestTile(basemap, z, x, y) {
    const key = `${basemap}/${z}/${x}/${y}`;
    let entry = tileCache.get(key);
    if (entry) return entry;

    const img = new Image();
    img.crossOrigin = 'anonymous';
    entry = { img, loaded: false, failed: false };
    tileCache.set(key, entry);

    img.onload = () => {
      entry.loaded = true;
      if (onTileLoadedCallback) onTileLoadedCallback();
    };
    img.onerror = () => {
      entry.failed = true;
    };
    img.src = getTileUrl(basemap, z, x, y);
    return entry;
  }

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

  // Convert Lat/Lon to Web Mercator pixel coordinates at zoom z
  function latLonToWorldPx(lat, lon, z) {
    const worldSize = 256 * Math.pow(2, z);
    const x = ((lon + 180) / 360) * worldSize;
    const latRad = (lat * Math.PI) / 180;
    const y = (1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) * 0.5 * worldSize;
    return { x, y };
  }

  // Rotate runway-relative (xNm, yNm) into North-Up (lat, lon) around runway center
  function rwyRelToLatLon(xNm, yNm, rwy) {
    const rad = (rwy.trueHdgDeg * Math.PI) / 180;
    const cosT = Math.cos(rad);
    const sinT = Math.sin(rad);
    const eastNm = xNm * cosT + yNm * sinT;
    const northNm = -xNm * sinT + yNm * cosT;
    const lat = rwy.centerLat + northNm / 60;
    const lon = rwy.centerLon + eastNm / (60 * Math.cos((rwy.centerLat * Math.PI) / 180));
    return { lat, lon, eastNm, northNm };
  }

  // Reuse aircraft silhouette drawing directly (mirrored from renderers.js)
  function drawAirplaneIcon(ctx, px, py, trueHeadingDeg, color, aircraftId) {
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate((trueHeadingDeg * Math.PI) / 180);

    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.25;

    if (aircraftId === 'b738') {
      ctx.scale(1.28, 1.28);
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.roundRect(-7.2, -5.8, 2.6, 5.2, 1.1);
      ctx.roundRect(4.6, -5.8, 2.6, 5.2, 1.1);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(0, -15.5);
      ctx.quadraticCurveTo(2.1, -13, 2.1, -9);
      ctx.lineTo(2.1, -4.5);
      ctx.lineTo(14.5, 3.2);
      ctx.lineTo(14.8, 5.2);
      ctx.lineTo(13.2, 5.4);
      ctx.lineTo(2.1, 1.4);
      ctx.lineTo(1.8, 10.2);
      ctx.lineTo(6.8, 13.6);
      ctx.lineTo(6.8, 15.1);
      ctx.lineTo(1.1, 13.5);
      ctx.lineTo(0, 15.2);
      ctx.lineTo(-1.1, 13.5);
      ctx.lineTo(-6.8, 15.1);
      ctx.lineTo(-6.8, 13.6);
      ctx.lineTo(-1.8, 10.2);
      ctx.lineTo(-2.1, 1.4);
      ctx.lineTo(-13.2, 5.4);
      ctx.lineTo(-14.8, 5.2);
      ctx.lineTo(-14.5, 3.2);
      ctx.lineTo(-2.1, -4.5);
      ctx.lineTo(-2.1, -9);
      ctx.quadraticCurveTo(-2.1, -13, 0, -15.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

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
      ctx.scale(1.15, 1.15);
      ctx.beginPath();
      ctx.moveTo(0, -14.2);
      ctx.lineTo(1.9, -9.5);
      ctx.lineTo(2.2, -3.5);
      ctx.lineTo(13.2, -0.5);
      ctx.lineTo(13.2, 2.2);
      ctx.lineTo(2.2, 3.0);
      ctx.lineTo(1.5, 10.0);
      ctx.lineTo(5.8, 11.4);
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
      ctx.scale(1.15, 1.15);
      ctx.beginPath();
      ctx.moveTo(0, -13.5);
      ctx.quadraticCurveTo(2.5, -10.5, 2.6, -4.0);
      ctx.lineTo(8.0, -2.5);
      ctx.lineTo(8.4, -3.1);
      ctx.lineTo(13.6, -0.8);
      ctx.lineTo(14.0, 2.2);
      ctx.lineTo(2.5, 2.8);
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
      ctx.scale(1.12, 1.12);
      ctx.beginPath();
      ctx.moveTo(0, -12.8);
      ctx.lineTo(2.0, -9.2);
      ctx.lineTo(2.2, -3.2);
      ctx.lineTo(13.6, -2.6);
      ctx.lineTo(13.6, 1.6);
      ctx.lineTo(2.2, 1.8);
      ctx.lineTo(1.5, 9.6);
      ctx.lineTo(5.8, 10.4);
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

  function renderPhlPlanView(canvas, pattern, sample, rwyKey, options) {
    const { ctx, w, h } = fitCanvas(canvas);
    const rwy = KPHL_RUNWAYS[rwyKey] || KPHL_RUNWAYS['27R'];
    const { legs, geometry, wind, params } = pattern;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#0a101c';
    ctx.fillRect(0, 0, w, h);

    // 1. Compute geographic bounding box of the pattern + both PHL runways
    let minLat = 90, maxLat = -90, minLon = 180, maxLon = -180;
    function expandLatLon(lat, lon) {
      if (lat < minLat) minLat = lat;
      if (lat > maxLat) maxLat = lat;
      if (lon < minLon) minLon = lon;
      if (lon > maxLon) maxLon = lon;
    }

    for (const r of Object.values(KPHL_RUNWAYS)) {
      expandLatLon(r.thrLat, r.thrLon);
      expandLatLon(r.derLat, r.derLon);
    }

    for (const leg of legs) {
      const p0 = rwyRelToLatLon(leg.x0, leg.y0, rwy);
      const p1 = rwyRelToLatLon(leg.x1, leg.y1, rwy);
      expandLatLon(p0.lat, p0.lon);
      expandLatLon(p1.lat, p1.lon);
    }

    const midLat = (minLat + maxLat) * 0.5;
    const midLon = (minLon + maxLon) * 0.5;

    // Pick best integer Web Mercator tile zoom so pattern fits comfortably with padding
    const marginPx = 56;
    let bestZ = 12;
    for (let z = 15; z >= 10; z--) {
      const tl = latLonToWorldPx(maxLat, minLon, z);
      const br = latLonToWorldPx(minLat, maxLon, z);
      const spanW = Math.abs(br.x - tl.x);
      const spanH = Math.abs(br.y - tl.y);
      if (spanW <= (w - marginPx * 2) * 1.15 && spanH <= (h - marginPx * 2) * 1.15) {
        bestZ = z;
        break;
      }
    }

    // Fine continuous scale adjustment so pattern fills the viewport cleanly
    const tlZ = latLonToWorldPx(maxLat, minLon, bestZ);
    const brZ = latLonToWorldPx(minLat, maxLon, bestZ);
    const spanW = Math.max(40, Math.abs(brZ.x - tlZ.x));
    const spanH = Math.max(40, Math.abs(brZ.y - tlZ.y));
    const zoomScale = Math.min(1.6, Math.max(0.65, Math.min((w - marginPx * 2) / spanW, (h - marginPx * 2) / spanH)));

    const centerWorld = latLonToWorldPx(midLat, midLon, bestZ);
    const latLonToPx = (lat, lon) => {
      const wp = latLonToWorldPx(lat, lon, bestZ);
      return {
        x: w * 0.5 + (wp.x - centerWorld.x) * zoomScale,
        y: h * 0.5 + (wp.y - centerWorld.y) * zoomScale
      };
    };

    const relToPx = (xNm, yNm) => {
      const ll = rwyRelToLatLon(xNm, yNm, rwy);
      return latLonToPx(ll.lat, ll.lon);
    };

    // Pixels per NM at KPHL latitude
    const pCenter = relToPx(0, 0);
    const pOneNm = relToPx(0, 1);
    const pxPerNm = Math.hypot(pOneNm.x - pCenter.x, pOneNm.y - pCenter.y);

    // 2. Render Greyed-Down Real Map Tiles
    const tileSizePx = 256 * zoomScale;
    const minWorldX = centerWorld.x - (w * 0.5) / zoomScale;
    const maxWorldX = centerWorld.x + (w * 0.5) / zoomScale;
    const minWorldY = centerWorld.y - (h * 0.5) / zoomScale;
    const maxWorldY = centerWorld.y + (h * 0.5) / zoomScale;

    const tx0 = Math.floor(minWorldX / 256);
    const tx1 = Math.floor(maxWorldX / 256);
    const ty0 = Math.floor(minWorldY / 256);
    const ty1 = Math.floor(maxWorldY / 256);

    ctx.save();
    ctx.filter = options.basemap === 'streets'
      ? 'grayscale(100%) invert(92%) brightness(56%) contrast(105%)'
      : 'grayscale(92%) brightness(42%) contrast(112%)';

    for (let tx = tx0; tx <= tx1; tx++) {
      for (let ty = ty0; ty <= ty1; ty++) {
        const entry = requestTile(options.basemap, bestZ, tx, ty);
        if (entry.loaded) {
          const dx = w * 0.5 + (tx * 256 - centerWorld.x) * zoomScale;
          const dy = h * 0.5 + (ty * 256 - centerWorld.y) * zoomScale;
          ctx.drawImage(entry.img, dx, dy, tileSizePx + 0.6, tileSizePx + 0.6);
        }
      }
    }
    ctx.restore();

    // Subtle dark vignette veil to ensure aviation overlays always pop
    ctx.fillStyle = 'rgba(7, 12, 22, 0.24)';
    ctx.fillRect(0, 0, w, h);

    // 3. Distance Rings from Active Runway Center (NM & SM)
    if (options.showRings) {
      const ringsNm = pxPerNm < 75
        ? [1.0, 2.0, 3.0, 4.0, 5.0]
        : [0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 4.0];
      ctx.save();
      for (const rNm of ringsNm) {
        const rPx = rNm * pxPerNm;
        if (rPx < 24 || rPx > Math.max(w, h) * 1.1) continue;

        ctx.beginPath();
        ctx.arc(pCenter.x, pCenter.y, rPx, 0, Math.PI * 2);
        ctx.strokeStyle = rNm % 1 === 0 ? 'rgba(56, 189, 248, 0.34)' : 'rgba(203, 213, 225, 0.2)';
        ctx.lineWidth = rNm % 1 === 0 ? 1.2 : 1;
        ctx.setLineDash(rNm % 1 === 0 ? [5, 5] : [3, 6]);
        ctx.stroke();

        const ang = Math.PI * 0.28;
        const lx = pCenter.x + Math.cos(ang) * rPx;
        const ly = pCenter.y + Math.sin(ang) * rPx;
        const label = `${rNm.toFixed(1)} NM / ${(rNm * SM_PER_NM).toFixed(2)} SM`;
        ctx.setLineDash([]);
        ctx.font = '600 10px ui-monospace, Menlo, monospace';
        const tw = ctx.measureText(label).width;
        if (lx - tw * 0.5 > 8 && lx + tw * 0.5 < w - 8 && ly > 72 && ly < h - 22) {
          ctx.fillStyle = 'rgba(8, 13, 24, 0.86)';
          ctx.fillRect(lx - tw * 0.5 - 4, ly - 7, tw + 8, 14);
          ctx.fillStyle = rNm % 1 === 0 ? '#7dd3fc' : '#cbd5e1';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(label, lx, ly);
        }
      }
      ctx.restore();
    }

    // 4. Draw Both KPHL Runways (Inactive subtle, Active bright)
    for (const r of Object.values(KPHL_RUNWAYS)) {
      const isActiveRwy = r.id === rwy.id;
      const pThr = latLonToPx(r.thrLat, r.thrLon);
      const pDer = latLonToPx(r.derLat, r.derLon);

      ctx.save();
      ctx.strokeStyle = isActiveRwy ? '#e2e8f0' : 'rgba(148, 163, 184, 0.45)';
      ctx.lineWidth = isActiveRwy ? 10 : 6;
      ctx.lineCap = 'butt';
      ctx.beginPath();
      ctx.moveTo(pThr.x, pThr.y);
      ctx.lineTo(pDer.x, pDer.y);
      ctx.stroke();

      ctx.strokeStyle = isActiveRwy ? '#1e293b' : '#0f172a';
      ctx.lineWidth = isActiveRwy ? 7.5 : 4;
      ctx.beginPath();
      ctx.moveTo(pThr.x, pThr.y);
      ctx.lineTo(pDer.x, pDer.y);
      ctx.stroke();

      if (isActiveRwy) {
        // Dashed centerline
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 1.2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(pThr.x, pThr.y);
        ctx.lineTo(pDer.x, pDer.y);
        ctx.stroke();
        ctx.setLineDash([]);

        // Extended approach centerline
        const pExt0 = relToPx(0, geometry.yBase - 0.6);
        const pExt1 = relToPx(0, geometry.yCrosswind + 0.4);
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.28)';
        ctx.lineWidth = 1;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(pExt0.x, pExt0.y);
        ctx.lineTo(pExt1.x, pExt1.y);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Runway label pill near threshold
      const labelTxt = r.label;
      ctx.font = isActiveRwy ? '700 10.5px ui-monospace, Menlo, monospace' : '600 9.5px ui-monospace, Menlo, monospace';
      const tw = ctx.measureText(labelTxt).width;
      const vx = pThr.x - pDer.x;
      const vy = pThr.y - pDer.y;
      const vLen = Math.max(1, Math.hypot(vx, vy));
      const lx = pThr.x + (vx / vLen) * 20;
      const ly = pThr.y + (vy / vLen) * 20;

      ctx.fillStyle = isActiveRwy ? 'rgba(2, 132, 199, 0.92)' : 'rgba(15, 23, 42, 0.78)';
      ctx.beginPath();
      ctx.roundRect(lx - tw * 0.5 - 5, ly - 8, tw + 10, 16, 4);
      ctx.fill();
      ctx.fillStyle = isActiveRwy ? '#ffffff' : '#94a3b8';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(labelTxt, lx, ly);

      ctx.restore();
    }

    // Active runway center dot
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(pCenter.x, pCenter.y, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // 5. Visual Pilot Cues (Abeam the Numbers & 45° Base Sightline)
    if (options.showCues) {
      const s = geometry.s;
      const pThr = relToPx(0, geometry.yThr);
      const pAbeam = relToPx(s * geometry.widthNm, geometry.yThr);
      const pBaseCorner = relToPx(s * geometry.widthNm, geometry.yBase);

      ctx.save();
      // Abeam the Numbers dashed line
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.65)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(pThr.x, pThr.y);
      ctx.lineTo(pAbeam.x, pAbeam.y);
      ctx.stroke();

      // 45° Base Sightline
      ctx.strokeStyle = 'rgba(251, 146, 60, 0.7)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(pThr.x, pThr.y);
      ctx.lineTo(pBaseCorner.x, pBaseCorner.y);
      ctx.stroke();

      // Labels
      ctx.setLineDash([]);
      ctx.font = '600 10px -apple-system, BlinkMacSystemFont, sans-serif';
      const abMx = (pThr.x + pAbeam.x) * 0.5;
      const abMy = (pThr.y + pAbeam.y) * 0.5;
      ctx.fillStyle = 'rgba(8, 13, 24, 0.88)';
      ctx.fillRect(abMx - 44, abMy - 8, 88, 15);
      ctx.fillStyle = '#fbbf24';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Abeam Numbers', abMx, abMy);

      const bMx = (pThr.x + pBaseCorner.x) * 0.5;
      const bMy = (pThr.y + pBaseCorner.y) * 0.5;
      ctx.fillStyle = 'rgba(8, 13, 24, 0.88)';
      ctx.fillRect(bMx - 38, bMy - 8, 76, 15);
      ctx.fillStyle = '#fb923c';
      ctx.fillText('45° Base Cue', bMx, bMy);
      ctx.restore();
    }

    // 6. Draw Pattern Legs (Straight + Curved Banked Turns)
    for (let i = 0; i < legs.length; i++) {
      const leg = legs[i];
      const isActive = i === sample.legIndex;

      if (leg.isTurn && leg.turn) {
        const tr = leg.turn;
        const arcSteps = 24;
        ctx.save();
        ctx.strokeStyle = leg.color;
        ctx.lineWidth = isActive ? 4.6 : 3.0;
        ctx.globalAlpha = isActive ? 1 : 0.92;
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (let k = 0; k <= arcSteps; k++) {
          const f = k / arcSteps;
          const ang = tr.startAngleMath + tr.sweepMath * f;
          const pt = relToPx(tr.cx + Math.cos(ang) * tr.radiusNm, tr.cy + Math.sin(ang) * tr.radiusNm);
          if (k === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        }
        ctx.stroke();

        // Roll-in dot
        const sPt = relToPx(tr.sx, tr.sy);
        ctx.fillStyle = isActive ? '#ffffff' : leg.color;
        ctx.beginPath();
        ctx.arc(sPt.x, sPt.y, isActive ? 3.8 : 2.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        if (options.showLegBadges) {
          const midAng = tr.startAngleMath + tr.sweepMath * 0.5;
          const mPt = relToPx(tr.cx + Math.cos(midAng) * tr.radiusNm, tr.cy + Math.sin(midAng) * tr.radiusNm);
          const cPt = relToPx(tr.cx, tr.cy);
          const dx = mPt.x - cPt.x;
          const dy = mPt.y - cPt.y;
          const dLen = Math.max(1, Math.hypot(dx, dy));
          const ox = (dx / dLen) * 22;
          const oy = (dy / dLen) * 22;

          const text = options.showCumTime
            ? `↻ ${Math.round(leg.durationSec)}s (${formatMinSec(leg.tEnd)})`
            : `↻ ${Math.round(leg.durationSec)}s`;

          ctx.save();
          ctx.font = '700 9.5px ui-monospace, Menlo, monospace';
          const tw = ctx.measureText(text).width;
          const rx = Math.max(8, Math.min(w - tw - 16, mPt.x + ox - tw * 0.5 - 4));
          const ry = Math.max(8, Math.min(h - 22, mPt.y + oy - 7));
          ctx.fillStyle = isActive ? 'rgba(15, 23, 42, 0.96)' : 'rgba(8, 13, 24, 0.88)';
          ctx.strokeStyle = isActive ? leg.color : 'rgba(148, 163, 184, 0.35)';
          ctx.lineWidth = isActive ? 1.5 : 1;
          ctx.beginPath();
          ctx.roundRect(rx, ry, tw + 8, 15, 4);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = isActive ? '#ffffff' : '#e2e8f0';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(text, rx + (tw + 8) * 0.5, ry + 7.5);
          ctx.restore();
        }
        continue;
      }

      const p0 = relToPx(leg.x0, leg.y0);
      const p1 = relToPx(leg.x1, leg.y1);

      ctx.save();
      ctx.strokeStyle = leg.color;
      ctx.lineWidth = isActive ? 4.6 : 3.0;
      ctx.globalAlpha = isActive ? 1 : 0.88;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();

      // Directional chevron
      const mx = (p0.x + p1.x) * 0.5;
      const my = (p0.y + p1.y) * 0.5;
      const ang = Math.atan2(p1.y - p0.y, p1.x - p0.x);
      if (Math.hypot(p1.x - p0.x, p1.y - p0.y) > 22) {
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

      if (options.showLegBadges && leg.key !== 'takeoff' && leg.key !== 'rollout') {
        const text = options.showCumTime
          ? `${leg.shortName} • ${Math.round(leg.durationSec)}s (${formatMinSec(leg.tEnd)})`
          : `${leg.shortName} • ${Math.round(leg.durationSec)}s`;

        // Offset slightly perpendicular to leg direction away from runway center
        const dx = p1.x - p0.x;
        const dy = p1.y - p0.y;
        const len = Math.max(1, Math.hypot(dx, dy));
        let nx = -dy / len;
        let ny = dx / len;
        // Point normal away from pattern center
        const toMidX = mx - pCenter.x;
        const toMidY = my - pCenter.y;
        if (nx * toMidX + ny * toMidY < 0) {
          nx = -nx;
          ny = -ny;
        }
        const ox = nx * 20;
        const oy = ny * 20;

        ctx.save();
        ctx.font = '700 10px ui-monospace, Menlo, monospace';
        const tw = ctx.measureText(text).width;
        const rx = Math.max(8, Math.min(w - tw - 18, mx + ox - tw * 0.5 - 5));
        const ry = Math.max(8, Math.min(h - 24, my + oy - 8));
        ctx.fillStyle = isActive ? 'rgba(15, 23, 42, 0.96)' : 'rgba(8, 13, 24, 0.88)';
        ctx.strokeStyle = isActive ? leg.color : 'rgba(148, 163, 184, 0.35)';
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

    // 7. Aircraft & Wind Crab Vector (True Heading on North-Up Map)
    const acPt = relToPx(sample.x, sample.y);
    const acTrueTrackDeg = normDeg(rwy.trueHdgDeg + sample.trackDeg);
    const acTrueHdgDeg = normDeg(rwy.trueHdgDeg + sample.hdgRelDeg);

    if (options.showCrab && sample.leg.key !== 'takeoff' && sample.leg.key !== 'rollout') {
      const vecLen = 36;
      const trkRad = (acTrueTrackDeg * Math.PI) / 180;
      const hdgRad = (acTrueHdgDeg * Math.PI) / 180;

      ctx.save();
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.55)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(acPt.x, acPt.y);
      ctx.lineTo(acPt.x + Math.sin(trkRad) * vecLen, acPt.y - Math.cos(trkRad) * vecLen);
      ctx.stroke();

      ctx.setLineDash([]);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(acPt.x, acPt.y);
      ctx.lineTo(acPt.x + Math.sin(hdgRad) * vecLen, acPt.y - Math.cos(hdgRad) * vecLen);
      ctx.stroke();
      ctx.restore();
    }

    drawAirplaneIcon(ctx, acPt.x, acPt.y, acTrueHdgDeg, sample.leg.color, params.aircraft.id);

    if (options.showCumTime) {
      const cumText = `T+${formatMinSec(sample.t)} (${Math.round(sample.t)}s)`;
      ctx.save();
      ctx.font = '700 10.5px ui-monospace, Menlo, monospace';
      const cTw = ctx.measureText(cumText).width;
      const cBx = Math.max(8, Math.min(w - cTw - 18, acPt.x + 16));
      const cBy = Math.max(8, Math.min(h - 24, acPt.y - 18));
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

    // 8. Top-Left North Arrow & Wind Badge
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(12, 12, 154, 46, 7);
    ctx.fill();
    ctx.stroke();

    // Mini North indicator
    ctx.font = '800 10px -apple-system, sans-serif';
    ctx.fillStyle = '#e2e8f0';
    ctx.textAlign = 'center';
    ctx.fillText('N', 26, 24);
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(26, 28);
    ctx.lineTo(22, 37);
    ctx.lineTo(26, 35);
    ctx.lineTo(30, 37);
    ctx.closePath();
    ctx.fill();

    // Wind info
    ctx.font = '700 9.5px -apple-system, sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.textAlign = 'left';
    ctx.fillText('WIND (MAG)', 44, 25);

    const windMagDeg = normDeg(rwy.magHdgDeg + wind.dirRelDeg);
    const windTrueDeg = normDeg(rwy.trueHdgDeg + wind.dirRelDeg);
    ctx.font = '700 11.5px ui-monospace, Menlo, monospace';
    ctx.fillStyle = wind.speedKt > 0 ? '#38bdf8' : '#64748b';
    ctx.fillText(
      wind.speedKt > 0 ? `${formatHdg(windMagDeg)} / ${wind.speedKt}kt` : 'CALM',
      44, 43
    );

    if (wind.speedKt > 0) {
      const ax = 148, ay = 35;
      const blowRad = ((windTrueDeg + 180) * Math.PI) / 180;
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

    // 9. Top-Right Pattern Dimensions HUD
    ctx.save();
    const hudW = 172;
    const hudH = 68;
    const hudX = w - hudW - 12;
    const hudY = 12;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(hudX, hudY, hudW, hudH, 7);
    ctx.fill();
    ctx.stroke();

    ctx.font = '700 9.5px -apple-system, sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.textAlign = 'left';
    ctx.fillText(`KPHL ${rwy.label} PATTERN`, hudX + 10, hudY + 14);

    ctx.font = '600 10.5px ui-monospace, Menlo, monospace';
    ctx.fillStyle = '#34d399';
    ctx.fillText(`W: ${geometry.patternWidthNm.toFixed(2)} NM / ${geometry.patternWidthSm.toFixed(2)} SM`, hudX + 10, hudY + 30);
    ctx.fillStyle = '#7dd3fc';
    ctx.fillText(`L: ${geometry.patternLengthNm.toFixed(2)} NM / ${geometry.patternLengthSm.toFixed(2)} SM`, hudX + 10, hudY + 45);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(`Σ: ${pattern.totalDistNm.toFixed(2)} NM • ${formatMinSec(pattern.totalTimeSec)}`, hudX + 10, hudY + 60);
    ctx.restore();

    // 10. Bottom-Right Subtle Map Attribution
    ctx.save();
    const attrTxt = options.basemap === 'streets' ? 'Map © OpenStreetMap' : 'Imagery © Esri';
    ctx.font = '500 9.5px -apple-system, sans-serif';
    const aTw = ctx.measureText(attrTxt).width;
    ctx.fillStyle = 'rgba(8, 13, 24, 0.72)';
    ctx.fillRect(w - aTw - 14, h - 18, aTw + 10, 14);
    ctx.fillStyle = '#94a3b8';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(attrTxt, w - 9, h - 11);
    ctx.restore();
  }

  window.PhlRenderer = {
    KPHL_RUNWAYS,
    setTileLoadCallback,
    renderPhlPlanView
  };
})();
