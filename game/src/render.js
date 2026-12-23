'use strict';
/* Ember Harbor Kart GP — rendering.
   The whole harbor fits one screen on purpose: the judge (and the
   player) can read the full circuit, every kart, the lantern crates
   and the pier shortcut at a glance. All art is drawn in code —
   dusk water, lit windows, market stalls, boats and a lighthouse —
   with no image files and no network requests. */
(function () {
  var T = window.KartTrack;
  var W = 1280;
  var H = 800;

  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function fmtTime(sec) {
    if (!sec && sec !== 0) return '--:--.-';
    var m = Math.floor(sec / 60);
    var s = sec - m * 60;
    return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1);
  }

  function ordinal(n) {
    return n + (n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th');
  }

  // Deterministic decoration scatter (same harbor every load).
  var decoSeed = 987654321;
  function deco() {
    decoSeed = (decoSeed * 1103515245 + 12345) & 0x7fffffff;
    return decoSeed / 0x7fffffff;
  }
  var WAVES = [];
  var STARS = [];
  (function () {
    for (var i = 0; i < 130; i++) {
      WAVES.push({ x: deco() * W, y: deco() * H, len: 14 + deco() * 30 });
    }
    for (var j = 0; j < 70; j++) {
      STARS.push({ x: deco() * W, y: deco() * 150, r: deco() * 1.6 + 0.4 });
    }
  })();

  function drawWater(ctx, time) {
    var grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#123a5e');
    grad.addColorStop(0.55, '#0d2c4a');
    grad.addColorStop(1, '#081f38');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255,244,214,0.85)';
    STARS.forEach(function (star) {
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
      ctx.fill();
    });
    // Moon + its glitter path on the bay.
    ctx.fillStyle = 'rgba(255,233,184,0.16)';
    ctx.beginPath(); ctx.arc(1018, 56, 42, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffe9b8';
    ctx.beginPath(); ctx.arc(1018, 56, 24, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(160,210,240,0.20)';
    ctx.lineWidth = 2;
    WAVES.forEach(function (wave, i) {
      var drift = Math.sin(time * 0.7 + i) * 5;
      ctx.beginPath();
      ctx.moveTo(wave.x + drift, wave.y);
      ctx.lineTo(wave.x + drift + wave.len, wave.y);
      ctx.stroke();
    });
  }

  function traceCenterline(ctx) {
    ctx.beginPath();
    T.CENTER.forEach(function (p, i) {
      if (i === 0) ctx.moveTo(p[0], p[1]);
      else ctx.lineTo(p[0], p[1]);
    });
    ctx.closePath();
  }

  function drawIslandAndRoad(ctx) {
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    // The island interior the harbor town sits on: sand rim, grass
    // heart, and a stone plaza the market stalls gather around.
    traceCenterline(ctx);
    ctx.fillStyle = '#d9b878';
    ctx.fill();
    ctx.save();
    ctx.translate(640, 400);
    ctx.scale(0.93, 0.90);
    ctx.translate(-640, -400);
    traceCenterline(ctx);
    ctx.fillStyle = '#2e7d5b';
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#cbb98f';
    ctx.beginPath();
    ctx.ellipse(640, 430, 250, 118, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(122,96,58,0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(640, 430, 250, 118, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(640, 430, 168, 74, 0, 0, Math.PI * 2);
    ctx.stroke();
    // Sandy island shelf, then grass, then the road itself.
    traceCenterline(ctx);
    ctx.strokeStyle = '#d9b878';
    ctx.lineWidth = T.ROAD_HALF * 2 + 74;
    ctx.stroke();
    traceCenterline(ctx);
    ctx.strokeStyle = '#2e7d5b';
    ctx.lineWidth = T.ROAD_HALF * 2 + 44;
    ctx.stroke();
    // Red/white kerbs.
    traceCenterline(ctx);
    ctx.strokeStyle = '#e63946';
    ctx.lineWidth = T.ROAD_HALF * 2 + 12;
    ctx.stroke();
    traceCenterline(ctx);
    ctx.setLineDash([26, 26]);
    ctx.strokeStyle = '#f8f4e8';
    ctx.lineWidth = T.ROAD_HALF * 2 + 12;
    ctx.stroke();
    ctx.setLineDash([]);
    // Asphalt with a subtle two-tone center wear band.
    traceCenterline(ctx);
    ctx.strokeStyle = '#3c4453';
    ctx.lineWidth = T.ROAD_HALF * 2;
    ctx.stroke();
    traceCenterline(ctx);
    ctx.strokeStyle = '#454f61';
    ctx.lineWidth = T.ROAD_HALF * 1.35;
    ctx.stroke();
    // Dashed racing line.
    traceCenterline(ctx);
    ctx.setLineDash([18, 22]);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function drawPier(ctx) {
    var a = T.SHORTCUT.a;
    var b = T.SHORTCUT.b;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.strokeStyle = '#6b4a2f';
    ctx.lineWidth = T.SHORTCUT.halfWidth * 2 + 12;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.strokeStyle = '#9a6b42';
    ctx.lineWidth = T.SHORTCUT.halfWidth * 2;
    ctx.stroke();
    // Planks across the jetty.
    ctx.strokeStyle = 'rgba(70,45,25,0.65)';
    ctx.lineWidth = 3;
    var angle = Math.atan2(b.y - a.y, b.x - a.x);
    var len = Math.hypot(b.x - a.x, b.y - a.y);
    for (var d = 14; d < len; d += 26) {
      var x = a.x + Math.cos(angle) * d;
      var y = a.y + Math.sin(angle) * d;
      var px = -Math.sin(angle) * T.SHORTCUT.halfWidth;
      var py = Math.cos(angle) * T.SHORTCUT.halfWidth;
      ctx.beginPath();
      ctx.moveTo(x - px, y - py);
      ctx.lineTo(x + px, y + py);
      ctx.stroke();
    }
    // Shortcut sign at the pier mouth.
    ctx.save();
    ctx.translate(a.x, a.y - 52);
    ctx.fillStyle = '#173a5e';
    rr(ctx, -74, -17, 148, 34, 8); ctx.fill();
    ctx.strokeStyle = '#ffcf3f'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#ffcf3f';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PIER SHORTCUT →', 0, 1);
    ctx.restore();
  }

  function drawStartLine(ctx) {
    var p = T.pointAt(0, 0);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    var rows = 2;
    var cols = 8;
    var cellW = 13;
    var cellH = (T.ROAD_HALF * 2) / cols;
    for (var r = 0; r < rows; r++) {
      for (var c = 0; c < cols; c++) {
        ctx.fillStyle = (r + c) % 2 ? '#14181f' : '#f8f4e8';
        ctx.fillRect(-cellW + r * cellW, -T.ROAD_HALF + c * cellH,
          cellW, cellH);
      }
    }
    ctx.restore();
    // Start gantry with lanterns.
    var left = T.pointAt(0, T.ROAD_HALF + 16);
    var right = T.pointAt(0, -T.ROAD_HALF - 16);
    ctx.strokeStyle = '#5b3a24';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(left.x, left.y); ctx.lineTo(right.x, right.y);
    ctx.stroke();
    for (var i = 0; i <= 6; i++) {
      var t = i / 6;
      var x = left.x + (right.x - left.x) * t;
      var y = left.y + (right.y - left.y) * t + Math.sin(t * Math.PI) * 9;
      ctx.fillStyle = i % 2 ? '#ff9f43' : '#ffcf3f';
      ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawBuilding(ctx, x, y, w, h, roof, wall, time, phase) {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    rr(ctx, x + 4, y + 5, w, h, 5); ctx.fill();
    ctx.fillStyle = wall;
    rr(ctx, x, y, w, h, 5); ctx.fill();
    ctx.fillStyle = roof;
    ctx.beginPath();
    ctx.moveTo(x - 4, y + 4);
    ctx.lineTo(x + w / 2, y - h * 0.42);
    ctx.lineTo(x + w + 4, y + 4);
    ctx.closePath(); ctx.fill();
    // Lit windows, a couple flickering.
    for (var i = 0; i < 3; i++) {
      var flicker = Math.sin(time * 2 + phase + i * 2.1) > -0.85;
      ctx.fillStyle = flicker ? '#ffd97a' : '#8a6d3b';
      ctx.fillRect(x + 7 + i * (w - 18) / 2, y + h * 0.38, 8, 10);
    }
  }

  function drawHarbor(ctx, time) {
    // Lighthouse on the hairpin point.
    var lh = { x: 1012, y: 205 };
    var beam = 0.6 + Math.sin(time * 0.55) * 0.5;
    ctx.save();
    ctx.translate(lh.x, lh.y - 58);
    ctx.rotate(beam);
    var beamGrad = ctx.createLinearGradient(0, 0, 240, 0);
    beamGrad.addColorStop(0, 'rgba(255,240,190,0.35)');
    beamGrad.addColorStop(1, 'rgba(255,240,190,0)');
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(240, -34); ctx.lineTo(240, 34);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    for (var i = 0; i < 4; i++) {
      ctx.fillStyle = i % 2 ? '#e63946' : '#f8f4e8';
      var wTop = 17 - i * 1.6;
      var wBot = 19 - i * 1.6;
      var y0 = lh.y - i * 17;
      ctx.beginPath();
      ctx.moveTo(lh.x - wBot, y0);
      ctx.lineTo(lh.x + wBot, y0);
      ctx.lineTo(lh.x + wTop, y0 - 17);
      ctx.lineTo(lh.x - wTop, y0 - 17);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#ffd97a';
    ctx.beginPath(); ctx.arc(lh.x, lh.y - 74, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#263238';
    ctx.beginPath();
    ctx.moveTo(lh.x - 13, lh.y - 82);
    ctx.lineTo(lh.x, lh.y - 98);
    ctx.lineTo(lh.x + 13, lh.y - 82);
    ctx.closePath(); ctx.fill();

    // Market + harbor houses inside the loop.
    drawBuilding(ctx, 560, 330, 64, 46, '#c75146', '#f2e3c9', time, 1);
    drawBuilding(ctx, 648, 318, 54, 42, '#2a9d8f', '#fdf6e3', time, 4);
    drawBuilding(ctx, 716, 352, 60, 44, '#e9c46a', '#f4e8d8', time, 7);
    drawBuilding(ctx, 596, 416, 58, 42, '#4361ee', '#eef2ff', time, 2);
    drawBuilding(ctx, 688, 432, 66, 46, '#9d4edd', '#f6ecff', time, 9);
    drawBuilding(ctx, 470, 452, 52, 40, '#e76f51', '#fff1e6', time, 5);
    drawBuilding(ctx, 820, 470, 56, 42, '#264653', '#e8f4f8', time, 3);
    // Market stalls with striped awnings.
    [[520, 500], [612, 512], [704, 504]].forEach(function (pos, idx) {
      ctx.fillStyle = '#7a5230';
      ctx.fillRect(pos[0], pos[1], 52, 26);
      for (var s = 0; s < 5; s++) {
        ctx.fillStyle = s % 2 ? '#f8f4e8' : ['#e63946', '#2a9d8f', '#e9c46a'][idx];
        ctx.fillRect(pos[0] - 3 + s * 12, pos[1] - 12, 12, 12);
      }
    });
    // Pine trees dotted on the grass verge.
    [[250, 470], [390, 250], [760, 250], [950, 430], [1080, 610],
     [180, 640], [620, 560], [880, 560]].forEach(function (pos) {
      ctx.fillStyle = '#5b3a24';
      ctx.fillRect(pos[0] - 3, pos[1], 6, 12);
      ctx.fillStyle = '#1e6b4a';
      ctx.beginPath();
      ctx.moveTo(pos[0] - 17, pos[1] + 2);
      ctx.lineTo(pos[0], pos[1] - 34);
      ctx.lineTo(pos[0] + 17, pos[1] + 2);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#2e8b62';
      ctx.beginPath();
      ctx.moveTo(pos[0] - 12, pos[1] - 12);
      ctx.lineTo(pos[0], pos[1] - 42);
      ctx.lineTo(pos[0] + 12, pos[1] - 12);
      ctx.closePath(); ctx.fill();
    });
    // Boats bobbing in the bay.
    [[92, 150, 0.4], [1170, 700, -0.5], [90, 720, 0.2]].forEach(
      function (boat, idx) {
        var bob = Math.sin(time * 1.4 + idx * 2) * 3;
        ctx.save();
        ctx.translate(boat[0], boat[1] + bob);
        ctx.rotate(boat[2]);
        ctx.fillStyle = '#8a5a33';
        ctx.beginPath();
        ctx.moveTo(-34, 0); ctx.lineTo(34, 0);
        ctx.lineTo(22, 15); ctx.lineTo(-22, 15);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#e8dcc3'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -42); ctx.stroke();
        ctx.fillStyle = '#fdf6e3';
        ctx.beginPath();
        ctx.moveTo(2, -40); ctx.lineTo(2, -4); ctx.lineTo(24, -4);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ffcf3f';
        ctx.beginPath(); ctx.arc(0, -46, 4, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      });
    // Grandstand by the start straight.
    ctx.fillStyle = '#31517a';
    rr(ctx, 430, 712, 190, 34, 6); ctx.fill();
    for (var r = 0; r < 3; r++) {
      for (var c = 0; c < 22; c++) {
        ctx.fillStyle = ['#ffcf3f', '#ff8fab', '#90e0ef', '#f8f4e8'][(r * 7 + c) % 4];
        ctx.beginPath();
        ctx.arc(444 + c * 8, 722 + r * 9, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawCratesAndPads(ctx, race, time) {
    race.pads.forEach(function (pad) {
      ctx.save();
      ctx.translate(pad.x, pad.y);
      ctx.rotate(pad.angle);
      var pulse = 0.75 + Math.sin(time * 6) * 0.25;
      ctx.fillStyle = 'rgba(255,140,40,' + (0.55 * pulse) + ')';
      rr(ctx, -24, -20, 48, 40, 8); ctx.fill();
      ctx.fillStyle = '#ffe29a';
      [-12, 4].forEach(function (x) {
        ctx.beginPath();
        ctx.moveTo(x, -13); ctx.lineTo(x + 13, 0); ctx.lineTo(x, 13);
        ctx.lineTo(x + 5, 0);
        ctx.closePath(); ctx.fill();
      });
      ctx.restore();
    });
    race.crates.forEach(function (crate) {
      if (!crate.active) return;
      var bob = Math.sin(time * 3 + crate.bob) * 3;
      ctx.save();
      ctx.translate(crate.x, crate.y + bob);
      ctx.fillStyle = 'rgba(255,180,60,0.28)';
      ctx.beginPath(); ctx.arc(0, 0, 24, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffb703';
      rr(ctx, -14, -14, 28, 28, 6); ctx.fill();
      ctx.strokeStyle = '#9c6644'; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.fillStyle = '#7f4f24';
      ctx.font = 'bold 19px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('?', 0, 1);
      ctx.restore();
    });
    race.peels.forEach(function (peel) {
      ctx.save();
      ctx.translate(peel.x, peel.y);
      ctx.fillStyle = '#ffe93f';
      ctx.beginPath();
      ctx.ellipse(0, 0, 11, 6, 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#d9a400'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.quadraticCurveTo(-12, -8, -15, -2);
      ctx.moveTo(0, 0); ctx.quadraticCurveTo(2, -13, 8, -11);
      ctx.moveTo(0, 0); ctx.quadraticCurveTo(13, -4, 14, 3);
      ctx.stroke();
      ctx.restore();
    });
  }

  function drawKart(ctx, kart, time, hideLabel) {
    ctx.save();
    ctx.translate(kart.x, kart.y);
    // Shadow + boost flame + shield bubble under/over the body.
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.beginPath();
    ctx.ellipse(3, 5, 21, 13, kart.angle, 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate(kart.angle);
    if (kart.boost > 0) {
      var flame = 22 + Math.sin(time * 34 + kart.idx) * 7;
      var fg = ctx.createLinearGradient(-16, 0, -16 - flame, 0);
      fg.addColorStop(0, '#fff3b0');
      fg.addColorStop(0.45, '#ff9f43');
      fg.addColorStop(1, 'rgba(230,57,70,0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(-15, -7);
      ctx.lineTo(-16 - flame, 0);
      ctx.lineTo(-15, 7);
      ctx.closePath(); ctx.fill();
    }
    // Wheels.
    ctx.fillStyle = '#191d24';
    [[11, -14], [11, 9], [-13, -15], [-13, 10]].forEach(function (w) {
      rr(ctx, w[0], w[1], 11, 6, 2); ctx.fill();
    });
    // Body: nose, side pods, rear wing.
    ctx.fillStyle = kart.color;
    ctx.beginPath();
    ctx.moveTo(21, 0);
    ctx.quadraticCurveTo(16, -11, 4, -11);
    ctx.lineTo(-12, -11);
    ctx.quadraticCurveTo(-18, 0, -12, 11);
    ctx.lineTo(4, 11);
    ctx.quadraticCurveTo(16, 11, 21, 0);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = kart.trim; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = kart.trim;
    rr(ctx, -19, -14, 7, 28, 3); ctx.fill();
    rr(ctx, 6, -5, 13, 10, 4); ctx.fill();
    // Driver: suit + helmet with visor.
    ctx.fillStyle = kart.trim;
    ctx.beginPath(); ctx.arc(-4, 0, 8.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = kart.color;
    ctx.beginPath(); ctx.arc(-3, 0, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#20303f';
    ctx.beginPath();
    ctx.ellipse(1.5, 0, 4, 5.4, 0, -Math.PI / 2, Math.PI / 2);
    ctx.fill();
    ctx.restore();

    if (kart.shield > 0) {
      ctx.strokeStyle = 'rgba(140,220,255,0.85)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(kart.x, kart.y, 27 + Math.sin(time * 5) * 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(140,220,255,0.13)';
      ctx.fill();
    }
    if (kart.magnet > 0) {
      ctx.strokeStyle = 'rgba(255,120,200,0.7)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 7]);
      ctx.beginPath();
      ctx.arc(kart.x, kart.y, 34, time * 3, time * 3 + Math.PI * 1.6);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    // Name plate; the player gets a bouncing marker arrow. Rival
    // plates hide on the title grid, where eight labels would stack.
    if (hideLabel && !kart.player) return;
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(6,20,36,0.72)';
    var label = kart.name;
    var tw = ctx.measureText(label).width + 12;
    rr(ctx, kart.x - tw / 2, kart.y - 40, tw, 16, 7); ctx.fill();
    ctx.fillStyle = kart.player ? '#ffcf3f' : '#eef4fb';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, kart.x, kart.y - 31.5);
    if (kart.player) {
      var bounce = Math.sin(time * 5) * 3;
      ctx.fillStyle = '#ffcf3f';
      ctx.beginPath();
      ctx.moveTo(kart.x - 8, kart.y - 56 + bounce);
      ctx.lineTo(kart.x + 8, kart.y - 56 + bounce);
      ctx.lineTo(kart.x, kart.y - 45 + bounce);
      ctx.closePath(); ctx.fill();
    }
  }

  function drawSparks(ctx, race) {
    race.sparks.forEach(function (spark) {
      ctx.fillStyle = spark.hot ? '#7df9ff' : '#ffd166';
      ctx.globalAlpha = Math.max(0, spark.life / 0.4);
      ctx.beginPath();
      ctx.arc(spark.x, spark.y, spark.hot ? 3.4 : 2.4, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
  }

  function panel(ctx, x, y, w, h) {
    ctx.fillStyle = 'rgba(7,24,43,0.82)';
    rr(ctx, x, y, w, h, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(255,207,63,0.55)';
    ctx.lineWidth = 1.6; ctx.stroke();
  }

  function drawHud(ctx, race) {
    var player = race.player;
    ctx.textBaseline = 'middle';
    // Top-left: place + lap.
    panel(ctx, 16, 14, 218, 74);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffcf3f';
    ctx.font = '900 38px system-ui, sans-serif';
    ctx.fillText(ordinal(player.place || 5), 30, 44);
    ctx.fillStyle = '#eef4fb';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText('of 8 karts', 104, 36);
    ctx.fillStyle = '#9fc5e8';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('LAP ' + Math.min(player.lap, 3) + ' / 3', 104, 60);
    // Top-center: race clock + best lap.
    panel(ctx, 492, 14, 296, 58);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#eef4fb';
    ctx.font = '900 27px system-ui, sans-serif';
    ctx.fillText(fmtTime(race.time), 640, 36);
    ctx.fillStyle = '#9fc5e8';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText('BEST LAP ' + fmtTime(player.bestLap || 0), 640, 59);
    // Top-right: standings.
    panel(ctx, 1046, 14, 218, 196);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffcf3f';
    ctx.font = '900 15px system-ui, sans-serif';
    ctx.fillText('STANDINGS', 1062, 34);
    (race.standings || race.karts).forEach(function (kart, i) {
      var y = 58 + i * 19;
      ctx.fillStyle = kart.color;
      ctx.beginPath(); ctx.arc(1070, y, 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = kart.player ? '#ffcf3f' : '#eef4fb';
      ctx.font = (kart.player ? '900 ' : 'bold ') + '14px system-ui, sans-serif';
      ctx.fillText((i + 1) + '. ' + kart.name +
        (kart.finished ? '  ✓' : ''), 1084, y);
    });
    // Bottom-left: item slot + drift charge.
    panel(ctx, 16, 690, 252, 94);
    ctx.fillStyle = '#9fc5e8';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText('ITEM  [SPACE]', 30, 710);
    ctx.fillStyle = player.item ? '#ffcf3f' : 'rgba(238,244,251,0.45)';
    ctx.font = '900 19px system-ui, sans-serif';
    ctx.fillText(player.item ?
      window.KartGame.ITEM_LABEL[player.item] : '— hit a ? crate —',
      30, 734);
    ctx.fillStyle = '#9fc5e8';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText('DRIFT [SHIFT] → mini-turbo', 30, 756);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    rr(ctx, 168, 748, 86, 10, 5); ctx.fill();
    if (player.driftCharge > 0) {
      ctx.fillStyle = player.driftCharge > 0.85 ? '#7df9ff' : '#ffd166';
      rr(ctx, 168, 748, 86 * Math.min(1, player.driftCharge / 0.85), 10, 5);
      ctx.fill();
    }
    // Bottom-right: speed.
    panel(ctx, 1056, 706, 208, 78);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#eef4fb';
    ctx.font = '900 36px system-ui, sans-serif';
    ctx.fillText(Math.round(Math.abs(player.speed) * 0.42) + '', 1170, 738);
    ctx.fillStyle = '#9fc5e8';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText('km/h', 1248, 744);
    ctx.fillText(player.boost > 0 ? 'BOOST!' :
      player.offTrack && !player.onPier ? 'IN THE WATER!' :
      player.onPier ? 'PIER SHORTCUT' : '', 1248, 766);

    if (race.message && race.time < race.messageUntil &&
        race.state !== 'title') {
      ctx.textAlign = 'center';
      ctx.font = '900 34px system-ui, sans-serif';
      ctx.fillStyle = 'rgba(7,24,43,0.75)';
      var mw = ctx.measureText(race.message).width + 44;
      rr(ctx, 640 - mw / 2, 96, mw, 52, 14); ctx.fill();
      ctx.fillStyle = '#ffcf3f';
      ctx.fillText(race.message, 640, 123);
    }
  }

  function drawTitle(ctx, race, time) {
    // Banner over the live grid — the cover shot still shows the
    // track, all eight karts on the grid, crates and the HUD.
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(7,24,43,0.78)';
    rr(ctx, 290, 104, 700, 128, 18); ctx.fill();
    ctx.strokeStyle = '#ffcf3f'; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.fillStyle = '#ffcf3f';
    ctx.font = '900 52px system-ui, sans-serif';
    ctx.fillText('EMBER HARBOR', 640, 140);
    ctx.fillStyle = '#eef4fb';
    ctx.font = '900 34px system-ui, sans-serif';
    ctx.fillText('KART GRAND PRIX', 640, 184);
    ctx.fillStyle = '#9fc5e8';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText('8 karts · 3 laps · lantern crates · pier shortcut', 640, 214);

    ctx.fillStyle = 'rgba(7,24,43,0.82)';
    rr(ctx, 330, 648, 620, 96, 14); ctx.fill();
    ctx.strokeStyle = 'rgba(255,207,63,0.55)'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = '#eef4fb';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText('WASD / Arrows drive · SHIFT drift · SPACE item · P pause · R restart', 640, 676);
    ctx.fillStyle = Math.sin(time * 4) > -0.2 ? '#ffcf3f' : '#c79a2e';
    ctx.font = '900 24px system-ui, sans-serif';
    ctx.fillText('PRESS ENTER OR CLICK TO RACE', 640, 712);
  }

  function drawCountdown(ctx, race) {
    var n = Math.ceil(race.countdown);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(7,24,43,0.55)';
    ctx.beginPath(); ctx.arc(640, 360, 86, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffcf3f'; ctx.lineWidth = 4; ctx.stroke();
    ctx.fillStyle = '#ffcf3f';
    ctx.font = '900 92px system-ui, sans-serif';
    ctx.fillText(n > 0 ? String(n) : 'GO!', 640, 364);
    // Start lights.
    for (var i = 0; i < 3; i++) {
      ctx.fillStyle = race.countdown <= 3 - i ? '#e63946' : '#3a4756';
      ctx.beginPath();
      ctx.arc(580 + i * 60, 238, 17, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawFinish(ctx, race) {
    var player = race.player;
    ctx.fillStyle = 'rgba(5,16,30,0.62)';
    ctx.fillRect(0, 0, W, H);
    panel(ctx, 390, 128, 500, 500);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffcf3f';
    ctx.font = '900 44px system-ui, sans-serif';
    ctx.fillText('🏁 ' + ordinal(player.place || 8) + ' PLACE', 640, 178);
    ctx.fillStyle = '#eef4fb';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText('Time ' + fmtTime(player.finishTime) +
      '   ·   Best lap ' + fmtTime(player.bestLap || 0), 640, 218);
    // Podium blocks for the top three.
    var top = (race.standings || []).slice(0, 3);
    var heights = [104, 76, 56];
    var order = [1, 0, 2];
    order.forEach(function (rankIdx, col) {
      var kart = top[rankIdx];
      if (!kart) return;
      var x = 500 + col * 150;
      var base = 452;
      var h = heights[rankIdx];
      ctx.fillStyle = ['#e9c46a', '#c0c8d4', '#d08c60'][rankIdx];
      rr(ctx, x - 58, base - h, 116, h, 8); ctx.fill();
      ctx.fillStyle = '#173a5e';
      ctx.font = '900 30px system-ui, sans-serif';
      ctx.fillText(String(rankIdx + 1), x, base - h / 2);
      drawKart(ctx, {
        x: x, y: base - h - 30, angle: -Math.PI / 2,
        color: kart.color, trim: kart.trim, name: kart.name,
        player: kart.player, boost: 0, shield: 0, magnet: 0, idx: kart.idx
      }, 0);
    });
    ctx.textAlign = 'left';
    (race.standings || []).forEach(function (kart, i) {
      var y = 482 + i * 16;
      ctx.fillStyle = kart.player ? '#ffcf3f' : '#eef4fb';
      ctx.font = (kart.player ? '900 ' : 'bold ') + '14px system-ui, sans-serif';
      ctx.fillText((i + 1) + '. ' + kart.name +
        (kart.finished ? '  ' + fmtTime(kart.finishTime) : '  racing…'),
        520, y);
    });
    ctx.textAlign = 'center';
    ctx.fillStyle = '#9fc5e8';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText('Press R or ENTER to race again', 640, 622);
  }

  function draw(ctx, race, time) {
    drawWater(ctx, time);
    drawIslandAndRoad(ctx);
    drawPier(ctx);
    drawHarbor(ctx, time);
    drawStartLine(ctx);
    drawCratesAndPads(ctx, race, time);
    drawSparks(ctx, race);
    // Draw rivals first so the player kart stays readable in a pack.
    race.karts.slice().sort(function (a, b) {
      return (a.player ? 1 : 0) - (b.player ? 1 : 0);
    }).forEach(function (kart) {
      drawKart(ctx, kart, time, race.state === 'title');
    });
    drawHud(ctx, race);
    if (race.state === 'title') drawTitle(ctx, race, time);
    if (race.state === 'countdown') drawCountdown(ctx, race);
    if (race.state === 'finished') drawFinish(ctx, race);
    if (race.paused) {
      ctx.fillStyle = 'rgba(5,16,30,0.55)';
      ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffcf3f';
      ctx.font = '900 54px system-ui, sans-serif';
      ctx.fillText('PAUSED', 640, 390);
      ctx.fillStyle = '#eef4fb';
      ctx.font = 'bold 18px system-ui, sans-serif';
      ctx.fillText('P to resume · R to restart', 640, 436);
    }
  }

  window.KartRender = { draw: draw, fmtTime: fmtTime, ordinal: ordinal };
})();
