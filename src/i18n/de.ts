import type { Dict } from './index';

export const de: Dict = {
  app: {
    title: 'Atomkriegs-Simulation',
    subtitle: 'Eine dokumentarische Simulation eines Nuklearkriegs',
    loading: 'Daten werden geladen',
    error: 'Beim Laden der Simulation ist ein Fehler aufgetreten.',
  },
  topbar: {
    scenario: 'Szenario',
    language: 'Sprache',
    methodology: 'Methodik',
    quality: 'Qualität',
    sound: 'Ton',
  },
  timeline: {
    play: 'Abspielen',
    pause: 'Pause',
    restart: 'Neu starten',
    speed: 'Geschwindigkeit',
    elapsed: 'Verstrichene Zeit',
  },
  panel: {
    scenarios: 'Szenarien',
    details: 'Einzelheiten',
    parties: 'Beteiligte',
    warheads: 'Sprengköpfe',
    close: 'Schließen',
  },
  filter: {
    real: 'Nur reale Staaten',
    mixed: 'Real und fiktiv',
  },
  stats: {
    deaths: 'Geschätzte Todesopfer',
    injured: 'Geschätzte Verletzte',
    detonations: 'Detonationen',
    warheads: 'Gestartete Sprengköpfe',
    yield: 'Gesamtsprengkraft',
    megatons: '{n} Mt',
  },
  log: {
    title: 'Ereignisprotokoll',
    launch: 'Start: {name}',
    detonation: 'Detonation: {name} ({yield})',
    intercept: 'Abgefangen: {name}',
    empty: 'Noch keine Ereignisse.',
  },
  layers: {
    title: 'Ebenen',
    population: 'Bevölkerungsdichte',
    blast: 'Druckwelle',
    thermal: 'Hitzestrahlung',
    fallout: 'Radioaktiver Niederschlag',
    trajectories: 'Flugbahnen',
  },
  quality: {
    high: 'Hoch',
    normal: 'Normal',
  },
  splash: {
    heading: 'Dies ist eine Simulation, keine Vorhersage',
    body: 'Die Szenarien sind fiktiv, beruhen aber auf öffentlich bekanntem Wissen und physikalischen Modellen. Sie zeigen, was ein solcher Krieg für Menschen bedeuten könnte.',
    enter: 'Weiter',
  },
  methodology: {
    title: 'Methodik',
    population: 'Bevölkerungsdaten: GHSL GHS-POP (CC BY 4.0), Auflösung von etwa 1 km.',
    geography: 'Kartendaten: Natural Earth (gemeinfrei).',
    effects: 'Reichweiten von Druckwelle, Hitze und Strahlung folgen veröffentlichten Skalierungsgesetzen und sind Näherungen.',
    disclaimer: 'Opferzahlen sind grobe Schätzungen und mit großer Unsicherheit behaftet.',
  },
  carrier: {
    icbm: 'Interkontinentalrakete',
    slbm: 'U-Boot-gestützte ballistische Rakete',
    bomber: 'Strategischer Bomber',
    cruise: 'Marschflugkörper',
  },
  burst: {
    air: 'Luftdetonation',
    surface: 'Bodendetonation',
  },
};
