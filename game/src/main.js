// Boot and the one loop: fixed-step flight, screens for title / play / pause /
// help / sortie-clear / results, engine sound following the throttle.
//
// ?seed=N fixes the course. ?shot=flight|title|landing|results stages that
// scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  createWorld,
  EVENT_CRASHED,
  EVENT_LANDED,
  EVENT_RING,
  EVENT_RING_MISS,
  EVENT_STALL,
} from './world.js';
import {
  ACTION_CONFIRM,
  ACTION_HELP,
  ACTION_MUTE,
  ACTION_PAUSE,
  createInput,
} from './input.js';
import { createAudio } from './audio.js';
import {
  createRenderer,
  SCREEN_CLEAR,
  SCREEN_HELP,
  SCREEN_OVER,
  SCREEN_PAUSED,
  SCREEN_PLAY,
  SCREEN_TITLE,
} from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas, world);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off; the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, scene.time);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let clock = 0;
  let stallBeepAt = 0;

  function announce(message) {
    status.textContent = message;
  }

  function beginRun() {
    world.startStage(0, false);
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.unlock();
    audio.click();
    announce('Flying sortie 1, First Post. Thread the amber rings, then land on the strip.');
  }

  function nextSortie() {
    const next = Math.min(world.state.stageIndex + 1, 4);
    world.startStage(next, true);
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.click();
    announce(`Sortie ${next + 1}, ${world.state.stage.name}.`);
  }

  function finishRun() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(`Flight over. Score ${world.state.score}. Best ${best}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (!actions) return;
    audio.unlock();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      world.say(muted ? 'Sound off' : 'Sound on');
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_HELP && (screen === SCREEN_PLAY || screen === SCREEN_PAUSED)) {
      screen = screen === SCREEN_HELP ? SCREEN_PLAY : SCREEN_HELP;
      return;
    }
    if (actions & ACTION_CONFIRM) {
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) beginRun();
      else if (screen === SCREEN_CLEAR) nextSortie();
      else if (screen === SCREEN_PAUSED || screen === SCREEN_HELP) screen = SCREEN_PLAY;
    } else if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) screen = SCREEN_PAUSED;
      else if (screen === SCREEN_PAUSED || screen === SCREEN_HELP) screen = SCREEN_PLAY;
    }
  }

  function reactTo(events) {
    const state = world.state;
    if (events & EVENT_RING) {
      audio.ring(state.lastRingQuality);
      announce(state.message);
    }
    if (events & EVENT_RING_MISS) {
      audio.miss();
      announce('Missed that ring.');
    }
    if (events & EVENT_STALL && clock > stallBeepAt) {
      audio.stallWarning();
      stallBeepAt = clock + 1.4;
      announce('Stall warning.');
    }
    if (events & EVENT_LANDED) {
      audio.landing();
      if (state.stageIndex >= 4) finishRun();
      else {
        screen = SCREEN_CLEAR;
        if (state.score > best) {
          best = state.score;
          saveBest(best);
        }
        announce(`Down safe. Score ${state.score}.`);
      }
    }
    if (events & EVENT_CRASHED) {
      audio.crash();
      finishRun();
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    clock += dt;
    handleActions();

    if (screen === SCREEN_PLAY) {
      accumulator += dt;
      const flight = input.flight();
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        const events = world.step(STEP, flight);
        accumulator -= STEP;
        if (events) reactTo(events);
      }
    } else if (screen === SCREEN_TITLE) {
      // The valley drifts behind the title card: a gentle autopilot circle.
      accumulator += dt;
      while (accumulator >= STEP) {
        world.step(STEP, { pitch: 0.05, roll: 0.32, throttleDelta: 0 });
        accumulator -= STEP;
        if (world.state.outcome) world.startStage(0, false);
      }
    } else {
      accumulator = 0;
    }

    const p = world.state.plane;
    audio.update(p.throttle, p.speed, screen === SCREEN_PLAY || screen === SCREEN_TITLE);
    renderer.draw(world.state, screen, best, clock);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) screen = SCREEN_PAUSED;
  });

  announce('Amber Kestrel. Press Enter or click to fly.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
