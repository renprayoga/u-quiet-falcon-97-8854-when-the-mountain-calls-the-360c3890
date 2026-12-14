// The screenshot scenes behind ?shot=start|play|return|end. Each one plays the real
// rules forward from a fresh world, steered by a simple autopilot that pathfinds
// with BFS, picks up caches, heals when hurt, and fights what blocks it — so the
// frame is what a short game really looks like and the same seed always gives the
// same frame.
import { MAP } from './config.js';
import { act, stepMove, walkable } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const W = MAP.cols;
const H = MAP.rows;

/** BFS from the player to the nearest tile matching `isTarget`; returns the first step. */
function bfsStep(world, isTarget) {
  const start = { x: world.player.x, y: world.player.y };
  const seen = new Set([start.y * W + start.x]);
  const queue = [{ x: start.x, y: start.y, path: [] }];
  while (queue.length > 0) {
    const node = queue.shift();
    if (isTarget(node.x, node.y, world)) return node.path[0] || null;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = node.x + dx;
      const ny = node.y + dy;
      const key = ny * W + nx;
      if (seen.has(key)) continue;
      seen.add(key);
      if (!walkable(world, nx, ny, false)) continue;
      queue.push({ x: nx, y: ny, path: [...node.path, [dx, dy]] });
    }
  }
  return null;
}

function tile(world, x, y) {
  return world.regions[world.region].tiles[y * W + x];
}

function foes(world) {
  return world.regions[world.region].foes;
}

function adjacentFoe(world) {
  const { x: px, y: py } = world.player;
  return foes(world).find((f) => Math.abs(f.x - px) + Math.abs(f.y - py) === 1) || null;
}

function healIfHurt(world) {
  if (world.hp <= 8 && world.potions > 0) { act(world, 'potion'); return true; }
  if (world.hp <= 10 && world.rations > 0) { act(world, 'ration'); return true; }
  return false;
}

/** One autopilot turn: heal, fight what is adjacent, else walk toward `target`. */
function autoTurn(world, target) {
  if (world.outcome) return;
  if (healIfHurt(world)) return;
  const foe = adjacentFoe(world);
  if (foe && foe.hp <= 6) {
    stepMove(world, foe.x - world.player.x, foe.y - world.player.y);
    return;
  }
  const step = bfsStep(world, target);
  if (step) stepMove(world, step[0], step[1]);
  else act(world, 'wait');
}

/** Walk to the nearest cache first when one is close, else toward the target. */
function autoTurnWithLoot(world, target) {
  if (world.outcome) return;
  const chestStep = bfsStep(world, (x, y) => tile(world, x, y) === '+');
  if (chestStep) {
    // Only detour for a cache when it is near: BFS gives the shortest path, so
    // compare its length by re-running with a depth cap is overkill — a cache in
    // this region is always worth the detour on the way to the exit.
    stepMove(world, chestStep[0], chestStep[1]);
    return;
  }
  autoTurn(world, target);
}

/** Play forward until `stop` is true or `limit` turns pass. */
function playUntil(world, stop, limit, useLoot) {
  for (let i = 0; i < limit && !world.outcome && !stop(world); i += 1) {
    if (useLoot) autoTurnWithLoot(world, (x, y) => tile(world, x, y) === '>');
    else autoTurn(world, (x, y) => tile(world, x, y) === '>');
  }
}

/**
 * Set `world` to the named scene (start, play, return or end; any other name is
 * start) and return the screen to draw over it.
 */
export function stageShot(name, world) {
  if (name !== 'play' && name !== 'return' && name !== 'end') {
    return { screen: SCREEN_TITLE };
  }
  if (name === 'play') {
    // Cross into region 3, then close with the nearest foe so the encounter
    // panel — the game's tactical choice — is on screen.
    playUntil(world, (w) => w.region >= 2, 600, true);
    for (let i = 0; i < 200 && !world.outcome; i += 1) {
      const foe = adjacentFoe(world);
      if (foe) break;
      if (healIfHurt(world)) continue;
      const step = bfsStep(world, (x, y) => foes(world).some((f) => Math.abs(f.x - x) + Math.abs(f.y - y) === 1));
      if (!step) break;
      stepMove(world, step[0], step[1]);
    }
    return { screen: world.outcome ? SCREEN_OVER : SCREEN_PLAY };
  }
  if (name === 'return') {
    // Go one region in, then turn straight back: the region behind has changed.
    playUntil(world, (w) => w.region >= 3, 800, true);
    if (!world.outcome && world.region >= 3) {
      for (let i = 0; i < 120 && !world.outcome && world.region >= 3; i += 1) {
        const step = bfsStep(world, (x, y) => tile(world, x, y) === '<');
        if (!step) break;
        stepMove(world, step[0], step[1]);
      }
      // Head back east into the changed pass, looting on the way, so the
      // rockfall, the fresh gap and the new foes are all on screen — and never
      // drift back west through the '<' we just came from.
      for (let i = 0; i < 14 && !world.outcome; i += 1) {
        autoTurnWithLoot(world, (x, y) => tile(world, x, y) === '>');
        if (tile(world, world.player.x, world.player.y) === '<') break;
      }
    }
    return { screen: world.outcome ? SCREEN_OVER : SCREEN_PLAY };
  }
  // end: play for the win — loot caches, heal, fight through to the Summit.
  for (let i = 0; i < 2600 && !world.outcome; i += 1) {
    if (world.region >= 8) {
      const quest = world.regions[8].questAt;
      if (quest) {
        const step = bfsStep(world, (x, y) => x === quest.x && y === quest.y);
        if (step) { stepMove(world, step[0], step[1]); continue; }
        if (world.questKey === 'curse') { act(world, 'interact'); continue; }
      }
      const beast = foes(world).find((f) => f.kind === 'beast');
      if (beast) {
        const step = bfsStep(world, (x, y) => Math.abs(beast.x - x) + Math.abs(beast.y - y) === 1);
        if (step) { stepMove(world, step[0], step[1]); continue; }
      }
    }
    autoTurnWithLoot(world, (x, y) => tile(world, x, y) === '>');
  }
  if (!world.outcome) {
    // The careful run stalled: a reckless run still ends the run, with its outcome.
    for (let i = 0; i < 600 && !world.outcome; i += 1) {
      const foe = adjacentFoe(world);
      if (foe) {
        stepMove(world, foe.x - world.player.x, foe.y - world.player.y);
        continue;
      }
      const step = bfsStep(world, (x, y) => foes(world).some((f) => Math.abs(f.x - x) + Math.abs(f.y - y) === 1));
      if (!step) { act(world, 'wait'); continue; }
      stepMove(world, step[0], step[1]);
    }
  }
  return { screen: world.outcome ? SCREEN_OVER : SCREEN_PLAY };
}
