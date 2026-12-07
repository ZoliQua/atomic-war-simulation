// North Pact vs Eurasian Union, 2040. FICTIONAL: neither bloc exists, and their arsenals are invented (pooled
// from today's public magnitudes, FAS 2025, and rounded up for a 2040 arms race). The opening follows a widely
// discussed risk of a warming Arctic: submarines of both sides operating under the ice, where nuclear anti-submarine
// weapons may be used far from any city before a war spreads. Targets are real cities and generically described
// military sites at approximate public locations; this is not a model of any state's war plans.
import type { LngLat } from '../sim/geo';
import type { Scenario } from '../sim/types';
import { H, L, ballistic, city, field, wave, type Launcher } from './build';
import {
  ASIA_CITY, ASIA_SITE, CA_CITY, CENTRAL_ASIA_CITY, CN_CITY, CN_SITE, EU_CITY, EU_CITY_2, EU_SITE, IR_CITY, IR_SITE, LAUNCH,
  MIDEAST_CITY, NORTH_CITY, NORTH_SITE, PACIFIC_CITY, PACIFIC_SITE, PATROL, RU_CITY, RU_SITE, US_CITY, US_SITE,
} from './places';

/** Fictional bloc arsenals (warheads available), 2040. Not FAS figures: invented for this scenario. */
const ARSENAL_2040 = { northPact: 3000, eurasianUnion: 3200 } as const;

// ------------------------------------------------------------------------------------------------ launchers

/** Missile submarines patrolling under the Arctic ice. */
const NP_UNDER_ICE: LngLat = [-12.0, 84.0];
const EU_UNDER_ICE: LngLat = [70.0, 84.0];
/** North Pact submarines in the Arabian Sea, for Iran and Central Asia. */
const NP_ARABIAN_SEA: LngLat = [63.0, 17.0];

/** Nuclear depth charges: fired by ships or submarines a short distance from the contact. */
const asw = (dLng: number, dLat: number): Launcher => (p) => ({ carrier: 'tactical', from: [p.at[0] + dLng, p.at[1] + dLat] });

const US_ICBM_FROM: LngLat[] = [LAUNCH.usMontana, LAUNCH.usNorthDakota, LAUNCH.usWyoming];
const npIcbm: Launcher = (_p, i, at) => ballistic(US_ICBM_FROM[i % US_ICBM_FROM.length]!, at);
const NP_EURO_SLBM: LngLat[] = [PATROL.usNorwegianSea, PATROL.usAtlantic, PATROL.ukNorthAtlantic, PATROL.frBayOfBiscay];
/** Pooled North Pact submarines (American, British, French): the patrol area nearest the target region. */
const npSlbm: Launcher = (p, i) => {
  const [lng, lat] = p.at;
  if (lng > 100 && lat < 45) return { carrier: 'slbm', from: PATROL.usPhilippineSea };
  if (lng > 90) return { carrier: 'slbm', from: PATROL.usPacific };
  if (lat < 45) return { carrier: 'slbm', from: NP_ARABIAN_SEA };
  return { carrier: 'slbm', from: NP_EURO_SLBM[i % NP_EURO_SLBM.length]! };
};
const npMixed: Launcher = (p, i, at) => (i % 3 === 0 ? npIcbm(p, i, at) : npSlbm(p, i, at));
const npIce: Launcher = () => ({ carrier: 'slbm', from: NP_UNDER_ICE });
/** Fighter aircraft from bases in Poland, for Belarus and Kaliningrad. */
const npAir: Launcher = () => ({ carrier: 'fighter', from: [19.08, 51.55] });
/** Bomber-launched cruise missiles over the North Pacific, east of the Kuril Islands, for Kamchatka. */
const npPacificCruise: Launcher = () => ({ carrier: 'cruise', from: [167.0, 48.0] });

const RU_ICBM_FROM: LngLat[] = [
  LAUNCH.ruKozelsk, LAUNCH.ruTatishchevo, LAUNCH.ruDombarovsky, LAUNCH.ruUzhur,
  LAUNCH.ruTeykovo, LAUNCH.ruYoshkarOla, LAUNCH.ruNovosibirsk, LAUNCH.ruIrkutsk,
];
const RU_EURO_FROM: LngLat[] = [LAUNCH.ruKozelsk, LAUNCH.ruTatishchevo, LAUNCH.ruTeykovo, LAUNCH.ruYoshkarOla, LAUNCH.ruBelarus, LAUNCH.ruKaliningrad];
/** Russian land-based missiles, classed by the range they fly (intermediate range for Europe, intercontinental for North America). */
const ruMissile: Launcher = (p, i, at) => {
  const froms = p.at[0] > -30 && p.at[0] < 60 ? RU_EURO_FROM : RU_ICBM_FROM;
  return ballistic(froms[i % froms.length]!, at);
};
const ruSlbm: Launcher = (p) => ({
  carrier: 'slbm',
  from: p.at[0] < -60 && p.at[0] > -100 ? PATROL.ruNorthAtlantic : p.at[0] <= -100 || p.at[0] > 100 ? PATROL.ruOkhotsk : PATROL.ruBarentsSea,
});
const ruMixed: Launcher = (p, i, at) => (i % 3 === 2 ? ruSlbm(p, i, at) : ruMissile(p, i, at));
const euIce: Launcher = () => ({ carrier: 'slbm', from: EU_UNDER_ICE });
/** Bomber-launched cruise missiles over the Norwegian Sea, off the Norwegian coast, for Norway and Britain. */
const ruNorthCruise: Launcher = () => ({ carrier: 'cruise', from: [3.0, 64.5] });

