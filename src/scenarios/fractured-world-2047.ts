// Fractured world, 2047. FICTIONAL: the six blocs do not exist, and the arsenals are invented, including those of
// six states that have no nuclear weapons today (Iran, Saudi Arabia, Türkiye, Brazil, Japan, South Korea). The
// theme is a concern raised in public analyses of proliferation: with more nuclear-armed states, it gets harder to
// tell who fired a weapon, and decisions are taken on guesses. Targets are real cities and generically described
// military sites at approximate public locations; this is not a model of any state's war plans.
import type { LngLat } from '../sim/geo';
import type { Scenario } from '../sim/types';
import { H, L, ballistic, city, field, wave, type Launcher } from './build';
import {
  ASIA_CITY, ASIA_SITE, CA_CITY, CENTRAL_ASIA_CITY, CN_CITY, CN_SITE, EU_CITY, EU_CITY_2, EU_SITE, IR_CITY, IR_SITE, LAUNCH,
  MIDEAST_CITY, MIDEAST_SITE, NORTH_CITY, NORTH_SITE, PACIFIC_CITY, PACIFIC_SITE, PATROL, RU_CITY, RU_SITE, SOUTH_SITE, US_CITY,
  US_SITE, type Place,
} from './places';

/** Fictional bloc arsenals (warheads available), 2047. Not FAS figures: invented for this scenario. */
const ARSENAL_2047 = { atlantic: 2600, eurasian: 2800, eastern: 1500, pacific: 450, gulf: 260, southern: 90 } as const;

// ------------------------------------------------------------------------------------------------ places at sea

const SEA_OF_JAPAN: Place = {
  name: L('Sea of Japan, west of Hokkaido', 'Japanisches Meer westlich von Hokkaidō', 'Japán-tenger, Hokkaidótól nyugatra'),
  at: [136.0, 42.6],
};
const CARRIER_SOUTH_ATLANTIC: Place = {
  name: L('Atlantic Alliance carrier group off Brazil', 'Flugzeugträgerverband der Atlantischen Allianz vor Brasilien', 'Az Atlanti Szövetség repülőgép-hordozó köteléke Brazília partjainál'),
  at: [-38.5, -27.0],
};

// ------------------------------------------------------------------------------------------------ launchers

const US_ICBM_FROM: LngLat[] = [LAUNCH.usMontana, LAUNCH.usNorthDakota, LAUNCH.usWyoming];
const atIcbm: Launcher = (_p, i, at) => ballistic(US_ICBM_FROM[i % US_ICBM_FROM.length]!, at);
const AT_EURO_SLBM: LngLat[] = [PATROL.usNorwegianSea, PATROL.usAtlantic, PATROL.ukNorthAtlantic, PATROL.frBayOfBiscay];
const AT_ARABIAN_SEA: LngLat = [63.0, 17.0];
const AT_SOUTH_ATLANTIC: LngLat = [-24.0, -20.0];
/** Pooled Atlantic Alliance submarines: the patrol area nearest the target region. */
const atSlbm: Launcher = (p, i) => {
  const [lng, lat] = p.at;
  if (lat < 0) return { carrier: 'slbm', from: AT_SOUTH_ATLANTIC };
  if (lng > 100 && lat < 45) return { carrier: 'slbm', from: PATROL.usPhilippineSea };
  if (lng > 90) return { carrier: 'slbm', from: PATROL.usPacific };
  if (lat < 45) return { carrier: 'slbm', from: AT_ARABIAN_SEA };
  return { carrier: 'slbm', from: AT_EURO_SLBM[i % AT_EURO_SLBM.length]! };
};
const atMixed: Launcher = (p, i, at) => (i % 3 === 0 ? atIcbm(p, i, at) : atSlbm(p, i, at));

const RU_ICBM_FROM: LngLat[] = [
  LAUNCH.ruKozelsk, LAUNCH.ruTatishchevo, LAUNCH.ruDombarovsky, LAUNCH.ruUzhur,
  LAUNCH.ruTeykovo, LAUNCH.ruYoshkarOla, LAUNCH.ruNovosibirsk, LAUNCH.ruIrkutsk,
];
const RU_EURO_FROM: LngLat[] = [LAUNCH.ruKozelsk, LAUNCH.ruTatishchevo, LAUNCH.ruTeykovo, LAUNCH.ruYoshkarOla, LAUNCH.ruBelarus, LAUNCH.ruKaliningrad];
/** Russian land-based missiles, classed by the range they fly. */
const ruMissile: Launcher = (p, i, at) => {
  const froms = p.at[0] > -30 && p.at[0] < 60 ? RU_EURO_FROM : RU_ICBM_FROM;
  return ballistic(froms[i % froms.length]!, at);
};
const ruSlbm: Launcher = (p) => ({
  carrier: 'slbm',
  from: p.at[0] < -60 && p.at[0] > -100 ? PATROL.ruNorthAtlantic : p.at[0] <= -100 ? PATROL.ruOkhotsk : PATROL.ruBarentsSea,
});
const ruMixed: Launcher = (p, i, at) => (i % 3 === 2 ? ruSlbm(p, i, at) : ruMissile(p, i, at));
/** Iranian forces of the Eurasian Compact (fictional warheads), from western and central Iran. */
const IR_FROM: LngLat[] = [IR_SITE.kermanshahMissile.at, IR_SITE.khorramabadMissile.at, IR_SITE.tabrizMissile.at, [53.7, 32.4]];
const irMissile: Launcher = (_p, i, at) => ballistic(IR_FROM[i % IR_FROM.length]!, at);
/** A cruise missile from a submarine off the Iranian coast: low, short and seen by no one. */
const irCruise: Launcher = () => ({ carrier: 'cruise', from: [51.3, 27.6] });
/** A Eurasian submarine in the South Atlantic. */
const ruSouthAtlantic: Launcher = () => ({ carrier: 'slbm', from: [-30.0, -31.0] });

