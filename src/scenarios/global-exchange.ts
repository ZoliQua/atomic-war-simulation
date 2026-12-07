// Global exchange, 2029. All nine nuclear-armed states use a large part of their arsenals within three hours.
// Scale and consequences follow published studies of a large US–Russia exchange (Robock et al. 2007; Toon et al.
// 2008; Xia et al. 2022, 150 Tg soot case). Arsenal sizes from FAS 2025. Targets are cities and generically
// described military sites at approximate public locations; this is not a model of any state's war plans.
import type { LngLat } from '../sim/geo';
import type { Scenario } from '../sim/types';
import { ARSENALS } from './arsenals';
import { H, L, ballistic, city, field, wave, type Launcher } from './build';
import {
  ASIA_CITY, ASIA_SITE, CITY, CN_CITY, CN_SITE, EU_CITY, EU_SITE, IR_CITY, IR_SITE, LAUNCH, PATROL, RU_CITY, RU_SITE, SITE, US_CITY, US_SITE,
} from './places';

// ------------------------------------------------------------------------------------------------ launchers

const RU_ICBM_FROM: LngLat[] = [
  LAUNCH.ruKozelsk, LAUNCH.ruTatishchevo, LAUNCH.ruDombarovsky, LAUNCH.ruUzhur,
  LAUNCH.ruTeykovo, LAUNCH.ruYoshkarOla, LAUNCH.ruNovosibirsk, LAUNCH.ruIrkutsk,
];
/** Russian intercontinental missiles (also used against Europe, at shorter range). */
const ruIcbm: Launcher = (_p, i) => ({ carrier: 'icbm', from: RU_ICBM_FROM[i % RU_ICBM_FROM.length]! });
/** Russian submarines: the North Atlantic for the US east coast, the Sea of Okhotsk for the west, the Barents Sea otherwise. */
const ruSlbm: Launcher = (p) => ({
  carrier: 'slbm',
  from: p.at[0] < -60 && p.at[0] > -100 ? PATROL.ruNorthAtlantic : p.at[0] <= -100 ? PATROL.ruOkhotsk : PATROL.ruBarentsSea,
});
const ruMixed: Launcher = (p, i, at) => (i % 3 === 2 ? ruSlbm(p, i, at) : ruIcbm(p, i, at));

const US_ICBM_FROM: LngLat[] = [LAUNCH.usMontana, LAUNCH.usNorthDakota, LAUNCH.usWyoming];
const usIcbm: Launcher = (p, i) => ballistic(US_ICBM_FROM[i % US_ICBM_FROM.length]!, p.at);
/** US submarines: the western Pacific for East Asia, the North Pacific for the Russian Far East, the Atlantic side otherwise. */
const usSlbm: Launcher = (p, i) => ({
  carrier: 'slbm',
  from: p.at[0] > 100 && p.at[1] < 45 ? PATROL.usPhilippineSea : p.at[0] > 90 ? PATROL.usPacific : i % 2 === 0 ? PATROL.usNorwegianSea : PATROL.usAtlantic,
});
const usMixed: Launcher = (p, i, at) => (i % 3 === 0 ? usIcbm(p, i, at) : usSlbm(p, i, at));

const CN_ICBM_FROM: LngLat[] = [LAUNCH.cnYumen, LAUNCH.cnHami, LAUNCH.cnOrdos, LAUNCH.cnLuoyang];
const CN_REGIONAL_FROM: LngLat[] = [LAUNCH.cnShangrao, LAUNCH.cnYongan, LAUNCH.cnGanzhou];
/** Chinese regional missiles for Japan and Guam; missile fields or a submarine for North America. */
const cnLauncher: Launcher = (p, i) => {
  if (p.at[0] > 0 && p.at[0] < 150) return ballistic(CN_REGIONAL_FROM[i % CN_REGIONAL_FROM.length]!, p.at);
  if (i % 3 === 2) return { carrier: 'slbm', from: PATROL.cnWesternPacific };
  return ballistic(CN_ICBM_FROM[i % CN_ICBM_FROM.length]!, p.at);
};

const ukSlbm: Launcher = () => ({ carrier: 'slbm', from: PATROL.ukNorthAtlantic });
const frSlbm: Launcher = () => ({ carrier: 'slbm', from: PATROL.frBayOfBiscay });

const indiaLauncher: Launcher = (p, i) =>
  ballistic(p.at[1] > 29 ? LAUNCH.indiaNorth : i % 2 === 0 ? LAUNCH.indiaWest : LAUNCH.indiaCentral, p.at);
const pakistanLauncher: Launcher = (p, i) =>
  ballistic(p.at[1] > 26 ? LAUNCH.pakistanNorth : i % 2 === 0 ? LAUNCH.pakistanSindh : LAUNCH.pakistanBalochistan, p.at);

