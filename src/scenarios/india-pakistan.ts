// India–Pakistan, 2027. A plausible escalation sketched from public sources (FAS arsenal estimates; the
// Toon et al. 2019 South Asia study for scale and yields). Targets are cities and generically described
// military sites at approximate public locations; this is not a model of either state's war plans.
import type { LocalizedText } from '../i18n';
import type { Burst } from '../sim/effects';
import { haversineKm, type LngLat } from '../sim/geo';
import type { Carrier, Scenario, ScenarioEvent } from '../sim/types';
import { ARSENALS } from './arsenals';
import { CITY, LAUNCH, PATROL, SITE, type Place } from './places';

const H = 3600;
const L = (en: string, de: string, hu: string): LocalizedText => ({ en, de, hu });

// ------------------------------------------------------------------------------------------------ strike waves

interface Strike {
  place: Place;
  n: number;
  burst?: Burst;
  /** Aim-point spread around the place, km. */
  spreadKm?: number;
}

type Launcher = (p: Place, i: number) => { carrier: Carrier; from: LngLat };

interface Wave {
  actor: string;
  /** Launch window, sim seconds. */
  t0: number;
  t1: number;
  /** Cycled across the wave's warheads in launch order. */
  yields: number[];
  strikes: Strike[];
  launcher: Launcher;
  spreadKm: number;
}

/** Fixed aim-point pattern (unit radius ≈ 1), so several warheads on one place spread over it deterministically. */
const AIM: readonly LngLat[] = [
  [0, 0], [1, 0.5], [-0.8, 0.8], [0.5, -1], [-1, -0.5], [1.4, -0.2],
  [-0.2, 1.4], [-1.4, 0.2], [0.2, -1.4], [1, 1], [-1, -1], [1, -1],
];

function aim(at: LngLat, k: number, spreadKm: number): LngLat {
  const [dx, dy] = AIM[k % AIM.length]!;
  const lat = at[1] + (dy * spreadKm) / 111.32;
  const lng = at[0] + (dx * spreadKm) / (111.32 * Math.cos((at[1] * Math.PI) / 180));
  return [Math.round(lng * 1e4) / 1e4, Math.round(lat * 1e4) / 1e4];
}

/**
 * One launch event per warhead. Targets are taken round-robin (every place gets its first warhead before any
 * gets a second) and launches are spaced evenly over [t0, t1].
 */
function wave(w: Wave): ScenarioEvent[] {
  const order: { s: Strike; k: number }[] = [];
  const rounds = Math.max(...w.strikes.map((s) => s.n));
  for (let r = 0; r < rounds; r++) for (const s of w.strikes) if (r < s.n) order.push({ s, k: r });
  return order.map(({ s, k }, i) => {
    const { carrier, from } = w.launcher(s.place, i);
    return {
      kind: 'launch',
      t: Math.round(w.t0 + ((w.t1 - w.t0) * i) / order.length),
      actor: w.actor,
      carrier,
      from,
      to: { at: aim(s.place.at, k, s.spreadKm ?? w.spreadKm), name: s.place.name },
      yieldKt: w.yields[i % w.yields.length]!,
      burst: s.burst ?? 'air',
    };
  });
}

/** City strike: larger aim spread for heavily targeted (large) cities. */
const city = (place: Place, n: number): Strike => ({ place, n, spreadKm: n >= 8 ? 5 : 3.5 });

// ------------------------------------------------------------------------------------------------ launchers

/** Range limit of a short-range ballistic missile; 1000–3000 km is medium range (standard US DoD classification). */
const SRBM_MAX_KM = 1000;

/** Land-based ballistic missile from `from`, classed by the range it has to fly. */
const ballistic = (from: LngLat, to: LngLat): { carrier: Carrier; from: LngLat } => ({
  carrier: haversineKm(from, to) <= SRBM_MAX_KM ? 'srbm' : 'mrbm',
  from,
});

