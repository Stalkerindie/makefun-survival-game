import { createSoundBank } from './audio.js';
import { clearFrameInput, consumePressed, createInputState, readMovement } from './input.js';
import { drawGame } from './render.js';
import { applyShotScene } from './shots.js';
import {
  attackThreats,
  cookBerry,
  createGameState,
  eatFood,
  gatherNearest,
  placeBuild,
  resetGameState,
  screenToWorld,
  setMessage,
  updateBuildGhost,
  updateGame,
} from './simulation.js';

export function bootGame() {
  const canvas = document.getElementById('game-canvas');
  const shell = document.getElementById('game-shell');
  const ctx = canvas.getContext('2d');
  const params = new URLSearchParams(window.location.search);
  const seed = Number(params.get('seed')) || 20261201;
  const shot = params.get('shot');
  const state = createGameState(seed);
  if (shot) applyShotScene(state, shot);

  const input = createInputState(canvas);
  const sounds = createSoundBank();
  let lastTime = performance.now();

  window.__EMBERFALL__ = {
    state,
    actions: {
      gatherNearest,
      eatFood,
      cookBerry,
      placeBuild,
      attackThreats,
      updateGame,
      applyShotScene,
    },
  };

  function playEvents(events) {
    for (const event of events) sounds.play(event.type);
  }

  function handleDiscreteActions(mouseWorld) {
    if (consumePressed(input, 'r')) {
      if (state.gameOver) {
        resetGameState(state);
        setMessage(state, 'A new dawn. Gather before the light fails.', 3.4);
        return;
      }
      state.buildRotation = state.buildRotation === 0 ? 1 : 0;
      updateBuildGhost(state, mouseWorld);
    }
    if (state.gameOver) return;

    if (consumePressed(input, 'e')) gatherNearest(state);
    if (consumePressed(input, 'f')) eatFood(state);
    if (consumePressed(input, 'c')) cookBerry(state);

    if (consumePressed(input, 'b')) {
      state.buildMode = !state.buildMode;
      setMessage(state, state.buildMode ? 'Build mode: choose 1 campfire or 2 fence, then click.' : 'Build mode off.', 2.6);
      updateBuildGhost(state, mouseWorld);
    }
    if (consumePressed(input, '1')) {
      state.selectedBuild = 'campfire';
      state.buildMode = true;
      updateBuildGhost(state, mouseWorld);
    }
    if (consumePressed(input, '2')) {
      state.selectedBuild = 'fence';
      state.buildMode = true;
      updateBuildGhost(state, mouseWorld);
    }
    if (consumePressed(input, 'escape') || input.mouse.rightClicked) {
      state.buildMode = false;
    }

    if (consumePressed(input, ' ') || input.mouse.clicked) {
      sounds.unlock();
      if (state.buildMode) placeBuild(state, state.selectedBuild, mouseWorld);
      else attackThreats(state);
    }
  }

  function frame(now) {
    const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;

    if (state.shotMode) {
      drawGame(ctx, state);
      requestAnimationFrame(frame);
      return;
    }

    const movement = readMovement(input);
    const mouseWorld = screenToWorld(state, input.mouse.x, input.mouse.y);
    updateGame(state, { ...movement, mouseWorld }, dt);
    const updateEvents = [...state.events];
    handleDiscreteActions(mouseWorld);
    playEvents([...updateEvents, ...state.events]);
    drawGame(ctx, state);
    clearFrameInput(input);
    requestAnimationFrame(frame);
  }

  drawGame(ctx, state);
  shell.classList.add('ready');
  requestAnimationFrame(frame);
  return state;
}

bootGame();