/** Saudi missiles from Al-Watah and Turkish missiles from Sivas (both fictional), classed by range. */
const gulfMissile: Launcher = (p, i, at) => {
  const north = p.at[1] > 34;
  return ballistic(north || i % 3 === 1 ? MIDEAST_SITE.sivasMissile.at : MIDEAST_SITE.watahMissile.at, at);
};
/** Saudi and Turkish strike aircraft. */
const gulfAir: Launcher = (p) => ({ carrier: 'fighter', from: p.at[1] > 34 ? MIDEAST_SITE.konyaAir.at : MIDEAST_SITE.kharjAir.at });

const CN_ICBM_FROM: LngLat[] = [LAUNCH.cnYumen, LAUNCH.cnHami, LAUNCH.cnOrdos, LAUNCH.cnLuoyang];
const CN_REGIONAL_FROM: LngLat[] = [LAUNCH.cnShangrao, LAUNCH.cnYongan, LAUNCH.cnGanzhou];
/** Chinese regional missiles for East Asia and Australia; silo fields or a submarine for North America. */
const cnMissile: Launcher = (p, i, at) => {
  if (p.at[0] > 100 && p.at[0] < 160) return ballistic(CN_REGIONAL_FROM[i % CN_REGIONAL_FROM.length]!, at);
  if (i % 3 === 2) return { carrier: 'slbm', from: PATROL.cnWesternPacific };
  return ballistic(CN_ICBM_FROM[i % CN_ICBM_FROM.length]!, at);
};
const kpMissile: Launcher = (_p, i, at) => ballistic(i % 2 === 0 ? LAUNCH.kpPyongyang : LAUNCH.kpNorth, at);
/** North Korea first for the Korean peninsula and Japan, China for the rest. */
const easternMissile: Launcher = (p, i, at) => (p.at[0] > 124 && p.at[0] < 146 && p.at[1] > 30 && i % 2 === 0 ? kpMissile(p, i, at) : cnMissile(p, i, at));

/** Japanese missile submarines (fictional) in the Sea of Japan; South Korean missiles (fictional) from the interior. */
const JP_SEA: LngLat = [134.5, 39.0];
const KR_FROM: LngLat = [127.95, 37.34];
const pacificStrike: Launcher = (_p, i, at) => (i % 2 === 0 ? { carrier: 'slbm', from: JP_SEA } : ballistic(KR_FROM, at));

/** Brazilian missile submarines (fictional) in the South Atlantic. */
const brSlbm: Launcher = () => ({ carrier: 'slbm', from: [-36.0, -33.0] });

// ------------------------------------------------------------------------------------------------ waves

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
const M = MIDEAST_SITE;
const MC = MIDEAST_CITY;
const S = SOUTH_SITE;
const N = NORTH_SITE;

// ---- 1. The Gulf
const rasTanura = wave({
  actor: 'eurasian', t0: 1800, t1: 1800, yields: [15], launcher: irCruise, spreadKm: 0,
  strikes: [{ place: M.rasTanura, n: 1 }],
});
const gulfOnIran = wave({
  actor: 'gulf', t0: 1.0 * H, t1: 1.3 * H, yields: [50, 100, 20], launcher: gulfMissile, spreadKm: 2,
  strikes: [
    { place: IR_SITE.natanzNuclear, n: 2, burst: 'surface' }, { place: IR_SITE.fordowNuclear, n: 2, burst: 'surface' },
    { place: IR_SITE.isfahanNuclear, n: 2 }, { place: IR_SITE.kermanshahMissile, n: 2, spreadKm: 5 },
    { place: IR_SITE.khorramabadMissile, n: 2, spreadKm: 5 }, { place: IR_SITE.tabrizMissile, n: 2 },
    { place: IR_SITE.bandarAbbasNaval, n: 2 }, city(IR_CITY.tehran, 4), city(IR_CITY.isfahan, 2),
    city(MC.ahvaz, 1), city(IR_CITY.shiraz, 1),
  ],
});
const gulfAirOnIran = wave({
  actor: 'gulf', t0: 1.1 * H, t1: 1.3 * H, yields: [20], launcher: gulfAir, spreadKm: 2,
  strikes: [{ place: IR_SITE.arakNuclear, n: 1 }, city(IR_CITY.tabriz, 1), city(IR_CITY.mashhad, 1)],
});
const iranOnGulf = wave({
  actor: 'eurasian', t0: 1.35 * H, t1: 1.7 * H, yields: [20, 50, 100], launcher: irMissile, spreadKm: 2.5,
  strikes: [
    city(MC.riyadh, 4), city(MC.jeddah, 2), city(MC.dammam, 2), { place: M.jubailNaval, n: 2 }, { place: M.kharjAir, n: 2 },
    { place: M.watahMissile, n: 3, burst: 'surface', spreadKm: 6 }, { place: M.khamisAir, n: 1 }, { place: M.dhafraAir, n: 2 },
    city(MC.dubai, 2), city(MC.abuDhabi, 1), city(MC.doha, 1), city(MC.kuwait, 1),
    city(MC.ankara, 3), city(MC.istanbul, 3), city(MC.izmir, 1), { place: E.incirlikAir, n: 2 }, { place: M.konyaAir, n: 2 },
    { place: M.sivasMissile, n: 3, burst: 'surface', spreadKm: 6 }, { place: M.eskisehirAir, n: 1 }, { place: M.golcukNaval, n: 1 },
    city(MC.baku, 1),
  ],
});
const gulfSecond = wave({
  actor: 'gulf', t0: 1.8 * H, t1: 2.0 * H, yields: [50, 100], launcher: gulfMissile, spreadKm: 3,
  strikes: [
    city(IR_CITY.tehran, 4), city(MC.karaj, 2), city(IR_CITY.tabriz, 2), city(IR_CITY.mashhad, 2),
    city(IR_CITY.shiraz, 2), city(IR_CITY.isfahan, 2),
  ],
});

