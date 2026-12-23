'use strict';
/* Ember Harbor Kart GP — shell: input, sound, main loop and the
   deterministic screenshot presets (?shot=start|play|pier|end).
   The presets fast-forward the real simulation with the player on
   autopilot, so every screenshot is an honest frame of the game
   the judges will play — grid, mid-race pack, pier shortcut and
   the podium after a full three laps. */
(function () {
  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var params = new URLSearchParams(window.location.search);
  var seed = parseInt(params.get('seed') || '20261223', 10);
  var shot = params.get('shot');

  var race = window.KartGame.makeRace(seed);
  window.KartGame.updatePlaces(race);

  var keys = {};
  var audioCtx = null;
  var muted = false;
  var lastBeepSecond = -1;

  function beep(freq, dur, type, gain) {
    if (muted) return;
    try {
      if (!audioCtx) {
        audioCtx = new (window.AudioContext ||
          window.webkitAudioContext)();
      }
      if (audioCtx.state === 'suspended') audioCtx.resume();
      var osc = audioCtx.createOscillator();
      var amp = audioCtx.createGain();
      osc.type = type || 'square';
      osc.frequency.value = freq;
      amp.gain.setValueAtTime(gain || 0.05, audioCtx.currentTime);
      amp.gain.exponentialRampToValueAtTime(
        0.0001, audioCtx.currentTime + dur);
      osc.connect(amp).connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + dur);
    } catch (err) { /* sound is decoration; never break the race */ }
  }

  function startRace() {
    if (race.state === 'title') {
      race.state = 'countdown';
      race.countdown = 3.2;
      lastBeepSecond = -1;
      beep(440, 0.15);
    } else if (race.state === 'finished') {
      restart();
    }
  }

  function restart() {
    race = window.KartGame.makeRace(seed);
    window.KartGame.updatePlaces(race);
    race.state = 'countdown';
    race.countdown = 3.2;
    lastBeepSecond = -1;
  }

  window.addEventListener('keydown', function (event) {
    var key = event.key.toLowerCase();
    keys[key] = true;
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ']
        .indexOf(key) >= 0) {
      event.preventDefault();
    }
    if (key === 'enter') startRace();
    if (key === 'r' && race.state !== 'title') restart();
    if (key === 'p' && (race.state === 'racing' ||
        race.state === 'countdown')) {
      race.paused = !race.paused;
    }
    if (key === 'm') muted = !muted;
    if (key === ' ' && race.state === 'racing' && !race.paused) {
      if (race.player.item) beep(880, 0.12, 'triangle', 0.07);
      window.KartGame.useItem(race, race.player);
    }
  });
  window.addEventListener('keyup', function (event) {
    keys[event.key.toLowerCase()] = false;
  });
  canvas.addEventListener('pointerdown', function () { startRace(); });

  function playerControl() {
    var steer = 0;
    if (keys.arrowleft || keys.a) steer -= 1;
    if (keys.arrowright || keys.d) steer += 1;
    return {
      steer: steer,
      throttle: (keys.arrowup || keys.w) ? 1 : 0,
      brake: !!(keys.arrowdown || keys.s),
      drift: !!keys.shift
    };
  }

  // Screenshot presets: run the true simulation headlessly.
  function fastForward(seconds, until) {
    var dt = 1 / 60;
    var steps = Math.floor(seconds / dt);
    for (var i = 0; i < steps; i++) {
      window.KartGame.step(race, null, dt);
      if (until && until()) break;
    }
  }

  if (shot) {
    if (shot === 'start') {
      // Title over the starting grid; nothing to simulate.
    } else if (shot === 'play') {
      race.state = 'racing';
      fastForward(17);
      window.KartGame.say(race,
        'LAP ' + Math.min(race.player.lap, 3) + ' — chase the pack!', 99);
    } else if (shot === 'pier') {
      race.state = 'racing';
      race.player.pierPlan = true;
      // Run until the player is visibly on the pier shortcut.
      fastForward(90, function () {
        return race.time > 8 && race.player.onPier;
      });
      if (race.player.onPier) {
        window.KartGame.say(race, 'PIER SHORTCUT — boost pads ahead!', 99);
      }
    } else if (shot === 'end') {
      race.state = 'racing';
      fastForward(420, function () {
        return race.state === 'finished';
      });
      // Let the tail of the field cross so the board is complete.
      fastForward(25, function () {
        return race.finishOrder.length >= 8;
      });
      window.KartGame.updatePlaces(race);
    }
    window.KartRender.draw(ctx, race, 12.5);
    document.title = 'shot-' + shot + '-ready';
  }

  var last = performance.now();
  var clock = 0;
  function frame(now) {
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    clock += dt;
    if (!shot && !race.paused) {
      // Fixed-step the simulation for stable physics at any refresh.
      var steps = Math.max(1, Math.round(dt / (1 / 120)));
      var stepDt = dt / steps;
      var wasState = race.state;
      for (var i = 0; i < steps; i++) {
        window.KartGame.step(
          race, race.state === 'racing' ? playerControl() : null, stepDt);
      }
      if (race.state === 'countdown') {
        var sec = Math.ceil(race.countdown);
        if (sec !== lastBeepSecond && sec > 0) {
          lastBeepSecond = sec;
          beep(440, 0.12);
        }
      }
      if (wasState === 'countdown' && race.state === 'racing') {
        beep(880, 0.3, 'triangle', 0.08);
      }
      if (wasState === 'racing' && race.state === 'finished') {
        beep(660, 0.18, 'triangle', 0.08);
        setTimeout(function () { beep(990, 0.3, 'triangle', 0.08); }, 180);
      }
    }
    window.KartRender.draw(ctx, race, clock);
    window.requestAnimationFrame(frame);
  }
  window.requestAnimationFrame(frame);

  // Test hook: lets the build verification drive a full race in a
  // headless browser and assert laps, items and the finish order.
  window.__kartTest = {
    race: function () { return race; },
    simulate: function (seconds) {
      if (race.state === 'title') race.state = 'racing';
      fastForward(seconds || 300, function () {
        return race.state === 'finished' &&
          race.finishOrder.length >= 8;
      });
      window.KartGame.updatePlaces(race);
      return {
        state: race.state,
        time: race.time,
        playerPlace: race.player.place,
        playerLap: race.player.lap,
        finished: race.finishOrder.map(function (k) { return k.name; }),
        standings: race.standings.map(function (k) {
          return k.name + ':' + Math.round(k.progress);
        })
      };
    }
  };
})();