const CN_ICBM_FROM: LngLat[] = [LAUNCH.cnYumen, LAUNCH.cnHami, LAUNCH.cnOrdos, LAUNCH.cnLuoyang];
const CN_REGIONAL_FROM: LngLat[] = [LAUNCH.cnShangrao, LAUNCH.cnYongan, LAUNCH.cnGanzhou];
/** Chinese regional missiles for Japan, Korea, Guam and Australia; silo fields or a submarine for North America. */
const cnMissile: Launcher = (p, i, at) => {
  if (p.at[0] > 100 && p.at[0] < 160) return ballistic(CN_REGIONAL_FROM[i % CN_REGIONAL_FROM.length]!, at);
  if (i % 3 === 2) return { carrier: 'slbm', from: PATROL.cnWesternPacific };
  return ballistic(CN_ICBM_FROM[i % CN_ICBM_FROM.length]!, at);
};
/** North Korean missiles for South Korea and Japan, classed by range. */
const kpMissile: Launcher = (_p, i, at) => ballistic(i % 2 === 0 ? LAUNCH.kpPyongyang : LAUNCH.kpNorth, at);
/** Iranian missiles (fictional warheads) for southern Europe. */
const irMissile: Launcher = (_p, i, at) => ballistic(i % 2 === 0 ? IR_SITE.kermanshahMissile.at : IR_SITE.tabrizMissile.at, at);

// ------------------------------------------------------------------------------------------------ waves

const N = NORTH_SITE;
const NC = NORTH_CITY;
const U = US_SITE;
const UC = US_CITY;
const R = RU_SITE;
const RC = RU_CITY;
const E = EU_SITE;
const EC = EU_CITY;
const E2 = EU_CITY_2;
const C = CN_SITE;
const CC = CN_CITY;
const A = ASIA_SITE;
const AC = ASIA_CITY;
const P = PACIFIC_SITE;
const PC = PACIFIC_CITY;
const CA = CENTRAL_ASIA_CITY;

// ---- the Arctic opening
const euDepthCharges = wave({
  actor: 'eurasianUnion', t0: 2400, t1: 2460, yields: [10, 5], launcher: asw(0.8, -0.6), spreadKm: 4,
  strikes: [{ place: N.iceSvalbard, n: 2, burst: 'surface' }],
});
const npDepthCharges = wave({
  actor: 'northPact', t0: 2700, t1: 2820, yields: [5, 10], launcher: asw(-1.0, -0.5), spreadKm: 4,
  strikes: [{ place: N.iceFranzJosef, n: 2, burst: 'surface' }, { place: N.iceBarents, n: 1, burst: 'surface' }],
});
const npArctic = wave({
  actor: 'northPact', t0: 3000, t1: 3300, yields: [90, 90, 455], launcher: npIce, spreadKm: 1.5,
  strikes: [
    { place: N.nagurskoyeAir, n: 2 }, { place: N.rogachevoAir, n: 2 }, { place: N.tiksiAir, n: 1 },
    { place: N.anadyrAir, n: 2 }, { place: N.vorkutaAir, n: 2 }, { place: R.olenyaBomber, n: 2 },
  ],
});
const euArctic = wave({
  actor: 'eurasianUnion', t0: 3060, t1: 3400, yields: [100, 100, 500], launcher: euIce, spreadKm: 1.5,
  strikes: [
    { place: N.andoyaAir, n: 2 }, { place: N.evenesAir, n: 2 }, { place: N.bodoAir, n: 2 },
    { place: U.pituffikRadar, n: 2 }, { place: N.clearRadar, n: 1 }, { place: N.eielsonAir, n: 2 },
    { place: N.fortGreelyDefence, n: 2, burst: 'surface' }, { place: N.alertGarrison, n: 1 },
  ],
});
const lateDepthCharges = [
  ...wave({
    actor: 'northPact', t0: 3500, t1: 3560, yields: [10], launcher: asw(4, -0.8), spreadKm: 5,
    strikes: [{ place: N.iceLaptev, n: 2, burst: 'surface' }],
  }),
  ...wave({
    actor: 'eurasianUnion', t0: 3620, t1: 3680, yields: [10], launcher: asw(-3, -0.7), spreadKm: 5,
    strikes: [{ place: N.iceBeaufort, n: 2, burst: 'surface' }],
  }),
];

