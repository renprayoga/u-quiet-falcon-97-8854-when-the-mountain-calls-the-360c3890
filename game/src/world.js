// The world: a seeded pass of nine connected regions, one quest per seed, the gear
// that gates each danger, turn-based encounters with real tactical options, and a
// pass that changes when you walk back through it. One keyboard action is one turn;
// after it, every foe takes its turn. Death ends the run.
import { FOES, GEAR, MAP, PLAYER, POTION_HEAL, QUESTS, RATION_HEAL, REGIONS } from './config.js';
import { createRandom, pick, roll, shuffled } from './random.js';

const W = MAP.cols;
const H = MAP.rows;

// Tiles that stop movement outright (before gear is considered).
const SOLID = new Set(['#', 'T', 'o', 'x', ' ']);
// Tiles that stop sight.
const OPAQUE = new Set(['#', 'T', 'o']);

function idx(x, y) {
  return y * W + x;
}

function inBounds(x, y) {
  return x >= 0 && x < W && y >= 0 && y < H;
}

/** The true clue for this seed's quest: it names the target, its region, and the gear. */
function buildClue(questKey) {
  if (questKey === 'relic') {
    return "Old Mara's note: 'The Ember Relic (&) sleeps in the Summit Shrine, region 9. The river (4) needs ROPE; the frozen lake (6) needs CRAMPONS.'";
  }
  if (questKey === 'curse') {
    return "Old Mara's note: 'The Curse-Heart (%) beats on the Summit Altar, region 9. Only a CHARM breaks it — and the Dark Cave (8) blinds those without a TORCH.'";
  }
  return "Old Mara's note: 'The Beast (B) dens on the Summit, region 9. Bring a BLADE, eat well, and lure its wolves off with rations (F) before you close in.'";
}

/** Carve a guaranteed winding trail from the west entrance to the east exit. */
function carveTrail(rng, tiles, fromY, toY) {
  let x = 1;
  let y = fromY;
  tiles[idx(x, y)] = ',';
  while (x < W - 2) {
    const step = rng();
    if (step < 0.62) x += 1;
    else if (step < 0.81 && y > 2) y -= 1;
    else if (y < H - 3) y += 1;
    tiles[idx(x, y)] = ',';
  }
  while (y !== toY) {
    y += y < toY ? 1 : -1;
    tiles[idx(x, y)] = ',';
  }
}

function scatter(rng, tiles, glyph, count, avoid) {
  let placed = 0;
  let guard = 0;
  while (placed < count && guard < count * 40) {
    guard += 1;
    const x = 2 + roll(rng, W - 4);
    const y = 2 + roll(rng, H - 4);
    if (tiles[idx(x, y)] === '.' && !avoid.has(idx(x, y))) {
      tiles[idx(x, y)] = glyph;
      placed += 1;
    }
  }
}

function randomFloor(rng, tiles, avoid) {
  for (let guard = 0; guard < 400; guard += 1) {
    const x = 2 + roll(rng, W - 4);
    const y = 2 + roll(rng, H - 4);
    const t = tiles[idx(x, y)];
    if ((t === '.' || t === ',') && !avoid.has(idx(x, y))) return { x, y };
  }
  return { x: 3, y: 3 };
}

/**
 * Generate one region. `changed` rebuilds it as the pass looks on the way back:
 * rockfall buries part of the old trail, a fresh gap opens in the rock, new foes
 * move in, and the fog thickens — the layout stays fixed afterwards.
 */