/** Israeli land-based missiles, aircraft, and submarine-launched cruise missiles for the Gulf coast. */
const israelLauncher: Launcher = (p, i) => {
  if (p.at[1] < 29) return { carrier: 'cruise', from: PATROL.ilGulfOfOman };
  if (i % 3 === 1) return { carrier: 'fighter', from: LAUNCH.ilNevatimAir };
  return ballistic(LAUNCH.ilZekharia, p.at);
};

/** North Korean missiles from the Pyongyang area and the north, classed by range (srbm to icbm). */
const nkLauncher: Launcher = (p, i) => ballistic(i % 2 === 0 ? LAUNCH.kpPyongyang : LAUNCH.kpNorth, p.at);

// ------------------------------------------------------------------------------------------------ waves

const U = US_SITE;
const UC = US_CITY;
const R = RU_SITE;
const RC = RU_CITY;
const E = EU_SITE;
const EC = EU_CITY;
const C = CN_SITE;
const CC = CN_CITY;
const A = ASIA_SITE;
const AC = ASIA_CITY;
const S = SITE;
const PC = CITY;

// ---- Russia
const russiaCounterforce = wave({
  actor: 'russia', t0: 300, t1: 1200, yields: [800, 500, 150, 800], launcher: ruIcbm, spreadKm: 2,
  strikes: [
    field(U.malmstromIcbm, 200, 70),
    field(U.minotIcbm, 200, 60),
    field(U.warrenIcbm, 200, 75),
    { place: U.omahaCommand, n: 5, burst: 'surface' },
    { place: U.coloradoCommand, n: 5, burst: 'surface' },
    { place: U.barksdaleBomber, n: 4 },
    { place: U.whitemanBomber, n: 4 },
    { place: U.minotBomber, n: 4 },
    { place: U.ellsworthBomber, n: 4 },
    { place: U.dyessBomber, n: 4 },
    { place: U.vandenbergAir, n: 3 },
    { place: U.bealeRadar, n: 2 },
    { place: U.pituffikRadar, n: 2 },
    { place: E.faslaneSsbn, n: 4, burst: 'surface' },
    { place: E.ileLongueSsbn, n: 4, burst: 'surface' },
    { place: E.fylingdalesRadar, n: 2 },
    { place: E.monsCommand, n: 3, burst: 'surface' },
  ],
});
const russiaCounterforceSea = wave({
  actor: 'russia', t0: 420, t1: 1500, yields: [100, 100, 455], launcher: ruSlbm, spreadKm: 2,
  strikes: [
    { place: U.kingsBaySsbn, n: 8 },
    { place: U.bangorSsbn, n: 8 },
    { place: U.norfolkNaval, n: 6 },
    { place: U.sanDiegoNaval, n: 6 },
    { place: U.pearlHarborNaval, n: 4 },
    { place: U.capeCodRadar, n: 2 },
    { place: U.travisAir, n: 4 },
    { place: U.lewisMcChordAir, n: 4 },
    { place: U.elmendorfAir, n: 4 },
  ],
});
/** Russian strikes on NATO bases across Europe. */
const russiaEurope = wave({
  actor: 'russia', t0: 500, t1: 1500, yields: [100, 300, 50, 800], launcher: ruIcbm, spreadKm: 2,
  strikes: [
    { place: E.ramsteinAir, n: 5 }, { place: E.buchelAir, n: 4 }, { place: E.kleineBrogelAir, n: 4 },
    { place: E.volkelAir, n: 4 }, { place: E.avianoAir, n: 4 }, { place: E.ghediAir, n: 4 },
    { place: E.lakenheathAir, n: 5 }, { place: E.incirlikAir, n: 4 }, { place: E.saintDizierAir, n: 4 },
    { place: E.istresAir, n: 4 }, { place: E.rotaNaval, n: 4 }, { place: E.soudaNaval, n: 3 },
    { place: E.naplesNaval, n: 4 }, { place: E.amariAir, n: 3 }, { place: E.tapaGarrison, n: 3 },
    { place: E.siauliaiAir, n: 3 }, { place: E.ruklaGarrison, n: 3 }, { place: E.lielvardeAir, n: 3 },
    { place: E.adaziGarrison, n: 3 }, { place: E.laskAir, n: 4 }, { place: E.powidzAir, n: 4 },
    { place: E.rzeszowAir, n: 4 }, { place: E.redzikowoDefence, n: 3, burst: 'surface' },
    { place: E.orzyszArmour, n: 4 }, { place: E.deveseluDefence, n: 3, burst: 'surface' },
    { place: E.kogalniceanuAir, n: 3 }, { place: E.grafenwoehrGarrison, n: 4 }, { place: E.gdanskNaval, n: 3 },
    { place: E.klaipedaNaval, n: 3 },
  ],
});
const russiaCities = wave({
  actor: 'russia', t0: 600, t1: 1800, yields: [800, 500, 100, 800, 455], launcher: ruMixed, spreadKm: 4,
  strikes: [
    city(UC.washington, 24), city(UC.newYork, 36), city(UC.losAngeles, 29), city(UC.chicago, 24),
    city(UC.houston, 17), city(UC.philadelphia, 14), city(UC.phoenix, 12), city(UC.sanFrancisco, 17),
    city(UC.seattle, 14), city(UC.sanDiego, 11), city(UC.dallas, 14), city(UC.boston, 14),
    city(UC.atlanta, 12), city(UC.miami, 11), city(UC.detroit, 11), city(UC.denver, 10),
    city(UC.minneapolis, 8), city(UC.stLouis, 8), city(UC.portland, 7), city(UC.baltimore, 8),
    city(UC.pittsburgh, 7), city(UC.kansasCity, 7), city(UC.sacramento, 6), city(UC.norfolk, 6),
    city(UC.honolulu, 5), city(UC.anchorage, 4),
    city(EC.london, 26), city(EC.paris, 24), city(EC.berlin, 19), city(EC.warsaw, 14),
    city(EC.brussels, 10), city(EC.hamburg, 11), city(EC.munich, 11), city(EC.frankfurt, 11),
    city(EC.rome, 12), city(EC.milan, 10), city(EC.madrid, 12), city(EC.amsterdam, 10),
    city(EC.birmingham, 8), city(EC.manchester, 8), city(EC.glasgow, 6), city(EC.lyon, 6),
    city(EC.marseille, 6), city(EC.vilnius, 5), city(EC.riga, 5), city(EC.tallinn, 5),
    city(EC.gdansk, 5), city(EC.klaipeda, 4),
  ],
});
const russiaSecond = wave({
  actor: 'russia', t0: 1.5 * H, t1: 2.0 * H, yields: [100, 455], launcher: ruSlbm, spreadKm: 4,
  strikes: [
    city(UC.newYork, 16), city(UC.chicago, 13), city(UC.losAngeles, 13), city(UC.washington, 13),
    city(UC.houston, 10), city(UC.seattle, 10), city(UC.sanFrancisco, 10), city(UC.boston, 8),
    city(UC.atlanta, 8), city(UC.dallas, 8), city(UC.phoenix, 8), city(UC.detroit, 6),
    city(EC.london, 13), city(EC.paris, 13), city(EC.berlin, 10), city(EC.rome, 8), city(EC.madrid, 8),
    city(EC.hamburg, 6), city(EC.milan, 6), city(EC.warsaw, 6),
  ],
});

