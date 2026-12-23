'use strict';
/* Ember Harbor Kart GP — race simulation.
   Eight karts, three laps, one harbor. The player drives with real
   arcade physics (throttle, steering that bites harder at speed,
   handbrake drift that charges a mini-turbo, off-track water drag);
   seven rivals follow the racing line with individual skill, lane
   habits and item use, so positions genuinely change hands.
   Items come from floating lantern crates: Ember Turbo, Banana
   Peel, Bubble Shield and the Harbor Magnet that drags you toward
   the kart ahead. Everything is seeded, so a ?seed= race replays
   identically — that is what the screenshot presets rely on. */
(function () {
  var T = window.KartTrack;
  var LAPS = 3;

  var RACERS = [
    { name: 'YOU', color: '#ffcf3f', trim: '#e4572e', skill: 1.0, player: true },
    { name: 'MIRA', color: '#4cc9f0', trim: '#4361ee', skill: 0.985 },
    { name: 'JUN', color: '#80ed99', trim: '#2a9d8f', skill: 0.975 },
    { name: 'PIP', color: '#ff8fab', trim: '#c9184a', skill: 0.965 },
    { name: 'OTTO', color: '#c77dff', trim: '#5a189a', skill: 0.955 },
    { name: 'SABLE', color: '#f4f1de', trim: '#3d405b', skill: 0.945 },
    { name: 'REX', color: '#ff9770', trim: '#9d0208', skill: 0.935 },
    { name: 'NOVA', color: '#90e0ef', trim: '#0077b6', skill: 0.925 }
  ];

  var ITEMS = ['turbo', 'peel', 'shield', 'magnet'];
  var ITEM_LABEL = {
    turbo: 'EMBER TURBO', peel: 'BANANA PEEL',
    shield: 'BUBBLE SHIELD', magnet: 'HARBOR MAGNET'
  };

  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function angleDiff(a, b) {
    var d = a - b;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d;
  }

  function makeRace(seed) {
    var rng = mulberry32(seed || 20261223);
    var race = {
      rng: rng,
      state: 'title', // title -> countdown -> racing -> finished
      time: 0,
      countdown: 0,
      message: '',
      messageUntil: 0,
      karts: [],
      crates: [],
      peels: [],
      pads: [],
      sparks: [],
      finishOrder: []
    };

    // Starting grid: two columns behind the line, player in 5th so
    // there is a field to hunt down from the first corner.
    var gridOrder = [1, 2, 3, 4, 0, 5, 6, 7];
    gridOrder.forEach(function (racerIdx, slot) {
      var row = Math.floor(slot / 2);
      var lane = slot % 2 === 0 ? 26 : -26;
      var s = T.LAP_LENGTH - 46 - row * 52;
      var p = T.pointAt(s, lane);
      var def = RACERS[racerIdx];
      race.karts.push({
        idx: racerIdx,
        name: def.name,
        color: def.color,
        trim: def.trim,
        skill: def.skill,
        player: !!def.player,
        x: p.x, y: p.y, angle: p.angle,
        vx: 0, vy: 0, speed: 0,
        s: s, progress: -46 - row * 52,
        lap: 1, lapStart: 0, bestLap: 0, lastLap: 0,
        item: null, itemTimer: 0,
        boost: 0, shield: 0, magnet: 0, spin: 0,
        driftCharge: 0, drifting: false,
        lane: lane, laneTarget: lane, laneTimer: rng() * 3,
        finished: false, finishTime: 0,
        offTrack: false, onPier: false,
        wobble: rng() * Math.PI * 2
      });
    });

    // Lantern crates in three rows around the lap.
    [0.10, 0.38, 0.66, 0.88].forEach(function (frac) {
      [-32, 0, 32].forEach(function (lane) {
        var p = T.pointAt(T.LAP_LENGTH * frac, lane);
        race.crates.push({
          x: p.x, y: p.y, s: T.LAP_LENGTH * frac,
          active: true, respawn: 0, bob: rng() * Math.PI * 2
        });
      });
    });

    // Boost pads: two on the pier shortcut, one exiting the hairpin,
    // one on the market S-bend. Hitting one is a visible reward for
    // taking the brave line.
    var padSpots = [
      { pier: 0.30 }, { pier: 0.72 },
      { frac: 0.545, lane: 0 }, { frac: 0.80, lane: -14 }
    ];
    padSpots.forEach(function (spot) {
      var p;
      if (spot.pier !== undefined) {
        p = {
          x: T.SHORTCUT.a.x + (T.SHORTCUT.b.x - T.SHORTCUT.a.x) * spot.pier,
          y: T.SHORTCUT.a.y + (T.SHORTCUT.b.y - T.SHORTCUT.a.y) * spot.pier,
          angle: Math.atan2(T.SHORTCUT.b.y - T.SHORTCUT.a.y,
            T.SHORTCUT.b.x - T.SHORTCUT.a.x)
        };
      } else {
        p = T.pointAt(T.LAP_LENGTH * spot.frac, spot.lane || 0);
      }
      race.pads.push({ x: p.x, y: p.y, angle: p.angle, cool: {} });
    });

    race.player = race.karts.filter(function (k) { return k.player; })[0];
    return race;
  }

  function say(race, text, seconds) {
    race.message = text;
    race.messageUntil = race.time + (seconds || 2.2);
  }

  function giveItem(race, kart) {
    // Catch-up weighting: karts further back draw stronger items.
    var place = kart.place || 4;
    var roll = race.rng();
    if (place >= 6 && roll < 0.42) kart.item = 'turbo';
    else if (place >= 5 && roll < 0.58) kart.item = 'magnet';
    else kart.item = ITEMS[Math.floor(race.rng() * ITEMS.length)];
    kart.itemTimer = 0.8 + race.rng() * 2.4; // AI delay before using
    if (kart.player) say(race, ITEM_LABEL[kart.item] + ' — SPACE to use', 1.8);
  }

  function useItem(race, kart) {
    if (!kart.item || kart.spin > 0) return;
    var item = kart.item;
    kart.item = null;
    if (item === 'turbo') {
      kart.boost = Math.max(kart.boost, 1.5);
      if (kart.player) say(race, 'EMBER TURBO!', 1.2);
    } else if (item === 'shield') {
      kart.shield = 7;
      if (kart.player) say(race, 'BUBBLE SHIELD UP', 1.2);
    } else if (item === 'magnet') {
      kart.magnet = 3.2;
      if (kart.player) say(race, 'HARBOR MAGNET — reeling them in!', 1.4);
    } else if (item === 'peel') {
      race.peels.push({
        x: kart.x - Math.cos(kart.angle) * 30,
        y: kart.y - Math.sin(kart.angle) * 30,
        owner: kart.idx, age: 0
      });
      if (kart.player) say(race, 'PEEL DROPPED', 1.0);
    }
  }

  // Steering target for a rival (or the screenshot autopilot):
  // a point ahead on the racing line, pulled toward its lane habit
  // and occasionally onto the pier shortcut when it is close behind.
  function aiControl(race, kart, dt) {
    kart.laneTimer -= dt;
    if (kart.laneTimer <= 0) {
      kart.laneTimer = 2 + race.rng() * 3;
      kart.laneTarget = (race.rng() * 2 - 1) * 30;
    }
    kart.lane += (kart.laneTarget - kart.lane) * Math.min(1, dt * 0.7);

    var lookAhead = 74 + kart.speed * 0.42;
    // Off the road, aim back at the centerline first, race second.
    if (kart.offTrack && !kart.onPier) lookAhead = 46;
    var targetS = kart.s + lookAhead;
    var target;
    var frac = T.wrapS(kart.s) / T.LAP_LENGTH;
    var pierFrom = T.SHORTCUT.fromS / T.LAP_LENGTH;
    var pierTo = T.SHORTCUT.toS / T.LAP_LENGTH;
    var wantsPier = kart.pierPlan && frac > pierFrom - 0.045 && frac < pierTo;
    if (wantsPier) {
      var t = Math.max(0, Math.min(1,
        (T.wrapS(kart.s) - T.SHORTCUT.fromS) /
        (T.SHORTCUT.toS - T.SHORTCUT.fromS) + 0.16));
      target = {
        x: T.SHORTCUT.a.x + (T.SHORTCUT.b.x - T.SHORTCUT.a.x) * t,
        y: T.SHORTCUT.a.y + (T.SHORTCUT.b.y - T.SHORTCUT.a.y) * t
      };
    } else {
      target = T.pointAt(targetS, kart.lane);
    }
    var desired = Math.atan2(target.y - kart.y, target.x - kart.x);
    var diff = angleDiff(desired, kart.angle);
    var steer = Math.max(-1, Math.min(1, diff * 2.9));

    // Brake for sharp heading changes, like a driver reading the bend.
    var ahead = T.pointAt(kart.s + 150, 0);
    var bend = Math.abs(angleDiff(ahead.angle, kart.angle));
    var topSpeed = 224 * kart.skill;
    if (bend > 0.85) topSpeed *= 0.58;
    else if (bend > 0.5) topSpeed *= 0.74;
    else if (bend > 0.3) topSpeed *= 0.88;
    // Gentle rubber-banding keeps the pack honest but beatable.
    var gap = (race.player.progress - kart.progress);
    if (!kart.player) {
      if (gap > 700) topSpeed *= 1.045;
      else if (gap < -700) topSpeed *= 0.965;
    }
    return {
      steer: steer,
      throttle: kart.speed < topSpeed ? 1 : 0.25,
      brake: kart.speed > topSpeed + 46,
      drift: Math.abs(diff) > 0.62 && kart.speed > 175
    };
  }

  function stepKart(race, kart, control, dt) {
    if (kart.finished) {
      control = aiControl(race, kart, dt);
      control.throttle = Math.min(control.throttle, 0.45);
    }
    var fx = Math.cos(kart.angle);
    var fy = Math.sin(kart.angle);
    var forward = kart.vx * fx + kart.vy * fy;
    var sideX = -fy;
    var sideY = fx;
    var lateral = kart.vx * sideX + kart.vy * sideY;
    kart.speed = forward;

    if (kart.spin > 0) {
      kart.spin -= dt;
      kart.angle += dt * 9;
      control = { steer: 0, throttle: 0, brake: true, drift: false };
    }

    var maxSpeed = kart.boost > 0 ? 305 : 232;
    if (kart.offTrack && !kart.onPier) maxSpeed = Math.min(maxSpeed, 116);
    if (kart.onPier) maxSpeed = Math.min(maxSpeed, 262);

    if (control.throttle > 0 && forward < maxSpeed) {
      var accel = kart.boost > 0 ? 300 : 205;
      kart.vx += fx * accel * control.throttle * dt;
      kart.vy += fy * accel * control.throttle * dt;
    }
    if (control.brake) {
      kart.vx -= fx * 260 * dt;
      kart.vy -= fy * 260 * dt;
    }
    if (kart.boost > 0) kart.boost -= dt;
    if (kart.shield > 0) kart.shield -= dt;
    if (kart.magnet > 0) {
      kart.magnet -= dt;
      var aheadKart = null;
      race.karts.forEach(function (other) {
        if (other === kart || other.finished) return;
        var gap = other.progress - kart.progress;
        if (gap > 0 && gap < 900 &&
            (!aheadKart || gap < aheadKart.gap)) {
          aheadKart = { kart: other, gap: gap };
        }
      });
      if (aheadKart) {
        var dx = aheadKart.kart.x - kart.x;
        var dy = aheadKart.kart.y - kart.y;
        var d = Math.hypot(dx, dy) || 1;
        kart.vx += (dx / d) * 150 * dt;
        kart.vy += (dy / d) * 150 * dt;
      }
    }

    // Steering bites with speed; drifting trades grip for angle and
    // charges the mini-turbo that fires when the drift is released.
    var speedFactor = Math.max(0, Math.min(1, Math.abs(forward) / 150));
    var turnRate = (control.drift ? 3.15 : 2.25) * speedFactor;
    if (forward < -4) turnRate = -turnRate;
    kart.angle += control.steer * turnRate * dt;

    var wasDrifting = kart.drifting;
    kart.drifting = !!control.drift && Math.abs(control.steer) > 0.25 &&
      forward > 150;
    if (kart.drifting) {
      kart.driftCharge = Math.min(1.6, kart.driftCharge + dt);
      if (race.rng() < 0.75) {
        race.sparks.push({
          x: kart.x - fx * 16, y: kart.y - fy * 16,
          vx: -kart.vx * 0.25 + (race.rng() - 0.5) * 60,
          vy: -kart.vy * 0.25 + (race.rng() - 0.5) * 60,
          life: 0.4, hot: kart.driftCharge > 0.85
        });
      }
    } else {
      if (wasDrifting && kart.driftCharge > 0.85) {
        kart.boost = Math.max(kart.boost, 0.85);
        if (kart.player) say(race, 'DRIFT MINI-TURBO!', 1.1);
      }
      kart.driftCharge = 0;
    }

    // Grip: kill lateral slide (less while drifting), plus drag.
    var grip = kart.drifting ? 2.1 : 7.5;
    var kill = Math.min(1, grip * dt);
    kart.vx -= sideX * lateral * kill;
    kart.vy -= sideY * lateral * kill;
    var drag = kart.offTrack && !kart.onPier ? 1.15 : 0.32;
    var damp = Math.max(0, 1 - drag * dt);
    kart.vx *= damp;
    kart.vy *= damp;

    kart.x += kart.vx * dt;
    kart.y += kart.vy * dt;
    kart.x = Math.max(24, Math.min(1256, kart.x));
    kart.y = Math.max(24, Math.min(776, kart.y));

    // Progress along the lap, unwrapped so laps and places are exact.
    var loc = T.locate(kart.x, kart.y, kart.s);
    var delta = loc.s - kart.s;
    if (delta > T.LAP_LENGTH / 2) delta -= T.LAP_LENGTH;
    if (delta < -T.LAP_LENGTH / 2) delta += T.LAP_LENGTH;
    // A shortcut jump is real progress; a teleport-sized jump is not.
    if (Math.abs(delta) < 260) kart.progress += delta;
    kart.s = loc.s;
    kart.offTrack = loc.dist > T.ROAD_HALF;
    kart.onPier = !!loc.onPier;

    var lapNow = Math.floor(kart.progress / T.LAP_LENGTH) + 1;
    if (lapNow > kart.lap && !kart.finished) {
      kart.lastLap = race.time - kart.lapStart;
      if (!kart.bestLap || kart.lastLap < kart.bestLap) {
        kart.bestLap = kart.lastLap;
      }
      kart.lapStart = race.time;
      kart.lap = lapNow;
      // Decide next lap's pier plan: trailing karts gamble on it.
      kart.pierPlan = race.rng() < ((kart.place || 4) >= 5 ? 0.55 : 0.28);
      if (kart.player) {
        if (lapNow === LAPS) say(race, 'FINAL LAP!', 2.0);
        else if (lapNow < LAPS) say(race, 'LAP ' + lapNow + ' / ' + LAPS, 1.6);
      }
      if (lapNow > LAPS) {
        kart.finished = true;
        kart.finishTime = race.time;
        race.finishOrder.push(kart);
        if (kart.player) {
          race.state = 'finished';
          say(race, 'FINISH!', 3);
        }
      }
    }
  }

  function stepPickups(race, dt) {
    race.crates.forEach(function (crate) {
      if (!crate.active) {
        crate.respawn -= dt;
        if (crate.respawn <= 0) crate.active = true;
        return;
      }
      race.karts.forEach(function (kart) {
        if (!crate.active || kart.item || kart.finished) return;
        if (Math.hypot(kart.x - crate.x, kart.y - crate.y) < 30) {
          crate.active = false;
          crate.respawn = 6;
          giveItem(race, kart);
        }
      });
    });

    race.pads.forEach(function (pad) {
      race.karts.forEach(function (kart) {
        var cool = pad.cool[kart.idx] || 0;
        if (cool > race.time) return;
        if (Math.hypot(kart.x - pad.x, kart.y - pad.y) < 34) {
          pad.cool[kart.idx] = race.time + 2.5;
          kart.boost = Math.max(kart.boost, 1.05);
          if (kart.player) say(race, 'BOOST PAD!', 1.0);
        }
      });
    });

    for (var i = race.peels.length - 1; i >= 0; i--) {
      var peel = race.peels[i];
      peel.age += dt;
      var hit = false;
      race.karts.forEach(function (kart) {
        if (hit || kart.finished || kart.spin > 0) return;
        if (kart.idx === peel.owner && peel.age < 1.2) return;
        if (Math.hypot(kart.x - peel.x, kart.y - peel.y) < 24) {
          hit = true;
          if (kart.shield > 0) {
            kart.shield = 0;
            if (kart.player) say(race, 'SHIELD BLOCKED THE PEEL!', 1.4);
          } else {
            kart.spin = 1.15;
            kart.vx *= 0.35;
            kart.vy *= 0.35;
            if (kart.player) say(race, 'YOU HIT A PEEL!', 1.4);
            else if (peel.owner === race.player.idx) {
              say(race, kart.name + ' HIT YOUR PEEL!', 1.4);
            }
          }
        }
      });
      if (hit || peel.age > 45) race.peels.splice(i, 1);
    }

    for (var j = race.sparks.length - 1; j >= 0; j--) {
      var spark = race.sparks[j];
      spark.life -= dt;
      spark.x += spark.vx * dt;
      spark.y += spark.vy * dt;
      if (spark.life <= 0) race.sparks.splice(j, 1);
    }
  }

  function stepCollisions(race) {
    for (var i = 0; i < race.karts.length; i++) {
      for (var j = i + 1; j < race.karts.length; j++) {
        var a = race.karts[i];
        var b = race.karts[j];
        var dx = b.x - a.x;
        var dy = b.y - a.y;
        var d = Math.hypot(dx, dy);
        if (d > 0.01 && d < 34) {
          var push = (34 - d) / 2;
          var ux = dx / d;
          var uy = dy / d;
          a.x -= ux * push; a.y -= uy * push;
          b.x += ux * push; b.y += uy * push;
          var rel = (b.vx - a.vx) * ux + (b.vy - a.vy) * uy;
          if (rel < 0) {
            a.vx += ux * rel * 0.55; a.vy += uy * rel * 0.55;
            b.vx -= ux * rel * 0.55; b.vy -= uy * rel * 0.55;
          }
        }
      }
    }
  }

  function updatePlaces(race) {
    var sorted = race.karts.slice().sort(function (a, b) {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.progress - a.progress;
    });
    sorted.forEach(function (kart, i) { kart.place = i + 1; });
    race.standings = sorted;
  }

  // One fixed simulation step. playerControl is null on title and
  // screenshot-autopilot steps, where the player kart is AI-driven.
  function step(race, playerControl, dt) {
    if (race.state === 'countdown') {
      race.countdown -= dt;
      if (race.countdown <= 0) {
        race.state = 'racing';
        race.time = 0;
        race.karts.forEach(function (k) { k.lapStart = 0; });
        say(race, 'GO!', 1.2);
      }
      return;
    }
    if (race.state !== 'racing' && race.state !== 'finished') return;
    race.time += dt;

    race.karts.forEach(function (kart) {
      var control;
      if (kart.player && playerControl && race.state === 'racing') {
        control = playerControl;
      } else {
        control = aiControl(race, kart, dt);
        if (kart.item && !kart.finished) {
          kart.itemTimer -= dt;
          if (kart.itemTimer <= 0) useItem(race, kart);
        }
      }
      stepKart(race, kart, control, dt);
    });
    stepCollisions(race);
    stepPickups(race, dt);
    updatePlaces(race);
  }

  window.KartGame = {
    LAPS: LAPS,
    ITEM_LABEL: ITEM_LABEL,
    makeRace: makeRace,
    step: step,
    useItem: useItem,
    updatePlaces: updatePlaces,
    say: say
  };
})();