function genRegion(seed, regionIndex, questKey, changed) {
  const rng = createRandom(seed * 7919 + regionIndex * 131 + (changed ? 104729 : 0));
  const region = REGIONS[regionIndex];
  const tiles = new Array(W * H).fill('.');
  for (let x = 0; x < W; x += 1) {
    tiles[idx(x, 0)] = '#';
    tiles[idx(x, H - 1)] = '#';
  }
  for (let y = 0; y < H; y += 1) {
    tiles[idx(0, y)] = '#';
    tiles[idx(W - 1, y)] = '#';
  }
  const enterY = 3 + roll(rng, H - 6);
  const exitY = 3 + roll(rng, H - 6);
  carveTrail(rng, tiles, enterY, exitY);
  const avoid = new Set();
  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      if (tiles[idx(x, y)] === ',') avoid.add(idx(x, y));
    }
  }

  // Theme obstacles.
  if (region.theme === 'forest') scatter(rng, tiles, 'T', 26, avoid);
  else if (region.theme === 'scree' || region.theme === 'summit') scatter(rng, tiles, 'o', 26, avoid);
  else if (region.theme === 'meadow') scatter(rng, tiles, 'T', 8, avoid);
  else if (region.theme === 'shrine') scatter(rng, tiles, 'o', 12, avoid);
  else scatter(rng, tiles, 'o', 14, avoid);
  // High ground: standing on ^ adds +1 damage — the map's tactical feature.
  scatter(rng, tiles, '^', 6, avoid);

  // The hazard band of this region.
  let bridge = null;
  if (region.hazard === 'river') {
    const rx = 15 + roll(rng, 6);
    for (let y = 1; y < H - 1; y += 1) {
      tiles[idx(rx, y)] = '~';
      tiles[idx(rx + 1, y)] = '~';
    }
    // The bridge is where the trail crosses: the choke the bandit guards.
    for (let y = 1; y < H - 1; y += 1) {
      if (tiles[idx(rx, y)] === ',') bridge = { x: rx, y };
    }
    if (bridge) {
      tiles[idx(bridge.x, bridge.y)] = '=';
      tiles[idx(bridge.x + 1, bridge.y)] = '=';
    }
  } else if (region.hazard === 'ice') {
    for (let p = 0; p < 5; p += 1) {
      const cx = 4 + roll(rng, W - 10);
      const cy = 4 + roll(rng, H - 10);
      for (let dy = 0; dy < 3; dy += 1) {
        for (let dx = 0; dx < 3; dx += 1) {
          if (tiles[idx(cx + dx, cy + dy)] === '.') tiles[idx(cx + dx, cy + dy)] = '_';
        }
      }
    }
  } else if (region.hazard === 'chasm') {
    const cy = 9 + roll(rng, 5);
    for (let x = 1; x < W - 1; x += 1) {
      tiles[idx(x, cy)] = ' ';
      tiles[idx(x, cy + 1)] = ' ';
    }
    let bx = 4;
    for (let x = 1; x < W - 1; x += 1) {
      if (tiles[idx(x, cy)] === ',') bx = x;
    }
    tiles[idx(bx, cy)] = '=';
    tiles[idx(bx, cy + 1)] = '=';
    bridge = { x: bx, y: cy };
  }

  // The way back changes the pass: rockfall buries trail, a new gap opens.
  if (changed) {
    let buried = 0;
    let guard = 0;
    while (buried < 7 && guard < 300) {
      guard += 1;
      const x = 2 + roll(rng, W - 4);
      const y = 2 + roll(rng, H - 4);
      if (tiles[idx(x, y)] === ',') {
        tiles[idx(x, y)] = 'x';
        buried += 1;
      }
    }
    // A fresh gap: knock a hole in a rock cluster so a new route exists.
    for (let tries = 0; tries < 40; tries += 1) {
      const x = 3 + roll(rng, W - 6);
      const y = 3 + roll(rng, H - 6);
      if (tiles[idx(x, y)] === 'o' || tiles[idx(x, y)] === 'T') {
        tiles[idx(x, y)] = ',';
        break;
      }
    }
  }

  tiles[idx(1, enterY)] = '<';
  if (regionIndex < 8) tiles[idx(W - 2, exitY)] = '>';

  // Gear chest for this region (if any gear is hidden here), plus supply chests.
  const chests = [];
  for (const [gear, info] of Object.entries(GEAR)) {
    if (info.region === regionIndex) {
      const spot = randomFloor(rng, tiles, avoid);
      tiles[idx(spot.x, spot.y)] = '+';
      chests.push({ x: spot.x, y: spot.y, gear });
    }
  }
  const extraChests = 1 + roll(rng, 2);
  for (let i = 0; i < extraChests; i += 1) {
    const spot = randomFloor(rng, tiles, avoid);
    tiles[idx(spot.x, spot.y)] = '+';
    chests.push({ x: spot.x, y: spot.y, supply: pick(rng, ['ration', 'ration', 'potion']) });
  }

  // The quest object waits in the Summit.
  let questAt = null;
  if (regionIndex === 8) {
    const spot = randomFloor(rng, tiles, avoid);
    if (questKey === 'beast') {
      questAt = null; // the Beast itself is the target, placed below
    } else {
      const glyph = QUESTS[questKey].glyph;
      tiles[idx(spot.x, spot.y)] = glyph;
      questAt = { x: spot.x, y: spot.y, glyph };
      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          const nx = spot.x + dx;
          const ny = spot.y + dy;
          if (inBounds(nx, ny) && tiles[idx(nx, ny)] === '.') tiles[idx(nx, ny)] = '"';
        }
      }
    }
  }

  // Foes for this region.
  const foes = [];
  const kinds = [];
  if (region.theme === 'meadow' || region.theme === 'forest') kinds.push('goat', 'goat', 'wolf');
  else if (region.theme === 'scree') kinds.push('wolf', 'wolf', 'goat');
  else if (region.theme === 'river') kinds.push('bandit', 'wolf');
  else if (region.theme === 'shrine') kinds.push('wraith', 'wolf');
  else if (region.theme === 'ice') kinds.push('wolf', 'wolf');
  else if (region.theme === 'chasm') kinds.push('bandit', 'wolf');
  else if (region.theme === 'dark') kinds.push('wraith', 'wraith', 'wolf');
  else if (region.theme === 'summit') kinds.push('wolf', 'wolf');
  const foeCount = Math.min(kinds.length, 2 + Math.floor(regionIndex / 3) + (changed ? 2 : 0));
  const shuffledKinds = shuffled(rng, kinds);
  for (let i = 0; i < foeCount; i += 1) {
    const kind = shuffledKinds[i % shuffledKinds.length];
    const spot = randomFloor(rng, tiles, avoid);
    const def = FOES[kind];
    foes.push({ kind, glyph: def.glyph, name: def.name, x: spot.x, y: spot.y, hp: def.hp, maxHp: def.hp, fed: false, fled: 0 });
  }
  if (regionIndex === 8 && questKey === 'beast') {
    const spot = randomFloor(rng, tiles, avoid);
    const def = FOES.beast;
    foes.push({ kind: 'beast', glyph: def.glyph, name: def.name, x: spot.x, y: spot.y, hp: def.hp, maxHp: def.hp, fed: false, fled: 0 });
  }
  // A bandit posts itself at the bridge when there is one.
  if (bridge) {
    const guard = foes.find((f) => f.kind === 'bandit');
    if (guard) {
      guard.x = Math.max(1, bridge.x - 1);
      guard.y = bridge.y;
    }
  }

  return { tiles, foes, chests, questAt, enterY, exitY, explored: new Set(), changed };
}