// ---- United States
const usCounterforce = wave({
  actor: 'usa', t0: 480, t1: 1200, yields: [300, 335, 300], launcher: usIcbm, spreadKm: 2,
  strikes: [
    field(R.kozelskIcbm, 90, 25),
    field(R.tatishchevoIcbm, 90, 35),
    field(R.dombarovskyIcbm, 60, 35),
    field(R.uzhurIcbm, 60, 30),
    { place: R.teykovoIcbm, n: 25, spreadKm: 12 },
    { place: R.yoshkarOlaIcbm, n: 25, spreadKm: 12 },
    { place: R.novosibirskIcbm, n: 25, spreadKm: 12 },
    { place: R.barnaulIcbm, n: 25, spreadKm: 12 },
    { place: R.irkutskIcbm, n: 25, spreadKm: 12 },
    { place: R.nizhnyTagilIcbm, n: 25, spreadKm: 12 },
    { place: R.yuryaIcbm, n: 25, spreadKm: 12 },
    { place: R.vypolzovoIcbm, n: 20, spreadKm: 10 },
    { place: R.moscowCommand, n: 30, spreadKm: 12, burst: 'surface' },
  ],
});
const usCounterforceSea = wave({
  actor: 'usa', t0: 600, t1: 1800, yields: [90, 90, 455], launcher: usSlbm, spreadKm: 2,
  strikes: [
    { place: R.gadzhiyevoSsbn, n: 13 }, { place: R.vilyuchinskSsbn, n: 13 }, { place: R.severomorskNaval, n: 10 },
    { place: R.baltiyskNaval, n: 6 }, { place: R.sevastopolNaval, n: 6 }, { place: R.novorossiyskNaval, n: 6 },
    { place: R.vladivostokNaval, n: 8 }, { place: R.engelsBomber, n: 8 }, { place: R.ukrainkaBomber, n: 8 },
    { place: R.olenyaBomber, n: 8 }, { place: R.shaykovkaBomber, n: 8 }, { place: R.lipetskAir, n: 5 },
    { place: R.voronezhAir, n: 5 }, { place: R.millerovoAir, n: 5 }, { place: R.kurskAir, n: 5 },
    { place: R.chkalovskAir, n: 5 }, { place: R.kaliningradMissile, n: 5 }, { place: R.lugaMissile, n: 5 },
    { place: R.pskovGarrison, n: 5 }, { place: R.smolenskGarrison, n: 4 }, { place: R.bryanskGarrison, n: 4 },
    { place: R.belgorodGarrison, n: 4 }, { place: R.lidaAir, n: 4 }, { place: R.baranovichiAir, n: 4 },
  ],
});
const usRussiaCities = wave({
  actor: 'usa', t0: 900, t1: 2100, yields: [90, 455, 90, 300], launcher: usMixed, spreadKm: 4,
  strikes: [
    city(RC.moscow, 62), city(RC.stPetersburg, 32), city(RC.novosibirsk, 15), city(RC.yekaterinburg, 15),
    city(RC.kazan, 12), city(RC.nizhnyNovgorod, 12), city(RC.chelyabinsk, 12), city(RC.samara, 12),
    city(RC.omsk, 11), city(RC.rostov, 12), city(RC.ufa, 11), city(RC.krasnoyarsk, 11),
    city(RC.perm, 11), city(RC.voronezh, 11), city(RC.volgograd, 11), city(RC.saratov, 10),
    city(RC.murmansk, 6), city(RC.kaliningrad, 8), city(RC.vladivostok, 9), city(RC.irkutsk, 9),
    city(RC.tula, 9), city(RC.yaroslavl, 9), city(RC.khabarovsk, 9), city(RC.minsk, 10),
  ],
});
const usChina = wave({
  actor: 'usa', t0: 1500, t1: 2700, yields: [300, 455, 90], launcher: usMixed, spreadKm: 2,
  strikes: [
    field(C.yumenIcbm, 40, 30), field(C.hamiIcbm, 40, 30), field(C.ordosIcbm, 30, 25),
    { place: C.luoyangMissile, n: 12, spreadKm: 10, burst: 'surface' },
    { place: C.yulinSsbn, n: 6 }, { place: C.neixiangBomber, n: 5 }, { place: C.beijingCommand, n: 12, spreadKm: 10, burst: 'surface' },
    { place: C.shangraoMissile, n: 6, spreadKm: 6, burst: 'surface' }, { place: C.yonganMissile, n: 6, spreadKm: 6, burst: 'surface' },
    { place: C.ningboNaval, n: 4 }, { place: C.qingdaoNaval, n: 4 }, { place: C.xiamenNaval, n: 3 },
    city(CC.beijing, 20), city(CC.shanghai, 18), city(CC.guangzhou, 12), city(CC.shenzhen, 10),
    city(CC.tianjin, 8), city(CC.chongqing, 7), city(CC.chengdu, 7), city(CC.wuhan, 7),
    city(CC.nanjing, 6), city(CC.hangzhou, 6), city(CC.xian, 6), city(CC.shenyang, 6),
    city(CC.qingdao, 4), city(CC.fuzhou, 4), city(CC.xiamen, 4), city(CC.harbin, 4),
    city(CC.dalian, 4), city(CC.ningbo, 3), city(CC.zhengzhou, 5), city(CC.kunming, 4),
  ],
});
const usNorthKorea = wave({
  actor: 'usa', t0: 2100, t1: 2700, yields: [90, 455], launcher: usSlbm, spreadKm: 2,
  strikes: [
    city(AC.pyongyang, 10), { place: A.yongbyonNuclear, n: 4, burst: 'surface' }, { place: A.sohaeMissile, n: 3 },
    { place: A.sinpoNaval, n: 3 }, city(AC.hamhung, 3),
  ],
});
const usSecond = wave({
  actor: 'usa', t0: 1.6 * H, t1: 2.1 * H, yields: [90, 455], launcher: usSlbm, spreadKm: 4,
  strikes: [
    city(RC.moscow, 32), city(RC.stPetersburg, 16), city(RC.novosibirsk, 8), city(RC.yekaterinburg, 8),
    city(RC.kazan, 8), city(RC.nizhnyNovgorod, 8), city(RC.chelyabinsk, 8), city(RC.samara, 8),
    city(RC.rostov, 8), city(RC.volgograd, 8), city(RC.perm, 8), city(RC.ufa, 8),
  ],
});

