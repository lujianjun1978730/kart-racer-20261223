'use strict';
/* Ember Harbor circuit geometry.
   The course is one closed centerline through a lantern-lit harbor.
   Everything (road painting, off-track slowdown, race progress, the
   AI racing line and the pier shortcut) derives from this polyline,
   so the picture and the physics can never disagree. */
(function () {
  // Hand-placed control points, clockwise from the start straight.
  // The loop deliberately mixes a long harbor straight, a lighthouse
  // hairpin, an S-bend through the market and a fast dock sweeper.
  var CONTROL = [
    [300, 640], [520, 660], [760, 650], [980, 610], [1120, 520],
    [1140, 400], [1040, 300], [900, 300], [820, 210], [660, 160],
    [500, 190], [420, 300], [300, 330], [190, 300], [150, 430],
    [210, 560]
  ];

  function catmullRom(points, samplesPerSpan) {
    var out = [];
    var n = points.length;
    for (var i = 0; i < n; i++) {
      var p0 = points[(i - 1 + n) % n];
      var p1 = points[i];
      var p2 = points[(i + 1) % n];
      var p3 = points[(i + 2) % n];
      for (var j = 0; j < samplesPerSpan; j++) {
        var t = j / samplesPerSpan;
        var t2 = t * t;
        var t3 = t2 * t;
        out.push([
          0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t +
            (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
            (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
          0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t +
            (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
            (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)
        ]);
      }
    }
    return out;
  }

  var CENTER = catmullRom(CONTROL, 14);
  var N = CENTER.length;

  // Cumulative arc length at every sample, plus the full lap length.
  var ARC = [0];
  for (var i = 1; i <= N; i++) {
    var a = CENTER[i - 1];
    var b = CENTER[i % N];
    ARC.push(ARC[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  var LAP_LENGTH = ARC[N];

  function wrapS(s) {
    s = s % LAP_LENGTH;
    return s < 0 ? s + LAP_LENGTH : s;
  }

  // Point + heading at arc distance s, offset sideways by lane
  // (positive lane = left of travel direction).
  function pointAt(s, lane) {
    s = wrapS(s);
    var lo = 0;
    var hi = N;
    while (lo + 1 < hi) {
      var mid = (lo + hi) >> 1;
      if (ARC[mid] <= s) lo = mid; else hi = mid;
    }
    var segLen = Math.max(0.0001, ARC[lo + 1] - ARC[lo]);
    var t = (s - ARC[lo]) / segLen;
    var p = CENTER[lo % N];
    var q = CENTER[(lo + 1) % N];
    var dx = q[0] - p[0];
    var dy = q[1] - p[1];
    var len = Math.hypot(dx, dy) || 1;
    dx /= len; dy /= len;
    var off = lane || 0;
    return {
      x: p[0] + (q[0] - p[0]) * t - dy * off,
      y: p[1] + (q[1] - p[1]) * t + dx * off,
      angle: Math.atan2(dy, dx),
      dx: dx, dy: dy
    };
  }

  function nearestOnSegment(px, py, ax, ay, bx, by) {
    var vx = bx - ax;
    var vy = by - ay;
    var len2 = vx * vx + vy * vy || 1;
    var t = ((px - ax) * vx + (py - ay) * vy) / len2;
    t = Math.max(0, Math.min(1, t));
    var x = ax + vx * t;
    var y = ay + vy * t;
    return { x: x, y: y, t: t, dist: Math.hypot(px - x, py - y) };
  }

  /* Pier shortcut: a wooden jetty chord across the lighthouse bay.
     It joins the centerline at SHORTCUT.fromS to SHORTCUT.toS and is
     narrower and bumpier than the road, so it rewards commitment
     but punishes a sloppy line with the water slowdown at its edges. */
  var SHORTCUT = {
    fromS: LAP_LENGTH * 0.315,
    toS: LAP_LENGTH * 0.455,
    halfWidth: 30
  };
  SHORTCUT.a = pointAt(SHORTCUT.fromS, 0);
  SHORTCUT.b = pointAt(SHORTCUT.toS, 0);

  // Closest centerline position for a world point. Searches a window
  // around the caller's last sample first (karts move continuously),
  // falling back to a full scan when the window looks wrong.
  function locate(px, py, hintS) {
    var best = null;
    function scan(from, to) {
      for (var k = from; k < to; k++) {
        var idx = ((k % N) + N) % N;
        var p = CENTER[idx];
        var q = CENTER[(idx + 1) % N];
        var hit = nearestOnSegment(px, py, p[0], p[1], q[0], q[1]);
        if (!best || hit.dist < best.dist) {
          var segLen = ARC[idx + 1] - ARC[idx];
          best = {
            s: ARC[idx] + segLen * hit.t,
            dist: hit.dist,
            x: hit.x, y: hit.y,
            angle: Math.atan2(q[1] - p[1], q[0] - p[0])
          };
        }
      }
    }
    if (typeof hintS === 'number') {
      var approx = Math.round((wrapS(hintS) / LAP_LENGTH) * N);
      scan(approx - 40, approx + 40);
      if (best && best.dist < 170) return finishLocate(px, py, best);
      best = null;
    }
    scan(0, N);
    return finishLocate(px, py, best);
  }

  function finishLocate(px, py, best) {
    // On the pier? Then progress interpolates along the chord and
    // the road distance is measured to the jetty, not the bay loop.
    var pier = nearestOnSegment(
      px, py, SHORTCUT.a.x, SHORTCUT.a.y, SHORTCUT.b.x, SHORTCUT.b.y);
    if (pier.dist < SHORTCUT.halfWidth + 26 && pier.dist <= best.dist + 18) {
      var span = SHORTCUT.toS - SHORTCUT.fromS;
      return {
        s: SHORTCUT.fromS + span * pier.t,
        dist: pier.dist,
        x: pier.x, y: pier.y,
        angle: Math.atan2(SHORTCUT.b.y - SHORTCUT.a.y,
          SHORTCUT.b.x - SHORTCUT.a.x),
        onPier: pier.dist <= SHORTCUT.halfWidth
      };
    }
    best.onPier = false;
    return best;
  }

  window.KartTrack = {
    CONTROL: CONTROL,
    CENTER: CENTER,
    LAP_LENGTH: LAP_LENGTH,
    ROAD_HALF: 56,
    SHORTCUT: SHORTCUT,
    pointAt: pointAt,
    locate: locate,
    wrapS: wrapS
  };
})();