// ---- Eurasian Union: the strategic exchange
const euCounterforce = wave({
  actor: 'eurasianUnion', t0: 6000, t1: 7800, yields: [800, 500, 150, 800], launcher: ruMissile, spreadKm: 2,
  strikes: [
    field(U.malmstromIcbm, 222, 70), field(U.minotIcbm, 222, 60), field(U.warrenIcbm, 222, 75),
    { place: U.omahaCommand, n: 6, burst: 'surface' }, { place: U.coloradoCommand, n: 6, burst: 'surface' },
    { place: U.barksdaleBomber, n: 4 }, { place: U.whitemanBomber, n: 4 }, { place: U.minotBomber, n: 4 },
    { place: U.ellsworthBomber, n: 4 }, { place: U.dyessBomber, n: 4 }, { place: U.vandenbergAir, n: 3 },
    { place: U.bealeRadar, n: 2 }, { place: N.northBayCommand, n: 4, burst: 'surface' }, { place: N.coldLakeAir, n: 3 },
    { place: N.gooseBayAir, n: 2 },
    { place: E.faslaneSsbn, n: 4, burst: 'surface' }, { place: E.ileLongueSsbn, n: 4, burst: 'surface' },
    { place: E.fylingdalesRadar, n: 2 }, { place: E.monsCommand, n: 3, burst: 'surface' },
  ],
});
const euSea = wave({
  actor: 'eurasianUnion', t0: 6100, t1: 8200, yields: [100, 100, 455], launcher: ruSlbm, spreadKm: 2,
  strikes: [
    { place: U.kingsBaySsbn, n: 10 }, { place: U.bangorSsbn, n: 10 }, { place: U.norfolkNaval, n: 8 },
    { place: U.sanDiegoNaval, n: 8 }, { place: U.capeCodRadar, n: 3 }, { place: U.travisAir, n: 5 },
    { place: U.lewisMcChordAir, n: 5 }, { place: U.elmendorfAir, n: 5 }, { place: N.halifaxNaval, n: 4 },
    { place: N.esquimaltNaval, n: 4 },
  ],
});
const euEurope = wave({
  actor: 'eurasianUnion', t0: 6200, t1: 8000, yields: [100, 300, 50, 800], launcher: ruMissile, spreadKm: 2,
  strikes: [
    { place: E.ramsteinAir, n: 6 }, { place: E.buchelAir, n: 5 }, { place: E.kleineBrogelAir, n: 5 },
    { place: E.volkelAir, n: 5 }, { place: E.lakenheathAir, n: 6 }, { place: E.saintDizierAir, n: 5 },
    { place: E.istresAir, n: 5 }, { place: E.rotaNaval, n: 5 }, { place: E.amariAir, n: 4 },
    { place: E.tapaGarrison, n: 4 }, { place: E.siauliaiAir, n: 4 }, { place: E.lielvardeAir, n: 4 },
    { place: E.laskAir, n: 5 }, { place: E.powidzAir, n: 5 }, { place: E.rzeszowAir, n: 5 },
    { place: E.redzikowoDefence, n: 4, burst: 'surface' }, { place: E.deveseluDefence, n: 4, burst: 'surface' },
    { place: E.kogalniceanuAir, n: 4 }, { place: E.grafenwoehrGarrison, n: 5 }, { place: E.gdanskNaval, n: 4 },
  ],
});
const euNorthCruise = wave({
  actor: 'eurasianUnion', t0: 5800, t1: 6400, yields: [250], launcher: ruNorthCruise, spreadKm: 3,
  strikes: [
    city(NC.bergen, 3), city(NC.oslo, 5), city(NC.tromso, 2), city(EC.glasgow, 4), city(EC.manchester, 5),
    city(EC.birmingham, 5),
  ],
});
const irEurope = wave({
  actor: 'eurasianUnion', t0: 6300, t1: 7000, yields: [50, 100], launcher: irMissile, spreadKm: 3,
  strikes: [
    { place: E.avianoAir, n: 4 }, { place: E.ghediAir, n: 4 }, { place: E.naplesNaval, n: 4 }, { place: E.soudaNaval, n: 4 },
    city(E2.athens, 6), city(E2.naples, 4), city(EC.rome, 6),
  ],
});
const cnPacific = wave({
  actor: 'eurasianUnion', t0: 6300, t1: 8400, yields: [250, 200, 300, 3000], launcher: cnMissile, spreadKm: 2,
  strikes: [
    { place: A.kadenaAir, n: 10 }, { place: A.yokosukaNaval, n: 7 }, { place: A.misawaAir, n: 5 },
    { place: A.iwakuniAir, n: 5 }, { place: A.saseboNaval, n: 5 }, { place: P.kureNaval, n: 4 },
    { place: P.chitoseAir, n: 3 }, { place: A.osanAir, n: 5 }, { place: A.pyeongtaekGarrison, n: 5 },
    { place: P.jinhaeNaval, n: 3 }, { place: P.gunsanAir, n: 3 }, { place: P.cheongjuAir, n: 3 },
    { place: U.andersenAir, n: 7 }, { place: U.guamNaval, n: 5 }, { place: U.pearlHarborNaval, n: 7 },
    { place: P.pineGap, n: 3, burst: 'surface' }, { place: P.stirlingNaval, n: 3 }, { place: P.tindalAir, n: 2 },
    { place: P.amberleyAir, n: 2 }, { place: P.subicNaval, n: 3 },
    city(AC.tokyo, 30), city(AC.osaka, 15), city(PC.yokohama, 12), city(PC.nagoya, 12), city(PC.sapporo, 6),
    city(PC.fukuoka, 8), city(PC.kobe, 6), city(PC.sydney, 12), city(PC.melbourne, 12), city(PC.brisbane, 6),
    city(PC.perth, 4), city(PC.adelaide, 4), city(PC.canberra, 4), city(PC.darwin, 3),
  ],
});
const kpSouth = wave({
  actor: 'eurasianUnion', t0: 6200, t1: 7000, yields: [50, 250, 20], launcher: kpMissile, spreadKm: 3,
  strikes: [
    city(AC.seoul, 16), city(AC.busan, 8), city(PC.incheon, 5), city(PC.daegu, 5), city(PC.daejeon, 4),
    city(PC.gwangju, 3), { place: A.osanAir, n: 2 }, { place: A.kadenaAir, n: 2 },
  ],
});
const euCitiesAmerica = wave({
  actor: 'eurasianUnion', t0: 6400, t1: 9000, yields: [800, 500, 100, 800, 455], launcher: (p, i, at) => (p.at[0] < -100 && i % 2 === 0 ? cnMissile(p, i, at) : ruMixed(p, i, at)), spreadKm: 4,
  strikes: [
    city(UC.washington, 45), city(UC.newYork, 64), city(UC.losAngeles, 57), city(UC.chicago, 45),
    city(UC.houston, 32), city(UC.philadelphia, 25), city(UC.phoenix, 22), city(UC.sanFrancisco, 38),
    city(UC.seattle, 32), city(UC.sanDiego, 22), city(UC.dallas, 25), city(UC.boston, 25),
    city(UC.atlanta, 22), city(UC.miami, 19), city(UC.detroit, 19), city(UC.denver, 19),
    city(UC.minneapolis, 14), city(UC.stLouis, 14), city(UC.portland, 15), city(UC.baltimore, 14),
    city(UC.pittsburgh, 13), city(UC.kansasCity, 13), city(UC.sacramento, 13), city(UC.norfolk, 10),
    city(UC.honolulu, 11), city(UC.anchorage, 8),
    city(CA_CITY.toronto, 22), city(CA_CITY.montreal, 15), city(CA_CITY.vancouver, 14), city(CA_CITY.ottawa, 10),
    city(CA_CITY.calgary, 8), city(CA_CITY.edmonton, 8), city(CA_CITY.winnipeg, 7), city(CA_CITY.quebec, 7),
    city(CA_CITY.halifax, 4),
  ],
});
const euCitiesEurope = wave({
  actor: 'eurasianUnion', t0: 6600, t1: 9200, yields: [800, 500, 100, 455], launcher: ruMixed, spreadKm: 4,
  strikes: [
    city(EC.london, 38), city(EC.paris, 35), city(EC.berlin, 28), city(EC.warsaw, 20),
    city(EC.brussels, 14), city(EC.hamburg, 16), city(EC.munich, 16), city(EC.frankfurt, 16),
    city(EC.milan, 14), city(EC.madrid, 17), city(EC.amsterdam, 14), city(EC.lyon, 9),
    city(EC.marseille, 9), city(EC.vilnius, 7), city(EC.riga, 7), city(EC.tallinn, 7), city(EC.gdansk, 7),
    city(NC.stockholm, 12), city(NC.helsinki, 10), city(NC.copenhagen, 9), city(NC.gothenburg, 6),
    city(E2.vienna, 9), city(E2.prague, 9), city(E2.budapest, 9), city(E2.bucharest, 9), city(E2.lisbon, 7),
    city(E2.barcelona, 9), city(E2.cologne, 9), city(E2.rotterdam, 9), city(E2.krakow, 6), city(E2.sofia, 6),
    city(E2.dublin, 6),
  ],
});
const euSecond = wave({
  actor: 'eurasianUnion', t0: 3.3 * H, t1: 3.8 * H, yields: [100, 455], launcher: ruSlbm, spreadKm: 4,
  strikes: [
    city(UC.newYork, 27), city(UC.chicago, 21), city(UC.losAngeles, 21), city(UC.washington, 21),
    city(UC.houston, 15), city(UC.seattle, 15), city(UC.sanFrancisco, 15), city(UC.boston, 12),
    city(UC.atlanta, 12), city(UC.dallas, 12), city(UC.philadelphia, 12), city(CA_CITY.toronto, 9),
    city(EC.london, 21), city(EC.paris, 21), city(EC.berlin, 15), city(EC.rome, 12), city(EC.madrid, 12),
    city(EC.hamburg, 9), city(EC.milan, 9), city(EC.warsaw, 9),
  ],
});