export function createWorld(seed) {
  const rng = createRandom(seed ^ 0x9e3779b9);
  const questKey = pick(rng, ['relic', 'curse', 'beast']);
  const world = {
    seed,
    questKey,
    quest: QUESTS[questKey],
    clue: buildClue(questKey),
    region: 0,
    turn: 0,
    hp: PLAYER.maxHp,
    maxHp: PLAYER.maxHp,
    rations: 2,
    potions: 1,
    gear: new Set(),
    kills: 0,
    log: [],
    outcome: null,
    outcomeText: '',
    player: { x: 2, y: 12 },
    regions: [],
    visited: new Set([0]),
    changed: new Set(),
    visible: new Set(),
    best: 0,
  };
  world.regions[0] = genRegion(seed, 0, questKey, false);
  world.player = { x: 2, y: world.regions[0].enterY };
  world.log.push(`Seed ${seed} — quest: ${world.quest.label}.`);
  world.log.push(world.clue);
  computeVisible(world);
  return world;
}

function regionOf(world) {
  return world.regions[world.region];
}

function tileAt(world, x, y) {
  return regionOf(world).tiles[idx(x, y)];
}

export function walkable(world, x, y, forFoe) {
  if (!inBounds(x, y)) return false;
  const t = tileAt(world, x, y);
  if (SOLID.has(t)) return false;
  if (t === '~') return !forFoe && world.gear.has('ROPE');
  if (t === '_' && forFoe) return false;
  if ((t === '+' || t === '&' || t === '%') && forFoe) return false;
  return true;
}