// ---- China
const chinaStrike = wave({
  actor: 'china', t0: 1200, t1: 2400, yields: [250, 200, 300, 3000], launcher: cnLauncher, spreadKm: 2,
  strikes: [
    { place: A.kadenaAir, n: 10 }, { place: A.yokosukaNaval, n: 7 }, { place: A.misawaAir, n: 5 },
    { place: A.iwakuniAir, n: 5 }, { place: A.saseboNaval, n: 5 }, { place: U.andersenAir, n: 7 },
    { place: U.guamNaval, n: 5 }, { place: U.pearlHarborNaval, n: 7 },
    city(UC.seattle, 14), city(UC.portland, 8), city(UC.sanFrancisco, 17), city(UC.losAngeles, 22),
    city(UC.sanDiego, 11), city(UC.sacramento, 7), city(UC.honolulu, 8), city(UC.anchorage, 5),
    city(UC.phoenix, 7), city(UC.denver, 7), city(UC.washington, 17), city(UC.newYork, 22),
    city(UC.chicago, 17), city(UC.houston, 12), city(UC.dallas, 10), city(UC.boston, 8),
    city(UC.atlanta, 8), city(UC.philadelphia, 10), city(UC.miami, 7), city(UC.detroit, 7),
    city(UC.minneapolis, 6), city(UC.stLouis, 6), city(UC.baltimore, 6), city(UC.pittsburgh, 5),
    city(UC.kansasCity, 5),
  ],
});

