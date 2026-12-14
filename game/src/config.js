// Every tuning number and colour in one place. The playfield is a fixed 1280x720
// logical area; the renderer scales it to the window, so no rule below depends on
// the screen size. The map is a 42x24 ASCII grid; the right-hand panel carries the
// quest, the true clue, the gear and the tactical encounter options.
export const FIELD = { width: 1280, height: 720 };

// Map grid (columns x rows) and the pixel cell it is drawn in.
export const MAP = { cols: 42, rows: 24, cellW: 18, cellH: 26, x: 16, y: 64 };
export const PANEL = { x: 800, width: 464 };

// Player and combat tuning.
export const PLAYER = { maxHp: 20, attack: 2, sight: 9, darkSight: 5 };
export const RATION_HEAL = 5;
export const POTION_HEAL = 10;

// The nine regions of the pass, west to east. Each has a theme, the hazard that
// shapes it, and the gear that answers that hazard (named in the clue).
export const REGIONS = [
  { name: 'Green Meadow', theme: 'meadow', hazard: 'none' },
  { name: 'Pine Forest', theme: 'forest', hazard: 'none' },
  { name: 'Rocky Scree', theme: 'scree', hazard: 'none' },
  { name: 'Swift River', theme: 'river', hazard: 'river' },
  { name: 'Old Shrine', theme: 'shrine', hazard: 'none' },
  { name: 'Frozen Lake', theme: 'ice', hazard: 'ice' },
  { name: 'Deep Chasm', theme: 'chasm', hazard: 'chasm' },
  { name: 'Dark Cave', theme: 'dark', hazard: 'dark' },
  { name: 'The Summit', theme: 'summit', hazard: 'none' },
];

// The three quests one seed can set. Each names its target region (always the
// Summit, region 9), its glyph, and the gear that gates it.
export const QUESTS = {
  relic: {
    label: 'Recover the Relic',
    target: 'Ember Relic',
    glyph: '&',
    need: 'ROPE + CRAMPONS',
    text: 'Bring the Ember Relic down from the Summit Shrine.',
  },
  curse: {
    label: 'Break the Curse',
    target: 'Curse-Heart',
    glyph: '%',
    need: 'CHARM + TORCH',
    text: 'Shatter the Curse-Heart on the Summit Altar. Only a CHARM breaks it.',
  },
  beast: {
    label: 'Drive Out the Beast',
    target: 'the Beast',
    glyph: 'B',
    need: 'BLADE + rations',
    text: 'Slay the Beast that dens on the Summit. Come fed and bladed.',
  },
};

// Gear: where it is found, what danger it answers, and its one-line effect.
export const GEAR = {
  ROPE: { region: 1, answers: 'Cross the Swift River (region 4).' },
  TORCH: { region: 2, answers: 'Light the Dark Cave (region 8); scare wolves and wraiths.' },
  BLADE: { region: 3, answers: '+1 damage on every attack.' },
  CRAMPONS: { region: 4, answers: 'Walk the Frozen Lake (region 6) without sliding.' },
  CHARM: { region: 5, answers: 'Break the Curse-Heart (needed for the curse quest).' },
};

// Enemy kinds: glyph, hit points, damage, how far they notice you, behaviour.
export const FOES = {
  goat: { glyph: 'g', hp: 3, dmg: 1, sight: 4, kind: 'goat', name: 'mountain goat' },
  wolf: { glyph: 'w', hp: 4, dmg: 2, sight: 9, kind: 'wolf', name: 'grey wolf' },
  bandit: { glyph: 'b', hp: 6, dmg: 2, sight: 6, kind: 'bandit', name: 'pass bandit' },
  wraith: { glyph: 'W', hp: 5, dmg: 2, sight: 7, kind: 'wraith', name: 'cave wraith' },
  beast: { glyph: 'B', hp: 14, dmg: 3, sight: 12, kind: 'beast', name: 'Beast' },
};

export const PALETTE = {
  backdrop: '#0d1117',
  panel: '#131a24',
  panelEdge: '#2b3a4d',
  title: '#f2c94c',
  text: '#d7e0ea',
  muted: '#8b98a8',
  dim: '#4a5a6c',
  floor: '#1a2230',
  path: '#232f42',
  wall: '#3d4c60',
  tree: '#4d7a4d',
  rock: '#7a7468',
  peak: '#c9a86a',
  river: '#3f8fbf',
  ice: '#9fd8e8',
  chasm: '#05070a',
  bridge: '#b08954',
  rubble: '#6e6257',
  chest: '#f2c94c',
  shrine: '#e8b4d8',
  quest: '#ff7a59',
  player: '#f2c94c',
  goat: '#c9c2b4',
  wolf: '#b08968',
  bandit: '#e5534b',
  wraith: '#b48ce8',
  beast: '#ff4d4d',
  hp: '#e5534b',
  hpBack: '#2a1a1a',
  good: '#7ddb8a',
  warn: '#f2a541',
  log: '#aeb9c6',
};

export const FONT = '"IBM Plex Mono", "DejaVu Sans Mono", Menlo, Consolas, monospace';
export const BEST_KEY = 'mountain-calls.best';