function foeAt(world, x, y) {
  return regionOf(world).foes.find((f) => f.x === x && f.y === y) || null;
}

function chestAt(world, x, y) {
  return regionOf(world).chests.find((c) => c.x === x && c.y === y) || null;
}

function log(world, message) {
  world.log.push(message);
  if (world.log.length > 6) world.log.shift();
}

/** Line of sight: Bresenham, blocked by opaque tiles. */
function sees(world, x0, y0, x1, y1) {
  let dx = Math.abs(x1 - x0);
  let dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;
  let x = x0;
  let y = y0;
  for (;;) {
    if (x === x1 && y === y1) return true;
    if (!(x === x0 && y === y0) && OPAQUE.has(tileAt(world, x, y))) return false;
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x += sx; }
    if (e2 < dx) { err += dx; y += sy; }
  }
}

function sightRadius(world) {
  const region = REGIONS[world.region];
  if (region.hazard === 'dark' && !world.gear.has('TORCH')) return PLAYER.darkSight;
  if (world.changed.has(world.region)) return PLAYER.sight - 1;
  return PLAYER.sight;
}

export function computeVisible(world) {
  const r = sightRadius(world);
  const { x: px, y: py } = world.player;
  const visible = new Set();
  const region = regionOf(world);
  for (let y = Math.max(0, py - r); y <= Math.min(H - 1, py + r); y += 1) {
    for (let x = Math.max(0, px - r); x <= Math.min(W - 1, px + r); x += 1) {
      const d = Math.max(Math.abs(x - px), Math.abs(y - py));
      if (d <= r && sees(world, px, py, x, y)) {
        visible.add(idx(x, y));
        region.explored.add(idx(x, y));
      }
    }
  }
  world.visible = visible;
}

function playerDamage(world) {
  let dmg = PLAYER.attack;
  if (world.gear.has('BLADE')) dmg += 1;
  if (tileAt(world, world.player.x, world.player.y) === '^') dmg += 1;
  return dmg;
}

/** The encounter the player is in now: the nearest adjacent foe and its options. */
export function encounter(world) {
  const { x: px, y: py } = world.player;
  let foe = null;
  for (const f of regionOf(world).foes) {
    if (Math.abs(f.x - px) + Math.abs(f.y - py) === 1) { foe = f; break; }
  }
  if (!foe) {
    for (const f of regionOf(world).foes) {
      if (Math.max(Math.abs(f.x - px), Math.abs(f.y - py)) <= 2) { foe = f; break; }
    }
    if (!foe) return null;
  }
  const wolves = regionOf(world).foes.filter(
    (f) => f.kind === 'wolf' && Math.max(Math.abs(f.x - px), Math.abs(f.y - py)) <= 2,
  ).length;
  const neighbours = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(
    ([dx, dy]) => walkable(world, px + dx, py + dy, false),
  ).length;
  const options = [];
  options.push({ key: 'BUMP', label: `Attack (${playerDamage(world)} dmg${tileAt(world, px, py) === '^' ? ' — high ground +1' : ''})`, enabled: true });
  if ((foe.kind === 'wolf' || foe.kind === 'goat') && world.rations > 0) {
    options.push({ key: 'F', label: `Lure with a ration (${world.rations} left) — it wanders off`, enabled: true });
  }
  if (world.gear.has('TORCH') && (foe.kind === 'wolf' || foe.kind === 'wraith')) {
    options.push({ key: 'T', label: 'Raise the torch — it flees 3 steps', enabled: true });
  }
  if (foe.kind === 'bandit' && world.rations > 0) {
    options.push({ key: 'B', label: `Pay the toll (1 ration) — it leaves the pass`, enabled: true });
  }
  options.push({ key: '.', label: 'Wait — let it come to you', enabled: true });
  if (world.hp < world.maxHp && world.rations > 0) {
    options.push({ key: 'R', label: `Eat a ration (+${RATION_HEAL} HP)`, enabled: true });
  }
  if (world.hp < world.maxHp && world.potions > 0) {
    options.push({ key: 'Q', label: `Quaff a potion (+${POTION_HEAL} HP)`, enabled: true });
  }
  let hint = '';
  if (wolves >= 2) hint = `Pack of ${wolves} wolves: lure one off (F) or the pack hits +1.`;
  else if (foe.kind === 'bandit') hint = 'The bandit guards the crossing. Pay, or fight him for it.';
  else if (foe.kind === 'wraith') hint = 'A wraith drains the unwary — a torch halves its bite.';
  else if (foe.kind === 'beast') hint = 'The Beast hits hard. Fight from high ground (^) if you can.';
  else if (neighbours <= 2) hint = 'Choke point: only one foe can reach you here. Hold it.';
  else if (tileAt(world, px, py) === '^') hint = 'High ground: your attacks hit +1 here.';
  else hint = 'Open ground: it can circle you. Move to a choke or high ground.';
  return { foe, wolves, choke: neighbours <= 2, options, hint };
}