// ---- North Pact: the strategic exchange
const npCounterforce = wave({
  actor: 'northPact', t0: 6200, t1: 8000, yields: [300, 335, 300], launcher: npIcbm, spreadKm: 2,
  strikes: [
    field(R.kozelskIcbm, 134, 25), field(R.tatishchevoIcbm, 134, 35), field(R.dombarovskyIcbm, 101, 35), field(R.uzhurIcbm, 101, 30),
    { place: R.teykovoIcbm, n: 24, spreadKm: 12 }, { place: R.yoshkarOlaIcbm, n: 24, spreadKm: 12 },
    { place: R.novosibirskIcbm, n: 24, spreadKm: 12 }, { place: R.barnaulIcbm, n: 24, spreadKm: 12 },
    { place: R.irkutskIcbm, n: 24, spreadKm: 12 }, { place: R.nizhnyTagilIcbm, n: 24, spreadKm: 12 },
    { place: R.yuryaIcbm, n: 24, spreadKm: 12 }, { place: R.vypolzovoIcbm, n: 19, spreadKm: 10 },
    { place: R.moscowCommand, n: 29, spreadKm: 12, burst: 'surface' },
    field(C.yumenIcbm, 101, 30), field(C.hamiIcbm, 101, 30), field(C.ordosIcbm, 67, 25),
    { place: C.luoyangMissile, n: 14, spreadKm: 10, burst: 'surface' }, { place: C.beijingCommand, n: 14, spreadKm: 10, burst: 'surface' },
    { place: C.neixiangBomber, n: 6 },
  ],
});
const npSea = wave({
  actor: 'northPact', t0: 6300, t1: 8400, yields: [90, 90, 455], launcher: npSlbm, spreadKm: 2,
  strikes: [
    { place: R.gadzhiyevoSsbn, n: 17 }, { place: R.severomorskNaval, n: 13 }, { place: N.severodvinskNaval, n: 8 },
    { place: R.baltiyskNaval, n: 8 }, { place: R.sevastopolNaval, n: 8 }, { place: R.novorossiyskNaval, n: 8 },
    { place: R.engelsBomber, n: 10 }, { place: R.shaykovkaBomber, n: 10 }, { place: R.lipetskAir, n: 6 },
    { place: R.voronezhAir, n: 6 }, { place: R.millerovoAir, n: 6 }, { place: R.kurskAir, n: 6 },
    { place: R.chkalovskAir, n: 6 }, { place: R.lugaMissile, n: 6 }, { place: R.pskovGarrison, n: 6 },
    { place: R.smolenskGarrison, n: 5 }, { place: R.bryanskGarrison, n: 5 }, { place: R.belgorodGarrison, n: 5 },
    { place: C.yulinSsbn, n: 10 }, { place: C.shangraoMissile, n: 8, spreadKm: 6, burst: 'surface' },
    { place: C.yonganMissile, n: 8, spreadKm: 6, burst: 'surface' }, { place: C.ganzhouMissile, n: 8, spreadKm: 6, burst: 'surface' },
    { place: C.jinhuaMissile, n: 8, spreadKm: 6, burst: 'surface' }, { place: C.ningboNaval, n: 5 },
    { place: C.qingdaoNaval, n: 5 }, { place: C.xiamenNaval, n: 4 }, { place: C.zhoushanNaval, n: 4 },
    { place: A.yongbyonNuclear, n: 5, burst: 'surface' }, { place: A.sohaeMissile, n: 4 }, { place: A.sinpoNaval, n: 4 },
    { place: IR_SITE.natanzNuclear, n: 4, burst: 'surface' }, { place: IR_SITE.fordowNuclear, n: 4, burst: 'surface' },
    { place: IR_SITE.isfahanNuclear, n: 4 }, { place: IR_SITE.kermanshahMissile, n: 5, spreadKm: 6 },
    { place: IR_SITE.khorramabadMissile, n: 5, spreadKm: 6 }, { place: IR_SITE.tabrizMissile, n: 4 },
    { place: IR_SITE.bandarAbbasNaval, n: 4 },
  ],
});
const npFarEast = [
  ...wave({
    actor: 'northPact', t0: 5600, t1: 6000, yields: [150], launcher: npPacificCruise, spreadKm: 2,
    strikes: [{ place: R.vilyuchinskSsbn, n: 10 }],
  }),
  ...wave({
    actor: 'northPact', t0: 6400, t1: 7000, yields: [90, 455], launcher: npSlbm, spreadKm: 2,
    strikes: [{ place: R.vladivostokNaval, n: 6 }, { place: R.ukrainkaBomber, n: 6 }, city(RC.vladivostok, 6), city(RC.khabarovsk, 6)],
  }),
];
const npBelarus = wave({
  actor: 'northPact', t0: 5900, t1: 6500, yields: [50, 170], launcher: npAir, spreadKm: 2,
  strikes: [
    { place: R.lidaAir, n: 4 }, { place: R.baranovichiAir, n: 4 }, { place: R.grodnoArmour, n: 4 },
    { place: R.kaliningradMissile, n: 5 }, { place: R.kaliningradArmour, n: 4 }, { place: R.gusevGarrison, n: 3 },
  ],
});
const npCitiesRussia = wave({
  actor: 'northPact', t0: 6600, t1: 9000, yields: [90, 455, 90, 300], launcher: npMixed, spreadKm: 4,
  strikes: [
    city(RC.moscow, 117), city(RC.stPetersburg, 60), city(RC.novosibirsk, 25), city(RC.yekaterinburg, 25),
    city(RC.kazan, 20), city(RC.nizhnyNovgorod, 20), city(RC.chelyabinsk, 20), city(RC.samara, 20),
    city(RC.omsk, 18), city(RC.rostov, 20), city(RC.ufa, 18), city(RC.krasnoyarsk, 18),
    city(RC.perm, 18), city(RC.voronezh, 18), city(RC.volgograd, 18), city(RC.saratov, 16),
    city(RC.murmansk, 10), city(RC.kaliningrad, 14), city(RC.irkutsk, 15), city(RC.tula, 15),
    city(RC.yaroslavl, 15), city(RC.minsk, 16), city(NC.arkhangelsk, 8), city(NC.severodvinsk, 5),
    city(NC.norilsk, 5), city(NC.vorkuta, 3),
  ],
});
const npCitiesAsia = wave({
  actor: 'northPact', t0: 6800, t1: 9400, yields: [300, 455, 90], launcher: npMixed, spreadKm: 4,
  strikes: [
    city(CC.beijing, 54), city(CC.shanghai, 50), city(CC.guangzhou, 32), city(CC.shenzhen, 26),
    city(CC.tianjin, 22), city(CC.chongqing, 19), city(CC.chengdu, 19), city(CC.wuhan, 19),
    city(CC.nanjing, 17), city(CC.hangzhou, 17), city(CC.xian, 17), city(CC.shenyang, 17),
    city(CC.qingdao, 11), city(CC.fuzhou, 11), city(CC.xiamen, 11), city(CC.harbin, 11),
    city(CC.dalian, 11), city(CC.ningbo, 10), city(CC.zhengzhou, 12), city(CC.kunming, 11),
    city(AC.pyongyang, 18), city(AC.hamhung, 5),
    city(IR_CITY.tehran, 25), city(IR_CITY.isfahan, 10), city(IR_CITY.tabriz, 7), city(IR_CITY.shiraz, 7),
    city(IR_CITY.mashhad, 7), city(MIDEAST_CITY.karaj, 5), city(MIDEAST_CITY.ahvaz, 5),
    city(CA.astana, 11), city(CA.almaty, 11), city(CA.karaganda, 5), city(CA.tashkent, 11),
    city(CA.bishkek, 5), city(CA.dushanbe, 5), city(CA.ashgabat, 5),
  ],
});
const npSecond = wave({
  actor: 'northPact', t0: 3.4 * H, t1: 3.9 * H, yields: [90, 455], launcher: npSlbm, spreadKm: 4,
  strikes: [
    city(RC.moscow, 53), city(RC.stPetersburg, 26), city(RC.novosibirsk, 13), city(RC.yekaterinburg, 13),
    city(RC.kazan, 13), city(RC.nizhnyNovgorod, 13), city(RC.chelyabinsk, 13), city(RC.samara, 13),
    city(RC.rostov, 13), city(RC.volgograd, 13), city(CC.beijing, 26), city(CC.shanghai, 26),
    city(CC.guangzhou, 16), city(CC.shenzhen, 13), city(CC.tianjin, 13), city(CC.wuhan, 13), city(CC.chengdu, 13),
    city(CC.chongqing, 13),
  ],
});