// ---- 2. East Asia
const warningShot = wave({
  actor: 'eastern', t0: 2.3 * H, t1: 2.3 * H, yields: [20], launcher: kpMissile, spreadKm: 0,
  strikes: [{ place: SEA_OF_JAPAN, n: 1 }],
});
const pacificFirst = wave({
  actor: 'pacific', t0: 2.6 * H, t1: 2.9 * H, yields: [100, 50, 150], launcher: pacificStrike, spreadKm: 2,
  strikes: [
    city(AC.pyongyang, 6), city(AC.hamhung, 2), { place: A.yongbyonNuclear, n: 3, burst: 'surface' },
    { place: A.sohaeMissile, n: 2 }, { place: A.sinpoNaval, n: 2 },
    { place: C.qingdaoNaval, n: 2 }, { place: C.ningboNaval, n: 2 }, { place: C.luqiaoAir, n: 2 },
    { place: C.jinhuaMissile, n: 3, spreadKm: 6, burst: 'surface' }, { place: C.shangraoMissile, n: 3, spreadKm: 6, burst: 'surface' },
  ],
});
const easternOnPacific = wave({
  actor: 'eastern', t0: 2.95 * H, t1: 3.5 * H, yields: [250, 50, 300, 20], launcher: easternMissile, spreadKm: 3,
  strikes: [
    city(AC.tokyo, 8), city(AC.osaka, 4), city(PC.yokohama, 3), city(PC.nagoya, 3), city(PC.fukuoka, 2),
    city(PC.sapporo, 2), city(PC.kobe, 2), city(AC.seoul, 8), city(AC.busan, 4), city(PC.incheon, 2), city(PC.daegu, 2),
    city(PC.daejeon, 2), city(PC.gwangju, 1),
    { place: P.kureNaval, n: 2 }, { place: A.yokosukaNaval, n: 2 }, { place: P.jinhaeNaval, n: 2 }, { place: P.chitoseAir, n: 1 },
    { place: A.misawaAir, n: 2 }, { place: P.cheongjuAir, n: 1 },
    city(PC.sydney, 3), city(PC.melbourne, 3), city(PC.brisbane, 2), city(PC.canberra, 1), city(PC.darwin, 1),
    { place: P.pineGap, n: 2, burst: 'surface' }, { place: P.stirlingNaval, n: 2 }, { place: P.tindalAir, n: 1 },
    city(PC.manila, 2), { place: P.subicNaval, n: 2 },
  ],
});
const pacificSecond = wave({
  actor: 'pacific', t0: 3.4 * H, t1: 3.7 * H, yields: [100, 150], launcher: () => ({ carrier: 'slbm', from: [142.0, 30.0] }), spreadKm: 3,
  strikes: [
    city(CC.shanghai, 4), city(CC.beijing, 3), city(CC.tianjin, 2), city(CC.dalian, 2), city(CC.qingdao, 2),
    city(CC.shenyang, 2), city(CC.hangzhou, 2),
  ],
});

// ---- 3. The South Atlantic
const itaguai = wave({
  actor: 'eurasian', t0: 4.2 * H, t1: 4.2 * H, yields: [100], launcher: ruSouthAtlantic, spreadKm: 0,
  strikes: [{ place: S.itaguaiNaval, n: 1 }],
});
const southernStrike = wave({
  actor: 'southern', t0: 4.7 * H, t1: 4.9 * H, yields: [40, 100], launcher: brSlbm, spreadKm: 1.5,
  strikes: [{ place: S.mountPleasantAir, n: 2 }, { place: S.ascensionAir, n: 1 }, { place: CARRIER_SOUTH_ATLANTIC, n: 2 }],
});
const atlanticOnSouth = wave({
  actor: 'atlantic', t0: 5.1 * H, t1: 5.25 * H, yields: [90], launcher: atSlbm, spreadKm: 1.5,
  strikes: [
    { place: S.anapolisAir, n: 2 }, { place: S.aramarNuclear, n: 1, burst: 'surface' }, { place: S.rioGallegosAir, n: 1 },
    { place: S.itaguaiNaval, n: 1 },
  ],
});