// ---- United Kingdom and France
const ukStrike = wave({
  actor: 'uk', t0: 1200, t1: 2100, yields: [100], launcher: ukSlbm, spreadKm: 4,
  strikes: [
    city(RC.moscow, 40), city(RC.stPetersburg, 20), city(RC.nizhnyNovgorod, 8), city(RC.kazan, 8),
    city(RC.voronezh, 8), city(RC.samara, 8), city(RC.yaroslavl, 8), city(RC.tula, 8), city(RC.murmansk, 6),
    { place: R.severomorskNaval, n: 6 },
  ],
});
const franceStrike = wave({
  actor: 'france', t0: 1300, t1: 2200, yields: [100, 300], launcher: frSlbm, spreadKm: 4,
  strikes: [
    city(RC.moscow, 48), city(RC.stPetersburg, 24), city(RC.rostov, 10), city(RC.volgograd, 10),
    city(RC.yekaterinburg, 10), city(RC.chelyabinsk, 10), city(RC.saratov, 8), city(RC.ufa, 8),
    city(RC.perm, 8), city(RC.kaliningrad, 6), city(RC.minsk, 8),
  ],
});

// ---- North Korea
const northKorea = wave({
  actor: 'northKorea', t0: 1500, t1: 2400, yields: [20, 50, 250, 10], launcher: nkLauncher, spreadKm: 3,
  strikes: [
    city(AC.seoul, 6), city(AC.busan, 3), { place: A.osanAir, n: 2 }, { place: A.pyeongtaekGarrison, n: 2 },
    city(AC.tokyo, 4), city(AC.osaka, 2), { place: A.yokosukaNaval, n: 1 }, { place: A.kadenaAir, n: 1 },
    { place: U.andersenAir, n: 2 }, city(UC.anchorage, 1), city(UC.honolulu, 1), city(UC.seattle, 1),
    city(UC.losAngeles, 1), city(UC.sanFrancisco, 1),
  ],
});

// ---- India and Pakistan
const pakistanStrike = wave({
  actor: 'pakistan', t0: 2400, t1: 4800, yields: [12, 20, 40, 45], launcher: pakistanLauncher, spreadKm: 3,
  strikes: [
    { place: S.ambalaAir, n: 2, burst: 'surface' }, { place: S.adampurAir, n: 2 }, { place: S.pathankotAir, n: 2 },
    { place: S.jodhpurAir, n: 2 }, { place: S.agraAir, n: 2 }, { place: S.gwaliorAir, n: 2 },
    city(PC.newDelhi, 12), city(PC.mumbai, 10), city(PC.amritsar, 3), city(PC.ludhiana, 3),
    city(PC.jalandhar, 2), city(PC.chandigarh, 3), city(PC.jammu, 2), city(PC.srinagar, 2),
    city(PC.jaipur, 4), city(PC.ahmedabad, 6), city(PC.kolkata, 6), city(PC.bengaluru, 5),
    city(PC.chennai, 4), city(PC.hyderabad, 4), city(PC.pune, 4), city(PC.surat, 4),
    city(PC.lucknow, 4), city(PC.kanpur, 3), city(PC.jodhpur, 2), city(PC.vadodara, 3),
    city(PC.agra, 2), city(PC.nagpur, 3), city(PC.indore, 3), city(PC.bhopal, 3),
  ],
});
const indiaStrike = wave({
  actor: 'india', t0: 2600, t1: 5000, yields: [40, 100, 40, 200], launcher: indiaLauncher, spreadKm: 3,
  strikes: [
    { place: S.sargodhaAir, n: 3, burst: 'surface' }, { place: S.khushabNuclear, n: 2, burst: 'surface' },
    { place: S.kahutaNuclear, n: 2, burst: 'surface' }, { place: S.kamraAir, n: 2 }, { place: S.karachiAir, n: 2 },
    { place: S.ormaraNaval, n: 2 },
    city(PC.lahore, 12), city(PC.karachi, 14), city(PC.islamabad, 5), city(PC.rawalpindi, 7),
    city(PC.faisalabad, 8), city(PC.gujranwala, 6), city(PC.multan, 6), city(PC.peshawar, 6),
    city(PC.hyderabadSindh, 5), city(PC.quetta, 5), city(PC.sialkot, 4), city(PC.sargodha, 4),
    city(PC.bahawalpur, 4), city(PC.sukkur, 4), city(PC.jhelum, 3), city(PC.larkana, 3),
    city(PC.sahiwal, 3),
  ],
});

