// DEVELOPMENT SCENARIO – synthetic salvoes between real cities for exercising the UI and renderer.
// Removed in Task 17 when the first real scenario exists.
import type { LocalizedText } from '../i18n';
import type { LngLat } from '../sim/geo';
import type { Scenario, Target } from '../sim/types';

const tg = (en: string, de: string, hu: string, at: LngLat): Target => ({ at, name: { en, de, hu } });
const usT = [
  tg('Washington', 'Washington', 'Washington', [-77.04, 38.9]),
  tg('New York', 'New York', 'New York', [-74.0, 40.71]),
  tg('Chicago', 'Chicago', 'Chicago', [-87.63, 41.88]),
  tg('Los Angeles', 'Los Angeles', 'Los Angeles', [-118.24, 34.05]),
  tg('Seattle', 'Seattle', 'Seattle', [-122.33, 47.61]),
  tg('Minot', 'Minot', 'Minot', [-101.3, 48.4]),
  tg('Honolulu', 'Honolulu', 'Honolulu', [-157.86, 21.31]),
  tg('Anchorage', 'Anchorage', 'Anchorage', [-149.9, 61.22]),
];
const ruT = [
  tg('Moscow', 'Moskau', 'Moszkva', [37.62, 55.76]),
  tg('Saint Petersburg', 'Sankt Petersburg', 'Szentpétervár', [30.31, 59.94]),
  tg('Novosibirsk', 'Nowosibirsk', 'Novoszibirszk', [82.93, 55.03]),
  tg('Vladivostok', 'Wladiwostok', 'Vlagyivosztok', [131.89, 43.12]),
  tg('Petropavlovsk-Kamchatsky', 'Petropawlowsk-Kamtschatski', 'Petropavlovszk-Kamcsatszkij', [158.65, 53.02]),
  tg('Anadyr', 'Anadyr', 'Anadir', [177.5, 64.73]),
];
const cnT = [
  tg('Beijing', 'Peking', 'Peking', [116.4, 39.9]),
  tg('Shanghai', 'Shanghai', 'Sanghaj', [121.47, 31.23]),
  tg('Guangzhou', 'Guangzhou', 'Kanton', [113.26, 23.13]),
];
const euT = [
  tg('London', 'London', 'London', [-0.13, 51.51]),
  tg('Paris', 'Paris', 'Párizs', [2.35, 48.86]),
  tg('Berlin', 'Berlin', 'Berlin', [13.4, 52.52]),
  tg('Warsaw', 'Warschau', 'Varsó', [21.01, 52.23]),
];
const usSilos: LngLat[] = [[-101.3, 48.4], [-111.2, 47.5], [-104.8, 41.1]];
const ruSilos: LngLat[] = [[35.8, 54.0], [89.8, 55.3], [59.8, 51.0]];
const cnSilos: LngLat[] = [[105.7, 39.0], [112.4, 34.6]];

const N = 3000;
const share = (f: number) => Math.max(1, Math.round(N * f));
const L = (en: string, de: string, hu: string): LocalizedText => ({ en, de, hu });

export const devDemo: Scenario = {
  id: 'dev-demo',
  type: 'fictional',
  year: 2030,
  title: L('Development demo', 'Entwicklungsdemo', 'Fejlesztői bemutató'),
  summary: L(
    'Synthetic salvoes between real cities, used to test the interface. Not a scenario.',
    'Synthetische Salven zwischen realen Städten zum Testen der Oberfläche. Kein Szenario.',
    'Valós városok közötti szintetikus csapások a felület teszteléséhez. Nem forgatókönyv.',
  ),
  startUtc: '2030-01-01T03:00:00Z',
  durationSec: 4 * 3600,
  seed: 7,
  actors: [
    { id: 'east', name: L('East', 'Ost', 'Kelet'), color: [255, 74, 46], countries: [], warheads: N },
    { id: 'west', name: L('West', 'West', 'Nyugat'), color: [255, 190, 96], countries: [], warheads: N },
    { id: 'pac', name: L('Pacific', 'Pazifik', 'Csendes-óceáni'), color: [255, 120, 70], countries: [], warheads: N },
  ],
  events: [
    { kind: 'camera', t: 0, center: [20, 35], zoom: 1.6, durationSec: 0 },
    { kind: 'defcon', t: 10, level: 4 },
    { kind: 'defcon', t: 25, level: 3 },
    { kind: 'defcon', t: 40, level: 2 },
    { kind: 'defcon', t: 55, level: 1 },
    { kind: 'salvo', t: 60, actor: 'east', carrier: 'icbm', from: ruSilos, targets: usT, count: share(0.3), yieldKt: [300, 800], burst: 'air', spreadSec: 240 },
    { kind: 'salvo', t: 90, actor: 'west', carrier: 'icbm', from: usSilos, targets: ruT, count: share(0.3), yieldKt: [300, 455], burst: 'surface', spreadSec: 240 },
    { kind: 'salvo', t: 120, actor: 'pac', carrier: 'icbm', from: cnSilos, targets: usT, count: share(0.12), yieldKt: 1000, burst: 'air', spreadSec: 200 },
    { kind: 'salvo', t: 150, actor: 'west', carrier: 'slbm', from: [[-170, 35], [175, 40]], targets: [...cnT, ...ruT.slice(3)], count: share(0.13), yieldKt: 100, burst: 'surface', spreadSec: 200 },
    { kind: 'salvo', t: 200, actor: 'east', carrier: 'srbm', from: [[20.5, 54.7], [30.3, 53.9]], targets: euT, count: share(0.15), yieldKt: [10, 50, 300], burst: 'air', spreadSec: 300 },
    { kind: 'camera', t: 1500, center: [10, 50], zoom: 3.2, durationSec: 4 },
  ],
};
