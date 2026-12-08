export const VIEW = Object.freeze({
  width: 1280,
  height: 800,
  pitchLeft: 64,
  pitchTop: 92,
  pitchWidth: 1152,
  pitchHeight: 610,
});

export const WORLD = Object.freeze({
  width: 105,
  height: 68,
  goalWidth: 13.5,
  goalDepth: 3.8,
  boxWidth: 16,
  boxHeight: 36,
  sixWidth: 6.2,
  sixHeight: 18,
  centerRadius: 9.15,
});

export const MATCH = Object.freeze({
  virtualSeconds: 480,
  clockScale: 3,
  halftimeSecond: 240,
  goalPause: 2.35,
  foulPause: 1.55,
  halftimePause: 4.6,
  maxSubstitutions: 5,
});

export const ACTION_LIST = Object.freeze([
  { id: 'pass', keys: 'J/X/click', label: 'Short pass' },
  { id: 'shoot', keys: 'hold K/RMB', label: 'Charged shot' },
  { id: 'tackle', keys: 'L or V', label: 'Slide tackle' },
  { id: 'sprint', keys: 'Shift', label: 'Sprint drain' },
  { id: 'switch', keys: 'Q/click', label: 'Switch marker' },
  { id: 'through', keys: 'E', label: 'Through ball' },
  { id: 'cross', keys: 'F', label: 'Cross / lob' },
  { id: 'press', keys: '1', label: 'Monsoon press' },
  { id: 'possess', keys: '2', label: 'Canal passing' },
  { id: 'block', keys: '3', label: 'Low-tide block' },
  { id: 'keeper', keys: 'R', label: 'Keeper rush' },
  { id: 'surge', keys: 'Space', label: 'Monsoon surge' },
  { id: 'one-two', keys: 'T', label: 'One-two wall pass' },
  { id: 'feint', keys: 'G', label: 'Step-over feint' },
  { id: 'offside-trap', keys: '4', label: 'High-line trap' },
  { id: 'overlap', keys: '5', label: 'Overlap call' },
  { id: 'pressure-trap', keys: '6', label: 'Pressure trap' },
  { id: 'manual-sub', keys: 'U', label: 'Rain reserve call' },
]);

export const TACTICS = Object.freeze([
  {
    id: 'monsoon-press',
    name: 'Monsoon Press',
    short: 'PRESS',
    line: 0.66,
    width: 0.88,
    pressing: 1.15,
    risk: 0.78,
    color: '#f2c230',
    description: 'Two hunters chase the ball, fullbacks step high, mistakes become fouls.',
  },
  {
    id: 'canal-passing',
    name: 'Canal Passing',
    short: 'CANAL',
    line: 0.49,
    width: 1.0,
    pressing: 0.82,
    risk: 0.48,
    color: '#82ddd2',
    description: 'Wide lanes, patient support angles and lower tackling risk.',
  },
  {
    id: 'low-tide-block',
    name: 'Low-tide Block',
    short: 'BLOCK',
    line: 0.32,
    width: 0.72,
    pressing: 0.52,
    risk: 0.25,
    color: '#d59b62',
    description: 'A narrow wet-weather block that protects the box and counters late.',
  },
]);