// ---- Israel
const israelStrike = wave({
  actor: 'israel', t0: 2700, t1: 3900, yields: [20, 100, 200], launcher: israelLauncher, spreadKm: 2,
  strikes: [
    { place: IR_SITE.natanzNuclear, n: 4, burst: 'surface' }, { place: IR_SITE.fordowNuclear, n: 4, burst: 'surface' },
    { place: IR_SITE.isfahanNuclear, n: 4 }, { place: IR_SITE.arakNuclear, n: 3 },
    { place: IR_SITE.kermanshahMissile, n: 5, spreadKm: 6 }, { place: IR_SITE.khorramabadMissile, n: 5, spreadKm: 6 },
    { place: IR_SITE.tabrizMissile, n: 4 }, { place: IR_SITE.bandarAbbasNaval, n: 4 },
    city(IR_CITY.tehran, 12), city(IR_CITY.isfahan, 4),
  ],
});

// ------------------------------------------------------------------------------------------------ scenario

export const globalExchange: Scenario = {
  id: 'global-exchange',
  type: 'real',
  year: 2029,
  title: L('Global exchange', 'Globaler Schlagabtausch', 'Globális csapásváltás'),
  summary: L(
    'All nine nuclear-armed states use their weapons within three hours: about 4,000 warheads on four continents. A war on the scale that climate studies associate with nuclear winter.',
    'Alle neun Atommächte setzen binnen drei Stunden ihre Waffen ein: rund 4000 Sprengköpfe auf vier Kontinenten. Ein Krieg in der Größenordnung, die Klimastudien mit einem nuklearen Winter verbinden.',
    'Mind a kilenc atomhatalom három órán belül beveti fegyvereit: mintegy 4000 robbanófej négy kontinensen. Ez az a nagyságrend, amelyet a klímakutatások a nukleáris téllel hoznak összefüggésbe.',
  ),
  startUtc: '2029-08-09T02:00:00Z',
  durationSec: 3 * H,
  seed: 2029,
  actors: [
    { id: 'russia', name: L('Russia', 'Russland', 'Oroszország'), color: [235, 84, 60], countries: ['RUS', 'BLR'], warheads: ARSENALS.russia },
    { id: 'usa', name: L('United States', 'Vereinigte Staaten', 'Egyesült Államok'), color: [110, 170, 255], countries: ['USA'], warheads: ARSENALS.usa },
    { id: 'china', name: L('China', 'China', 'Kína'), color: [255, 120, 150], countries: ['CHN'], warheads: ARSENALS.china },
    { id: 'france', name: L('France', 'Frankreich', 'Franciaország'), color: [130, 140, 255], countries: ['FRA'], warheads: ARSENALS.france },
    { id: 'uk', name: L('United Kingdom', 'Vereinigtes Königreich', 'Egyesült Királyság'), color: [150, 200, 255], countries: ['GBR'], warheads: ARSENALS.uk },
    { id: 'india', name: L('India', 'Indien', 'India'), color: [255, 180, 80], countries: ['IND'], warheads: ARSENALS.india },
    { id: 'pakistan', name: L('Pakistan', 'Pakistan', 'Pakisztán'), color: [120, 220, 160], countries: ['PAK'], warheads: ARSENALS.pakistan },
    { id: 'israel', name: L('Israel', 'Israel', 'Izrael'), color: [190, 230, 255], countries: ['ISR'], warheads: ARSENALS.israel },
    { id: 'northKorea', name: L('North Korea', 'Nordkorea', 'Észak-Korea'), color: [255, 90, 190], countries: ['PRK'], warheads: ARSENALS.northKorea },
  ],
  events: [
    // ---- the outbreak
    { kind: 'camera', t: 0, center: [20, 40], zoom: 1.5, durationSec: 0 },
    {
      kind: 'caption', t: 5, durationSec: 230,
      text: L(
        'For three weeks, Russia and NATO have fought a conventional war in Europe, and China and the United States at sea. Tonight both sides believe the other is about to strike first.',
        'Seit drei Wochen führen Russland und die NATO einen konventionellen Krieg in Europa, China und die Vereinigten Staaten kämpfen auf See. In dieser Nacht glauben beide Seiten, die andere werde gleich zuerst zuschlagen.',
        'Oroszország és a NATO három hete vív hagyományos háborút Európában, Kína és az Egyesült Államok pedig a tengeren harcol. Ezen az éjszakán mindkét fél azt hiszi, hogy a másik mindjárt elsőként csap le.',
      ),
    },
    { kind: 'defcon', t: 10, level: 2 },
    {
      kind: 'log', t: 120, severity: 'critical',
      text: L(
        'Russian early warning reports missile launches from the United States. Strategic forces ordered to launch.',
        'Die russische Frühwarnung meldet Raketenstarts aus den Vereinigten Staaten. Strategischen Streitkräften wird der Start befohlen.',
        'Az orosz korai előrejelzés rakétaindításokat jelez az Egyesült Államokból. A hadászati erők indítási parancsot kapnak.',
      ),
    },
    { kind: 'defcon', t: 240, level: 1 },
    { kind: 'camera', t: 290, center: [-20, 60], zoom: 1.6, durationSec: 5 },
    {
      kind: 'caption', t: 300, durationSec: 400,
      text: L(
        'Russia launches its missile forces against the United States and Europe. Minutes later, the United States launches against Russia.',
        'Russland startet seine Raketenstreitkräfte gegen die Vereinigten Staaten und Europa. Minuten später starten die Vereinigten Staaten gegen Russland.',
        'Oroszország rakétaerőit az Egyesült Államok és Európa ellen indítja. Percekkel később az Egyesült Államok indít Oroszország ellen.',
      ),
    },
    ...russiaCounterforce,
    ...russiaCounterforceSea,
    ...russiaEurope,
    ...usCounterforce,
    ...usCounterforceSea,
    ...russiaCities,
    ...usRussiaCities,
    {
      kind: 'caption', t: 720, durationSec: 480,
      text: L(
        'Under launch-on-warning, there is no time to verify, negotiate or recall. Every missile that waits may be destroyed in its silo.',
        'Beim Start auf Warnung bleibt keine Zeit zum Überprüfen, Verhandeln oder Zurückrufen. Jede Rakete, die wartet, kann in ihrem Silo zerstört werden.',
        'A riasztásra indítás doktrínája mellett nincs idő ellenőrzésre, tárgyalásra vagy visszahívásra. Minden rakéta, amely vár, a silójában semmisülhet meg.',
      ),
    },
    {
      kind: 'caption', t: 1200, durationSec: 600,
      text: L(
        'China, expecting to be struck as well, launches against US bases in the Pacific and against American cities. Britain and France fire their submarine missiles at Russia.',
        'China, das ebenfalls mit Angriffen rechnet, startet gegen US-Stützpunkte im Pazifik und gegen amerikanische Städte. Großbritannien und Frankreich feuern ihre U-Boot-Raketen auf Russland.',
        'Kína, amely szintén támadásra számít, a csendes-óceáni amerikai bázisok és amerikai városok ellen indít. Nagy-Britannia és Franciaország tengeralattjáró-rakétáit Oroszországra lövi ki.',
      ),
    },
    ...chinaStrike,
    ...ukStrike,
    ...franceStrike,
    ...usChina,
    {
      kind: 'log', t: 1500, severity: 'critical',
      text: L(
        'North Korea launches against South Korea, Japan, Guam and the US West Coast.',
        'Nordkorea startet gegen Südkorea, Japan, Guam und die US-Westküste.',
        'Észak-Korea Dél-Korea, Japán, Guam és az amerikai nyugati part ellen indít.',
      ),
    },
    ...northKorea,
    ...usNorthKorea,
    { kind: 'camera', t: 1750, center: [-98, 40], zoom: 3.1, durationSec: 5 },
    {
      kind: 'caption', t: 1800, durationSec: 600,
      text: L(
        'The first warheads arrive. In the American interior, missile fields are hit by hundreds of surface bursts. Along the coasts, the cities are struck.',
        'Die ersten Sprengköpfe schlagen ein. Im Landesinneren der USA treffen Hunderte Bodendetonationen die Raketenfelder. An den Küsten werden die Städte getroffen.',
        'Becsapódnak az első robbanófejek. Amerikában a belső területek rakétamezőit több száz földfelszíni robbanás éri. A partvidéken a városokat találat éri.',
      ),
    },
    { kind: 'camera', t: 2350, center: [25, 52], zoom: 3.3, durationSec: 5 },
    {
      kind: 'caption', t: 2400, durationSec: 600,
      text: L(
        'Europe, which lies within minutes of Russian missiles, is struck from the Atlantic to the Baltic. Moscow is hit by more warheads than any other city.',
        'Europa, nur Minuten von russischen Raketen entfernt, wird vom Atlantik bis zur Ostsee getroffen. Moskau wird von mehr Sprengköpfen getroffen als jede andere Stadt.',
        'Európát, amely csak percnyi repülésre van az orosz rakétáktól, az Atlanti-óceántól a Balti-tengerig találatok érik. Moszkvát minden más városnál több robbanófej sújtja.',
      ),
    },
    ...pakistanStrike,
    ...indiaStrike,
    {
      kind: 'log', t: 2600, severity: 'critical',
      text: L(
        'With the great powers at war, Pakistan and India launch against each other.',
        'Während die Großmächte Krieg führen, starten Pakistan und Indien gegeneinander.',
        'Miközben a nagyhatalmak háborúznak, Pakisztán és India egymás ellen indít.',
      ),
    },
    ...israelStrike,
    {
      kind: 'log', t: 2750, severity: 'critical',
      text: L(
        'Under Iranian missile attack, Israel uses nuclear weapons against Iranian nuclear and missile sites and against Tehran.',
        'Unter iranischem Raketenbeschuss setzt Israel Atomwaffen gegen iranische Nuklear- und Raketenanlagen und gegen Teheran ein.',
        'Az iráni rakétatámadások közepette Izrael atomfegyvert vet be iráni nukleáris és rakétalétesítmények, valamint Teherán ellen.',
      ),
    },
    { kind: 'camera', t: 3000, center: [128, 34], zoom: 3.6, durationSec: 5 },
    {
      kind: 'caption', t: 3050, durationSec: 600,
      text: L(
        'In East Asia, Seoul, Tokyo and Pyongyang are struck. Chinese coastal cities, among the most densely populated places on Earth, are struck within minutes of each other.',
        'In Ostasien werden Seoul, Tokio und Pjöngjang getroffen. Chinas Küstenstädte, die zu den am dichtesten besiedelten Orten der Erde gehören, werden binnen Minuten getroffen.',
        'Kelet-Ázsiában Szöult, Tokiót és Phenjant találat éri. Kína tengerparti városait, amelyek a Föld legsűrűbben lakott helyei közé tartoznak, perceken belül egymás után találat éri.',
      ),
    },
    { kind: 'camera', t: 3650, center: [62, 29], zoom: 3.6, durationSec: 5 },
    {
      kind: 'caption', t: 3700, durationSec: 900,
      text: L(
        'From Karachi to Kolkata and from Tehran to Isfahan, the regional wars become nuclear wars too.',
        'Von Karatschi bis Kalkutta und von Teheran bis Isfahan werden auch die regionalen Kriege zu Atomkriegen.',
        'Karacsitól Kalkuttáig, Teherántól Iszfahánig a regionális háborúk is atomháborúvá válnak.',
      ),
    },
    ...russiaSecond,
    ...usSecond,
    { kind: 'camera', t: 5300, center: [20, 40], zoom: 1.5, durationSec: 6 },
    {
      kind: 'caption', t: 5400, durationSec: 1500,
      text: L(
        'A second wave from submarines that survived the first hour strikes cities that are already burning.',
        'Eine zweite Welle von U-Booten, die die erste Stunde überstanden haben, trifft Städte, die bereits brennen.',
        'Az első órát túlélt tengeralattjárókról indított második hullám olyan városokat sújt, amelyek már lángokban állnak.',
      ),
    },
    {
      kind: 'log', t: 8000, severity: 'info',
      text: L('No further launches detected.', 'Keine weiteren Starts registriert.', 'További indítást nem észleltek.'),
    },
    {
      kind: 'caption', t: 8100, durationSec: 1300,
      text: L(
        'Three hours after the first launch, many of the largest cities of the Northern Hemisphere have been struck, and fallout drifts downwind from the missile fields.',
        'Drei Stunden nach dem ersten Start sind viele der größten Städte der Nordhalbkugel getroffen, und von den Raketenfeldern zieht Fallout mit dem Wind.',
        'Három órával az első indítás után az északi félteke legnagyobb városai közül sokat találat ért, a rakétamezők felől pedig a széllel sodródik a radioaktív csapadék.',
      ),
    },
    {
      kind: 'caption', t: 9400, durationSec: 1400,
      text: L(
        'Published studies (Robock, Toon and colleagues) estimate that a war of this size could loft about 150 million tonnes of soot into the stratosphere: enough to cool the Earth by several degrees for a decade, a nuclear winter. One study estimates that the famine that follows could kill more than five billion people.',
        'Veröffentlichte Studien (Robock, Toon und Kollegen) schätzen, dass ein Krieg dieser Größe etwa 150 Millionen Tonnen Ruß in die Stratosphäre tragen könnte: genug, um die Erde für ein Jahrzehnt um mehrere Grad abzukühlen – ein nuklearer Winter. Eine Studie schätzt, dass die folgende Hungersnot mehr als fünf Milliarden Menschen töten könnte.',
        'Publikált tanulmányok (Robock, Toon és munkatársaik) becslése szerint egy ilyen méretű háború mintegy 150 millió tonna kormot juttathat a sztratoszférába: ez elég ahhoz, hogy a Föld egy évtizedre több fokkal lehűljön – ez a nukleáris tél. Egy tanulmány becslése szerint az ezt követő éhínség több mint ötmilliárd ember halálát okozhatja.',
      ),
    },
  ],
};
