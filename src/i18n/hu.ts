import type { Dict } from './index';

export const hu: Dict = {
  app: {
    title: 'Atomháború-szimuláció',
    subtitle: 'Dokumentarista szimuláció egy nukleáris csapásváltásról',
    loading: 'Adatok betöltése',
    error: 'A szimuláció betöltése közben hiba történt.',
  },
  topbar: {
    scenario: 'Forgatókönyv',
    language: 'Nyelv',
    methodology: 'Módszertan',
    quality: 'Minőség',
    sound: 'Hang',
  },
  timeline: {
    play: 'Lejátszás',
    pause: 'Szünet',
    restart: 'Újraindítás',
    speed: 'Sebesség',
    elapsed: 'Eltelt idő',
  },
  panel: {
    scenarios: 'Forgatókönyvek',
    details: 'Részletek',
    parties: 'Felek',
    warheads: 'Robbanófejek',
    close: 'Bezárás',
  },
  filter: {
    real: 'Csak valós államok',
    mixed: 'Valós és fiktív',
  },
  stats: {
    deaths: 'Becsült halálos áldozatok',
    injured: 'Becsült sebesültek',
    detonations: 'Robbanások',
    warheads: 'Kilőtt robbanófejek',
    yield: 'Összesített robbanóerő',
    megatons: '{n} Mt',
  },
  log: {
    title: 'Eseménynapló',
    launch: 'Kilövés: {name}',
    detonation: 'Robbanás: {name} ({yield})',
    intercept: 'Elfogva: {name}',
    empty: 'Még nincs esemény.',
  },
  layers: {
    title: 'Rétegek',
    population: 'Népsűrűség',
    blast: 'Lökéshullám',
    thermal: 'Hősugárzás',
    fallout: 'Radioaktív csapadék',
    trajectories: 'Pályák',
  },
  quality: {
    high: 'Magas',
    normal: 'Normál',
  },
  splash: {
    heading: 'Ez szimuláció, nem előrejelzés',
    body: 'A forgatókönyvek kitaláltak, de nyilvános ismeretekre és fizikai modellekre épülnek. Azt mutatják meg, mit jelenthetne egy ilyen háború az emberek számára.',
    enter: 'Tovább',
  },
  methodology: {
    title: 'Módszertan',
    population: 'Népességi adatok: GHSL GHS-POP (CC BY 4.0), körülbelül 1 km felbontással.',
    geography: 'Térképadatok: Natural Earth (közkincs).',
    effects: 'A lökéshullám, a hő és a sugárzás hatótávolsága közzétett skálázási törvényeket követ, és közelítés.',
    disclaimer: 'Az áldozatszámok durva becslések, és nagy bizonytalansággal terheltek.',
  },
  carrier: {
    icbm: 'Interkontinentális ballisztikus rakéta',
    slbm: 'Tengeralattjáróról indított ballisztikus rakéta',
    bomber: 'Stratégiai bombázó',
    cruise: 'Robotrepülőgép',
  },
  burst: {
    air: 'Légrobbanás',
    surface: 'Felszíni robbanás',
  },
};
