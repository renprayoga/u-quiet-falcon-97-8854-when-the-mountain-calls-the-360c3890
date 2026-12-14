// Drawing only: the world's state and the current screen in, pixels out. The map is
// a monospace ASCII grid on the left; the right panel names the seed, the region,
// the quest, the true clue and the gear at a glance, and — during a fight — the
// tactical choices the encounter actually offers. The 1280x720 playfield is scaled
// to fit the window and centred.
import { FIELD, MAP, PALETTE, PANEL, REGIONS } from './config.js';
import { encounter } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

const TILE_COLOR = {
  '#': 'wall', T: 'tree', o: 'rock', '^': 'peak', '~': 'river', _: 'ice',
  ' ': 'chasm', '=': 'bridge', x: 'rubble', '+': 'chest', '"': 'shrine',
  '&': 'quest', '%': 'quest', '<': 'text', '>': 'text', ',': 'path', '.': 'floor',
};
const FOE_COLOR = { g: 'goat', w: 'wolf', b: 'bandit', W: 'wraith', B: 'beast' };

const MOUNTAIN = [
  '        /\\        /\\    /\\',
  '       /  \\  /\\  /  \\  /  \\',
  '      /    \\/  \\/    \\/    \\',
  '     /  /\\      /\\      /\\  \\',
  '    /  /  \\    /  \\    /  \\  \\',
  '   /__/    \\__/    \\__/    \\__\\',
];

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();
  function font(size, bold) {
    const key = `${size}:${bold ? 1 : 0}`;
    if (!fonts.has(key)) fonts.set(key, `${bold ? 'bold ' : ''}${size}px ${'"IBM Plex Mono", "DejaVu Sans Mono", Menlo, Consolas, monospace'}`);
    return fonts.get(key);
  }
  function text(value, x, y, size, color, align, bold) {
    context.font = font(size, bold);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }
  function wrap(value, maxChars) {
    const words = value.split(' ');
    const lines = [''];
    for (const word of words) {
      const line = lines[lines.length - 1];
      if ((line + ' ' + word).trim().length > maxChars && line.length > 0) lines.push(word);
      else lines[lines.length - 1] = (line + ' ' + word).trim();
    }
    return lines;
  }
  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function drawTopBar(world) {
    context.fillStyle = PALETTE.panel;
    context.fillRect(0, 0, FIELD.width, 48);
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(0, 47, FIELD.width, 1);
    text('WHEN THE MOUNTAIN CALLS', 16, 31, 20, PALETTE.title, 'left', true);
    text(`SEED ${world.seed}`, 560, 30, 15, PALETTE.muted, 'left');
    text(`REGION ${world.region + 1}/9 — ${REGIONS[world.region].name.toUpperCase()}${world.changed.has(world.region) ? ' · CHANGED' : ''}`, 700, 30, 15, PALETTE.text, 'left', true);
    text(`TURN ${world.turn}`, 1150, 30, 15, PALETTE.muted, 'left');
    // HP bar.
    const hx = 16;
    const hy = 52;
    context.fillStyle = PALETTE.hpBack;
    context.fillRect(hx, hy, 220, 10);
    context.fillStyle = PALETTE.hp;
    context.fillRect(hx, hy, Math.max(0, 220 * (world.hp / world.maxHp)), 10);
    text(`HP ${Math.max(0, world.hp)}/${world.maxHp}`, hx + 230, hy + 10, 14, PALETTE.text, 'left', true);
    text(`RAT ${world.rations} · POT ${world.potions} · SLAIN ${world.kills}`, 420, hy + 10, 13, PALETTE.muted, 'left');
  }

  function drawMap(world) {
    const region = world.regions[world.region];
    const { x: px, y: py } = world.player;
    for (let y = 0; y < MAP.rows; y += 1) {
      for (let x = 0; x < MAP.cols; x += 1) {
        const i = y * MAP.cols + x;
        const cx = MAP.x + x * MAP.cellW;
        const cy = MAP.y + y * MAP.cellH;
        const glyph = region.tiles[i];
        const seen = world.visible.has(i);
        const known = region.explored.has(i);
        if (!seen && !known) {
          context.fillStyle = '#0a0e13';
          context.fillRect(cx, cy, MAP.cellW, MAP.cellH);
          continue;
        }
        context.fillStyle = glyph === ',' ? PALETTE.path : PALETTE.floor;
        context.fillRect(cx, cy, MAP.cellW, MAP.cellH);
        const colorKey = TILE_COLOR[glyph] || 'text';
        let color = PALETTE[colorKey] || PALETTE.text;
        if (glyph === '.') color = '#5a6b80';
        if (!seen) color = PALETTE.dim;
        if (glyph !== '.' && glyph !== ',') {
          text(glyph, cx + MAP.cellW / 2, cy + MAP.cellH - 5, 20, color, 'center', true);
        } else if (glyph === '.') {
          text('.', cx + MAP.cellW / 2, cy + MAP.cellH - 5, 20, seen ? '#54657a' : PALETTE.dim, 'center');
        }
      }
    }
    // Foes, where visible.
    for (const foe of region.foes) {
      const i = foe.y * MAP.cols + foe.x;
      if (!world.visible.has(i)) continue;
      const cx = MAP.x + foe.x * MAP.cellW;
      const cy = MAP.y + foe.y * MAP.cellH;
      text(foe.glyph, cx + MAP.cellW / 2, cy + MAP.cellH - 5, 20, PALETTE[FOE_COLOR[foe.glyph]], 'center', true);
      if (foe.hp < foe.maxHp) {
        context.fillStyle = PALETTE.hpBack;
        context.fillRect(cx + 2, cy + 2, MAP.cellW - 4, 3);
        context.fillStyle = PALETTE.hp;
        context.fillRect(cx + 2, cy + 2, (MAP.cellW - 4) * (foe.hp / foe.maxHp), 3);
      }
    }
    // The player.
    const pcx = MAP.x + px * MAP.cellW;
    const pcy = MAP.y + py * MAP.cellH;
    text('@', pcx + MAP.cellW / 2, pcy + MAP.cellH - 5, 20, PALETTE.player, 'center', true);
  }

  function section(title, y) {
    text(title, PANEL.x, y, 14, PALETTE.title, 'left', true);
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(PANEL.x, y + 5, PANEL.width, 1);
    return y + 24;
  }

  function drawPanel(world) {
    context.fillStyle = PALETTE.panel;
    context.fillRect(PANEL.x - 12, 52, PANEL.width + 24, 656);
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(PANEL.x - 12, 52, 1, 656);
    let y = 78;
    y = section('QUEST', y);
    text(world.quest.label, PANEL.x, y, 16, PALETTE.text, 'left', true);
    y += 20;
    for (const line of wrap(world.quest.text, 52)) {
      text(line, PANEL.x, y, 13, PALETTE.muted, 'left');
      y += 17;
    }
    y += 8;
    y = section('TRUE CLUE', y);
    for (const line of wrap(world.clue, 52)) {
      text(line, PANEL.x, y, 13, PALETTE.good, 'left');
      y += 17;
    }
    y += 8;
    y = section('GEAR', y);
    const gearNames = ['ROPE', 'TORCH', 'BLADE', 'CRAMPONS', 'CHARM'];
    for (const name of gearNames) {
      const have = world.gear.has(name);
      text(`${have ? '[x]' : '[ ]'} ${name}`, PANEL.x, y, 14, have ? PALETTE.good : PALETTE.dim, 'left', have);
      y += 19;
    }
    y += 6;

    const enc = encounter(world);
    if (enc && !world.outcome) {
      y = section(`ENCOUNTER — ${enc.foe.name.toUpperCase()} (${enc.foe.hp} HP)`, y);
      for (const line of wrap(enc.hint, 52)) {
        text(line, PANEL.x, y, 13, PALETTE.warn, 'left');
        y += 17;
      }
      y += 4;
      for (const opt of enc.options) {
        text(`> ${opt.key}  ${opt.label}`, PANEL.x, y, 13, PALETTE.text, 'left');
        y += 18;
      }
      y += 4;
      text('Every ordinary fight offers a choice:', PANEL.x, y, 12, PALETTE.muted, 'left');
      y += 16;
      text('position, gear, or a ration — not just bump-attack.', PANEL.x, y, 12, PALETTE.muted, 'left');
      y += 22;
    }

    y = section('LOG', y);
    const logLines = world.log.slice(-5);
    for (const entry of logLines) {
      for (const line of wrap(entry, 52)) {
        if (y > 690) break;
        text(line, PANEL.x, y, 12, PALETTE.log, 'left');
        y += 15;
      }
    }
  }

  function drawTitle(world) {
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    let y = 110;
    for (const line of MOUNTAIN) {
      text(line, FIELD.width / 2, y, 26, PALETTE.peak, 'center', true);
      y += 30;
    }
    y += 20;
    text('WHEN THE MOUNTAIN CALLS', FIELD.width / 2, y, 44, PALETTE.title, 'center', true);
    y += 40;
    text('An ASCII roguelike · nine regions · one adventurer · one quest per seed', FIELD.width / 2, y, 16, PALETTE.muted, 'center');
    y += 46;
    text(`SEED ${world.seed}  —  QUEST: ${world.quest.label.toUpperCase()}`, FIELD.width / 2, y, 18, PALETTE.text, 'center', true);
    y += 30;
    for (const line of wrap(world.quest.text, 64)) {
      text(line, FIELD.width / 2, y, 15, PALETTE.muted, 'center');
      y += 20;
    }
    y += 14;
    for (const line of wrap(world.clue, 64)) {
      text(line, FIELD.width / 2, y, 14, PALETTE.good, 'center');
      y += 19;
    }
    y += 30;
    text('Move: arrows / WASD / HJKL · one key = one turn', FIELD.width / 2, y, 15, PALETTE.text, 'center');
    y += 24;
    text('Bump to attack · F lure · T torch · B pay toll · R eat · Q potion · E use · . wait', FIELD.width / 2, y, 14, PALETTE.muted, 'center');
    y += 44;
    text('PRESS ENTER TO BEGIN THE CROSSING', FIELD.width / 2, y, 18, PALETTE.title, 'center', true);
    y += 40;
    text('Death ends the run. The pass changes behind you.', FIELD.width / 2, y, 13, PALETTE.muted, 'center');
  }

  function drawOver(world) {
    drawTopBar(world);
    drawMap(world);
    drawPanel(world);
    const won = world.outcome === 'won';
    context.fillStyle = 'rgba(5, 7, 10, 0.82)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    const boxW = 760;
    const boxH = 330;
    const bx = (FIELD.width - boxW) / 2;
    const by = (FIELD.height - boxH) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(bx, by, boxW, boxH);
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(bx, by, boxW, 2);
    context.fillRect(bx, by + boxH - 2, boxW, 2);
    let y = by + 70;
    text(won ? 'THE MOUNTAIN LETS YOU PASS' : 'THE MOUNTAIN KEEPS YOU', FIELD.width / 2, y, 30, won ? PALETTE.good : PALETTE.warn, 'center', true);
    y += 44;
    for (const line of wrap(world.outcomeText, 58)) {
      text(line, FIELD.width / 2, y, 16, PALETTE.text, 'center');
      y += 22;
    }
    y += 18;
    text(`Quest: ${world.quest.label} — ${won ? 'COMPLETE' : 'unfinished'}`, FIELD.width / 2, y, 15, PALETTE.muted, 'center');
    y += 26;
    text(`Seed ${world.seed} · Regions crossed ${world.visited.size}/9 · Turns ${world.turn} · Foes slain ${world.kills} · Gear: ${[...world.gear].join(', ') || 'none'}`, FIELD.width / 2, y, 14, PALETTE.muted, 'center');
    y += 44;
    text('PRESS N FOR A NEW SEED', FIELD.width / 2, y, 16, PALETTE.title, 'center', true);
  }

  function drawBottom(world) {
    text('Move: arrows/WASD/HJKL · bump to attack · F lure · T torch · B toll · R eat · Q potion · E use · . wait', 16, 712, 11, PALETTE.dim, 'left');
    text('ASCII art original · no external assets', 1264, 712, 11, PALETTE.dim, 'right');
  }

  /** Paint one frame: the top bar, the map, the side panel, and a screen overlay. */
  function draw(world, screen) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    if (screen === SCREEN_TITLE) {
      drawTitle(world);
      return;
    }
    drawTopBar(world);
    drawMap(world);
    drawPanel(world);
    drawBottom(world);
    if (screen === SCREEN_OVER) drawOver(world);
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