/** Indian aircraft for nearby targets, sea-based missiles for the Karachi coast, land-based missiles otherwise. */
const indiaLauncher: Launcher = (p, i) => {
  if (p.at[0] < 68.5 && p.at[1] < 26 && i % 2 === 1) return { carrier: 'slbm', from: PATROL.indiaArabianSea };
  if (haversineKm(LAUNCH.indiaPunjabAir, p.at) < 500 && i % 3 === 0) return { carrier: 'fighter', from: LAUNCH.indiaPunjabAir };
  return ballistic(p.at[1] > 29 ? LAUNCH.indiaNorth : i % 2 === 0 ? LAUNCH.indiaWest : LAUNCH.indiaCentral, p.at);
};

/** Pakistani aircraft for nearby targets, sea-launched cruise missiles for the west coast, land-based missiles otherwise. */
const pakistanLauncher: Launcher = (p, i) => {
  if (p.at[1] < 21 && p.at[0] < 75.5 && i % 2 === 1) return { carrier: 'cruise', from: PATROL.pakistanArabianSea };
  if (haversineKm(LAUNCH.pakistanPunjabAir, p.at) < 450 && i % 3 === 0) return { carrier: 'fighter', from: LAUNCH.pakistanPunjabAir };
  return ballistic(p.at[1] > 26 ? LAUNCH.pakistanNorth : i % 2 === 0 ? LAUNCH.pakistanSindh : LAUNCH.pakistanBalochistan, p.at);
};

/** Battlefield launchers: the nearest forward area; very short range counts as a tactical weapon. */
const TACTICAL_FROM: LngLat[] = [LAUNCH.pakistanKasur, LAUNCH.pakistanOkara, LAUNCH.pakistanBahawalnagar, LAUNCH.pakistanMirpurKhas];
const tacticalLauncher: Launcher = (p) => {
  let from = TACTICAL_FROM[0]!;
  for (const f of TACTICAL_FROM) if (haversineKm(f, p.at) < haversineKm(from, p.at)) from = f;
  return { carrier: haversineKm(from, p.at) < 120 ? 'tactical' : 'srbm', from };
};

// ------------------------------------------------------------------------------------------------ waves

const S = SITE;
const C = CITY;

/** Pakistani battlefield nuclear strikes on Indian armoured formations near the border (5–12 kt). */
const tacticalFirst = wave({
  actor: 'pakistan', t0: 18 * H, t1: 18 * H + 1200, yields: [5, 8, 12], launcher: tacticalLauncher, spreadKm: 2,
  strikes: [
    { place: S.ferozepurArmour, n: 3 },
    { place: S.fazilkaArmour, n: 3 },
    { place: S.ganganagarArmour, n: 2 },
    { place: S.anupgarhArmour, n: 2 },
    { place: S.barmerArmour, n: 2 },
  ],
});
const tacticalSecond = wave({
  actor: 'pakistan', t0: 20 * H, t1: 20 * H + 1800, yields: [8, 12, 5], launcher: tacticalLauncher, spreadKm: 2.5,
  strikes: [
    { place: S.munabaoArmour, n: 2 },
    { place: S.barmerArmour, n: 1 },
    { place: S.ferozepurArmour, n: 2 },
    { place: S.fazilkaArmour, n: 1 },
    { place: S.ganganagarArmour, n: 2 },
  ],
});

/** Indian retaliation on Pakistani military sites; hardened sites get surface bursts. */
const indiaCounterforce = wave({
  actor: 'india', t0: 22 * H, t1: 26 * H, yields: [40, 12, 100, 40], launcher: indiaLauncher, spreadKm: 1,
  strikes: [
    { place: S.sargodhaAir, n: 3, burst: 'surface' },
    { place: S.khushabNuclear, n: 2, burst: 'surface' },
    { place: S.kahutaNuclear, n: 2, burst: 'surface' },
    { place: S.kamraAir, n: 2 },
    { place: S.okaraArmour, n: 3, spreadKm: 3 },
    { place: S.lahoreGarrison, n: 2 },
    { place: S.gujranwalaGarrison, n: 2 },
    { place: S.sialkotGarrison, n: 2 },
    { place: S.karachiAir, n: 2 },
    { place: S.jacobabadAir, n: 2 },
    { place: S.shorkotAir, n: 2 },
    { place: S.peshawarAir, n: 2 },
    { place: S.mianwaliAir, n: 2 },
    { place: S.panoAqilGarrison, n: 2, burst: 'surface' },
    { place: S.multanGarrison, n: 2 },
    { place: S.bahawalpurGarrison, n: 2 },
    { place: S.ormaraNaval, n: 2 },
    { place: S.quettaAir, n: 1 },
    { place: S.chakwalAir, n: 1 },
    { place: S.khuzdarGarrison, n: 1, burst: 'surface' },
    { place: S.jhelumGarrison, n: 1 },
  ],
});