function attackFoe(world, foe) {
  const dmg = playerDamage(world);
  foe.hp -= dmg;
  world.turn += 1;
  if (foe.hp <= 0) {
    regionOf(world).foes = regionOf(world).foes.filter((f) => f !== foe);
    world.kills += 1;
    log(world, `You strike the ${foe.name} for ${dmg} — it falls. (${world.kills} slain)`);
    if (foe.kind === 'beast' && world.questKey === 'beast') {
      winRun(world, 'The Beast falls. The pass is open — the mountain lets you through.');
    }
  } else {
    log(world, `You strike the ${foe.name} for ${dmg}. It has ${foe.hp} HP left.`);
  }
  foesAct(world);
}

function winRun(world, text) {
  world.outcome = 'won';
  world.outcomeText = text;
  log(world, text);
}

function die(world, cause) {
  world.outcome = 'dead';
  world.outcomeText = cause;
  log(world, cause);
}

function enterRegion(world, index, fromWest) {
  const wasVisited = world.visited.has(index);
  if (!world.regions[index]) {
    world.regions[index] = genRegion(world.seed, index, world.questKey, false);
  } else if (wasVisited && !world.changed.has(index)) {
    // The pass has changed behind you.
    world.regions[index] = genRegion(world.seed, index, world.questKey, true);
    world.changed.add(index);
    log(world, `Region ${index + 1} has CHANGED: rockfall buries the old trail, a fresh gap opens, new foes move in.`);
  }
  world.visited.add(index);
  world.region = index;
  const layout = world.regions[index];
  world.player = fromWest
    ? { x: 2, y: layout.enterY }
    : { x: W - 3, y: layout.exitY };
  log(world, `Region ${index + 1}/9 — ${REGIONS[index].name}.`);
  computeVisible(world);
}

function openChest(world, chest) {
  const layout = regionOf(world);
  layout.tiles[idx(chest.x, chest.y)] = '.';
  layout.chests = layout.chests.filter((c) => c !== chest);
  if (chest.gear) {
    world.gear.add(chest.gear);
    log(world, `You open the cache: ${chest.gear}! ${GEAR[chest.gear].answers}`);
  } else if (chest.supply === 'ration') {
    world.rations += 1;
    log(world, 'You open the cache: +1 ration.');
  } else {
    world.potions += 1;
    log(world, 'You open the cache: +1 potion.');
  }
}