// ---- 4. The cascade: Eurasian Compact and Atlantic Alliance, then the Eastern League
const euCounterforce = wave({
  actor: 'eurasian', t0: 6.0 * H, t1: 6.4 * H, yields: [800, 500, 150, 800], launcher: ruMissile, spreadKm: 2,
  strikes: [
    field(U.malmstromIcbm, 110, 70), field(U.minotIcbm, 110, 60), field(U.warrenIcbm, 110, 75),
    { place: U.omahaCommand, n: 4, burst: 'surface' }, { place: U.coloradoCommand, n: 4, burst: 'surface' },
    { place: U.barksdaleBomber, n: 3 }, { place: U.whitemanBomber, n: 3 }, { place: U.minotBomber, n: 3 },
    { place: U.ellsworthBomber, n: 3 }, { place: U.dyessBomber, n: 3 }, { place: N.northBayCommand, n: 3, burst: 'surface' },
    { place: E.faslaneSsbn, n: 4, burst: 'surface' }, { place: E.ileLongueSsbn, n: 4, burst: 'surface' },
    { place: E.fylingdalesRadar, n: 2 }, { place: E.monsCommand, n: 3, burst: 'surface' },
    { place: E.ramsteinAir, n: 4 }, { place: E.lakenheathAir, n: 4 }, { place: E.buchelAir, n: 3 },
    { place: E.laskAir, n: 3 }, { place: E.powidzAir, n: 3 }, { place: E.redzikowoDefence, n: 3, burst: 'surface' },
    { place: E.deveseluDefence, n: 3, burst: 'surface' }, { place: E.amariAir, n: 2 }, { place: E.siauliaiAir, n: 2 },
    { place: N.andoyaAir, n: 2 }, { place: N.evenesAir, n: 2 },
  ],
});
const euSea = wave({
  actor: 'eurasian', t0: 6.05 * H, t1: 6.5 * H, yields: [100, 455], launcher: ruSlbm, spreadKm: 2,
  strikes: [
    { place: U.kingsBaySsbn, n: 6 }, { place: U.bangorSsbn, n: 6 }, { place: U.norfolkNaval, n: 5 },
    { place: U.sanDiegoNaval, n: 4 }, { place: U.capeCodRadar, n: 2 }, { place: U.pituffikRadar, n: 2 },
    { place: N.halifaxNaval, n: 2 }, { place: N.esquimaltNaval, n: 2 },
  ],
});
const euCities = wave({
  actor: 'eurasian', t0: 6.1 * H, t1: 6.8 * H, yields: [800, 500, 100, 800, 455], launcher: ruMixed, spreadKm: 4,
  strikes: [
    city(UC.washington, 18), city(UC.newYork, 26), city(UC.losAngeles, 16), city(UC.chicago, 18),
    city(UC.houston, 12), city(UC.philadelphia, 10), city(UC.boston, 10), city(UC.atlanta, 9),
    city(UC.miami, 7), city(UC.detroit, 7), city(UC.dallas, 9), city(UC.denver, 6), city(UC.minneapolis, 5),
    city(UC.stLouis, 5), city(UC.baltimore, 5), city(UC.pittsburgh, 4), city(UC.norfolk, 4),
    city(CA_CITY.toronto, 8), city(CA_CITY.montreal, 6), city(CA_CITY.ottawa, 4),
    city(EC.london, 18), city(EC.paris, 16), city(EC.berlin, 13), city(EC.warsaw, 10), city(EC.brussels, 7),
    city(EC.hamburg, 7), city(EC.munich, 7), city(EC.frankfurt, 7), city(EC.rome, 8), city(EC.milan, 7),
    city(EC.madrid, 8), city(EC.amsterdam, 7), city(EC.birmingham, 5), city(EC.manchester, 5),
    city(EC.lyon, 4), city(EC.vilnius, 4), city(EC.riga, 4), city(EC.tallinn, 4),
    city(NORTH_CITY.oslo, 4), city(NORTH_CITY.stockholm, 5), city(NORTH_CITY.helsinki, 5), city(NORTH_CITY.copenhagen, 4),
    city(E2.prague, 4), city(E2.vienna, 4), city(E2.budapest, 4), city(E2.bucharest, 4), city(E2.athens, 3),
    city(E2.lisbon, 3), city(E2.barcelona, 4), city(E2.cologne, 4), city(E2.rotterdam, 4),
  ],
});
const atCounterforce = wave({
  actor: 'atlantic', t0: 6.15 * H, t1: 6.6 * H, yields: [300, 335, 300], launcher: atIcbm, spreadKm: 2,
  strikes: [
    field(R.kozelskIcbm, 60, 25), field(R.tatishchevoIcbm, 60, 35), field(R.dombarovskyIcbm, 45, 35), field(R.uzhurIcbm, 45, 30),
    { place: R.teykovoIcbm, n: 16, spreadKm: 12 }, { place: R.yoshkarOlaIcbm, n: 16, spreadKm: 12 },
    { place: R.novosibirskIcbm, n: 16, spreadKm: 12 }, { place: R.barnaulIcbm, n: 16, spreadKm: 12 },
    { place: R.irkutskIcbm, n: 16, spreadKm: 12 }, { place: R.nizhnyTagilIcbm, n: 16, spreadKm: 12 },
    { place: R.yuryaIcbm, n: 16, spreadKm: 12 }, { place: R.vypolzovoIcbm, n: 12, spreadKm: 10 },
    { place: R.moscowCommand, n: 20, spreadKm: 12, burst: 'surface' },
  ],
});
const atSea = wave({
  actor: 'atlantic', t0: 6.2 * H, t1: 6.7 * H, yields: [90, 90, 455], launcher: atSlbm, spreadKm: 2,
  strikes: [
    { place: R.gadzhiyevoSsbn, n: 10 }, { place: R.vilyuchinskSsbn, n: 10 }, { place: R.severomorskNaval, n: 8 },
    { place: N.severodvinskNaval, n: 4 }, { place: R.baltiyskNaval, n: 5 }, { place: R.novorossiyskNaval, n: 5 },
    { place: R.vladivostokNaval, n: 5 }, { place: R.engelsBomber, n: 6 }, { place: R.ukrainkaBomber, n: 6 },
    { place: R.olenyaBomber, n: 6 }, { place: R.shaykovkaBomber, n: 6 }, { place: R.kaliningradMissile, n: 4 },
    { place: R.lugaMissile, n: 4 }, { place: R.lidaAir, n: 3 }, { place: R.baranovichiAir, n: 3 },
    { place: IR_SITE.bandarAbbasNaval, n: 2 }, { place: IR_SITE.kermanshahMissile, n: 3, spreadKm: 5 },
  ],
});
const atCities = wave({
  actor: 'atlantic', t0: 6.3 * H, t1: 7.0 * H, yields: [90, 455, 90, 300], launcher: atMixed, spreadKm: 4,
  strikes: [
    city(RC.moscow, 50), city(RC.stPetersburg, 26), city(RC.novosibirsk, 11), city(RC.yekaterinburg, 11),
    city(RC.kazan, 9), city(RC.nizhnyNovgorod, 9), city(RC.chelyabinsk, 9), city(RC.samara, 9),
    city(RC.omsk, 8), city(RC.rostov, 9), city(RC.ufa, 8), city(RC.krasnoyarsk, 8), city(RC.perm, 8),
    city(RC.voronezh, 8), city(RC.volgograd, 8), city(RC.saratov, 7), city(RC.murmansk, 5), city(RC.kaliningrad, 6),
    city(RC.vladivostok, 6), city(RC.irkutsk, 6), city(RC.tula, 6), city(RC.yaroslavl, 6), city(RC.khabarovsk, 6),
    city(RC.minsk, 8), city(CENTRAL_ASIA_CITY.astana, 3), city(CENTRAL_ASIA_CITY.almaty, 3), city(CENTRAL_ASIA_CITY.tashkent, 3),
  ],
});
const easternOnAtlantic = wave({
  actor: 'eastern', t0: 6.5 * H, t1: 7.1 * H, yields: [250, 200, 300, 3000], launcher: cnMissile, spreadKm: 3,
  strikes: [
    { place: A.kadenaAir, n: 6 }, { place: U.andersenAir, n: 6 }, { place: U.guamNaval, n: 4 }, { place: U.pearlHarborNaval, n: 6 },
    { place: U.travisAir, n: 3 }, { place: U.lewisMcChordAir, n: 3 }, { place: U.elmendorfAir, n: 3 },
    city(UC.seattle, 12), city(UC.portland, 6), city(UC.sanFrancisco, 14), city(UC.losAngeles, 16),
    city(UC.sanDiego, 9), city(UC.sacramento, 5), city(UC.honolulu, 6), city(UC.anchorage, 4),
    city(UC.phoenix, 6), city(UC.denver, 4), city(UC.dallas, 5), city(UC.houston, 6), city(UC.kansasCity, 4),
    city(CA_CITY.vancouver, 6), city(CA_CITY.calgary, 3), city(CA_CITY.edmonton, 3),
  ],
});
const atOnEastern = wave({
  actor: 'atlantic', t0: 6.8 * H, t1: 7.4 * H, yields: [300, 455, 90], launcher: atMixed, spreadKm: 3,
  strikes: [
    field(C.yumenIcbm, 30, 30), field(C.hamiIcbm, 30, 30), field(C.ordosIcbm, 24, 25),
    { place: C.luoyangMissile, n: 8, spreadKm: 10, burst: 'surface' }, { place: C.beijingCommand, n: 8, spreadKm: 10, burst: 'surface' },
    { place: C.yulinSsbn, n: 5 }, { place: C.neixiangBomber, n: 4 },
    city(CC.beijing, 14), city(CC.shanghai, 12), city(CC.guangzhou, 9), city(CC.shenzhen, 8), city(CC.tianjin, 6),
    city(CC.chongqing, 5), city(CC.chengdu, 5), city(CC.wuhan, 5), city(CC.nanjing, 4), city(CC.xian, 4),
  ],
});
const lastSalvos = [
  ...wave({
    actor: 'eurasian', t0: 8.0 * H, t1: 8.4 * H, yields: [100, 455], launcher: ruSlbm, spreadKm: 4,
    strikes: [city(UC.newYork, 10), city(UC.chicago, 8), city(UC.washington, 8), city(EC.london, 8), city(EC.paris, 8), city(EC.berlin, 6)],
  }),
  ...wave({
    actor: 'atlantic', t0: 8.1 * H, t1: 8.5 * H, yields: [90, 455], launcher: atSlbm, spreadKm: 4,
    strikes: [city(RC.moscow, 16), city(RC.stPetersburg, 8), city(RC.novosibirsk, 6), city(RC.yekaterinburg, 6), city(RC.kazan, 6)],
  }),
];