/** Pakistani strikes on Indian air bases, garrisons and naval bases. */
const pakistanCounterforce = wave({
  actor: 'pakistan', t0: 24 * H, t1: 28 * H, yields: [12, 20, 40], launcher: pakistanLauncher, spreadKm: 1,
  strikes: [
    { place: S.ambalaAir, n: 2, burst: 'surface' },
    { place: S.adampurAir, n: 2 },
    { place: S.pathankotAir, n: 2 },
    { place: S.halwaraAir, n: 2 },
    { place: S.bathindaAir, n: 2 },
    { place: S.srinagarAir, n: 2 },
    { place: S.sirsaAir, n: 2 },
    { place: S.jodhpurAir, n: 2 },
    { place: S.jalandharGarrison, n: 2 },
    { place: S.ghaziabadAir, n: 2 },
    { place: S.agraAir, n: 2, burst: 'surface' },
    { place: S.mathuraGarrison, n: 2 },
    { place: S.gwaliorAir, n: 2, burst: 'surface' },
    { place: S.barmerAir, n: 1 },
    { place: S.bikanerAir, n: 1 },
    { place: S.karwarNaval, n: 1 },
    { place: S.visakhapatnamNaval, n: 1 },
  ],
});

/** Pakistani strikes on Indian cities. */
const pakistanCities = wave({
  actor: 'pakistan', t0: 30 * H, t1: 39 * H, yields: [12, 20, 40, 45], launcher: pakistanLauncher, spreadKm: 3.5,
  strikes: [
    city(C.amritsar, 3),
    city(C.newDelhi, 10),
    city(C.mumbai, 9),
    city(C.ludhiana, 3),
    city(C.jalandhar, 2),
    city(C.chandigarh, 3),
    city(C.jammu, 2),
    city(C.srinagar, 2),
    city(C.jaipur, 3),
    city(C.ahmedabad, 5),
    city(C.kolkata, 5),
    city(C.bengaluru, 4),
    city(C.chennai, 3),
    city(C.hyderabad, 3),
    city(C.pune, 3),
    city(C.surat, 3),
    city(C.lucknow, 3),
    city(C.kanpur, 2),
    city(C.jodhpur, 2),
    city(C.vadodara, 2),
    city(C.agra, 2),
    city(C.nagpur, 2),
    city(C.indore, 2),
    city(C.bhopal, 2),
  ],
});

/** Indian strikes on Pakistani cities (some 200 kt weapons). */
const indiaCities = wave({
  actor: 'india', t0: 30 * H + 900, t1: 39.5 * H, yields: [40, 100, 40, 200, 100, 40], launcher: indiaLauncher, spreadKm: 3.5,
  strikes: [
    city(C.lahore, 10),
    city(C.karachi, 12),
    city(C.islamabad, 4),
    city(C.rawalpindi, 6),
    city(C.faisalabad, 7),
    city(C.gujranwala, 5),
    city(C.multan, 5),
    city(C.peshawar, 5),
    city(C.hyderabadSindh, 4),
    city(C.quetta, 4),
    city(C.sialkot, 3),
    city(C.sargodha, 3),
    city(C.bahawalpur, 3),
    city(C.sukkur, 3),
    city(C.jhelum, 2),
    city(C.larkana, 2),
    city(C.sahiwal, 2),
  ],
});

