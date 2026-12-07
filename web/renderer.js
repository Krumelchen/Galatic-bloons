// Galactic Bloons - High-Craft 2.5D Canvas Renderer, Map Cache & Thumbnail Generator
(function () {
  if (typeof CanvasRenderingContext2D !== "undefined" && !CanvasRenderingContext2D.prototype.roundRect) {
    CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
      let rad = typeof r === "number" ? r : (Array.isArray(r) ? r[0] : 0);
      rad = Math.max(0, Math.min(rad, Math.abs(w) * 0.5, Math.abs(h) * 0.5));
      this.moveTo(x + rad, y);
      this.arcTo(x + w, y, x + w, y + h, rad);
      this.arcTo(x + w, y + h, x, y + h, rad);
      this.arcTo(x, y + h, x, y, rad);
      this.arcTo(x, y, x + w, y, rad);
      this.closePath();
      return this;
    };
  }

  let mapCacheCanvas = null;
  let mapCacheKey = "";
  const towerThumbCache = Object.create(null);
  const enemyThumbCache = Object.create(null);
  let weatherParticles = [];
  let weatherMapKey = "";

  const DECOR_POS = [
    [-0.55,-0.35],[1.2,-0.55],[3.5,-0.58],[5.8,-0.55],[8.2,-0.58],[10.6,-0.55],[13.0,-0.58],[15.55,-0.35],
    [-0.58,0.8],[-0.55,7.0],[-0.58,8.35],
    [15.58,0.8],[15.55,7.0],[15.58,8.35],
    [1.4,8.58],[3.8,8.55],[6.2,8.58],[8.8,8.55],[11.4,8.58],[13.8,8.55]
  ].map(([c, r]) => ({
    x: GRID.ox + c * GRID.tile + GRID.tile / 2,
    y: GRID.oy + r * GRID.tile + GRID.tile / 2
  }));

  function drawShadow(tCtx, x, y, rx, ry) {
    const grad = tCtx.createRadialGradient(x, y + 4, 0, x, y + 4, Math.max(2, rx));
    grad.addColorStop(0, "rgba(0,0,0,0.42)");
    grad.addColorStop(0.6, "rgba(0,0,0,0.18)");
    grad.addColorStop(1, "rgba(0,0,0,0)");
    tCtx.fillStyle = grad;
    tCtx.beginPath();
    tCtx.ellipse(x, y + 4, rx, ry * 0.5, 0, 0, Math.PI * 2);
    tCtx.fill();
  }

  function invalidateMapCache() {
    mapCacheKey = "";
  }

  function ensureMapCache(mapKey, renderScale) {
    const targetKey = `${mapKey}@${renderScale.toFixed(2)}`;
    if (mapCacheCanvas && mapCacheKey === targetKey) return mapCacheCanvas;
    if (!mapCacheCanvas) mapCacheCanvas = document.createElement("canvas");
    mapCacheCanvas.width = Math.round(LOGICAL_W * renderScale);
    mapCacheCanvas.height = Math.round(LOGICAL_H * renderScale);
    const mctx = mapCacheCanvas.getContext("2d");
    mctx.setTransform(renderScale, 0, 0, renderScale, 0, 0);
    renderStaticMap(mctx, mapKey);
    mapCacheKey = targetKey;
    return mapCacheCanvas;
  }

  function renderStaticMap(c, mapKey) {
    const map = MAPS[mapKey] || MAPS.grass;
    const pathPx = map.path.map(([col, row]) => toPx(col, row));
    const spotSet = new Set(map.spots);
    const pad = 20;
    const bx = GRID.ox - pad;
    const by = GRID.oy - pad;
    const bw = GRID.cols * GRID.tile + pad * 2;
    const bh = GRID.rows * GRID.tile + pad * 2;

    c.shadowColor = "rgba(0,0,0,0.45)";
    c.shadowBlur = 24;
    c.fillStyle = "#1c1209";
    c.beginPath();
    c.roundRect(bx - 4, by - 4, bw + 8, bh + 8, 16);
    c.fill();
    c.shadowBlur = 0;

    c.save();
    c.beginPath();
    c.roundRect(bx, by, bw, bh, 14);
    c.clip();

    const bgGrad = c.createRadialGradient(bx + bw / 2, by + bh / 2, 0, bx + bw / 2, by + bh / 2, bw * 0.72);
    if (mapKey === "grass") {
      bgGrad.addColorStop(0, "#68c738");
      bgGrad.addColorStop(0.58, "#4ca927");
      bgGrad.addColorStop(1, "#2f7418");
    } else if (mapKey === "desert") {
      bgGrad.addColorStop(0, "#e2884b");
      bgGrad.addColorStop(0.6, "#c2612e");
      bgGrad.addColorStop(1, "#863814");
    } else if (mapKey === "frozen") {
      bgGrad.addColorStop(0, "#ddf3ff");
      bgGrad.addColorStop(0.6, "#a4d7f5");
      bgGrad.addColorStop(1, "#5c9bc9");
    } else if (mapKey === "space") {
      bgGrad.addColorStop(0, "#262a4b");
      bgGrad.addColorStop(0.6, "#151830");
      bgGrad.addColorStop(1, "#090b1a");
    } else if (mapKey === "volcano") {
      bgGrad.addColorStop(0, "#4e1d15");
      bgGrad.addColorStop(0.58, "#2c110d");
      bgGrad.addColorStop(1, "#160705");
    } else {
      bgGrad.addColorStop(0, "#25144a");
      bgGrad.addColorStop(0.58, "#140b2e");
      bgGrad.addColorStop(1, "#070314");
    }
    c.fillStyle = bgGrad;
    c.fillRect(bx, by, bw, bh);

    // Biome background motifs
    if (mapKey === "grass") {
      for (let i = 0; i < 10; i++) {
        const px = bx + ((i * 181 + 70) % 940) + 20;
        const py = by + ((i * 233 + 50) % 480) + 20;
        c.fillStyle = i % 2 === 0 ? "rgba(176, 246, 98, 0.17)" : "rgba(24, 86, 14, 0.12)";
        c.beginPath();
        c.ellipse(px, py, 58 + (i % 3) * 18, 30 + (i % 2) * 14, (i * 0.45) % Math.PI, 0, Math.PI * 2);
        c.fill();
      }
      // Corner meadow pond
      const pGrad = c.createRadialGradient(bx + 120, by + 95, 6, bx + 120, by + 95, 72);
      pGrad.addColorStop(0, "#67e8f9");
      pGrad.addColorStop(0.65, "#0284c7");
      pGrad.addColorStop(1, "#0369a1");
      c.fillStyle = "#d9c28f";
      c.beginPath();
      c.ellipse(bx + 120, by + 95, 74, 42, -0.18, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = pGrad;
      c.beginPath();
      c.ellipse(bx + 120, by + 95, 65, 34, -0.18, 0, Math.PI * 2);
      c.fill();
      // Lily pads
      c.fillStyle = "#22c55e";
      c.beginPath(); c.arc(bx + 96, by + 88, 7, 0.3, Math.PI * 1.9); c.lineTo(bx + 96, by + 88); c.fill();
      c.beginPath(); c.arc(bx + 148, by + 102, 6, 1.2, Math.PI * 2.8); c.lineTo(bx + 148, by + 102); c.fill();
    } else if (mapKey === "desert") {
      for (let i = 0; i < 5; i++) {
        const y0 = by + 70 + i * 105;
        c.fillStyle = i % 2 === 0 ? "rgba(255, 206, 145, 0.14)" : "rgba(92, 34, 12, 0.15)";
        c.beginPath();
        c.moveTo(bx, y0);
        c.bezierCurveTo(bx + bw * 0.3, y0 - 24, bx + bw * 0.65, y0 + 26, bx + bw, y0 - 10);
        c.lineTo(bx + bw, y0 + 40);
        c.bezierCurveTo(bx + bw * 0.6, y0 + 58, bx + bw * 0.3, y0 + 14, bx, y0 + 34);
        c.closePath();
        c.fill();
      }
      // Oasis pool bottom-left
      c.fillStyle = "#38bdf8";
      c.beginPath(); c.ellipse(bx + 108, by + bh - 82, 54, 28, 0.2, 0, Math.PI * 2); c.fill();
      c.strokeStyle = "#fde68a"; c.lineWidth = 4; c.stroke();
    } else if (mapKey === "frozen") {
      c.fillStyle = "rgba(255, 255, 255, 0.15)";
      for (let i = 0; i < 4; i++) {
        const sx = bx + i * 260;
        c.beginPath();
        c.moveTo(sx, by); c.lineTo(sx + 90, by);
        c.lineTo(sx - 120, by + bh); c.lineTo(sx - 210, by + bh);
        c.closePath(); c.fill();
      }
      for (let i = 0; i < 6; i++) {
        const fx = bx + ((i * 197 + 90) % 920) + 40;
        const fy = by + ((i * 149 + 60) % 460) + 40;
        c.strokeStyle = "rgba(38, 104, 158, 0.26)";
        c.lineWidth = 1.8;
        c.beginPath();
        c.moveTo(fx, fy); c.lineTo(fx + 26, fy + 12); c.lineTo(fx + 44, fy + 4);
        c.moveTo(fx + 26, fy + 12); c.lineTo(fx + 33, fy + 30);
        c.stroke();
      }
    } else if (mapKey === "space") {
      const nebulae = [
        [0.22, 0.28, 175, "rgba(139, 92, 246, 0.18)"],
        [0.76, 0.32, 195, "rgba(56, 189, 248, 0.14)"],
        [0.52, 0.78, 165, "rgba(236, 72, 153, 0.11)"]
      ];
      for (const [nx, ny, nr, nc] of nebulae) {
        const ng = c.createRadialGradient(bx + bw * nx, by + bh * ny, 8, bx + bw * nx, by + bh * ny, nr);
        ng.addColorStop(0, nc); ng.addColorStop(1, "rgba(0,0,0,0)");
        c.fillStyle = ng;
        c.beginPath(); c.arc(bx + bw * nx, by + bh * ny, nr, 0, Math.PI * 2); c.fill();
      }
    } else if (mapKey === "volcano") {
      // Glowing magma pools & obsidian cracks
      for (const [lx, ly, lr] of [[0.14, 0.22, 68], [0.86, 0.78, 76], [0.46, 0.12, 54]]) {
        const lg = c.createRadialGradient(bx + bw * lx, by + bh * ly, 4, bx + bw * lx, by + bh * ly, lr);
        lg.addColorStop(0, "#fde047");
        lg.addColorStop(0.35, "#f97316");
        lg.addColorStop(0.75, "rgba(220, 38, 38, 0.45)");
        lg.addColorStop(1, "rgba(0,0,0,0)");
        c.fillStyle = lg;
        c.beginPath(); c.arc(bx + bw * lx, by + bh * ly, lr, 0, Math.PI * 2); c.fill();
      }
      c.strokeStyle = "rgba(251, 146, 60, 0.28)";
      c.lineWidth = 2;
      for (let i = 0; i < 8; i++) {
        const cx0 = bx + ((i * 157 + 45) % 900);
        const cy0 = by + ((i * 211 + 35) % 480);
        c.beginPath();
        c.moveTo(cx0, cy0);
        c.lineTo(cx0 + 28, cy0 + 18);
        c.lineTo(cx0 + 52, cy0 + 6);
        c.stroke();
      }
    } else {
      // Neon Synthwave Grid
      c.strokeStyle = "rgba(34, 211, 238, 0.13)";
      c.lineWidth = 1;
      for (let gx = bx; gx <= bx + bw; gx += 30) {
        c.beginPath(); c.moveTo(gx, by); c.lineTo(gx, by + bh); c.stroke();
      }
      for (let gy = by; gy <= by + bh; gy += 30) {
        c.beginPath(); c.moveTo(bx, gy); c.lineTo(bx + bw, gy); c.stroke();
      }
      const ng = c.createRadialGradient(bx + bw * 0.5, by + bh * 0.5, 20, bx + bw * 0.5, by + bh * 0.5, 360);
      ng.addColorStop(0, "rgba(232, 121, 249, 0.16)");
      ng.addColorStop(1, "rgba(0,0,0,0)");
      c.fillStyle = ng;
      c.fillRect(bx, by, bw, bh);
    }

    // Fine per-tile micro-details on non-path / non-spot tiles
    for (let r = 0; r < GRID.rows; r++) {
      for (let col = 0; col < GRID.cols; col++) {
        const key = `${col},${r}`;
        if (map.path.some(p => p[0] === col && p[1] === r) || spotSet.has(key)) continue;
        const x = GRID.ox + col * GRID.tile;
        const y = GRID.oy + r * GRID.tile;
        const seed = col * 43 + r * 97;
        const dx = x + 14 + (seed % 28);
        const dy = y + 14 + ((seed * 3) % 28);

        if (mapKey === "grass" && seed % 3 !== 0) {
          c.strokeStyle = seed % 2 === 0 ? "rgba(154, 242, 92, 0.55)" : "rgba(32, 102, 22, 0.48)";
          c.lineWidth = 1.4;
          c.lineCap = "round";
          c.beginPath();
          c.moveTo(dx - 3, dy + 3); c.quadraticCurveTo(dx - 5, dy - 3, dx - 6, dy - 6);
          c.moveTo(dx, dy + 3); c.quadraticCurveTo(dx, dy - 4, dx + 1, dy - 7);
          c.moveTo(dx + 3, dy + 3); c.quadraticCurveTo(dx + 5, dy - 2, dx + 6, dy - 5);
          c.stroke();
        } else if (mapKey === "desert" && seed % 4 === 0) {
          c.fillStyle = seed % 8 === 0 ? "#a16244" : "#c88a5b";
          c.beginPath(); c.ellipse(dx, dy, 4, 2.4, -0.3, 0, Math.PI * 2); c.fill();
        } else if (mapKey === "frozen" && seed % 4 === 0) {
          c.strokeStyle = "rgba(255, 255, 255, 0.55)";
          c.lineWidth = 1;
          for (let a = 0; a < 3; a++) {
            const ang = (a * Math.PI) / 3;
            c.beginPath();
            c.moveTo(dx - Math.cos(ang) * 4, dy - Math.sin(ang) * 4);
            c.lineTo(dx + Math.cos(ang) * 4, dy + Math.sin(ang) * 4);
            c.stroke();
          }
        } else if (mapKey === "space" && seed % 5 === 0) {
          const cr = 7 + (seed % 6);
          c.fillStyle = "rgba(8, 10, 22, 0.42)";
          c.beginPath(); c.ellipse(dx, dy, cr, cr * 0.72, 0.2, 0, Math.PI * 2); c.fill();
        }
      }
    }

    // Vignette
    const vig = c.createRadialGradient(bx + bw / 2, by + bh / 2, bw * 0.28, bx + bw / 2, by + bh / 2, bw * 0.72);
    vig.addColorStop(0, "rgba(0,0,0,0)");
    vig.addColorStop(1, mapKey === "frozen" ? "rgba(18,52,88,0.22)" : "rgba(0,0,0,0.32)");
    c.fillStyle = vig;
    c.fillRect(bx, by, bw, bh);
    c.restore();

    // Smooth Curved Road (matches Bézier enemy movement!)
    if (pathPx.length >= 2) {
      const t = map.theme;
      c.save();
      c.lineCap = "round";
      c.lineJoin = "round";

      // Soft ground shadow under curb
      traceSmoothPath(c, pathPx);
      c.strokeStyle = "rgba(0,0,0,0.34)";
      c.lineWidth = GRID.tile + 2;
      c.stroke();

      // Outer curb
      traceSmoothPath(c, pathPx);
      c.strokeStyle = t.curb;
      c.lineWidth = GRID.tile - 4;
      c.stroke();

      // Mid road
      traceSmoothPath(c, pathPx);
      c.strokeStyle = t.path2;
      c.lineWidth = GRID.tile - 10;
      c.stroke();

      // Inner core
      traceSmoothPath(c, pathPx);
      c.strokeStyle = t.path1;
      c.lineWidth = GRID.tile - 18;
      c.stroke();

      // Neon / Volcano center rail accent
      if (mapKey === "neon") {
        traceSmoothPath(c, pathPx);
        c.strokeStyle = "rgba(232, 121, 249, 0.5)";
        c.lineWidth = 3;
        c.stroke();
      } else if (mapKey === "volcano") {
        traceSmoothPath(c, pathPx);
        c.strokeStyle = "rgba(251, 146, 60, 0.24)";
        c.lineWidth = 4;
        c.stroke();
      }
      c.restore();
    }

    // Build Spot Pads
    const spotStyle = {
      grass:   { fill: "rgba(225, 255, 195, 0.14)", stroke: "rgba(255, 255, 255, 0.30)" },
      desert:  { fill: "rgba(255, 224, 175, 0.14)", stroke: "rgba(120, 53, 15, 0.36)" },
      frozen:  { fill: "rgba(255, 255, 255, 0.20)", stroke: "rgba(14, 116, 144, 0.40)" },
      space:   { fill: "rgba(103, 232, 249, 0.08)", stroke: "rgba(103, 232, 249, 0.32)" },
      volcano: { fill: "rgba(251, 146, 60, 0.10)",  stroke: "rgba(251, 146, 60, 0.38)" },
      neon:    { fill: "rgba(34, 211, 238, 0.09)",  stroke: "rgba(232, 121, 249, 0.38)" }
    }[mapKey] || { fill: "rgba(255,255,255,0.12)", stroke: "rgba(255,255,255,0.28)" };

    for (const key of map.spots) {
      const [col, row] = key.split(",").map(Number);
      const x = GRID.ox + col * GRID.tile;
      const y = GRID.oy + row * GRID.tile;
      c.fillStyle = spotStyle.fill;
      c.beginPath(); c.roundRect(x + 4, y + 4, GRID.tile - 8, GRID.tile - 8, 9); c.fill();
      c.strokeStyle = spotStyle.stroke;
      c.lineWidth = 1.25;
      c.setLineDash([5, 4]);
      c.beginPath(); c.roundRect(x + 6, y + 6, GRID.tile - 12, GRID.tile - 12, 7); c.stroke();
      c.setLineDash([]);
    }
  }

  function drawMapLayer(tCtx, state, renderScale, nowSec) {
    const mapKey = state.mapKey || "grass";
    const map = MAPS[mapKey] || MAPS.grass;
    const cache = ensureMapCache(mapKey, renderScale);
    tCtx.drawImage(cache, 0, 0, LOGICAL_W, LOGICAL_H);

    // Subtle animated biome layer
    if (mapKey === "space" || mapKey === "neon") {
      const count = mapKey === "space" ? 65 : 35;
      for (let i = 0; i < count; i++) {
        const sx = 24 + ((i * 173 + 41) % 976);
        const sy = 24 + ((i * 293 + 83) % 528);
        const tw = 0.4 + 0.6 * Math.sin(nowSec * (1.5 + (i % 4) * 0.4) + i * 1.7);
        tCtx.fillStyle = mapKey === "neon"
          ? `rgba(103, 232, 249, ${0.15 + tw * 0.4})`
          : `rgba(255, 255, 255, ${0.22 + tw * 0.55})`;
        tCtx.beginPath();
        tCtx.arc(sx, sy, i % 7 === 0 ? 1.8 : 1.1, 0, Math.PI * 2);
        tCtx.fill();
      }
    } else if (mapKey === "frozen") {
      // Polar aurora shimmer
      const ag = tCtx.createLinearGradient(0, 16, LOGICAL_W, 120);
      ag.addColorStop(0, "rgba(52, 211, 153, 0)");
      ag.addColorStop(0.35, `rgba(52, 211, 153, ${0.07 + 0.04 * Math.sin(nowSec * 1.2)})`);
      ag.addColorStop(0.68, `rgba(56, 189, 248, ${0.07 + 0.04 * Math.cos(nowSec * 1.1)})`);
      ag.addColorStop(1, "rgba(168, 85, 247, 0)");
      tCtx.fillStyle = ag;
      tCtx.fillRect(16, 12, LOGICAL_W - 32, 110);
    }

    const pathPx = map.path.map(([col, row]) => toPx(col, row));
    if (pathPx.length >= 2) {
      // Animated flow dashes along road when wave is idle
      tCtx.save();
      traceSmoothPath(tCtx, pathPx);
      tCtx.strokeStyle = mapKey === "neon"
        ? "rgba(34, 211, 238, 0.35)"
        : state.waveSpawning ? "rgba(255,255,255,0.08)" : "rgba(255,255,255,0.28)";
      tCtx.lineWidth = 2.5;
      tCtx.setLineDash([8, 18]);
      tCtx.lineDashOffset = -nowSec * 36;
      tCtx.stroke();
      tCtx.setLineDash([]);
      tCtx.restore();

      // Entry Portal
      const startPt = pathPx[0];
      const nextPt = pathPx[1];
      const startAng = Math.atan2(nextPt.y - startPt.y, nextPt.x - startPt.x);
      tCtx.save();
      tCtx.translate(startPt.x, startPt.y);
      tCtx.rotate(startAng);
      const portalGlow = tCtx.createRadialGradient(-4, 0, 2, -4, 0, 28);
      portalGlow.addColorStop(0, "rgba(103, 232, 249, 0.78)");
      portalGlow.addColorStop(0.55, "rgba(139, 92, 246, 0.34)");
      portalGlow.addColorStop(1, "rgba(0,0,0,0)");
      tCtx.fillStyle = portalGlow;
      tCtx.beginPath(); tCtx.arc(-4, 0, 28, 0, Math.PI * 2); tCtx.fill();

      tCtx.fillStyle = "#1e1b4b";
      tCtx.strokeStyle = "#38bdf8";
      tCtx.lineWidth = 2.4;
      tCtx.beginPath(); tCtx.ellipse(-8, 0, 10, 21, 0, 0, Math.PI * 2); tCtx.fill(); tCtx.stroke();

      tCtx.strokeStyle = "#c084fc";
      tCtx.lineWidth = 2;
      tCtx.setLineDash([6, 4]);
      tCtx.lineDashOffset = -nowSec * 26;
      tCtx.beginPath(); tCtx.ellipse(-8, 0, 6.5, 16, 0, 0, Math.PI * 2); tCtx.stroke();
      tCtx.setLineDash([]);

      tCtx.strokeStyle = `rgba(224, 242, 254, ${0.5 + 0.38 * Math.sin(nowSec * 4)})`;
      tCtx.lineWidth = 2.4;
      tCtx.lineCap = "round";
      tCtx.beginPath(); tCtx.moveTo(6, -6); tCtx.lineTo(13, 0); tCtx.lineTo(6, 6); tCtx.stroke();
      tCtx.restore();

      // Exit Fortress Core with HP & Shield Arcs
      const endPt = pathPx[pathPx.length - 1];
      const hpRatio = state.maxCore ? Math.max(0, Math.min(1, state.core / state.maxCore)) : 1;
      const shRatio = state.maxShield ? Math.max(0, Math.min(1, (state.shield || 0) / state.maxShield)) : 0;
      const pulse = 0.5 + 0.5 * Math.sin(nowSec * 3.8);
      const coreColor = hpRatio > 0.35 ? "#ff4d79" : "#ef4444";

      tCtx.save();
      tCtx.translate(endPt.x, endPt.y);
      const coreAura = tCtx.createRadialGradient(0, 0, 4, 0, 0, 34);
      coreAura.addColorStop(0, hpRatio > 0.35 ? `rgba(255, 92, 138, ${0.34 + pulse * 0.2})` : `rgba(239, 68, 68, ${0.46 + pulse * 0.3})`);
      coreAura.addColorStop(1, "rgba(0,0,0,0)");
      tCtx.fillStyle = coreAura;
      tCtx.beginPath(); tCtx.arc(0, 0, 34, 0, Math.PI * 2); tCtx.fill();

      tCtx.fillStyle = "#1f2937";
      tCtx.strokeStyle = "#475569";
      tCtx.lineWidth = 2.5;
      tCtx.beginPath(); tCtx.arc(0, 0, 21, 0, Math.PI * 2); tCtx.fill(); tCtx.stroke();

      // HP Ring
      tCtx.strokeStyle = hpRatio > 0.5 ? "#4ade80" : hpRatio > 0.25 ? "#fbbf24" : "#f43f5e";
      tCtx.lineWidth = 3;
      tCtx.beginPath();
      tCtx.arc(0, 0, 21, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * hpRatio);
      tCtx.stroke();

      // Shield Ring
      if (shRatio > 0) {
        tCtx.strokeStyle = "#38bdf8";
        tCtx.shadowColor = "#38bdf8";
        tCtx.shadowBlur = 8;
        tCtx.lineWidth = 3;
        tCtx.beginPath();
        tCtx.arc(0, 0, 25.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * shRatio);
        tCtx.stroke();
        tCtx.shadowBlur = 0;
      }

      const hs = 1 + pulse * 0.08;
      tCtx.scale(hs, hs);
      const hg = tCtx.createRadialGradient(-3, -4, 1, 0, 1, 14);
      hg.addColorStop(0, "#ffd1dc");
      hg.addColorStop(0.35, coreColor);
      hg.addColorStop(1, "#9f1239");
      tCtx.fillStyle = hg;
      tCtx.strokeStyle = "#4c0519";
      tCtx.lineWidth = 1.6;
      tCtx.beginPath();
      tCtx.moveTo(0, 10);
      tCtx.bezierCurveTo(-13, 2, -13, -10, -5.5, -10);
      tCtx.bezierCurveTo(-2, -10, 0, -6.5, 0, -4.5);
      tCtx.bezierCurveTo(0, -6.5, 2, -10, 5.5, -10);
      tCtx.bezierCurveTo(13, -10, 13, 2, 0, 10);
      tCtx.closePath();
      tCtx.fill(); tCtx.stroke();
      tCtx.fillStyle = "rgba(255,255,255,0.7)";
      tCtx.beginPath(); tCtx.ellipse(-4.5, -5.2, 2.4, 1.4, -0.5, 0, Math.PI * 2); tCtx.fill();
      tCtx.restore();
    }
  }

  function updateAmbientWeather(mapKey, realDt) {
    if (weatherMapKey !== mapKey) {
      weatherMapKey = mapKey;
      weatherParticles = [];
      for (let i = 0; i < 36; i++) {
        weatherParticles.push({
          x: Math.random() * LOGICAL_W,
          y: Math.random() * LOGICAL_H,
          size: 1.4 + Math.random() * 2.4,
          phase: Math.random() * Math.PI * 2,
          speed: 0.6 + Math.random() * 0.8
        });
      }
    }
    for (const p of weatherParticles) {
      p.phase += realDt * 2.1;
      if (mapKey === "frozen") {
        p.x += Math.sin(p.phase) * 14 * realDt;
        p.y += 28 * p.speed * realDt;
      } else if (mapKey === "desert") {
        p.x += 46 * p.speed * realDt;
        p.y += Math.sin(p.phase) * 10 * realDt;
      } else if (mapKey === "volcano" || mapKey === "neon") {
        p.x += Math.sin(p.phase) * 12 * realDt;
        p.y -= 26 * p.speed * realDt;
      } else {
        p.x += Math.cos(p.phase * 0.7) * 14 * realDt;
        p.y += Math.sin(p.phase) * 10 * realDt;
      }
      if (p.x < 0) p.x += LOGICAL_W;
      if (p.x > LOGICAL_W) p.x -= LOGICAL_W;
      if (p.y < 0) p.y += LOGICAL_H;
      if (p.y > LOGICAL_H) p.y -= LOGICAL_H;
    }
  }

  function drawAmbientWeather(tCtx, mapKey) {
    tCtx.save();
    for (const p of weatherParticles) {
      const tw = 0.35 + 0.45 * Math.sin(p.phase);
      tCtx.globalAlpha = tw;
      if (mapKey === "grass") {
        tCtx.fillStyle = p.size > 2.8 ? "#fef08a" : "#ffffff";
      } else if (mapKey === "desert") {
        tCtx.fillStyle = "#fde68a";
      } else if (mapKey === "frozen") {
        tCtx.fillStyle = "#ffffff";
      } else if (mapKey === "volcano") {
        tCtx.fillStyle = p.size > 2.6 ? "#fb923c" : "#fde047";
      } else if (mapKey === "neon") {
        tCtx.fillStyle = p.size > 2.6 ? "#f472b6" : "#22d3ee";
      } else {
        tCtx.fillStyle = "#a5f3fc";
      }
      tCtx.beginPath();
      tCtx.arc(p.x, p.y, p.size * 0.75, 0, Math.PI * 2);
      tCtx.fill();
    }
    tCtx.restore();
  }

  function drawDecorations(tCtx, mapKey, nowSec) {
    DECOR_POS.forEach((p, idx) => {
      tCtx.save();
      const s = 0.94 + (idx % 3) * 0.1;
      tCtx.translate(p.x, p.y);
      tCtx.scale(s, s);
      tCtx.fillStyle = "rgba(0,0,0,0.25)";
      tCtx.beginPath(); tCtx.ellipse(2, 11, 14, 5.5, 0, 0, Math.PI * 2); tCtx.fill();

      if (mapKey === "grass") {
        tCtx.fillStyle = "#5c3a1a"; tCtx.strokeStyle = "#2b1808"; tCtx.lineWidth = 1.3;
        tCtx.beginPath(); tCtx.roundRect(-4, -1, 8, 13, 2.5); tCtx.fill(); tCtx.stroke();
        tCtx.fillStyle = "#248f31"; tCtx.strokeStyle = "#124217";
        tCtx.beginPath(); tCtx.arc(-5, -8, 10.5, 0, Math.PI * 2); tCtx.fill(); tCtx.stroke();
        tCtx.beginPath(); tCtx.arc(5.5, -8, 10, 0, Math.PI * 2); tCtx.fill(); tCtx.stroke();
        tCtx.fillStyle = "#34b242";
        tCtx.beginPath(); tCtx.arc(0, -11, 12.5, 0, Math.PI * 2); tCtx.fill(); tCtx.stroke();
        tCtx.fillStyle = "#62d65d";
        tCtx.beginPath(); tCtx.arc(-3.5, -13.5, 6.5, 0, Math.PI * 2); tCtx.fill();
      } else if (mapKey === "desert") {
        tCtx.fillStyle = "#4d9e3c"; tCtx.strokeStyle = "#183b12"; tCtx.lineWidth = 1.3;
        tCtx.beginPath(); tCtx.roundRect(-10, -5, 6, 8, 3); tCtx.fill(); tCtx.stroke();
        tCtx.beginPath(); tCtx.roundRect(4, -8, 6, 9, 3); tCtx.fill(); tCtx.stroke();
        tCtx.beginPath(); tCtx.roundRect(-4, -13, 8, 24, 4); tCtx.fill(); tCtx.stroke();
        tCtx.fillStyle = idx % 2 === 0 ? "#ff5c8a" : "#fbbf24";
        tCtx.beginPath(); tCtx.arc(0, -14.5, 3, 0, Math.PI * 2); tCtx.fill();
      } else if (mapKey === "frozen") {
        if (idx % 2 === 0) {
          tCtx.fillStyle = "#5c3a1a";
          tCtx.beginPath(); tCtx.roundRect(-3, 4, 6, 8, 2); tCtx.fill();
          for (const [tw, ty, th] of [[13, 5, 12], [11, -2, 12], [8.5, -9, 12]]) {
            tCtx.fillStyle = "#1b5e4a"; tCtx.strokeStyle = "#0b2e24"; tCtx.lineWidth = 1.2;
            tCtx.beginPath(); tCtx.moveTo(-tw, ty); tCtx.lineTo(0, ty - th); tCtx.lineTo(tw, ty); tCtx.closePath(); tCtx.fill(); tCtx.stroke();
            tCtx.fillStyle = "#f0f9ff";
            tCtx.beginPath(); tCtx.moveTo(-tw * 0.42, ty - th * 0.5); tCtx.lineTo(0, ty - th); tCtx.lineTo(tw * 0.42, ty - th * 0.5); tCtx.closePath(); tCtx.fill();
          }
        } else {
          tCtx.fillStyle = "#bae6fd"; tCtx.strokeStyle = "#0369a1"; tCtx.lineWidth = 1.2;
          tCtx.beginPath(); tCtx.moveTo(-7, 9); tCtx.lineTo(0, -14); tCtx.lineTo(7, 9); tCtx.closePath(); tCtx.fill(); tCtx.stroke();
        }
      } else if (mapKey === "volcano") {
        // Obsidian spire + lava crystal
        tCtx.fillStyle = "#292524"; tCtx.strokeStyle = "#0c0a09"; tCtx.lineWidth = 1.4;
        tCtx.beginPath(); tCtx.moveTo(-9, 10); tCtx.lineTo(-2, -13); tCtx.lineTo(4, -5); tCtx.lineTo(9, 10); tCtx.closePath(); tCtx.fill(); tCtx.stroke();
        tCtx.fillStyle = idx % 2 === 0 ? "#f97316" : "#fde047";
        tCtx.beginPath(); tCtx.moveTo(2, 9); tCtx.lineTo(7, -6); tCtx.lineTo(11, 9); tCtx.closePath(); tCtx.fill();
      } else if (mapKey === "neon") {
        const hue = idx % 2 === 0 ? "#22d3ee" : "#e879f9";
        const bob = Math.sin(nowSec * 2.5 + idx) * 2.5;
        tCtx.strokeStyle = hue; tCtx.lineWidth = 1.8;
        tCtx.fillStyle = "rgba(15, 23, 42, 0.85)";
        tCtx.beginPath();
        tCtx.moveTo(0, -13 + bob); tCtx.lineTo(9, -2 + bob); tCtx.lineTo(0, 9 + bob); tCtx.lineTo(-9, -2 + bob);
        tCtx.closePath(); tCtx.fill(); tCtx.stroke();
      } else {
        // Space planets & asteroids
        if (idx % 2 === 0) {
          const pal = [["#c084fc", "#4c1d95"], ["#67e8f9", "#164e63"], ["#fda4af", "#881337"]][idx % 3];
          const pg = tCtx.createRadialGradient(-3, -5, 1, 0, -2, 10);
          pg.addColorStop(0, pal[0]); pg.addColorStop(1, pal[1]);
          tCtx.fillStyle = pg;
          tCtx.beginPath(); tCtx.arc(0, -2, 9, 0, Math.PI * 2); tCtx.fill();
          tCtx.strokeStyle = pal[0]; tCtx.lineWidth = 1.8;
          tCtx.beginPath(); tCtx.ellipse(0, -2, 14, 4, -0.3, 0, Math.PI * 2); tCtx.stroke();
        } else {
          tCtx.fillStyle = "#64748b"; tCtx.strokeStyle = "#1e293b"; tCtx.lineWidth = 1.2;
          tCtx.beginPath(); tCtx.arc(0, 0, 8.5, 0, Math.PI * 2); tCtx.fill(); tCtx.stroke();
        }
      }
      tCtx.restore();
    });
  }

  function drawTower3D(c, x, y, towerDef, level = 1, opts = {}) {
    c.save();
    const { color, body, key } = towerDef;
    const ol = "#180d05";
    const tNow = opts.nowMs || Date.now();
    const path = opts.path || null;
    const pathColor = path && towerDef.paths && towerDef.paths[path] ? towerDef.paths[path].color : null;
    const angle = opts.angle || 0;
    const facing = Math.cos(angle) < -0.15 ? -1 : 1;
    const recoil = opts.recoil || 0;
    const spawnScale = opts.spawnAnim ? 1 + Math.sin(opts.spawnAnim * Math.PI) * 0.24 : 1;
    const upgScale = opts.upgAnim ? 1 + Math.sin(opts.upgAnim * Math.PI) * 0.28 : 1;
    const sc = (opts.scale || 1) * spawnScale * upgScale;
    const bob = opts.staticPose ? 0 : Math.sin(tNow / 420 + x * 0.04) * 1.1;

    c.translate(x, y);
    c.scale(sc, sc);

    const dot = (cx, cy, r, fill, lw = 1.5) => {
      c.fillStyle = fill;
      c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.fill();
      if (lw > 0) { c.strokeStyle = ol; c.lineWidth = lw; c.stroke(); }
    };
    const oval = (cx, cy, rx, ry, rot, fill, lw = 1.5) => {
      c.fillStyle = fill;
      c.beginPath(); c.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2); c.fill();
      if (lw > 0) { c.strokeStyle = ol; c.lineWidth = lw; c.stroke(); }
    };
    const tri = (pts, fill, lw = 1.5) => {
      c.fillStyle = fill;
      c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
      c.lineTo(pts[1][0], pts[1][1]); c.lineTo(pts[2][0], pts[2][1]); c.closePath(); c.fill();
      if (lw > 0) { c.strokeStyle = ol; c.lineWidth = lw; c.stroke(); }
    };

    c.lineJoin = "round";
    c.lineCap = "round";
    drawShadow(c, 0, 18, 28, 14);

    // Pedestal
    c.fillStyle = pathColor ? lerpColor(pathColor, -0.55) : "#3a3a4a";
    c.beginPath(); c.ellipse(0, 15, 22, 9, 0, 0, Math.PI * 2); c.fill();
    if (level >= 5 || pathColor) {
      c.shadowColor = level >= 6 ? "#fde047" : (pathColor || "#ffd700");
      c.shadowBlur = level >= 6 ? 12 : 6;
      c.strokeStyle = level >= 5 ? "#ffd700" : pathColor;
      c.lineWidth = level >= 5 ? 2.4 : 1.8;
      c.stroke();
      c.shadowBlur = 0;
    } else {
      c.strokeStyle = "#1e1e2c"; c.lineWidth = 1.2; c.stroke();
    }

    // Overdrive aura
    if (opts.boosted) {
      c.strokeStyle = "#fde047";
      c.lineWidth = 2;
      c.setLineDash([4, 4]);
      c.beginPath(); c.ellipse(0, 15, 25, 11, 0, 0, Math.PI * 2); c.stroke();
      c.setLineDash([]);
    }

    c.save();
    c.translate(0, bob);
    if (facing < 0) c.scale(-1, 1);
    const kick = -recoil * 3.5;

    if (key === "laserCannon") {
      c.strokeStyle = ol; c.lineWidth = 5;
      c.beginPath(); c.moveTo(-7, 12); c.quadraticCurveTo(-19, 10, -16, 1); c.stroke();
      c.strokeStyle = body; c.lineWidth = 2.8; c.stroke();
      oval(0, 9, 9.5, 8.5, 0, "#1e3a5f", 1.7);
      c.fillStyle = "#38bdf8"; c.beginPath(); c.roundRect(-3.5, 5, 7, 5, 2); c.fill();
      for (const s of [-1, 1]) { dot(s * 9.5, -4, 4.4, body); dot(s * 9.5, -4, 2.1, "#eab98a", 0); }
      dot(0, -4, 9.5, body, 1.7);
      oval(0, -1, 7, 5, 0, "#f1c79b", 0);
      // Visor
      c.fillStyle = "#0f172a"; c.strokeStyle = ol; c.lineWidth = 1.4;
      c.beginPath(); c.roundRect(-8, -9.5, 16, 6, 3); c.fill(); c.stroke();
      c.fillStyle = path === "b" ? "#22d3ee" : "#0ea5e9";
      c.beginPath(); c.roundRect(-6.8, -8.4, 13.6, 3.8, 2); c.fill();
      if (path === "b") {
        // Sniper scope lens
        dot(6, -6.5, 3.6, "#67e8f9", 1.2);
      }
      // Blaster(s)
      c.fillStyle = "#334155"; c.strokeStyle = ol; c.lineWidth = 1.4;
      c.beginPath(); c.roundRect(5 + kick, 3, 12, 5.5, 2); c.fill(); c.stroke();
      if (path === "a") {
        c.beginPath(); c.roundRect(5 + kick, -3.5, 12, 5, 2); c.fill(); c.stroke();
        dot(17.5 + kick, -1, 2.5, "#fde047", 0);
      }
      dot(17.5 + kick, 5.7, 2.6, "#e0f2fe", 0);
    } else if (key === "plasmaAoE") {
      const wag = opts.staticPose ? 0 : Math.sin(tNow / 180) * 2.5;
      c.strokeStyle = ol; c.lineWidth = 5;
      c.beginPath(); c.moveTo(-7, 12); c.quadraticCurveTo(-16, 7 + wag, -14, 1 + wag); c.stroke();
      c.strokeStyle = body; c.lineWidth = 2.8; c.stroke();
      oval(0, 8.5, 9.5, 8.5, 0, body, 1.7);
      oval(0, 9.5, 5.2, 6, 0, "#fde6c4", 0);
      c.fillStyle = "#334155"; c.strokeStyle = ol; c.lineWidth = 1.4;
      c.beginPath(); c.roundRect(5 + kick, -4, 11, 6, 2.5); c.fill(); c.stroke();
      dot(16 + kick, -1, 4, path === "a" ? "#fb923c" : "#e879f9", 0);
      for (const s of [-1, 1]) oval(s * 9.5, -3.5, 3.8, 7, -s * 0.2, lerpColor(body, -0.2));
      dot(0, -5, 9, body, 1.7);
      if (path === "a") {
        tri([[-6, -12], [-9, -19], [-2, -14]], "#fb923c", 1.3);
        tri([[6, -12], [9, -19], [2, -14]], "#fb923c", 1.3);
      } else if (path === "b") {
        c.fillStyle = "#1e1b4b"; c.strokeStyle = ol;
        c.beginPath(); c.roundRect(-8, -14, 16, 5, 2); c.fill(); c.stroke();
      }
      oval(0, -2, 5.2, 3.8, 0, "#fde6c4", 0);
      oval(0, -3.3, 2.5, 1.7, 0, ol, 0);
      for (const s of [-1, 1]) { dot(s * 3.5, -7, 2.6, "#fff", 0); dot(s * 3.4, -7, 1.4, ol, 0); }
    } else if (key === "ionSlow") {
      c.strokeStyle = ol; c.lineWidth = 5;
      c.beginPath(); c.moveTo(-6, 12); c.bezierCurveTo(-18, 12, -18, 1, -12, 0); c.stroke();
      c.strokeStyle = "#e0f2fe"; c.lineWidth = 2.8; c.stroke();
      oval(0, 8.5, 9, 8.5, 0, body, 1.7);
      for (const s of [-1, 1]) tri([[s * 8.5, -7], [s * 10.5, -17], [s * 2.5, -12]], body, 1.6);
      dot(0, -5.5, 8.8, body, 1.7);
      for (const s of [-1, 1]) { dot(s * 3.4, -6.2, 2.5, "#0ea5e9", 0); dot(s * 3.4 - 0.5, -7, 0.9, "#fff", 0); }
      c.strokeStyle = "#0369a1"; c.lineWidth = 3;
      c.beginPath(); c.moveTo(11, 15); c.lineTo(12 + kick * 0.5, -10); c.stroke();
      c.fillStyle = path === "b" ? "#38bdf8" : "#a5f3fc";
      c.strokeStyle = "#0284c7"; c.lineWidth = 1.3;
      c.beginPath();
      c.moveTo(12 + kick * 0.5, -19); c.lineTo(16.5 + kick * 0.5, -11.5);
      c.lineTo(12 + kick * 0.5, -4); c.lineTo(7.5 + kick * 0.5, -11.5);
      c.closePath(); c.fill(); c.stroke();
      if (path === "a") {
        c.strokeStyle = "#bae6fd"; c.lineWidth = 1.6;
        c.beginPath(); c.ellipse(0, -16, 8, 2.5, 0, 0, Math.PI * 2); c.stroke();
      }
    } else if (key === "empPulse") {
      c.fillStyle = "#334155"; c.strokeStyle = ol; c.lineWidth = 1.5;
      c.beginPath(); c.roundRect(-14, -2, 8, 14, 2.5); c.fill(); c.stroke();
      dot(-10, -5, 3.8, path === "b" ? "#38bdf8" : "#fde047", 1.2);
      oval(1, 8.5, 8.5, 8.2, 0, body, 1.7);
      oval(1, 9.5, 4.5, 5.2, 0, "#f8fafc", 0);
      for (const [ox, rot] of [[-3.2, -0.14], [4.8, 0.14]]) {
        oval(ox, -15.5, 3.2, 8, rot, body, 1.6);
        oval(ox, -15.2, 1.5, 5.2, rot, "#fda4af", 0);
      }
      dot(1, -4, 8.2, body, 1.7);
      for (const ox of [-2, 4]) { dot(ox, -5, 2.2, "#fff", 0); dot(ox + 0.2, -5, 1.1, ol, 0); }
      dot(1, -2, 1.7, "#fb7185", 0);
      if (path === "a") {
        c.strokeStyle = "#facc15"; c.lineWidth = 1.8;
        c.beginPath(); c.moveTo(-10, -9); c.lineTo(-14, -17); c.lineTo(-7, -20); c.stroke();
      }
    } else if (key === "missileSilo") {
      oval(-10, 11, 7, 4, -0.35, body);
      dot(-15, 9, 2.5, "#fff", 0);
      oval(0, 8.5, 8.8, 8.5, 0, path === "b" ? "#15803d" : "#166534", 1.7);
      for (const s of [-1, 1]) tri([[s * 7.5, -7], [s * 10.5, -16.5], [s * 1.5, -12]], body, 1.6);
      dot(0, -5, 8.5, body, 1.7);
      if (path === "a") {
        // Ballista visor
        c.fillStyle = "#ea580c"; c.strokeStyle = ol; c.lineWidth = 1.3;
        c.beginPath(); c.roundRect(-7, -12, 14, 4.5, 2); c.fill(); c.stroke();
      }
      for (const s of [-1, 1]) oval(s * 4.2, -2, 3.8, 2.4, s * 0.2, "#fff", 0);
      dot(0.5, -2.3, 1.9, ol, 0);
      for (const ox of [-3, 3.5]) { dot(ox, -6, 2.1, "#fde047", 0); dot(ox + 0.3, -6, 1.0, ol, 0); }
      c.strokeStyle = path === "a" ? "#f97316" : "#92400e"; c.lineWidth = 2.8;
      c.beginPath(); c.arc(7 + kick * 0.4, 3, 11, -Math.PI * 0.44, Math.PI * 0.44); c.stroke();
      c.strokeStyle = color; c.lineWidth = 2;
      c.beginPath(); c.moveTo(5 + kick, 3); c.lineTo(20 + kick, 3); c.stroke();
      tri([[22 + kick, 3], [17 + kick, 0.3], [17 + kick, 5.7]], "#fef08a", 0);
    } else if (key === "dragonGuard") {
      // Wings
      const flap = opts.staticPose ? 0 : Math.sin(tNow / 140) * 2.5;
      tri([[-6, 2], [-18, -10 + flap], [-14, 9]], path === "a" ? "#fde047" : "#991b1b", 1.5);
      tri([[4, 1], [15, -11 + flap], [12, 8]], path === "a" ? "#fde047" : "#991b1b", 1.5);
      // Body + belly scales
      oval(0, 8, 9.5, 8.5, 0, body, 1.7);
      oval(1, 9, 5, 5.8, 0, "#fde047", 0);
      // Horns
      tri([[-5, -10], [-9, -19], [-1, -13]], "#fbbf24", 1.3);
      tri([[5, -10], [9, -19], [1, -13]], "#fbbf24", 1.3);
      // Dragon head & snout
      dot(0, -5, 8.6, body, 1.7);
      oval(5, -3.5, 5.5, 3.6, 0, body, 1.4);
      dot(2, -6.8, 2.3, "#fde047", 0);
      dot(2.4, -6.8, 1.1, ol, 0);
      // Flame ember at mouth
      c.shadowColor = "#fb923c"; c.shadowBlur = 10;
      dot(12 + kick * 0.4, -3.5, 3.4, path === "b" ? "#fb7185" : "#fde047", 0);
      c.shadowBlur = 0;
    } else if (key === "cyberOwl") {
      // Tactical cloak / body
      oval(0, 8, 9.5, 8.8, 0, body, 1.7);
      oval(0, 9, 5, 5.5, 0, "#99f6e4", 0);
      // Shoulder radar dish / railgun
      c.fillStyle = "#1e293b"; c.strokeStyle = ol; c.lineWidth = 1.4;
      c.beginPath(); c.roundRect(6 + kick, 0, 12, 5, 2); c.fill(); c.stroke();
      dot(18 + kick, 2.5, 2.5, "#2dd4bf", 0);
      if (path === "b") {
        c.strokeStyle = "#34d399"; c.lineWidth = 1.6;
        c.beginPath(); c.arc(-10, -4, 6, Math.PI * 0.7, Math.PI * 1.6); c.stroke();
      }
      // Owl ear tufts
      tri([[-7, -9], [-11, -17], [-3, -12]], body, 1.5);
      tri([[7, -9], [11, -17], [3, -12]], body, 1.5);
      dot(0, -5, 8.8, body, 1.7);
      // Holographic visor
      c.fillStyle = "#0f172a"; c.strokeStyle = "#2dd4bf"; c.lineWidth = 1.3;
      c.beginPath(); c.roundRect(-7.5, -8.5, 15, 5.5, 2.5); c.fill(); c.stroke();
      dot(-3, -5.7, 1.8, "#67e8f9", 0);
      dot(3, -5.7, 1.8, "#67e8f9", 0);
      tri([[0, -3], [-2.2, 0], [2.2, 0]], "#fbbf24", 1);
    } else if (key === "nanobotRepair") {
      oval(-1, 8.5, 9.5, 8.5, 0, "#1e293b", 1.7);
      c.fillStyle = "#f8fafc"; c.strokeStyle = ol; c.lineWidth = 1.5;
      c.beginPath(); c.roundRect(-9.5, 1.5, 17, 14, 5); c.fill(); c.stroke();
      dot(-8, -11.5, 3.6, "#111827"); dot(6, -11.5, 3.6, "#111827");
      dot(-1, -5, 8.8, "#ffffff", 1.7);
      oval(-4.2, -5.5, 2.7, 3.2, -0.25, "#111827", 0);
      oval(2.2, -5.5, 2.7, 3.2, 0.25, "#111827", 0);
      dot(-4.2, -6, 1.0, "#fff", 0); dot(2.2, -6, 1.0, "#fff", 0);
      oval(-1, -2.3, 2, 1.3, 0, "#111827", 0);
      // Floating heal cross
      const fy = -20 + (opts.staticPose ? 0 : Math.sin(tNow / 340) * 1.6);
      c.fillStyle = path === "b" ? "#38bdf8" : "#4ade80";
      c.strokeStyle = "#052e16"; c.lineWidth = 1;
      c.beginPath(); c.roundRect(-2, fy - 4.5, 4, 9, 1); c.roundRect(-4.5, fy - 2, 9, 4, 1); c.fill(); c.stroke();
    } else if (key === "solarCollector") {
      c.fillStyle = "#78350f"; c.strokeStyle = ol; c.lineWidth = 1.6;
      c.beginPath(); c.roundRect(-9, 8, 18, 8.5, 2.5); c.fill(); c.stroke();
      for (const tr of [
        { ry: 4.5, rx: 14, cy: 7, c: "#d97706" },
        { ry: 4.3, rx: 12.2, cy: 1.5, c: "#f59e0b" },
        { ry: 4.0, rx: 9.8, cy: -3.8, c: "#fbbf24" },
        { ry: 3.4, rx: 6.4, cy: -8.5, c: "#fde047" }
      ]) oval(0, tr.cy, tr.rx, tr.ry, 0, tr.c, 1.6);
      c.fillStyle = "#291405";
      c.beginPath(); c.arc(0, 5, 3.5, Math.PI, 0); c.lineTo(3.5, 8); c.lineTo(-3.5, 8); c.closePath(); c.fill();
      if (path === "b") {
        // Royal bee crown
        tri([[-5, -12], [-6, -18], [-2, -14]], "#fde047", 1.2);
        tri([[5, -12], [6, -18], [2, -14]], "#fde047", 1.2);
        tri([[-2, -13], [0, -19], [2, -13]], "#fde047", 1.2);
      }
      for (let b = 0; b < 2; b++) {
        const a = (opts.staticPose ? 0.5 : tNow / 420) + b * Math.PI;
        const bx = Math.cos(a) * 16, by = -3 + Math.sin(a * 1.4) * 6;
        oval(bx, by, 3.4, 2.2, 0, "#facc15", 1.1);
      }
    } else {
      // Einhorn-Mag
      c.fillStyle = "#4c1d95"; c.strokeStyle = ol; c.lineWidth = 1.7;
      c.beginPath(); c.moveTo(-11, 15); c.quadraticCurveTo(-9, 1, 0, 1); c.quadraticCurveTo(9, 1, 11, 15); c.closePath(); c.fill(); c.stroke();
      oval(-7, -4, 4.5, 7, 0.25, "#e879f9", 1.4);
      dot(0, -4.5, 8.5, "#f5f3ff", 1.7);
      for (const s of [-1, 1]) tri([[s * 6, -10], [s * 8, -17], [s * 2, -12]], "#f5f3ff", 1.4);
      const hg = c.createLinearGradient(0, -24, 0, -10);
      hg.addColorStop(0, "#fef08a"); hg.addColorStop(0.5, "#f0abfc"); hg.addColorStop(1, "#c084fc");
      tri([[0, -24], [-3.3, -11.5], [3.3, -11.5]], hg, 1.3);
      for (const ox of [-3, 3.5]) { dot(ox, -5, 2.2, "#7e22ce", 0); dot(ox - 0.5, -5.6, 0.8, "#fff", 0); }
      c.strokeStyle = "#a855f7"; c.lineWidth = 2.5;
      c.beginPath(); c.moveTo(8, 12); c.lineTo(15 + kick * 0.4, -6); c.stroke();
      dot(15.5 + kick * 0.4, -7.5, 3.5, path === "b" ? "#f472b6" : "#fde047", 0);
    }

    c.restore(); // undo bob/facing

    // ★6 Paragon Prismatic Ring + Crown
    if (level >= 6) {
      const hue = opts.staticPose ? 48 : (tNow / 12) % 360;
      const auraColor = `hsl(${hue}, 95%, 65%)`;
      c.shadowColor = auraColor; c.shadowBlur = 14; c.strokeStyle = auraColor; c.lineWidth = 2;
      c.beginPath(); c.ellipse(0, 4, 21, 11, 0, 0, Math.PI * 2); c.stroke();
      c.shadowBlur = 0;
      if (!opts.staticPose) {
        for (let i = 0; i < 4; i++) {
          const a = i * (Math.PI / 2) + tNow / 500;
          dot(Math.cos(a) * 20, 4 + Math.sin(a) * 10, 2, `hsl(${(hue + i * 90) % 360}, 100%, 75%)`, 0);
        }
      }
      // Floating Golden Crown
      c.fillStyle = "#fde047"; c.strokeStyle = ol; c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(-6, -24); c.lineTo(-7, -30); c.lineTo(-2.5, -26.5);
      c.lineTo(0, -32); c.lineTo(2.5, -26.5); c.lineTo(7, -30); c.lineTo(6, -24);
      c.closePath(); c.fill(); c.stroke();
    }

    // Level pill
    if (!opts.hideLevel) {
      c.fillStyle = level >= 5 ? "rgba(40,25,0,0.9)" : "rgba(18,10,4,0.84)";
      c.strokeStyle = pathColor || (level >= 5 ? "#ffd700" : "rgba(255,255,255,0.28)");
      c.lineWidth = 1.2;
      c.beginPath(); c.roundRect(-12, 18, 24, 12, 4); c.fill(); c.stroke();
      c.fillStyle = level >= 6 ? "#fff2a6" : "#ffd700";
      c.font = "bold 9px 'Fredoka', sans-serif";
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText(`★${level}`, 0, 24.5);
    }

    c.restore();
  }

  function createTowerThumbDataUrl(towerKey, level = 1, path = null) {
    const cacheKey = `${towerKey}_${level}_${path || "none"}`;
    if (towerThumbCache[cacheKey]) return towerThumbCache[cacheKey];
    const def = TOWERS[towerKey];
    if (!def) return "";
    const tc = document.createElement("canvas");
    tc.width = 96;
    tc.height = 96;
    const tctx = tc.getContext("2d");
    drawTower3D(tctx, 48, 52, def, level, {
      path,
      scale: 1.55,
      staticPose: true,
      hideLevel: true,
      nowMs: 1200
    });
    const url = tc.toDataURL();
    towerThumbCache[cacheKey] = url;
    return url;
  }

  function createEnemyThumbDataUrl(typeKey) {
    if (enemyThumbCache[typeKey]) return enemyThumbCache[typeKey];
    const ed = ENEMIES[typeKey];
    if (!ed) return "";
    const tc = document.createElement("canvas");
    tc.width = 76;
    tc.height = 76;
    const tctx = tc.getContext("2d");
    if (ed.boss) {
      drawBoss(tctx, 38, 40, { typeKey, hp: ed.hp, maxHp: ed.hp, angle: -0.25 }, { scale: typeKey === "xarrBAD" ? 0.64 : typeKey === "xarrZOMG" ? 0.72 : 0.88, hideHpBar: true, nowMs: 1000 });
    } else {
      drawBloon(tctx, 38, 34, 15, ed.color, false, 1, typeKey, 1, { nowMs: 1000 });
    }
    const url = tc.toDataURL();
    enemyThumbCache[typeKey] = url;
    return url;
  }

  function renderMapPreview(canvasEl, mapKey) {
    if (!canvasEl) return;
    const map = MAPS[mapKey];
    if (!map) return;
    const c = canvasEl.getContext("2d");
    const w = canvasEl.width;
    const h = canvasEl.height;
    c.clearRect(0, 0, w, h);

    const g = c.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, map.theme.bg1);
    g.addColorStop(1, map.theme.bg2);
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);

    const sx = w / LOGICAL_W;
    const sy = h / LOGICAL_H;
    const pathPx = map.path.map(([col, row]) => {
      const p = toPx(col, row);
      return { x: p.x * sx, y: p.y * sy };
    });
    c.save();
    c.lineCap = "round";
    c.lineJoin = "round";
    traceSmoothPath(c, pathPx);
    c.strokeStyle = map.theme.curb;
    c.lineWidth = 14;
    c.stroke();
    traceSmoothPath(c, pathPx);
    c.strokeStyle = map.theme.path1;
    c.lineWidth = 9;
    c.stroke();

    // Start & end dots
    if (pathPx.length >= 2) {
      c.fillStyle = "#38bdf8";
      c.beginPath(); c.arc(pathPx[0].x, pathPx[0].y, 5, 0, Math.PI * 2); c.fill();
      c.fillStyle = "#fb7185";
      c.beginPath(); c.arc(pathPx[pathPx.length - 1].x, pathPx[pathPx.length - 1].y, 5, 0, Math.PI * 2); c.fill();
    }
    c.restore();
  }

  function drawBloon(c, x, y, radius, color, isBoss, alpha = 1, typeKey = null, hpPct = 1, opts = {}) {
    c.save();
    c.globalAlpha = alpha;
    const rx = radius * 0.94;
    const ry = radius * 1.12;
    drawShadow(c, x, y + 5, rx * 1.9, radius * 0.8);

    const traceBloon = () => {
      c.beginPath();
      c.moveTo(x, y - ry);
      c.bezierCurveTo(x + rx * 1.18, y - ry, x + rx * 1.14, y + ry * 0.25, x, y + ry);
      c.bezierCurveTo(x - rx * 1.14, y + ry * 0.25, x - rx * 1.18, y - ry, x, y - ry);
      c.closePath();
    };

    const g = c.createRadialGradient(x - rx * 0.32, y - ry * 0.38, radius * 0.06, x, y, ry * 1.05);
    g.addColorStop(0, "#fff");
    g.addColorStop(0.18, lerpColor(color, 0.42));
    g.addColorStop(0.58, color);
    g.addColorStop(0.9, lerpColor(color, -0.25));
    g.addColorStop(1, lerpColor(color, -0.48));

    traceBloon();
    c.fillStyle = g;
    c.fill();

    if (typeKey) {
      c.save();
      traceBloon();
      c.clip();
      if (typeKey === "xarrZebra") {
        c.fillStyle = "#ffffff";
        c.fillRect(x - rx * 1.2, y - ry, rx * 2.4, ry * 2);
        c.strokeStyle = "#18181b";
        c.lineWidth = Math.max(2.6, radius * 0.34);
        for (let i = -2; i <= 2; i++) {
          c.beginPath();
          c.moveTo(x - rx * 1.5 + i * radius * 0.65, y - ry * 1.15);
          c.lineTo(x + rx * 0.7 + i * radius * 0.65, y + ry * 1.15);
          c.stroke();
        }
      } else if (typeKey === "xarrRainbow") {
        const bands = ["#ef4444", "#f97316", "#facc15", "#22c55e", "#3b82f6", "#a855f7"];
        const bandH = (ry * 2) / bands.length;
        for (let i = 0; i < bands.length; i++) {
          c.fillStyle = bands[i];
          c.fillRect(x - rx * 1.2, y - ry + i * bandH, rx * 2.4, bandH + 1);
        }
      } else if (typeKey === "xarrLead") {
        const lg = c.createLinearGradient(x - rx, y - ry, x + rx, y + ry);
        lg.addColorStop(0, "#e2e8f0"); lg.addColorStop(0.4, "#94a3b8"); lg.addColorStop(1, "#1e293b");
        c.fillStyle = lg; c.fillRect(x - rx * 1.2, y - ry, rx * 2.4, ry * 2);
        c.fillStyle = "#1e293b";
        const ro = radius * 0.42;
        for (const [dx, dy] of [[-ro, -ro * 0.8], [ro, -ro * 0.8], [-ro * 0.75, ro * 0.6], [ro * 0.75, ro * 0.6]]) {
          c.beginPath(); c.arc(x + dx, y + dy, 1.4, 0, Math.PI * 2); c.fill();
        }
      } else if (typeKey === "xarrArmored") {
        const cg = c.createRadialGradient(x - rx * 0.25, y - ry * 0.3, 1, x, y, ry);
        cg.addColorStop(0, "#f5d0a9"); cg.addColorStop(0.55, "#c68642"); cg.addColorStop(1, "#7c471b");
        c.fillStyle = cg; c.fillRect(x - rx * 1.2, y - ry, rx * 2.4, ry * 2);
        c.strokeStyle = hpPct < 0.75 ? "#2c1506" : "rgba(44, 21, 6, 0.5)";
        c.lineWidth = hpPct < 0.45 ? 1.8 : 1.2;
        c.beginPath();
        c.moveTo(x - rx * 0.45, y - ry * 0.55); c.lineTo(x - rx * 0.05, y - ry * 0.08); c.lineTo(x + rx * 0.35, y + ry * 0.35);
        if (hpPct < 0.75) { c.moveTo(x - rx * 0.05, y - ry * 0.08); c.lineTo(x - rx * 0.5, y + ry * 0.4); }
        c.stroke();
      } else if (typeKey === "xarrPurple") {
        c.strokeStyle = "rgba(34, 211, 238, 0.85)"; c.lineWidth = 2.2;
        traceBloon(); c.stroke();
      } else if (typeKey === "xarrGold") {
        const gg = c.createRadialGradient(x - rx * 0.3, y - ry * 0.3, 1, x, y, ry);
        gg.addColorStop(0, "#fffbeb"); gg.addColorStop(0.35, "#fde047"); gg.addColorStop(0.85, "#eab308");
        c.fillStyle = gg; c.fillRect(x - rx * 1.2, y - ry, rx * 2.4, ry * 2);
      } else if (typeKey === "xarrStealth" || typeKey === "xarrGhost") {
        c.fillStyle = typeKey === "xarrGhost" ? "rgba(224,242,254,0.42)" : "rgba(18,42,22,0.42)";
        c.beginPath(); c.ellipse(x - rx * 0.38, y - ry * 0.14, rx * 0.45, ry * 0.28, 0.45, 0, Math.PI * 2); c.fill();
        c.beginPath(); c.ellipse(x + rx * 0.32, y + ry * 0.26, rx * 0.4, ry * 0.25, -0.4, 0, Math.PI * 2); c.fill();
      }
      c.restore();
    }

    c.strokeStyle = "#181008"; c.lineWidth = 1.7;
    traceBloon(); c.stroke();

    c.fillStyle = "rgba(255,255,255,0.58)";
    c.beginPath(); c.ellipse(x - rx * 0.34, y - ry * 0.38, rx * 0.34, ry * 0.19, -0.45, 0, Math.PI * 2); c.fill();

    // Hit flash
    if (opts.hitFlash > 0) {
      c.fillStyle = `rgba(255,255,255,${Math.min(0.8, opts.hitFlash * 5)})`;
      traceBloon(); c.fill();
    }

    // String
    const nowMs = opts.nowMs || Date.now();
    const sway = Math.sin(nowMs / 260 + x * 0.05) * 2.2;
    c.strokeStyle = "rgba(24,16,8,0.34)"; c.lineWidth = 1;
    c.beginPath();
    c.moveTo(x, y + ry);
    c.quadraticCurveTo(x + 4 + sway, y + ry + 8, x - 1 + sway * 0.6, y + ry + 13);
    c.stroke();

    c.restore();
  }

  function drawBoss(c, x, y, enemy, opts = {}) {
    const ed = ENEMIES[enemy.typeKey];
    const hpPct = Math.max(0, enemy.hp / enemy.maxHp);
    const sizes = { xarrDDT: 18, xarrBoss: 23, xarrBFB: 29, xarrZOMG: 35, xarrBAD: 42 };
    const r = (sizes[enemy.typeKey] || 23) * (opts.scale || 1);
    const rx = r * (enemy.typeKey === "xarrZOMG" || enemy.typeKey === "xarrDDT" ? 1.28 : 1.18);
    const ry = r * (enemy.typeKey === "xarrBFB" || enemy.typeKey === "xarrBAD" ? 0.72 : 0.64);
    const nowMs = opts.nowMs || Date.now();
    const pulse = Math.sin(nowMs / 320) * 0.15 + 0.85;
    const ang = enemy.angle || 0;
    const ol = "#090d16";

    c.save();
    c.save();
    c.translate(x, y);
    c.rotate(ang);
    drawShadow(c, 0, 8, rx * 2.0, ry * 1.3);

    if (enemy.typeKey === "xarrBAD") {
      c.shadowColor = "#ec4899"; c.shadowBlur = 20 * pulse;
      c.fillStyle = "rgba(217, 70, 239, 0.22)";
      c.beginPath(); c.ellipse(0, 0, rx + 5, ry + 5, 0, 0, Math.PI * 2); c.fill();
      c.shadowBlur = 0;
    }

    // Spinning twin rear propellers
    const propSpin = Math.sin(nowMs / 45) * 6;
    c.strokeStyle = "#cbd5e1"; c.lineWidth = 2.2;
    for (const s of [-1, 1]) {
      c.beginPath();
      c.moveTo(-rx * 1.05, s * ry * 0.36 - propSpin);
      c.lineTo(-rx * 1.05, s * ry * 0.36 + propSpin);
      c.stroke();
    }

    // Fins
    const finColor = { xarrDDT: "#111827", xarrBoss: "#dc2626", xarrBFB: "#7f1d1d", xarrZOMG: "#1a2e05", xarrBAD: "#581c87" }[enemy.typeKey] || "#334155";
    c.fillStyle = finColor; c.strokeStyle = ol; c.lineWidth = 1.8;
    for (const s of [-1, 1]) {
      c.beginPath();
      c.moveTo(-rx * 0.5, s * ry * 0.45);
      c.lineTo(-rx * 1.02, s * ry * 1.14);
      c.lineTo(-rx * 0.92, s * ry * 0.22);
      c.closePath(); c.fill(); c.stroke();
    }

    const hullColors = {
      xarrDDT:  ["#334155", "#111827", "#030712"],
      xarrBoss: ["#93c5fd", "#2563eb", "#1e3a8a"],
      xarrBFB:  ["#fb923c", "#dc2626", "#7f1d1d"],
      xarrZOMG: ["#a3e635", "#3f6212", "#1a2e05"],
      xarrBAD:  ["#e879f9", "#7e22ce", "#2e1065"]
    }[enemy.typeKey] || ["#94a3b8", ed.color, "#0f172a"];

    const hg = c.createRadialGradient(-rx * 0.18, -ry * 0.35, r * 0.1, 0, 0, rx);
    hg.addColorStop(0, hullColors[0]); hg.addColorStop(0.55, hullColors[1]); hg.addColorStop(1, hullColors[2]);
    c.fillStyle = hg;
    c.beginPath(); c.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); c.fill();

    c.save();
    c.beginPath(); c.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); c.clip();
    if (enemy.typeKey === "xarrBoss") {
      c.fillStyle = "#f8fafc"; c.fillRect(-rx, -ry * 0.2, rx * 2, ry * 0.4);
      c.fillStyle = "#38bdf8"; c.beginPath(); c.arc(rx * 0.6, 0, ry * 0.3, 0, Math.PI * 2); c.fill();
    } else if (enemy.typeKey === "xarrBFB") {
      c.fillStyle = "#18181b"; c.fillRect(-rx * 0.45, -ry, rx * 0.18, ry * 2); c.fillRect(rx * 0.25, -ry, rx * 0.16, ry * 2);
      c.fillStyle = "#ffffff"; c.fillRect(-rx * 0.1, -ry * 0.24, rx * 0.28, ry * 0.48);
    } else if (enemy.typeKey === "xarrZOMG") {
      c.fillStyle = "#fef08a"; c.fillRect(-rx, -ry * 0.2, rx * 2, ry * 0.4);
      c.strokeStyle = "#111827"; c.lineWidth = 2.2;
      for (const xr of [-0.45, 0, 0.45]) { c.beginPath(); c.moveTo(rx * xr, -ry); c.lineTo(rx * xr, ry); c.stroke(); }
    } else if (enemy.typeKey === "xarrDDT") {
      c.fillStyle = "#ff1e42";
      for (const s of [-1, 1]) { c.beginPath(); c.ellipse(rx * 0.62, s * ry * 0.26, 4.2, 2.2, s * -0.25, 0, Math.PI * 2); c.fill(); }
    } else if (enemy.typeKey === "xarrBAD") {
      c.strokeStyle = `rgba(244, 114, 182, ${0.65 + 0.35 * pulse})`; c.lineWidth = 2;
      c.beginPath(); c.moveTo(-rx * 0.8, -ry * 0.25); c.lineTo(rx * 0.5, -ry * 0.25); c.moveTo(-rx * 0.8, ry * 0.25); c.lineTo(rx * 0.5, ry * 0.25); c.stroke();
    }
    // Progressive Boss Damage Cracks
    if (hpPct < 0.65) {
      c.strokeStyle = "rgba(15, 23, 42, 0.78)"; c.lineWidth = 2;
      c.beginPath(); c.moveTo(-rx * 0.2, -ry * 0.5); c.lineTo(0, 0); c.lineTo(rx * 0.25, ry * 0.35); c.stroke();
    }
    if (hpPct < 0.35) {
      c.strokeStyle = "#f97316"; c.lineWidth = 1.6;
      c.beginPath(); c.moveTo(rx * 0.1, -ry * 0.6); c.lineTo(-rx * 0.15, ry * 0.1); c.lineTo(-rx * 0.4, ry * 0.5); c.stroke();
    }
    c.restore();

    c.strokeStyle = ol; c.lineWidth = 2.2;
    c.beginPath(); c.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); c.stroke();

    if (enemy.hitFlash > 0) {
      c.fillStyle = `rgba(255,255,255,${Math.min(0.65, enemy.hitFlash * 4)})`;
      c.beginPath(); c.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); c.fill();
    }
    c.restore();

    if (!opts.hideHpBar) {
      const barW = rx * 1.7, barH = 6, barX = x - barW / 2, barY = y - Math.max(ry, rx * 0.75) - 14;
      c.fillStyle = "rgba(0,0,0,0.75)";
      c.beginPath(); c.roundRect(barX - 1, barY - 1, barW + 2, barH + 2, 3); c.fill();
      c.fillStyle = hpPct > 0.5 ? ed.color : hpPct > 0.25 ? "#ffd166" : "#ff5b6e";
      c.beginPath(); c.roundRect(barX, barY, barW * hpPct, barH, 2); c.fill();
    }
    c.restore();
  }

  function drawEntities(c, state, helpers) {
    const { getEffectiveTowerStats, buildSpotsSet } = helpers;
    const nowMs = Date.now();

    // 1. Placement highlights & full ghost preview
    if (state.selectedTowerType && !state.inMenu) {
      const selDef = TOWERS[state.selectedTowerType];
      const canAfford = state.credits >= selDef.cost;
      const pulseAlpha = 0.28 + 0.22 * Math.sin(nowMs / 210);
      c.save();
      for (const spotKey of buildSpotsSet) {
        const [sc, sr] = spotKey.split(",").map(Number);
        if (state.towers.some(t => t.c === sc && t.r === sr)) continue;
        const sx = GRID.ox + sc * GRID.tile;
        const sy = GRID.oy + sr * GRID.tile;
        c.strokeStyle = canAfford ? `rgba(102,255,153,${pulseAlpha})` : `rgba(255,91,110,${pulseAlpha})`;
        c.lineWidth = 2;
        c.beginPath(); c.roundRect(sx + 5, sy + 5, GRID.tile - 10, GRID.tile - 10, 7); c.stroke();
      }
      if (state.hoverTile) {
        const { c: hc, r: hr } = state.hoverTile;
        const hKey = `${hc},${hr}`;
        const valid = buildSpotsSet.has(hKey) && !state.towers.some(t => t.c === hc && t.r === hr);
        const hp = toPx(hc, hr);
        const previewRange = selDef.range * (1 + (state.permUpgrades.towerRange || 0) * 0.08) * GRID.tile;
        if (previewRange > 0) {
          c.fillStyle = (valid && canAfford) ? "rgba(102,255,153,0.14)" : "rgba(255,91,110,0.14)";
          c.beginPath(); c.arc(hp.x, hp.y, previewRange, 0, Math.PI * 2); c.fill();
          c.strokeStyle = (valid && canAfford) ? "rgba(102,255,153,0.8)" : "rgba(255,91,110,0.85)";
          c.lineWidth = 1.8; c.setLineDash([6, 4]);
          c.beginPath(); c.arc(hp.x, hp.y, previewRange, 0, Math.PI * 2); c.stroke();
          c.setLineDash([]);
        }
        c.globalAlpha = valid ? 0.78 : 0.42;
        drawTower3D(c, hp.x, hp.y, selDef, 1, { staticPose: true, hideLevel: true });
        c.globalAlpha = 1;
        if (!valid) {
          c.strokeStyle = "#f43f5e"; c.lineWidth = 3;
          c.beginPath();
          c.moveTo(hp.x - 10, hp.y - 10); c.lineTo(hp.x + 10, hp.y + 10);
          c.moveTo(hp.x + 10, hp.y - 10); c.lineTo(hp.x - 10, hp.y + 10);
          c.stroke();
        }
      }
      c.restore();
    }

    // 2. Selected or Hovered Tower Range + Synergy Links
    let rangeTower = state.selectedTowerId
      ? state.towers.find(t => t.id === state.selectedTowerId)
      : null;
    if (!rangeTower && state.hoverTile && !state.selectedTowerType) {
      rangeTower = state.towers.find(t => t.c === state.hoverTile.c && t.r === state.hoverTile.r) || null;
    }
    if (rangeTower) {
      const stats = getEffectiveTowerStats(rangeTower);
      const rp = toPx(rangeTower.c, rangeTower.r);
      const rPx = stats.range * GRID.tile;
      c.save();
      if (rPx > 0) {
        c.fillStyle = "rgba(69,212,255,0.12)";
        c.beginPath(); c.arc(rp.x, rp.y, rPx, 0, Math.PI * 2); c.fill();
        c.strokeStyle = "rgba(69,212,255,0.85)";
        c.lineWidth = 2; c.setLineDash([6, 4]);
        c.beginPath(); c.arc(rp.x, rp.y, rPx, 0, Math.PI * 2); c.stroke();
        c.setLineDash([]);
      }
      // Next-level upgrade range preview (gold ring)
      if (state.previewUpgradeRange && state.previewUpgradeRange > stats.range) {
        c.strokeStyle = "rgba(250, 204, 21, 0.9)";
        c.lineWidth = 2; c.setLineDash([4, 4]);
        c.beginPath(); c.arc(rp.x, rp.y, state.previewUpgradeRange * GRID.tile, 0, Math.PI * 2); c.stroke();
        c.setLineDash([]);
      }
      // Aura link lines
      if (stats.auraRange > 0) {
        const auraPx = stats.auraRange * GRID.tile;
        c.strokeStyle = rangeTower.type === "cyberOwl" ? "rgba(45,212,191,0.55)" : "rgba(74,222,128,0.55)";
        c.lineWidth = 1.6;
        c.beginPath(); c.arc(rp.x, rp.y, auraPx, 0, Math.PI * 2); c.stroke();
        for (const other of state.towers) {
          if (other.id === rangeTower.id) continue;
          const op = toPx(other.c, other.r);
          if (dist(rp, op) <= auraPx) {
            c.setLineDash([4, 4]);
            c.beginPath(); c.moveTo(rp.x, rp.y); c.lineTo(op.x, op.y); c.stroke();
            c.setLineDash([]);
          }
        }
      }
      c.restore();
    }

    // 3. Orbital Strike Targeting Reticle
    if (state.targetingAbility === "orbital" && state.pointerPos) {
      const { x, y } = state.pointerPos;
      c.save();
      c.fillStyle = "rgba(244, 63, 94, 0.14)";
      c.beginPath(); c.arc(x, y, 110, 0, Math.PI * 2); c.fill();
      c.strokeStyle = "#fb7185"; c.lineWidth = 2.4;
      c.setLineDash([8, 5]);
      c.beginPath(); c.arc(x, y, 110, 0, Math.PI * 2); c.stroke();
      c.setLineDash([]);
      c.beginPath();
      c.moveTo(x - 20, y); c.lineTo(x + 20, y);
      c.moveTo(x, y - 20); c.lineTo(x, y + 20);
      c.stroke();
      c.restore();
    }

    // 4. Placed Towers
    for (const t of state.towers) {
      const d = TOWERS[t.type];
      const p = toPx(t.c, t.r);
      drawTower3D(c, p.x, p.y, d, t.lvl, {
        path: t.path,
        angle: t.angle || 0,
        recoil: t.recoil || 0,
        spawnAnim: t.spawnAnim || 0,
        upgAnim: t.upgAnim || 0,
        boosted: state.overdriveTimer > 0,
        nowMs
      });
    }

    // 5. Enemies
    for (const e of state.enemies) {
      if (e.hp <= 0) continue;
      const ed = ENEMIES[e.typeKey];
      const alpha = ed.stealth && !e.revealed ? 0.45 : 1;
      if (ed.boss) {
        drawBoss(c, e.x, e.y, e, { nowMs });
      } else {
        const radius = e.typeKey === "xarrTank" || e.typeKey === "xarrZebra" ? 11 : e.typeKey === "xarrArmored" || e.typeKey === "xarrLead" ? 10 : 8;
        drawBloon(c, e.x, e.y, radius, ed.color, false, alpha, e.typeKey, e.hp / e.maxHp, { hitFlash: e.hitFlash || 0, nowMs });
        const hp = Math.max(0, e.hp / e.maxHp);
        if (hp < 1) {
          const bw = radius * 3, bh = 4, bx = e.x - bw / 2, by = e.y - radius - 10;
          c.fillStyle = "rgba(0,0,0,0.55)";
          c.beginPath(); c.roundRect(bx - 1, by - 1, bw + 2, bh + 2, 2); c.fill();
          c.fillStyle = hp > 0.5 ? "#62d96b" : hp > 0.25 ? "#ffd166" : "#ff6b6b";
          c.beginPath(); c.roundRect(bx, by, bw * hp, bh, 1.5); c.fill();
        }
      }

      // Status Overlays
      if (e.slow > 0) {
        c.strokeStyle = "rgba(103, 232, 249, 0.78)"; c.lineWidth = 1.8;
        c.beginPath(); c.arc(e.x, e.y, ed.boss ? 26 : 12, 0, Math.PI * 2); c.stroke();
      }
      if (e.stun > 0) {
        c.fillStyle = "#fde047";
        for (let i = 0; i < 3; i++) {
          const a = nowMs / 180 + i * (Math.PI * 2 / 3);
          c.beginPath(); c.arc(e.x + Math.cos(a) * 10, e.y - 12 + Math.sin(a) * 3, 2, 0, Math.PI * 2); c.fill();
        }
      }
      if (e.burn > 0) {
        c.fillStyle = "rgba(251, 146, 60, 0.8)";
        c.beginPath(); c.arc(e.x + Math.sin(nowMs / 80 + e.x) * 4, e.y - 8, 3.2, 0, Math.PI * 2); c.fill();
      }
      if (e.brittle > 0 || e.armorShred > 0) {
        c.strokeStyle = "rgba(232, 121, 249, 0.75)"; c.lineWidth = 1.4; c.setLineDash([3, 3]);
        c.beginPath(); c.arc(e.x, e.y, ed.boss ? 30 : 14, 0, Math.PI * 2); c.stroke(); c.setLineDash([]);
      }
    }

    // 6. Homing Bee Drones
    for (const d of state.drones) {
      c.save();
      c.translate(d.x, d.y);
      c.rotate(d.angle || 0);
      c.fillStyle = "rgba(255,255,255,0.8)";
      c.beginPath(); c.ellipse(-2, -4, 3, 2, -0.4, 0, Math.PI * 2); c.fill();
      c.fillStyle = "#facc15"; c.strokeStyle = "#180d05"; c.lineWidth = 1;
      c.beginPath(); c.ellipse(0, 0, 5, 3.3, 0, 0, Math.PI * 2); c.fill(); c.stroke();
      c.fillStyle = "#180d05"; c.fillRect(-1, -3, 2, 6);
      c.restore();
    }

    // 7. Collectible Honey Coins
    for (const coin of state.coins) {
      const bob = Math.sin(nowMs / 160 + coin.x) * 2.5;
      const alpha = coin.life < 1.2 ? Math.max(0.25, coin.life / 1.2) : 1;
      c.save();
      c.globalAlpha = alpha;
      c.translate(coin.x, coin.y + bob);
      c.shadowColor = "#fde047"; c.shadowBlur = 10;
      c.fillStyle = "#fbbf24"; c.strokeStyle = "#78350f"; c.lineWidth = 1.6;
      c.beginPath(); c.arc(0, 0, 10, 0, Math.PI * 2); c.fill(); c.stroke();
      c.shadowBlur = 0;
      c.fillStyle = "#fef08a";
      c.beginPath(); c.arc(-2.5, -2.5, 4, 0, Math.PI * 2); c.fill();
      c.fillStyle = "#78350f";
      c.font = "bold 10px 'Fredoka', sans-serif"; c.textAlign = "center"; c.textBaseline = "middle";
      c.fillText("★", 0, 0.5);
      c.restore();
    }

    // 8. Projectiles
    for (const p of state.projectiles) {
      const ang = Math.atan2(p.vy, p.vx);
      c.save();
      c.translate(p.x, p.y);
      c.rotate(ang);
      c.shadowColor = p.color;
      if (p.towerType === "laserCannon") {
        c.shadowBlur = 10; c.fillStyle = p.color;
        c.beginPath(); c.roundRect(-10, -2.2, 18, 4.4, 2.2); c.fill();
        c.fillStyle = "#fff"; c.beginPath(); c.roundRect(-7, -1, 13, 2, 1); c.fill();
      } else if (p.towerType === "plasmaAoE") {
        c.shadowBlur = 12; c.fillStyle = p.color;
        c.beginPath(); c.arc(0, 0, p.mini ? 3.5 : 5.5, 0, Math.PI * 2); c.fill();
        c.fillStyle = "#fff"; c.beginPath(); c.arc(0, 0, p.mini ? 1.6 : 2.5, 0, Math.PI * 2); c.fill();
      } else if (p.towerType === "ionSlow") {
        c.rotate(nowMs * 0.012);
        c.shadowBlur = 8; c.fillStyle = p.color; c.strokeStyle = "#e0f2fe"; c.lineWidth = 1.2;
        c.beginPath(); c.moveTo(-6, 0); c.lineTo(0, -3); c.lineTo(6, 0); c.lineTo(0, 3); c.closePath(); c.fill(); c.stroke();
      } else if (p.towerType === "missileSilo") {
        c.fillStyle = p.color;
        c.beginPath(); c.roundRect(-9, -1.4, 15, 2.8, 1); c.fill();
        c.fillStyle = "#fff";
        c.beginPath(); c.moveTo(10, 0); c.lineTo(3, -3.5); c.lineTo(3, 3.5); c.closePath(); c.fill();
      } else if (p.towerType === "dragonGuard") {
        c.shadowBlur = 10; c.fillStyle = "#fb923c";
        c.beginPath(); c.ellipse(0, 0, 7, 4, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = "#fef08a";
        c.beginPath(); c.arc(2, 0, 2.5, 0, Math.PI * 2); c.fill();
      } else {
        c.shadowBlur = 12; c.fillStyle = p.color;
        c.beginPath(); c.arc(0, 0, 4.5, 0, Math.PI * 2); c.fill();
        c.fillStyle = "#fff"; c.beginPath(); c.arc(0, 0, 2, 0, Math.PI * 2); c.fill();
      }
      c.restore();
    }

    // 9. Beams (Railgun, Solar Phoenix, Prismatic Nova)
    for (const b of state.beams) {
      const a = Math.max(0, b.life / b.maxLife);
      c.save();
      c.globalAlpha = a;
      c.strokeStyle = b.color;
      c.shadowColor = b.color;
      c.shadowBlur = 14;
      c.lineWidth = (b.width || 6) * a + 2;
      c.lineCap = "round";
      c.beginPath(); c.moveTo(b.x1, b.y1); c.lineTo(b.x2, b.y2); c.stroke();
      c.strokeStyle = "#ffffff";
      c.lineWidth = Math.max(1.2, (b.width || 6) * 0.35 * a);
      c.stroke();
      c.restore();
    }

    // 10. Chain Lightnings
    for (const l of state.lightnings) {
      const a = Math.max(0, l.life / l.maxLife);
      c.save();
      c.globalAlpha = a;
      c.strokeStyle = l.color || "#fde047";
      c.shadowColor = l.color || "#fde047";
      c.shadowBlur = 10;
      c.lineWidth = 2.6;
      c.beginPath();
      l.pts.forEach((pt, idx) => {
        if (idx === 0) c.moveTo(pt.x, pt.y);
        else c.lineTo(pt.x + (Math.random() - 0.5) * 8, pt.y + (Math.random() - 0.5) * 8);
      });
      c.stroke();
      c.restore();
    }

    // 11. Falling Sky Meteors
    for (const m of state.meteors) {
      const t = 1 - Math.max(0, m.life / m.maxLife);
      c.save();
      c.strokeStyle = "rgba(251, 113, 133, 0.7)";
      c.lineWidth = 2;
      c.beginPath(); c.arc(m.tx, m.ty, m.radius * (1 - t * 0.3), 0, Math.PI * 2); c.stroke();
      const mx = m.tx - (1 - t) * 140;
      const my = m.ty - (1 - t) * 280;
      c.fillStyle = "#fb923c"; c.shadowColor = "#ef4444"; c.shadowBlur = 18;
      c.beginPath(); c.arc(mx, my, 14, 0, Math.PI * 2); c.fill();
      c.fillStyle = "#fef08a";
      c.beginPath(); c.arc(mx, my, 7, 0, Math.PI * 2); c.fill();
      c.restore();
    }

    // 12. Particles
    for (const p of state.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      c.globalAlpha = alpha;
      c.fillStyle = p.color;
      c.beginPath(); c.arc(p.x, p.y, p.size * (0.3 + 0.7 * alpha), 0, Math.PI * 2); c.fill();
    }
    c.globalAlpha = 1;

    // 13. Pop Starburst Rings & Shockwaves
    for (const pr of state.popRings) {
      const a = Math.max(0, pr.life / pr.maxLife);
      c.save();
      c.globalAlpha = a * 0.85;
      c.strokeStyle = pr.color;
      c.lineWidth = 2;
      for (let i = 0; i < 6; i++) {
        const ang = (i * Math.PI) / 3;
        const r1 = pr.r * 0.45;
        const r2 = pr.r;
        c.beginPath();
        c.moveTo(pr.x + Math.cos(ang) * r1, pr.y + Math.sin(ang) * r1);
        c.lineTo(pr.x + Math.cos(ang) * r2, pr.y + Math.sin(ang) * r2);
        c.stroke();
      }
      c.restore();
    }

    for (const sw of state.shockwaves) {
      const a = Math.max(0, sw.life / sw.maxLife);
      c.save();
      c.globalAlpha = a * 0.78;
      c.strokeStyle = sw.color;
      c.lineWidth = 3 * a + 1;
      c.beginPath(); c.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2); c.stroke();
      c.restore();
    }

    // 14. Floating Combat & Loot Texts
    for (const ft of state.floatingTexts) {
      const a = Math.max(0, ft.life / ft.maxLife);
      c.save();
      c.globalAlpha = a;
      c.font = `bold ${ft.size || 14}px 'Fredoka', sans-serif`;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.lineWidth = 3.2;
      c.strokeStyle = "rgba(0,0,0,0.88)";
      c.strokeText(ft.text, ft.x, ft.y);
      c.fillStyle = ft.color;
      c.fillText(ft.text, ft.x, ft.y);
      c.restore();
    }

    // 15. Confetti
    for (const cf of state.confetti) {
      c.save();
      c.translate(cf.x, cf.y);
      c.rotate(cf.rot);
      c.fillStyle = cf.color;
      c.fillRect(-4, -2.5, 8, 5);
      c.restore();
    }

    // 16. Screen Vignettes (Zeitfrost / Overdrive / Core Hit)
    if (state.frostTimer > 0) {
      c.fillStyle = `rgba(56, 189, 248, ${Math.min(0.16, state.frostTimer * 0.08)})`;
      c.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
    }
    if (state.overdriveTimer > 0) {
      c.strokeStyle = `rgba(250, 204, 21, ${0.25 + 0.15 * Math.sin(nowMs / 100)})`;
      c.lineWidth = 8;
      c.strokeRect(4, 4, LOGICAL_W - 8, LOGICAL_H - 8);
    }
    if (state.coreHitFlash > 0) {
      c.fillStyle = `rgba(244, 63, 94, ${Math.min(0.32, state.coreHitFlash * 0.7)})`;
      c.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
    }
  }

  window.GameRenderer = {
    invalidateMapCache,
    drawMapLayer,
    updateAmbientWeather,
    drawAmbientWeather,
    drawDecorations,
    drawTower3D,
    drawEntities,
    createTowerThumbDataUrl,
    createEnemyThumbDataUrl,
    renderMapPreview
  };
})();