/** Arctic camera: Mercator cannot show the pole itself, so the view sits over the Barents and Kara Seas. */
const ARCTIC: LngLat = [30, 76];

// ------------------------------------------------------------------------------------------------ scenario

export const northPact2040: Scenario = {
  id: 'north-pact-2040',
  type: 'fictional',
  year: 2040,
  title: L('North Pact vs Eurasian Union', 'Nordpakt gegen Eurasische Union', 'Északi Paktum kontra Eurázsiai Unió'),
  summary: L(
    'Fictional future. Two invented blocs fight under the Arctic ice, then exchange more than 5,000 warheads around the world within five hours.',
    'Fiktive Zukunft. Zwei erfundene Blöcke kämpfen unter dem arktischen Eis und setzen dann binnen fünf Stunden weltweit mehr als 5000 Sprengköpfe gegeneinander ein.',
    'Kitalált jövő. Két kitalált tömb a sarkvidéki jég alatt kezd harcba, majd öt órán belül több mint 5000 robbanófejet vet be egymás ellen szerte a világon.',
  ),
  startUtc: '2040-11-17T01:00:00Z',
  durationSec: 5 * H,
  seed: 2040,
  actors: [
    {
      id: 'northPact',
      name: L('North Pact', 'Nordpakt', 'Északi Paktum'),
      color: [110, 170, 255],
      countries: [
        'USA', 'CAN', 'GBR', 'FRA', 'DEU', 'POL', 'NOR', 'SWE', 'FIN', 'ITA', 'ESP', 'JPN', 'KOR', 'AUS',
        // the rest of the European Union
        'AUT', 'BEL', 'BGR', 'HRV', 'CYP', 'CZE', 'DNK', 'EST', 'GRC', 'HUN', 'IRL', 'LVA', 'LTU', 'LUX', 'MLT', 'NLD', 'PRT', 'ROU', 'SVK', 'SVN',
      ],
      warheads: ARSENAL_2040.northPact,
    },
    {
      id: 'eurasianUnion',
      name: L('Eurasian Union', 'Eurasische Union', 'Eurázsiai Unió'),
      color: [235, 84, 60],
      countries: ['RUS', 'CHN', 'BLR', 'KAZ', 'IRN', 'PRK', 'UZB', 'TKM', 'KGZ', 'TJK'],
      warheads: ARSENAL_2040.eurasianUnion,
    },
  ],
  events: [
    // ---- a fictional future; the Arctic
    { kind: 'camera', t: 0, center: [40, 55], zoom: 1.7, durationSec: 0 },
    {
      kind: 'caption', t: 5, durationSec: 600,
      text: L(
        'A fictional future. In 2040, two blocs that do not exist today face each other: the North Pact, from North America and Europe to Japan, South Korea and Australia, and the Eurasian Union of Russia, China, Iran, North Korea and their neighbours.',
        'Eine fiktive Zukunft. Im Jahr 2040 stehen sich zwei Blöcke gegenüber, die es heute nicht gibt: der Nordpakt, von Nordamerika und Europa bis Japan, Südkorea und Australien, und die Eurasische Union aus Russland, China, Iran, Nordkorea und ihren Nachbarn.',
        'Kitalált jövő. 2040-ben két, ma nem létező tömb áll szemben egymással: az Északi Paktum, amely Észak-Amerikától és Európától Japánig, Dél-Koreáig és Ausztráliáig terjed, valamint az Eurázsiai Unió, amelyet Oroszország, Kína, Irán, Észak-Korea és szomszédaik alkotnak.',
      ),
    },
    { kind: 'defcon', t: 10, level: 3 },
    { kind: 'camera', t: 600, center: ARCTIC, zoom: 2.6, durationSec: 6 },
    {
      kind: 'caption', t: 620, durationSec: 900,
      text: L(
        'For most of the year, the Arctic Ocean is now free of ice. New sea lanes and seabed claims have made it the most contested frontier between the blocs, and the patrol area of both sides’ missile submarines.',
        'Den größten Teil des Jahres ist das Nordpolarmeer inzwischen eisfrei. Neue Seewege und Ansprüche auf den Meeresboden haben es zur umstrittensten Grenze zwischen den Blöcken gemacht – und zum Patrouillengebiet der Raketen-U-Boote beider Seiten.',
        'A Jeges-tenger az év nagy részében már jégmentes. Az új hajózási útvonalak és a tengerfenékre bejelentett igények a két tömb legvitatottabb határvidékévé tették, és mindkét fél rakétahordozó tengeralattjáróinak járőrterületévé.',
      ),
    },
    {
      kind: 'log', t: 900, severity: 'warn',
      text: L(
        'A North Pact attack submarine stops reporting under the ice north of Svalbard.',
        'Ein Jagd-U-Boot des Nordpakts meldet sich unter dem Eis nördlich von Spitzbergen nicht mehr.',
        'Az Északi Paktum egyik vadász-tengeralattjárója elhallgat a jég alatt, a Spitzbergáktól északra.',
      ),
    },
    {
      kind: 'caption', t: 1560, durationSec: 820,
      text: L(
        'Under the ice, submarines hunt each other almost blind. Any contact may be a missile submarine preparing to fire, and commanders have been authorised to use nuclear depth charges.',
        'Unter dem Eis jagen sich die U-Boote fast blind. Jeder Kontakt könnte ein Raketen-U-Boot sein, das sich zum Abschuss bereit macht, und die Kommandanten dürfen nukleare Wasserbomben einsetzen.',
        'A jég alatt a tengeralattjárók szinte vakon vadásznak egymásra. Bármelyik észlelés lehet egy indításra készülő rakétahordozó, és a parancsnokok felhatalmazást kaptak nukleáris mélységi bombák bevetésére.',
      ),
    },
    { kind: 'defcon', t: 1800, level: 2 },
    { kind: 'camera', t: 2380, center: [25, 80], zoom: 4.0, durationSec: 4 },
    {
      kind: 'log', t: 2400, severity: 'critical',
      text: L(
        'Eurasian Union anti-submarine forces use nuclear depth charges north of Svalbard.',
        'Die U-Boot-Abwehr der Eurasischen Union setzt nördlich von Spitzbergen nukleare Wasserbomben ein.',
        'Az Eurázsiai Unió tengeralattjáró-elhárító erői nukleáris mélységi bombákat vetnek be a Spitzbergáktól északra.',
      ),
    },
    {
      kind: 'caption', t: 2400, durationSec: 1180,
      text: L(
        'The first nuclear weapons of this war explode beneath the Arctic ice, far from any city. Each side reads the other’s response as preparation for a wider attack.',
        'Die ersten Atomwaffen dieses Krieges explodieren unter dem arktischen Eis, fern jeder Stadt. Jede Seite deutet die Antwort der anderen als Vorbereitung eines größeren Angriffs.',
        'A háború első atomfegyverei a sarkvidéki jég alatt robbannak, minden várostól távol. Mindkét fél úgy értelmezi a másik válaszát, mint egy nagyobb támadás előkészítését.',
      ),
    },
    ...euDepthCharges,
    {
      kind: 'log', t: 2700, severity: 'critical',
      text: L(
        'North Pact forces answer with nuclear depth charges against Eurasian submarines north of Franz Josef Land and in the Barents Sea.',
        'Der Nordpakt antwortet mit nuklearen Wasserbomben gegen eurasische U-Boote nördlich von Franz-Josef-Land und in der Barentssee.',
        'Az Északi Paktum nukleáris mélységi bombákkal válaszol az eurázsiai tengeralattjárók ellen a Ferenc József-földtől északra és a Barents-tengeren.',
      ),
    },
    ...npDepthCharges,
    { kind: 'camera', t: 2980, center: [0, 72], zoom: 2.2, durationSec: 5 },
    {
      kind: 'log', t: 3000, severity: 'critical',
      text: L(
        'Missiles fired from under the ice strike Arctic air bases, radars and missile defence sites of both blocs.',
        'Unter dem Eis abgefeuerte Raketen treffen arktische Luftwaffenstützpunkte, Radaranlagen und Raketenabwehrstellungen beider Blöcke.',
        'A jég alól indított rakéták mindkét tömb sarkvidéki légibázisait, radarjait és rakétavédelmi létesítményeit sújtják.',
      ),
    },
    ...npArctic,
    ...euArctic,
    ...lateDepthCharges,
    {
      kind: 'caption', t: 3600, durationSec: 1500,
      text: L(
        'Within an hour, the Arctic air bases, radars and missile defence sites of both blocs have been struck. Without them, neither side is sure what it can see coming.',
        'Binnen einer Stunde sind die arktischen Luftwaffenstützpunkte, Radaranlagen und Raketenabwehrstellungen beider Blöcke getroffen. Ohne sie ist sich keine Seite sicher, was auf sie zukommt.',
        'Egy órán belül mindkét tömb sarkvidéki légibázisait, radarjait és rakétavédelmi létesítményeit találat éri. Ezek nélkül egyik fél sem lehet biztos abban, mit lát közeledni.',
      ),
    },
    { kind: 'defcon', t: 5400, level: 1 },
    {
      kind: 'log', t: 5500, severity: 'critical',
      text: L(
        'Bombers of both blocs are airborne with cruise missiles. North Pact aircraft head for Belarus and Kaliningrad.',
        'Bomber beider Blöcke sind mit Marschflugkörpern in der Luft. Flugzeuge des Nordpakts fliegen in Richtung Belarus und Kaliningrad.',
        'Mindkét tömb bombázói manőverező robotrepülőgépekkel a levegőben vannak. Az Északi Paktum repülőgépei Belarusz és Kalinyingrád felé tartanak.',
      ),
    },
    ...npFarEast,
    ...euNorthCruise,
    ...npBelarus,
    {
      kind: 'log', t: 5800, severity: 'critical',
      text: L(
        'Eurasian early warning, partly blinded, reports a mass launch from the North Atlantic. The Eurasian Union orders its strategic forces to launch.',
        'Die teilweise geblendete eurasische Frühwarnung meldet einen Massenstart aus dem Nordatlantik. Die Eurasische Union befiehlt ihren strategischen Streitkräften den Start.',
        'A részben megvakított eurázsiai korai előrejelzés tömeges indítást jelez az Atlanti-óceán északi részéről. Az Eurázsiai Unió indítási parancsot ad hadászati erőinek.',
      ),
    },
    { kind: 'camera', t: 5980, center: [10, 50], zoom: 1.6, durationSec: 5 },
    {
      kind: 'caption', t: 6000, durationSec: 1400,
      text: L(
        'Launch on warning: the Eurasian Union fires at North America, Europe and the Pacific allies of the North Pact. The North Pact launches minutes later.',
        'Start auf Warnung: Die Eurasische Union feuert auf Nordamerika, Europa und die pazifischen Verbündeten des Nordpakts. Der Nordpakt startet Minuten später.',
        'Indítás riasztásra: az Eurázsiai Unió Észak-Amerikára, Európára és az Északi Paktum csendes-óceáni szövetségeseire lő. Az Északi Paktum percekkel később indít.',
      ),
    },
    ...euCounterforce,
    ...euSea,
    ...euEurope,
    ...irEurope,
    ...kpSouth,
    ...cnPacific,
    ...euCitiesAmerica,
    ...euCitiesEurope,
    ...npCounterforce,
    ...npSea,
    ...npCitiesRussia,
    ...npCitiesAsia,
    { kind: 'camera', t: 7380, center: [-98, 42], zoom: 3.0, durationSec: 5 },
    {
      kind: 'caption', t: 7400, durationSec: 1300,
      text: L(
        'Silo fields in the American interior, in Russia and in China are hit by hundreds of surface bursts. Their fallout will drift downwind over farmland and towns for days.',
        'Die Silofelder im Inneren der USA, in Russland und in China werden von Hunderten Bodendetonationen getroffen. Ihr Fallout wird tagelang mit dem Wind über Ackerland und Städte ziehen.',
        'Az amerikai belső területek, valamint Oroszország és Kína silómezőit több száz földfelszíni robbanás éri. A radioaktív csapadék napokig sodródik a széllel szántóföldek és városok fölé.',
      ),
    },
    { kind: 'camera', t: 8680, center: [20, 52], zoom: 3.2, durationSec: 5 },
    {
      kind: 'caption', t: 8700, durationSec: 1200,
      text: L(
        'Europe, caught between the two blocs, is struck from Lisbon to Helsinki.',
        'Europa, zwischen den beiden Blöcken gefangen, wird von Lissabon bis Helsinki getroffen.',
        'A két tömb közé szorult Európát Lisszabontól Helsinkiig találatok érik.',
      ),
    },
    { kind: 'camera', t: 9880, center: [125, 25], zoom: 2.4, durationSec: 5 },
    {
      kind: 'caption', t: 9900, durationSec: 1800,
      text: L(
        'In East Asia, Tokyo, Seoul, Beijing and Shanghai have been struck within the same hour. In Australia, far from the Arctic where the war began, the largest cities are struck as well.',
        'In Ostasien sind Tokio, Seoul, Peking und Shanghai binnen derselben Stunde getroffen worden. In Australien, weit entfernt von der Arktis, wo der Krieg begann, werden auch die größten Städte getroffen.',
        'Kelet-Ázsiában Tokiót, Szöult, Pekinget és Sanghajt ugyanazon az órán belül találat érte. Ausztráliában, messze a sarkvidéktől, ahol a háború kezdődött, a legnagyobb városokat is találat éri.',
      ),
    },
    ...euSecond,
    ...npSecond,
    { kind: 'camera', t: 11980, center: [20, 45], zoom: 1.6, durationSec: 6 },
    {
      kind: 'caption', t: 12000, durationSec: 2400,
      text: L(
        'Submarines that survived the first hours fire their remaining missiles at cities that are already burning.',
        'U-Boote, die die ersten Stunden überstanden haben, feuern ihre restlichen Raketen auf Städte, die bereits brennen.',
        'Az első órákat túlélt tengeralattjárók maradék rakétáikat a már lángoló városokra lövik ki.',
      ),
    },
    {
      kind: 'log', t: 15000, severity: 'info',
      text: L('No further launches detected.', 'Keine weiteren Starts registriert.', 'További indítást nem észleltek.'),
    },
    {
      kind: 'caption', t: 15000, durationSec: 1500,
      text: L(
        'Five hours after the first depth charge under the ice, both blocs have used most of their weapons. Many of the largest cities of the Northern Hemisphere have been struck.',
        'Fünf Stunden nach der ersten Wasserbombe unter dem Eis haben beide Blöcke den Großteil ihrer Waffen eingesetzt. Viele der größten Städte der Nordhalbkugel sind getroffen.',
        'Öt órával az első, jég alatti mélységi bomba után mindkét tömb bevetette fegyvereinek nagy részét. Az északi félteke legnagyobb városai közül sokat találat ért.',
      ),
    },
    {
      kind: 'caption', t: 16500, durationSec: 1500,
      text: L(
        'This scenario is fictional. Studies of exchanges of this size (Robock, Toon and colleagues) project a nuclear winter: years of cold, failed harvests and famine far beyond the warring blocs.',
        'Dieses Szenario ist fiktiv. Studien zu einem Schlagabtausch dieser Größe (Robock, Toon und Kollegen) erwarten einen nuklearen Winter: Jahre der Kälte, Missernten und Hungersnöte weit über die kriegführenden Blöcke hinaus.',
        'Ez a forgatókönyv kitalált. Az ilyen méretű csapásváltásokról szóló tanulmányok (Robock, Toon és munkatársaik) nukleáris telet vetítenek előre: évekig tartó hideget, elmaradó termést és éhínséget, messze a háborúzó tömbökön túl.',
      ),
    },
  ],
};