const cobraSquad = [
  ['Ario Pramudya', 1, 'GK'], ['Teuku Rasyid', 4, 'DF'], ['Bima Lestari', 5, 'DF'],
  ['Cakra Wibowo', 8, 'MF'], ['Danu Mahardika', 10, 'MF'], ['Fajar Nugraha', 9, 'FW'], ['Galen Saputra', 11, 'FW'],
];
const cobraBench = [
  ['Rafi Ananda', 14, 'MF'], ['Iqbal Ramadhan', 17, 'FW'], ['Zaki Firmansyah', 3, 'DF'], ['Harto Nauli', 20, 'MF'],
  ['Yusuf Mahendra', 6, 'DF'], ['Rizky Ramli', 15, 'MF'], ['Naufal Hidayat', 18, 'FW'],
];
const tigerSquad = [
  ['Mizan Hidayat', 1, 'GK'], ['Raka Widura', 2, 'DF'], ['Sena Mahesa', 6, 'DF'],
  ['Ilham Sutejo', 7, 'MF'], ['Yuda Kencana', 10, 'MF'], ['Arga Wiratama', 9, 'FW'], ['Raden Baskara', 19, 'FW'],
];
const tigerBench = [
  ['Fariz Mahendra', 15, 'MF'], ['Nanda Prakoso', 18, 'FW'], ['Omar Husein', 13, 'DF'], ['Bagas Ronggo', 21, 'MF'],
  ['Teguh Anwar', 3, 'DF'], ['Zulfikar Noor', 8, 'MF'], ['Akmal Rizal', 11, 'FW'],
];
const hornbillSquad = [
  ['Salleh Kadir', 1, 'GK'], ['Dewan Razak', 3, 'DF'], ['Hafiz Lanang', 5, 'DF'],
  ['Zul Marina', 8, 'MF'], ['Kamal Roslan', 11, 'MF'], ['Azhar Nordin', 9, 'FW'], ['Rizal Daud', 20, 'FW'],
];
const hornbillBench = [
  ['Badrul Amin', 16, 'MF'], ['Hairi Zain', 7, 'FW'], ['Wan Iskandar', 12, 'DF'], ['Aiman Syah', 18, 'FW'],
  ['Shahrul Nizam', 2, 'DF'], ['Firdaus Lan', 10, 'MF'], ['Hakim Rosli', 13, 'FW'],
];
const paddySquad = [
  ['Chai Boonmee', 1, 'GK'], ['Kiet Somsri', 4, 'DF'], ['Anan Thongdee', 6, 'DF'],
  ['Lek Chaiyaporn', 8, 'MF'], ['Phan Srisai', 10, 'MF'], ['Nok Rattana', 9, 'FW'], ['Mek Arunee', 21, 'FW'],
];
const paddyBench = [
  ['Tan Chonlathip', 14, 'MF'], ['Vee Suthat', 17, 'FW'], ['Sombat Chai', 13, 'DF'], ['Krit Buree', 16, 'MF'],
  ['Arthit Boon', 2, 'DF'], ['Phu Chai', 11, 'MF'], ['Kamon Seree', 18, 'FW'],
];

export const CLUBS = Object.freeze([
  {
    id: 'delta-cobras',
    name: 'Delta Cobras',
    short: 'COB',
    city: 'Kuala Rhu',
    motto: 'Strike through the flood',
    colors: { primary: '#f2c230', secondary: '#10251d', trim: '#f7e58a', socks: '#07120e', number: '#10251d' },
    pattern: 'sash',
    stats: { attack: 82, press: 76, pace: 79, keeper: 71 },
    squad: cobraSquad,
    bench: cobraBench,
  },
  {
    id: 'mangrove-tigers',
    name: 'Mangrove Tigers',
    short: 'TIG',
    city: 'Sungai Bakau',
    motto: 'Claws in the mud',
    colors: { primary: '#f27a24', secondary: '#18201e', trim: '#ffd3a1', socks: '#25120a', number: '#ffd3a1' },
    pattern: 'stripes',
    stats: { attack: 77, press: 84, pace: 74, keeper: 76 },
    squad: tigerSquad,
    bench: tigerBench,
  },
  {
    id: 'harbor-hornbills',
    name: 'Harbor Hornbills',
    short: 'HRB',
    city: 'Pelabuhan Layar',
    motto: 'Wide wings over water',
    shortMotto: 'wide-water wingers',
    colors: { primary: '#31b8c6', secondary: '#082c42', trim: '#f5f0dc', socks: '#071f2c', number: '#082c42' },
    pattern: 'hoops',
    stats: { attack: 75, press: 72, pace: 83, keeper: 78 },
    squad: hornbillSquad,
    bench: hornbillBench,
  },
  {
    id: 'paddy-fire',
    name: 'Paddy Fire',
    short: 'PDY',
    city: 'Sawah Emas',
    motto: 'Burn bright after rain',
    colors: { primary: '#d84232', secondary: '#f2e6bd', trim: '#234c35', socks: '#3a1711', number: '#234c35' },
    pattern: 'halves',
    stats: { attack: 80, press: 70, pace: 76, keeper: 74 },
    squad: paddySquad,
    bench: paddyBench,
  },
]);