/** Move the player one step; returns false when nothing happened (a wall). */
function movePlayer(world, dx, dy) {
  const nx = world.player.x + dx;
  const ny = world.player.y + dy;
  if (!inBounds(nx, ny)) return false;
  const foe = foeAt(world, nx, ny);
  if (foe) {
    attackFoe(world, foe);
    return true;
  }
  const t = tileAt(world, nx, ny);
  if (t === '~' && !world.gear.has('ROPE')) {
    log(world, 'The river is too swift to cross — you need ROPE (region 2).');
    return false;
  }
  if (!walkable(world, nx, ny, false)) return false;
  world.player.x = nx;
  world.player.y = ny;
  world.turn += 1;
  const chest = chestAt(world, nx, ny);
  if (chest) openChest(world, chest);
  // Ice without crampons: you slide on in the same direction.
  if (t === '_' && !world.gear.has('CRAMPONS')) {
    let sx = nx;
    let sy = ny;
    let slid = 0;
    while (slid < 4) {
      const tx = sx + dx;
      const ty = sy + dy;
      if (!walkable(world, tx, ty, false) || tileAt(world, tx, ty) !== '_' || foeAt(world, tx, ty)) break;
      sx = tx;
      sy = ty;
      slid += 1;
    }
    if (slid > 0) {
      world.player.x = sx;
      world.player.y = sy;
      log(world, `You slide ${slid} step${slid > 1 ? 's' : ''} on the ice — crampons would hold you.`);
    }
  }
  if (t === '>') {
    enterRegion(world, world.region + 1, true);
    return true;
  }
  if (t === '<' && world.region > 0) {
    enterRegion(world, world.region - 1, false);
    return true;
  }
  if (t === '&' && world.questKey === 'relic') {
    winRun(world, 'You lift the Ember Relic from its shrine. The mountain calls you home — quest complete!');
    return true;
  }
  foesAct(world);
  computeVisible(world);
  return true;
}

function foeStepToward(world, foe) {
  const { x: px, y: py } = world.player;
  const options = shuffled(createRandom(world.seed + world.turn * 97 + foe.x * 13 + foe.y), [[1, 0], [-1, 0], [0, 1], [0, -1]]);
  options.sort((a, b) => {
    const da = Math.abs(foe.x + a[0] - px) + Math.abs(foe.y + a[1] - py);
    const db = Math.abs(foe.x + b[0] - px) + Math.abs(foe.y + b[1] - py);
    return da - db;
  });
  for (const [dx, dy] of options) {
    const nx = foe.x + dx;
    const ny = foe.y + dy;
    if (!walkable(world, nx, ny, true)) continue;
    if (foeAt(world, nx, ny)) continue;
    if (nx === px && ny === py) continue;
    foe.x = nx;
    foe.y = ny;
    return;
  }
}

function foeFlee(world, foe, steps) {
  const { x: px, y: py } = world.player;
  for (let i = 0; i < steps; i += 1) {
    const options = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => {
      const nx = foe.x + dx;
      const ny = foe.y + dy;
      return walkable(world, nx, ny, true) && !foeAt(world, nx, ny)
        && Math.abs(nx - px) + Math.abs(ny - py) > Math.abs(foe.x - px) + Math.abs(foe.y - py);
    });
    if (options.length === 0) break;
    const [dx, dy] = options[0];
    foe.x += dx;
    foe.y += dy;
  }
}

function foesAct(world) {
  if (world.outcome) return;
  const { x: px, y: py } = world.player;
  for (const foe of regionOf(world).foes.slice()) {
    if (world.outcome) return;
    const dist = Math.abs(foe.x - px) + Math.abs(foe.y - py);
    if (foe.fled > 0) {
      foe.fled -= 1;
      foeStepToward(world, foe);
      continue;
    }
    if (foe.fed) {
      // A fed foe wanders off and loses interest.
      const options = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => walkable(world, foe.x + dx, foe.y + dy, true) && !foeAt(world, foe.x + dx, foe.y + dy));
      if (options.length > 0) {
        const [dx, dy] = options[roll(createRandom(world.seed + world.turn + foe.x), options.length)];
        foe.x += dx;
        foe.y += dy;
      }
      continue;
    }
    if (dist === 1) {
      let dmg = FOES[foe.kind].dmg;
      if (foe.kind === 'wolf') {
        const pack = regionOf(world).foes.filter((f) => f.kind === 'wolf' && Math.abs(f.x - px) + Math.abs(f.y - py) === 1).length;
        if (pack >= 2) dmg += 1;
      }
      if (foe.kind === 'wraith' && world.gear.has('TORCH')) dmg = Math.max(1, Math.floor(dmg / 2));
      world.hp -= dmg;
      log(world, `The ${foe.name} bites for ${dmg}. HP ${Math.max(0, world.hp)}/${world.maxHp}.`);
      if (world.hp <= 0) {
        die(world, `Slain by the ${foe.name} in region ${world.region + 1} on turn ${world.turn}. The mountain keeps you.`);
        return;
      }
      continue;
    }
    const def = FOES[foe.kind];
    if (dist <= def.sight) foeStepToward(world, foe);
    else {
      // Wander.
      const options = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => walkable(world, foe.x + dx, foe.y + dy, true) && !foeAt(world, foe.x + dx, foe.y + dy));
      if (options.length > 0 && (world.turn + foe.x + foe.y) % 3 === 0) {
        const [dx, dy] = options[(world.turn + foe.x) % options.length];
        foe.x += dx;
        foe.y += dy;
      }
    }
  }
  computeVisible(world);
}