// ------------------------------------------------------------------------------------------------ scenario

export const fracturedWorld2047: Scenario = {
  id: 'fractured-world-2047',
  type: 'fictional',
  year: 2047,
  title: L('Fractured world', 'Zersplitterte Welt', 'Töredezett világ'),
  summary: L(
    'Fictional future. Six invented blocs and six new nuclear-armed states. Over ten hours, regional exchanges cascade into a wider war, each strike answering an attack whose origin is uncertain.',
    'Fiktive Zukunft. Sechs erfundene Blöcke und sechs neue Atommächte. In zehn Stunden weiten sich regionale Schlagabtausche zu einem größeren Krieg aus; jeder Schlag antwortet auf einen Angriff unsicherer Herkunft.',
    'Kitalált jövő. Hat kitalált tömb és hat új atomhatalom. Tíz óra alatt a regionális csapásváltások egyre szélesebb háborúvá terebélyesednek; minden csapás egy olyan támadásra felel, amelynek eredete bizonytalan.',
  ),
  startUtc: '2047-05-03T18:00:00Z',
  durationSec: 10 * H,
  seed: 2047,
  actors: [
    {
      id: 'atlantic',
      name: L('Atlantic Alliance', 'Atlantische Allianz', 'Atlanti Szövetség'),
      color: [110, 170, 255],
      countries: [
        'USA', 'CAN', 'GBR', 'FRA', 'DEU', 'ITA', 'ESP', 'POL', 'NLD', 'BEL', 'NOR', 'DNK', 'SWE', 'FIN', 'EST', 'LVA', 'LTU',
        'PRT', 'CZE', 'SVK', 'HUN', 'ROU', 'BGR', 'GRC', 'AUT', 'IRL', 'LUX', 'SVN', 'HRV', 'ISL',
      ],
      warheads: ARSENAL_2047.atlantic,
    },
    {
      id: 'eurasian',
      name: L('Eurasian Compact', 'Eurasischer Pakt', 'Eurázsiai Paktum'),
      color: [235, 84, 60],
      countries: ['RUS', 'BLR', 'KAZ', 'UZB', 'TKM', 'KGZ', 'TJK', 'IRN'],
      warheads: ARSENAL_2047.eurasian,
    },
    {
      id: 'eastern',
      name: L('Eastern League', 'Östliche Liga', 'Keleti Liga'),
      color: [225, 110, 150],
      countries: ['CHN', 'PRK', 'MNG', 'MMR', 'LAO', 'KHM'],
      warheads: ARSENAL_2047.eastern,
    },
    {
      id: 'pacific',
      name: L('Pacific Accord', 'Pazifisches Abkommen', 'Csendes-óceáni Egyezmény'),
      color: [235, 180, 90],
      countries: ['JPN', 'KOR', 'AUS', 'NZL', 'PHL'],
      warheads: ARSENAL_2047.pacific,
    },
    {
      id: 'gulf',
      name: L('Anatolian–Gulf Bloc', 'Anatolien-Golf-Block', 'Anatóliai–Öböl menti Tömb'),
      color: [120, 200, 150],
      countries: ['TUR', 'SAU', 'ARE', 'QAT', 'KWT', 'BHR', 'OMN', 'JOR', 'EGY', 'AZE'],
      warheads: ARSENAL_2047.gulf,
    },
    {
      id: 'southern',
      name: L('South Atlantic Concord', 'Südatlantische Gemeinschaft', 'Dél-atlanti Közösség'),
      color: [175, 145, 235],
      countries: ['BRA', 'ARG', 'URY', 'PRY', 'BOL'],
      warheads: ARSENAL_2047.southern,
    },
  ],
  events: [
    // ---- a fictional future
    { kind: 'camera', t: 0, center: [30, 25], zoom: 1.5, durationSec: 0 },
    {
      kind: 'caption', t: 5, durationSec: 700,
      text: L(
        'A fictional future. By 2047, the alliances of the early century have broken apart. Six blocs that do not exist today divide much of the world, and six more states have built nuclear weapons: Iran, Saudi Arabia, Türkiye, Brazil, Japan and South Korea.',
        'Eine fiktive Zukunft. Bis 2047 sind die Bündnisse des frühen Jahrhunderts zerfallen. Sechs Blöcke, die es heute nicht gibt, teilen große Teile der Welt unter sich auf, und sechs weitere Staaten haben Atomwaffen gebaut: Iran, Saudi-Arabien, die Türkei, Brasilien, Japan und Südkorea.',
        'Kitalált jövő. 2047-re a század eleji szövetségek széthullottak. Hat, ma nem létező tömb osztozik a világ nagy részén, és további hat állam épített atomfegyvert: Irán, Szaúd-Arábia, Törökország, Brazília, Japán és Dél-Korea.',
      ),
    },
    { kind: 'defcon', t: 10, level: 3 },
    { kind: 'camera', t: 700, center: [51, 28], zoom: 4.2, durationSec: 6 },
    {
      kind: 'log', t: 900, severity: 'warn',
      text: L(
        'Third week of naval incidents in the Strait of Hormuz. Tankers have stopped sailing.',
        'Dritte Woche mit Zwischenfällen zur See in der Straße von Hormus. Die Tanker fahren nicht mehr.',
        'Harmadik hete tartanak a tengeri incidensek a Hormuzi-szorosban. A tankhajók nem futnak ki.',
      ),
    },
    {
      kind: 'caption', t: 720, durationSec: 1700,
      text: L(
        'The Anatolian–Gulf Bloc and Iran, now part of the Eurasian Compact, have been in open confrontation in the Gulf for weeks. Both have nuclear weapons, and neither has ever used them.',
        'Der Anatolien-Golf-Block und Iran, inzwischen Teil des Eurasischen Pakts, stehen sich seit Wochen im Golf offen gegenüber. Beide besitzen Atomwaffen, und keiner hat sie je eingesetzt.',
        'Az Anatóliai–Öböl menti Tömb és az immár az Eurázsiai Paktumhoz tartozó Irán hetek óta nyíltan szemben áll egymással az Öbölben. Mindkettőnek van atomfegyvere, és egyik sem vetette még be soha.',
      ),
    },
    ...rasTanura,
    {
      kind: 'log', t: 2540, severity: 'critical',
      text: L(
        'A nuclear explosion destroys the oil terminal at Ras Tanura. No missile launch was detected, and no bloc claims responsibility.',
        'Eine Atomexplosion zerstört das Ölterminal Ras Tanura. Kein Raketenstart wurde erfasst, kein Block bekennt sich.',
        'Nukleáris robbanás pusztítja el a Ras Tanura-i olajterminált. Rakétaindítást nem észleltek, és egyik tömb sem vállalja a felelősséget.',
      ),
    },
    { kind: 'defcon', t: 2540, level: 2 },
    {
      kind: 'caption', t: 2540, durationSec: 1040,
      text: L(
        'Riyadh’s sensors saw nothing: the weapon may have come by cruise missile, by ship or by truck. Within the hour, the Anatolian–Gulf Bloc concludes that it can only have been Iran.',
        'Die Sensoren in Riad haben nichts gesehen: Die Waffe könnte per Marschflugkörper, Schiff oder Lastwagen gekommen sein. Binnen einer Stunde kommt der Anatolien-Golf-Block zu dem Schluss, dass es nur Iran gewesen sein kann.',
        'Rijád érzékelői semmit sem láttak: a fegyver érkezhetett manőverező robotrepülőgéppel, hajóval vagy teherautóval is. Egy órán belül az Anatóliai–Öböl menti Tömb arra jut, hogy csak Irán lehetett.',
      ),
    },
    ...gulfOnIran,
    ...gulfAirOnIran,
    {
      kind: 'caption', t: 3600, durationSec: 1200,
      text: L(
        'Saudi and Turkish missiles strike Iranian nuclear sites, missile bases and cities. Tehran denies any part in Ras Tanura.',
        'Saudische und türkische Raketen treffen iranische Nuklearanlagen, Raketenbasen und Städte. Teheran bestreitet jede Beteiligung an Ras Tanura.',
        'Szaúdi és török rakéták csapnak le iráni nukleáris létesítményekre, rakétabázisokra és városokra. Teherán tagad bármilyen szerepet a Ras Tanura-i robbanásban.',
      ),
    },
    ...iranOnGulf,
    {
      kind: 'caption', t: 4860, durationSec: 1700,
      text: L(
        'Iran answers within minutes against Saudi, Emirati, Qatari, Kuwaiti and Turkish cities and bases. Its Eurasian partners do not stop it.',
        'Iran antwortet binnen Minuten gegen saudische, emiratische, katarische, kuwaitische und türkische Städte und Stützpunkte. Seine eurasischen Partner halten es nicht auf.',
        'Irán perceken belül válaszol szaúdi, emírségekbeli, katari, kuvaiti és török városok és bázisok ellen. Eurázsiai szövetségesei nem állítják meg.',
      ),
    },
    ...gulfSecond,

    // ---- East Asia
    { kind: 'camera', t: 2.3 * H - 40, center: [132, 37], zoom: 4.0, durationSec: 5 },
    ...warningShot,
    {
      kind: 'log', t: 2.3 * H + 420, severity: 'critical',
      text: L(
        'A North Korean missile of the Eastern League detonates high over the Sea of Japan, west of Hokkaido. Pyongyang calls it a warning.',
        'Eine nordkoreanische Rakete der Östlichen Liga detoniert hoch über dem Japanischen Meer westlich von Hokkaidō. Pjöngjang nennt es eine Warnung.',
        'A Keleti Liga egyik észak-koreai rakétája nagy magasságban felrobban a Japán-tenger fölött, Hokkaidótól nyugatra. Phenjan figyelmeztetésnek nevezi.',
      ),
    },
    {
      kind: 'caption', t: 2.3 * H + 420, durationSec: 1500,
      text: L(
        'In Tokyo and Seoul, early-warning crews see a nuclear detonation off the coast and more launchers being readied. Pyongyang’s statement arrives after the decision to strike has been taken.',
        'In Tokio und Seoul sehen die Frühwarnmannschaften eine Atomdetonation vor der Küste und weitere Startrampen, die vorbereitet werden. Die Erklärung Pjöngjangs trifft ein, als der Entschluss zum Angriff schon gefallen ist.',
        'Tokióban és Szöulban a korai előrejelző személyzet nukleáris robbanást lát a partok előtt, és további indítóállások előkészítését. Phenjan nyilatkozata akkor érkezik, amikor a csapásról már döntöttek.',
      ),
    },
    ...pacificFirst,
    ...easternOnPacific,
    { kind: 'camera', t: 3.0 * H, center: [128, 20], zoom: 2.6, durationSec: 6 },
    {
      kind: 'caption', t: 3.0 * H + 60, durationSec: 2200,
      text: L(
        'The Eastern League answers against Japan, South Korea, Australia and the Philippines. Japanese submarines fire at Chinese coastal cities.',
        'Die Östliche Liga antwortet gegen Japan, Südkorea, Australien und die Philippinen. Japanische U-Boote feuern auf chinesische Küstenstädte.',
        'A Keleti Liga Japán, Dél-Korea, Ausztrália és a Fülöp-szigetek ellen válaszol. Japán tengeralattjárók kínai tengerparti városokra lőnek.',
      ),
    },
    ...pacificSecond,

    // ---- the South Atlantic
    { kind: 'camera', t: 4.2 * H - 40, center: [-45, -30], zoom: 3.2, durationSec: 5 },
    ...itaguai,
    {
      kind: 'log', t: 4.2 * H + 900, severity: 'critical',
      text: L(
        'A submarine-launched warhead destroys the naval base near Itaguaí, south-west of Rio de Janeiro. Submarines of several blocs have been tracked in the South Atlantic.',
        'Ein von einem U-Boot gestarteter Sprengkopf zerstört den Marinestützpunkt bei Itaguaí südwestlich von Rio de Janeiro. Im Südatlantik wurden U-Boote mehrerer Blöcke geortet.',
        'Egy tengeralattjáróról indított robbanófej elpusztítja az Itaguaí közelében, Rio de Janeirótól délnyugatra fekvő haditengerészeti bázist. A Dél-Atlanti-óceánon több tömb tengeralattjáróit is bemérték.',
      ),
    },
    {
      kind: 'caption', t: 4.2 * H + 900, durationSec: 2000,
      text: L(
        'Brasília cannot tell whose submarine fired. It decides on the Atlantic Alliance, whose carrier group is off the coast, and strikes it and the British bases on the Falklands and Ascension.',
        'Brasília kann nicht feststellen, wessen U-Boot gefeuert hat. Es entscheidet sich für die Atlantische Allianz, deren Trägerverband vor der Küste liegt, und greift ihn und die britischen Stützpunkte auf den Falklandinseln und Ascension an.',
        'Brazíliaváros nem tudja megállapítani, kinek a tengeralattjárója lőtt. Az Atlanti Szövetségre gyanakszik, amelynek repülőgép-hordozó köteléke a partok előtt cirkál, ezért lecsap rá, valamint a Falkland-szigeteki és Ascension-szigeti brit bázisokra.',
      ),
    },
    ...southernStrike,
    ...atlanticOnSouth,
    {
      kind: 'log', t: 5.15 * H, severity: 'critical',
      text: L(
        'Atlantic Alliance submarines strike Brazilian and Argentine military sites.',
        'U-Boote der Atlantischen Allianz greifen brasilianische und argentinische Militäranlagen an.',
        'Az Atlanti Szövetség tengeralattjárói brazil és argentin katonai létesítményekre csapnak le.',
      ),
    },

    // ---- the cascade
    { kind: 'camera', t: 5.4 * H, center: [10, 50], zoom: 1.6, durationSec: 6 },
    {
      kind: 'log', t: 5.5 * H, severity: 'critical',
      text: L(
        'The Atlantic Alliance blames the Eurasian Compact for Ras Tanura and Itaguaí and disperses its bombers and submarines. Eurasian staff read the dispersal as preparation for a first strike.',
        'Die Atlantische Allianz macht den Eurasischen Pakt für Ras Tanura und Itaguaí verantwortlich und verlegt ihre Bomber und U-Boote. Der eurasische Stab deutet die Verlegung als Vorbereitung eines Erstschlags.',
        'Az Atlanti Szövetség az Eurázsiai Paktumot okolja Ras Tanuráért és Itaguaíért, és szétszórja bombázóit és tengeralattjáróit. Az eurázsiai vezérkar ezt egy első csapás előkészítésének tekinti.',
      ),
    },
    {
      kind: 'caption', t: 5.5 * H, durationSec: 1700,
      text: L(
        'After five hours of regional wars, the two largest arsenals have still not been used. Each side now believes the other has been behind the attacks of the night.',
        'Nach fünf Stunden regionaler Kriege sind die beiden größten Arsenale noch immer nicht eingesetzt worden. Jede Seite glaubt nun, die andere stecke hinter den Angriffen der Nacht.',
        'Öt órányi regionális háború után a két legnagyobb arzenált még mindig nem vetették be. Most mindkét fél azt hiszi, hogy a másik áll az éjszaka támadásai mögött.',
      ),
    },
    { kind: 'defcon', t: 5.9 * H, level: 1 },
    ...euCounterforce,
    ...euSea,
    ...euCities,
    ...atCounterforce,
    ...atSea,
    ...atCities,
    {
      kind: 'caption', t: 6.0 * H, durationSec: 2100,
      text: L(
        'The Eurasian Compact launches against North America and Europe. Minutes later, the Atlantic Alliance launches against Russia, Belarus, Central Asia and Iran.',
        'Der Eurasische Pakt startet gegen Nordamerika und Europa. Minuten später startet die Atlantische Allianz gegen Russland, Belarus, Zentralasien und Iran.',
        'Az Eurázsiai Paktum Észak-Amerika és Európa ellen indít. Percekkel később az Atlanti Szövetség Oroszország, Belarusz, Közép-Ázsia és Irán ellen indít.',
      ),
    },
    ...easternOnAtlantic,
    ...atOnEastern,
    { kind: 'camera', t: 6.6 * H, center: [-150, 35], zoom: 2.0, durationSec: 6 },
    {
      kind: 'caption', t: 6.6 * H, durationSec: 2100,
      text: L(
        'The Eastern League, expecting to be next, fires at the American west coast and at Pacific bases. The Atlantic Alliance strikes China’s missile fields and largest cities.',
        'Die Östliche Liga, die damit rechnet, als Nächste getroffen zu werden, feuert auf die amerikanische Westküste und auf Stützpunkte im Pazifik. Die Atlantische Allianz greift Chinas Raketenfelder und größte Städte an.',
        'A Keleti Liga, amely arra számít, hogy ő következik, az amerikai nyugati partra és a csendes-óceáni bázisokra lő. Az Atlanti Szövetség Kína rakétamezőire és legnagyobb városaira csap le.',
      ),
    },
    ...lastSalvos,
    { kind: 'camera', t: 7.4 * H, center: [20, 30], zoom: 1.4, durationSec: 6 },
    {
      kind: 'caption', t: 8.0 * H, durationSec: 2400,
      text: L(
        'In this fictional war, several strikes answered attacks that the target had not made, or that no one could attribute. More nuclear-armed states mean more ways for a weapon’s origin to be unclear, and less time to find out.',
        'In diesem fiktiven Krieg antworteten mehrere Schläge auf Angriffe, die das Ziel nicht begangen hatte oder die niemand zuordnen konnte. Mehr Atommächte bedeuten mehr Möglichkeiten, dass die Herkunft einer Waffe unklar bleibt – und weniger Zeit, sie zu klären.',
        'Ebben a kitalált háborúban több csapás is olyan támadásra felelt, amelyet a célpont el sem követett, vagy amelyet senki sem tudott beazonosítani. Minél több az atomhatalom, annál több módon maradhat homályban egy fegyver eredete, és annál kevesebb idő jut a tisztázására.',
      ),
    },
    {
      kind: 'log', t: 8.8 * H, severity: 'info',
      text: L('No further launches detected.', 'Keine weiteren Starts registriert.', 'További indítást nem észleltek.'),
    },
    {
      kind: 'caption', t: 8.7 * H, durationSec: 4600,
      text: L(
        'Ten hours after Ras Tanura, wars that began in the Gulf, the Sea of Japan and the South Atlantic have reached cities in North America, Europe, Asia and Australia. The soot from the burning cities would cool the climate worldwide.',
        'Zehn Stunden nach Ras Tanura haben Kriege, die im Golf, im Japanischen Meer und im Südatlantik begannen, Städte in Nordamerika, Europa, Asien und Australien erreicht. Der Ruß der brennenden Städte würde das Klima weltweit abkühlen.',
        'Tíz órával Ras Tanura után az Öbölben, a Japán-tengeren és a Dél-Atlanti-óceánon kirobbant háborúk Észak-Amerika, Európa, Ázsia és Ausztrália városait is elérték. Az égő városok korma világszerte lehűtené az éghajlatot.',
      ),
    },
  ],
};