export const SEASON_FIXTURES = Object.freeze([
  { label: 'Fixture 1 · Floodgate opener', front: 'first-rain' },
  { label: 'Fixture 2 · Canal crosswind', front: 'canal-crosswind' },
  { label: 'Fixture 3 · Thunder cup', front: 'thunderburst' },
  { label: 'Fixture 4 · King-tide return', front: 'king-tide' },
  { label: 'Fixture 5 · Steam haze', front: 'steam-haze' },
  { label: 'Fixture 6 · Trophy monsoon', front: 'trophy-monsoon' },
]);

export const WEATHER_FRONTS = Object.freeze([
  {
    id: 'first-rain',
    name: 'First Rain',
    short: 'FIRST RAIN',
    rain: 0.88,
    windX: -0.18,
    windY: 0.04,
    puddleBoost: 0.9,
    skid: 1.0,
    slip: 0.9,
    stamina: 1.0,
    lightningEvery: 13,
    color: '#82ddd2',
    description: 'Even rain, honest bounce and a readable opening rhythm.',
  },
  {
    id: 'canal-crosswind',
    name: 'Canal Crosswind',
    short: 'CROSSWIND',
    rain: 0.98,
    windX: -0.34,
    windY: 0.34,
    puddleBoost: 0.95,
    skid: 1.05,
    slip: 0.95,
    stamina: 1.0,
    lightningEvery: 15,
    color: '#9fd8ff',
    description: 'A sideways gust bends loose balls toward the far canal.',
  },
  {
    id: 'thunderburst',
    name: 'Thunderburst',
    short: 'THUNDER',
    rain: 1.18,
    windX: -0.46,
    windY: -0.12,
    puddleBoost: 1.05,
    skid: 0.98,
    slip: 1.05,
    stamina: 1.02,
    lightningEvery: 5.5,
    color: '#e8f4ff',
    description: 'Hard rain and frequent lightning charge every second ball.',
  },
  {
    id: 'king-tide',
    name: 'King Tide',
    short: 'KING TIDE',
    rain: 1.32,
    windX: -0.24,
    windY: 0.1,
    puddleBoost: 1.45,
    skid: 0.78,
    slip: 1.42,
    stamina: 1.08,
    lightningEvery: 9,
    color: '#65ead9',
    description: 'Deep water holds the ball and turns sprinting into hydroplaning.',
  },
  {
    id: 'steam-haze',
    name: 'Steam Haze',
    short: 'STEAM',
    rain: 0.62,
    windX: -0.08,
    windY: -0.04,
    puddleBoost: 0.68,
    skid: 1.24,
    slip: 0.72,
    stamina: 1.2,
    lightningEvery: 18,
    color: '#e8df91',
    description: 'Hot air, quicker skids and heavier legs after every sprint.',
  },
  {
    id: 'trophy-monsoon',
    name: 'Trophy Monsoon',
    short: 'MONSOON',
    rain: 1.48,
    windX: -0.54,
    windY: 0.18,
    puddleBoost: 1.28,
    skid: 0.92,
    slip: 1.22,
    stamina: 1.1,
    lightningEvery: 4.5,
    color: '#f2c230',
    description: 'The final deluge: loud lightning, fast spray and no easy touches.',
  },
]);

export const ROLE_BASE = Object.freeze({
  GK: { u: 0.045, lanes: [0.5], speed: 7.2 },
  DF: { u: 0.22, lanes: [0.25, 0.75], speed: 8.1 },
  MF: { u: 0.43, lanes: [0.22, 0.78], speed: 8.7 },
  FW: { u: 0.59, lanes: [0.38, 0.62], speed: 9.1 },
});

export const UI_COPY = Object.freeze({
  title: 'MONSOON LIGA',
  strap: '4 clubs · 56 players · 18 actions · 42 feats · 12 traits · 6 storm fronts · two 4:00 halves',
  instruction: 'First touch takes control. Escape opens clubhouse.',
});