// ------------------------------------------------------------------------------------------------ scenario

export const indiaPakistan: Scenario = {
  id: 'india-pakistan',
  type: 'real',
  year: 2027,
  title: L('India–Pakistan', 'Indien–Pakistan', 'India–Pakisztán'),
  summary: L(
    'An attack in Kashmir escalates within two days from conventional strikes to a nuclear exchange of about 250 warheads, most of them on cities.',
    'Ein Anschlag in Kaschmir eskaliert binnen zwei Tagen von konventionellen Angriffen zu einem Atomkrieg mit rund 250 Sprengköpfen, die meisten davon auf Städte.',
    'Egy kasmíri merénylet két nap alatt hagyományos csapásokból mintegy 250 robbanófejes atomháborúvá eszkalálódik; a robbanófejek többsége városokat ér.',
  ),
  startUtc: '2027-04-14T00:30:00Z',
  durationSec: 48 * H,
  seed: 2027,
  actors: [
    { id: 'india', name: L('India', 'Indien', 'India'), color: [255, 170, 80], countries: ['IND'], warheads: ARSENALS.india },
    { id: 'pakistan', name: L('Pakistan', 'Pakistan', 'Pakisztán'), color: [235, 84, 60], countries: ['PAK'], warheads: ARSENALS.pakistan },
  ],
  events: [
    // ---- crisis
    { kind: 'camera', t: 0, center: [73.5, 27.5], zoom: 4.6, durationSec: 0 },
    {
      kind: 'caption', t: 5, durationSec: 2400,
      text: L(
        'Kashmir, early morning. A coordinated attack kills more than 200 people. India holds a Pakistan-based group responsible.',
        'Kaschmir, früher Morgen. Ein koordinierter Anschlag tötet mehr als 200 Menschen. Indien macht eine in Pakistan ansässige Gruppe verantwortlich.',
        'Kasmír, kora reggel. Egy összehangolt merénylet több mint 200 ember halálát okozza. India egy Pakisztánban működő csoportot tesz felelőssé.',
      ),
    },
    { kind: 'defcon', t: 10, level: 4 },
    {
      kind: 'log', t: 900, severity: 'info',
      text: L(
        'Pakistan denies any involvement and calls for an international investigation.',
        'Pakistan bestreitet jede Beteiligung und fordert eine internationale Untersuchung.',
        'Pakisztán tagad minden érintettséget, és nemzetközi vizsgálatot követel.',
      ),
    },
    {
      kind: 'log', t: 3 * H, severity: 'info',
      text: L(
        'Both countries recall their ambassadors. Civil airspace over Punjab and Kashmir is closed.',
        'Beide Staaten rufen ihre Botschafter zurück. Der zivile Luftraum über Punjab und Kaschmir wird gesperrt.',
        'Mindkét ország visszahívja nagykövetét. A polgári légteret Pandzsáb és Kasmír felett lezárják.',
      ),
    },
    { kind: 'defcon', t: 6 * H, level: 3 },
    {
      kind: 'caption', t: 6 * H, durationSec: 3000,
      text: L(
        'Indian aircraft and missiles strike targets across the Line of Control. The weapons are conventional.',
        'Indische Flugzeuge und Raketen greifen Ziele jenseits der Kontrolllinie an. Die Waffen sind konventionell.',
        'Indiai repülőgépek és rakéták csapást mérnek célpontokra a kasmíri ellenőrzési vonalon túl. A fegyverek hagyományosak.',
      ),
    },
    {
      kind: 'log', t: 6 * H, severity: 'warn',
      text: L(
        'Indian conventional strikes on camps in Pakistan-administered Kashmir.',
        'Konventionelle indische Angriffe auf Lager im pakistanisch verwalteten Kaschmir.',
        'Indiai hagyományos csapások táborokra a pakisztáni igazgatású Kasmírban.',
      ),
    },
    {
      kind: 'log', t: 8 * H, severity: 'warn',
      text: L(
        'Pakistan retaliates with air strikes. Air battles over Kashmir; aircraft are lost on both sides.',
        'Pakistan antwortet mit Luftangriffen. Luftkämpfe über Kaschmir, Flugzeugverluste auf beiden Seiten.',
        'Pakisztán légicsapásokkal válaszol. Légiharcok Kasmír felett, mindkét fél repülőgépeket veszít.',
      ),
    },
    {
      kind: 'caption', t: 12 * H, durationSec: 3000,
      text: L(
        'Indian armoured formations cross the international border into Pakistani Punjab and Sindh.',
        'Indische Panzerverbände überschreiten die internationale Grenze nach Punjab und Sindh in Pakistan.',
        'Indiai páncélos alakulatok átlépik a nemzetközi határt, és benyomulnak a pakisztáni Pandzsábba és Szindhbe.',
      ),
    },
    {
      kind: 'log', t: 12 * H, severity: 'warn',
      text: L(
        'Indian ground offensive begins along the border in Punjab and Rajasthan.',
        'Indische Bodenoffensive entlang der Grenze in Punjab und Rajasthan beginnt.',
        'Megkezdődik az indiai szárazföldi offenzíva a pandzsábi és a rádzsasztháni határszakaszon.',
      ),
    },
    {
      kind: 'log', t: 14 * H, severity: 'warn',
      text: L(
        'Pakistan warns that it will defend its territory with every means available.',
        'Pakistan warnt, es werde sein Territorium mit allen verfügbaren Mitteln verteidigen.',
        'Pakisztán figyelmeztet: minden rendelkezésére álló eszközzel megvédi területét.',
      ),
    },
    { kind: 'defcon', t: 16 * H, level: 2 },
    {
      kind: 'log', t: 16 * H, severity: 'critical',
      text: L(
        'Pakistani nuclear-capable short-range missile units disperse to field positions.',
        'Pakistanische nuklearfähige Kurzstreckenraketen-Einheiten verlegen in Feldstellungen.',
        'A nukleáris robbanófej hordozására képes pakisztáni rövid hatótávolságú rakétaegységek tábori állásokba települnek.',
      ),
    },

    // ---- first nuclear use
    { kind: 'camera', t: 18 * H, center: [72.8, 28.6], zoom: 5.8, durationSec: 3 },
    {
      kind: 'caption', t: 18 * H, durationSec: 3600,
      text: L(
        'Pakistan uses nuclear weapons against Indian armoured columns near the border. It is the first use of nuclear weapons in war since 1945.',
        'Pakistan setzt Atomwaffen gegen indische Panzerkolonnen nahe der Grenze ein. Es ist der erste Einsatz von Atomwaffen in einem Krieg seit 1945.',
        'Pakisztán atomfegyvert vet be a határ közelében álló indiai páncélos oszlopok ellen. 1945 óta ez az első atomfegyver-bevetés háborúban.',
      ),
    },
    ...tacticalFirst,
    {
      kind: 'log', t: 20 * H, severity: 'critical',
      text: L(
        'A second wave of Pakistani tactical nuclear strikes hits Indian formations in Punjab and Rajasthan.',
        'Eine zweite Welle pakistanischer taktischer Atomschläge trifft indische Verbände in Punjab und Rajasthan.',
        'A pakisztáni taktikai atomcsapások második hulláma indiai alakulatokat ér Pandzsábban és Rádzsasztánban.',
      ),
    },
    ...tacticalSecond,
    { kind: 'defcon', t: 21 * H, level: 1 },
    {
      kind: 'caption', t: 21 * H, durationSec: 3600,
      text: L(
        "India's declared doctrine promises massive retaliation for any nuclear attack on its forces. The order is given.",
        'Indiens erklärte Doktrin droht bei jedem Atomangriff auf seine Streitkräfte mit massiver Vergeltung. Der Befehl wird erteilt.',
        'India hivatalos doktrínája bármilyen, a haderejét érő atomtámadásra tömeges megtorlást helyez kilátásba. Kiadják a parancsot.',
      ),
    },

    // ---- counterforce
    { kind: 'camera', t: 22 * H, center: [71.2, 29.6], zoom: 5.0, durationSec: 3 },
    {
      kind: 'caption', t: 22 * H, durationSec: 3000,
      text: L(
        'Indian missiles and aircraft strike Pakistani air bases, garrisons and nuclear facilities. Several cities lie inside the blast zones.',
        'Indische Raketen und Flugzeuge greifen pakistanische Luftwaffenstützpunkte, Garnisonen und Nuklearanlagen an. Mehrere Städte liegen in den Zerstörungszonen.',
        'Indiai rakéták és repülőgépek pakisztáni légibázisokat, helyőrségeket és nukleáris létesítményeket támadnak. Több város is a pusztítási övezetbe esik.',
      ),
    },
    {
      kind: 'log', t: 22 * H + 1800, severity: 'warn',
      text: L(
        'Hardened sites are hit with surface bursts. Fallout plumes begin to drift downwind.',
        'Gehärtete Anlagen werden mit Bodendetonationen angegriffen. Fallout-Fahnen ziehen mit dem Wind.',
        'A megerősített létesítményeket földfelszíni robbanásokkal támadják. A radioaktív csóvák sodródni kezdenek a széllel.',
      ),
    },
    ...indiaCounterforce,
    { kind: 'camera', t: 24.5 * H, center: [75.2, 28.0], zoom: 4.8, durationSec: 4 },
    {
      kind: 'caption', t: 24.5 * H, durationSec: 3000,
      text: L(
        'Pakistan answers with strikes on Indian air bases and army garrisons across the north and west.',
        'Pakistan antwortet mit Angriffen auf indische Luftwaffenstützpunkte und Garnisonen im Norden und Westen.',
        'Pakisztán indiai légibázisok és katonai helyőrségek elleni csapásokkal válaszol északon és nyugaton.',
      ),
    },
    ...pakistanCounterforce,
    {
      kind: 'caption', t: 28 * H, durationSec: 3600,
      text: L(
        'Communications fail. Each side now expects the other to strike its cities, and both move to strike first.',
        'Die Verbindungen brechen ab. Jede Seite erwartet nun Angriffe auf ihre Städte, und beide wollen zuerst zuschlagen.',
        'Megszakad a kapcsolat. Mindkét fél arra számít, hogy a másik a városait támadja, és mindkettő igyekszik megelőzni a másikat.',
      ),
    },
    {
      kind: 'log', t: 28 * H, severity: 'critical',
      text: L(
        'No contact between the two governments. International mediation fails.',
        'Kein Kontakt zwischen den beiden Regierungen. Internationale Vermittlung scheitert.',
        'Nincs kapcsolat a két kormány között. A nemzetközi közvetítés kudarcot vall.',
      ),
    },

    // ---- cities
    {
      kind: 'caption', t: 29 * H, durationSec: 3600,
      text: L(
        'The attacks turn to cities. Most warheads are set to burst in the air, which spreads the blast over the widest area.',
        'Die Angriffe richten sich nun gegen Städte. Die meisten Sprengköpfe sind auf Luftdetonation eingestellt, die die Druckwelle über die größte Fläche verteilt.',
        'A támadások a városok ellen fordulnak. A legtöbb robbanófejet légi robbanásra állították be, így a lökéshullám a lehető legnagyobb területen pusztít.',
      ),
    },
    ...pakistanCities,
    ...indiaCities,
    { kind: 'camera', t: 30 * H, center: [74.6, 31.6], zoom: 7.2, durationSec: 4 },
    {
      kind: 'caption', t: 30 * H, durationSec: 3600,
      text: L(
        'Lahore and Amritsar lie fifty kilometres apart. Within hours, both are struck.',
        'Lahore und Amritsar liegen fünfzig Kilometer voneinander entfernt. Innerhalb weniger Stunden werden beide getroffen.',
        'Lahor és Amritszár ötven kilométerre fekszik egymástól. Néhány órán belül mindkettőt találat éri.',
      ),
    },
    { kind: 'camera', t: 32 * H, center: [74.5, 24.5], zoom: 4.4, durationSec: 5 },
    {
      kind: 'caption', t: 34 * H, durationSec: 3600,
      text: L(
        'Strikes spread across the subcontinent, from Karachi to Kolkata. Ballistic missiles arrive within minutes; there is almost no warning.',
        'Die Angriffe erfassen den ganzen Subkontinent, von Karatschi bis Kalkutta. Ballistische Raketen schlagen binnen Minuten ein; es gibt kaum Vorwarnung.',
        'A csapások az egész szubkontinensre kiterjednek, Karacsitól Kalkuttáig. A ballisztikus rakéták percek alatt célba érnek; figyelmeztetésre alig marad idő.',
      ),
    },
    {
      kind: 'caption', t: 37 * H, durationSec: 3600,
      text: L(
        'In the cities, fires merge. Hospitals, power and water supplies have stopped working. Most of the injured will receive no care.',
        'In den Städten verschmelzen die Brände. Krankenhäuser, Strom- und Wasserversorgung sind ausgefallen. Die meisten Verletzten werden keine Hilfe erhalten.',
        'A városokban a tüzek összeolvadnak. Leálltak a kórházak, az áram- és a vízellátás. A sebesültek többsége nem kap ellátást.',
      ),
    },

    // ---- aftermath
    { kind: 'camera', t: 40 * H, center: [74.0, 25.5], zoom: 4.4, durationSec: 5 },
    {
      kind: 'caption', t: 40 * H, durationSec: 3600,
      text: L(
        'By hour 40 the launches stop. Both states still hold dozens of warheads.',
        'Gegen Stunde 40 enden die Starts. Beide Staaten verfügen noch über Dutzende Sprengköpfe.',
        'A 40. órára véget érnek az indítások. Mindkét államnak még több tucat robbanófeje maradt.',
      ),
    },
    {
      kind: 'log', t: 40 * H, severity: 'info',
      text: L('No further launches detected.', 'Keine weiteren Starts registriert.', 'További indítást nem észleltek.'),
    },
    {
      kind: 'caption', t: 42 * H, durationSec: 4200,
      text: L(
        'Smoke from the burning cities rises into the stratosphere. Studies of a war of this size estimate 16 to 36 million tonnes of soot, enough to cool the global climate for years.',
        'Rauch aus den brennenden Städten steigt in die Stratosphäre. Studien zu einem Krieg dieser Größenordnung schätzen 16 bis 36 Millionen Tonnen Ruß – genug, um das Weltklima über Jahre abzukühlen.',
        'Az égő városok füstje a sztratoszférába emelkedik. Az ilyen méretű háborúról készült tanulmányok 16–36 millió tonna koromra becsülik a mennyiséget, ami évekre lehűtheti a Föld éghajlatát.',
      ),
    },
    {
      kind: 'log', t: 44 * H, severity: 'warn',
      text: L(
        'Fallout from the surface bursts has settled downwind of the struck sites, up to about 100 km away.',
        'Der Fallout der Bodendetonationen hat sich windabwärts der getroffenen Anlagen abgelagert, bis etwa 100 km entfernt.',
        'A földfelszíni robbanások radioaktív csapadéka a sújtott létesítményektől szélirányban, legfeljebb mintegy 100 km-es távolságig rakódott le.',
      ),
    },
    { kind: 'camera', t: 45 * H, center: [76.0, 23.0], zoom: 4.0, durationSec: 6 },
    {
      kind: 'caption', t: 46 * H, durationSec: 2 * H,
      text: L(
        'Deaths in the first days number in the tens of millions. Crop failures worldwide in the following years could put far more lives at risk.',
        'Die Zahl der Toten in den ersten Tagen geht in die Dutzende Millionen. Missernten weltweit könnten in den folgenden Jahren weit mehr Menschenleben gefährden.',
        'Az első napok halálos áldozatainak száma több tízmillió. A következő évek világméretű terméskiesései még sokkal több emberéletet veszélyeztethetnek.',
      ),
    },
  ],
};