function adjacentFoe(world) {
  const { x: px, y: py } = world.player;
  for (const f of regionOf(world).foes) {
    if (Math.abs(f.x - px) + Math.abs(f.y - py) === 1) return f;
  }
  return null;
}

/** One player action by key name; foes then take their turn. */
export function act(world, action) {
  if (world.outcome) return;
  const foe = adjacentFoe(world);
  if (action === 'lure') {
    if (foe && (foe.kind === 'wolf' || foe.kind === 'goat') && world.rations > 0) {
      world.rations -= 1;
      foe.fed = true;
      world.turn += 1;
      log(world, `You toss a ration. The ${foe.name} pads off to eat it.`);
      foesAct(world);
    } else {
      log(world, 'No wolf or goat beside you to lure — or no rations left.');
    }
    return;
  }
  if (action === 'torch') {
    if (!world.gear.has('TORCH')) {
      log(world, 'You carry no TORCH.');
      return;
    }
    if (foe && (foe.kind === 'wolf' || foe.kind === 'wraith')) {
      world.turn += 1;
      foeFlee(world, foe, 3);
      log(world, `You raise the torch. The ${foe.name} yelps and flees.`);
      foesAct(world);
    } else {
      log(world, 'No wolf or wraith beside you to scare.');
    }
    return;
  }
  if (action === 'bribe') {
    if (foe && foe.kind === 'bandit' && world.rations > 0) {
      world.rations -= 1;
      regionOf(world).foes = regionOf(world).foes.filter((f) => f !== foe);
      world.turn += 1;
      log(world, 'You pay the toll. The bandit pockets it and waves you through.');
      foesAct(world);
    } else {
      log(world, 'No bandit beside you to pay — or no rations left.');
    }
    return;
  }
  if (action === 'ration') {
    if (world.rations > 0 && world.hp < world.maxHp) {
      world.rations -= 1;
      world.hp = Math.min(world.maxHp, world.hp + RATION_HEAL);
      world.turn += 1;
      log(world, `You eat a ration. HP ${world.hp}/${world.maxHp}.`);
      foesAct(world);
    }
    return;
  }
  if (action === 'potion') {
    if (world.potions > 0 && world.hp < world.maxHp) {
      world.potions -= 1;
      world.hp = Math.min(world.maxHp, world.hp + POTION_HEAL);
      world.turn += 1;
      log(world, `You quaff a potion. HP ${world.hp}/${world.maxHp}.`);
      foesAct(world);
    }
    return;
  }
  if (action === 'interact') {
    const region = regionOf(world);
    if (region.questAt) {
      const q = region.questAt;
      const near = Math.abs(q.x - world.player.x) + Math.abs(q.y - world.player.y) <= 1;
      if (near && world.questKey === 'curse') {
        if (world.gear.has('CHARM')) {
          world.turn += 1;
          winRun(world, 'You press the CHARM to the Curse-Heart. It cracks, sighs, and goes dark — quest complete!');
        } else {
          log(world, 'The Curse-Heart burns your hand. You need a CHARM (region 6).');
        }
        return;
      }
    }
    if (world.region === 8 && world.questKey === 'relic') {
      log(world, 'Step onto the Ember Relic (&) to lift it.');
      return;
    }
    log(world, 'Nothing to use here.');
    return;
  }
  if (action === 'wait') {
    world.turn += 1;
    log(world, 'You wait, listening to the mountain.');
    foesAct(world);
    return;
  }
}

/** Move step used by the player and by the screenshot autopilot. */
export function stepMove(world, dx, dy) {
  if (world.outcome) return false;
  return movePlayer(world, dx, dy);
}
