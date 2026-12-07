// NATO–Russia, 2028. An escalation path widely discussed in public analyses (e.g. Princeton SGS "Plan A", 2019;
// the "escalate to de-escalate" debate): a conventional war in the Baltic region, a nuclear demonstration shot,
// a theatre exchange in Europe, then strategic exchanges. Arsenal sizes from FAS 2025. Targets are cities and
// generically described military sites at approximate public locations; this is not a model of any war plan.
import { haversineKm, type LngLat } from '../sim/geo';
import type { Scenario } from '../sim/types';
import { ARSENALS } from './arsenals';
import { H, L, city, field, nearest, wave, type Launcher } from './build';
import { EU_CITY, EU_SITE, LAUNCH, PATROL, RU_CITY, RU_SITE, US_CITY, US_SITE, type Place } from './places';

// ------------------------------------------------------------------------------------------------ launchers

/** Russian short-range missile areas facing NATO: Kaliningrad, Belarus, Leningrad, Bryansk and Kursk regions. */
const RU_THEATRE_FROM: LngLat[] = [LAUNCH.ruKaliningrad, LAUNCH.ruBelarus, LAUNCH.ruLuga, LAUNCH.ruBryansk, LAUNCH.ruKursk];
/** Short-range ballistic missiles reach about 500 km; beyond that, ground- and air-launched cruise missiles. */
const ruTheatre: Launcher = (p) => {
  const from = nearest(RU_THEATRE_FROM, p.at);
  const d = haversineKm(from, p.at);
  return { carrier: d < 120 ? 'tactical' : d <= 500 ? 'srbm' : 'cruise', from };
};
/** US gravity bombs carried by NATO aircraft from bases in Germany, Italy and Britain. */
const NATO_AIR_FROM: LngLat[] = [LAUNCH.usEuropeAir, LAUNCH.usItalyAir, LAUNCH.ukLakenheathAir];
const natoAir: Launcher = (p) => ({ carrier: 'fighter', from: nearest(NATO_AIR_FROM, p.at) });
/** French air-launched cruise missiles from Rafale aircraft. */
const frenchAir: Launcher = () => ({ carrier: 'cruise', from: LAUNCH.frSaintDizierAir });

const RU_ICBM_FROM: LngLat[] = [
  LAUNCH.ruKozelsk, LAUNCH.ruTatishchevo, LAUNCH.ruDombarovsky, LAUNCH.ruUzhur,
  LAUNCH.ruTeykovo, LAUNCH.ruYoshkarOla, LAUNCH.ruNovosibirsk, LAUNCH.ruIrkutsk,
];
/** Russian intercontinental missiles (also used against Europe, at shorter range). */
const ruIcbm: Launcher = (_p, i) => ({ carrier: 'icbm', from: RU_ICBM_FROM[i % RU_ICBM_FROM.length]! });
/** Russian submarines: the North Atlantic for the US east coast, the Barents Sea otherwise. */
const ruSlbm: Launcher = (p) => ({ carrier: 'slbm', from: p.at[0] < -60 && p.at[0] > -100 ? PATROL.ruNorthAtlantic : PATROL.ruBarentsSea });
/** Air-launched cruise missiles from bombers over the Norwegian Sea. */
const ruBomber: Launcher = () => ({ carrier: 'cruise', from: LAUNCH.ruBomberNorwegianSea });

const US_ICBM_FROM: LngLat[] = [LAUNCH.usMontana, LAUNCH.usNorthDakota, LAUNCH.usWyoming];
const usIcbm: Launcher = (_p, i) => ({ carrier: 'icbm', from: US_ICBM_FROM[i % US_ICBM_FROM.length]! });
const usSlbm: Launcher = (p, i) => ({ carrier: 'slbm', from: p.at[0] > 90 ? PATROL.usPacific : i % 2 === 0 ? PATROL.usNorwegianSea : PATROL.usAtlantic });
const ukSlbm: Launcher = () => ({ carrier: 'slbm', from: PATROL.ukNorthAtlantic });
const frSlbm: Launcher = () => ({ carrier: 'slbm', from: PATROL.frBayOfBiscay });

// ------------------------------------------------------------------------------------------------ waves

const E = EU_SITE;
const EC = EU_CITY;
const R = RU_SITE;
const RC = RU_CITY;
const U = US_SITE;
const UC = US_CITY;

/** The first nuclear weapon: a single low-yield burst over the sea, meant as a warning. */
const DEMONSTRATION: Place = {
  name: L('Baltic Sea, west of Liepāja', 'Ostsee westlich von Liepāja', 'Balti-tenger, Liepājától nyugatra'),
  at: [19.0, 56.2],
};
const demonstration = wave({
  actor: 'russia', t0: 1.5 * H, t1: 1.5 * H, yields: [10], spreadKm: 0,
  launcher: () => ({ carrier: 'srbm', from: LAUNCH.ruKaliningrad }),
  strikes: [{ place: DEMONSTRATION, n: 1 }],
});

/** Low-yield submarine-launched warheads on the units that fired. */
const natoResponse = wave({
  actor: 'usa', t0: 2 * H, t1: 2 * H + 120, yields: [8], spreadKm: 0.5,
  launcher: () => ({ carrier: 'slbm', from: PATROL.usNorwegianSea }),
  strikes: [{ place: R.kaliningradMissile, n: 1 }, { place: R.chkalovskAir, n: 1 }],
});

/** Russian theatre strikes on NATO forces, air bases, ports and missile defence sites. */
const russiaTheatre = wave({
  actor: 'russia', t0: 2.5 * H, t1: 3.4 * H, yields: [10, 50, 20, 100], launcher: ruTheatre, spreadKm: 2,
  strikes: [
    { place: E.tapaGarrison, n: 10, spreadKm: 4 },
    { place: E.adaziGarrison, n: 10, spreadKm: 4 },
    { place: E.ruklaGarrison, n: 10, spreadKm: 4 },
    { place: E.orzyszArmour, n: 12, spreadKm: 5 },
    { place: E.suwalkiArmour, n: 12, spreadKm: 5 },
    { place: E.elblagGarrison, n: 6 },
    { place: E.amariAir, n: 6 },
    { place: E.siauliaiAir, n: 6 },
    { place: E.lielvardeAir, n: 6 },
    { place: E.laskAir, n: 6 },
    { place: E.powidzAir, n: 6 },
    { place: E.rzeszowAir, n: 6 },
    { place: E.redzikowoDefence, n: 4, burst: 'surface' },
    { place: E.gdanskNaval, n: 6 },
    { place: E.klaipedaNaval, n: 6 },
    { place: E.ramsteinAir, n: 6 },
    { place: E.buchelAir, n: 5 },
    { place: E.kleineBrogelAir, n: 5 },
    { place: E.volkelAir, n: 5 },
    { place: E.avianoAir, n: 5 },
    { place: E.ghediAir, n: 5 },
    { place: E.lakenheathAir, n: 5 },
    { place: E.grafenwoehrGarrison, n: 6 },
    { place: E.monsCommand, n: 4, burst: 'surface' },
    { place: E.deveseluDefence, n: 4, burst: 'surface' },
    { place: E.kogalniceanuAir, n: 5 },
    { place: E.saintDizierAir, n: 4 },
  ],
});

/** Russian bombers' cruise missiles on British bases (long flight from the Norwegian Sea). */
const russiaBombers = wave({
  actor: 'russia', t0: 2.8 * H, t1: 3.1 * H, yields: [200, 450], launcher: ruBomber, spreadKm: 2,
  strikes: [
    { place: E.faslaneSsbn, n: 4, burst: 'surface' },
    { place: E.fylingdalesRadar, n: 2 },
    { place: E.lakenheathAir, n: 4 },
  ],
});

/** NATO aircraft and French cruise missiles on Russian forces in Kaliningrad, Belarus and western Russia. */
const natoTheatre = wave({
  actor: 'usa', t0: 2.6 * H, t1: 2.9 * H, yields: [10, 50, 170], launcher: natoAir, spreadKm: 2,
  strikes: [
    { place: R.kaliningradArmour, n: 8, spreadKm: 5 },
    { place: R.gusevGarrison, n: 6 },
    { place: R.baltiyskNaval, n: 5 },
    { place: R.chkalovskAir, n: 4 },
    { place: R.kaliningradMissile, n: 5 },
    { place: R.grodnoArmour, n: 8, spreadKm: 5 },
    { place: R.lidaAir, n: 5 },
    { place: R.baranovichiAir, n: 5 },
    { place: R.pskovGarrison, n: 6 },
    { place: R.lugaMissile, n: 5 },
    { place: R.smolenskGarrison, n: 4 },
    { place: R.bryanskGarrison, n: 4 },
  ],
});
const franceTheatre = wave({
  actor: 'france', t0: 2.7 * H, t1: 3.0 * H, yields: [300], launcher: frenchAir, spreadKm: 2,
  strikes: [
    { place: R.kaliningradArmour, n: 2 },
    { place: R.chkalovskAir, n: 2 },
    { place: R.lidaAir, n: 2 },
    { place: R.pskovGarrison, n: 2 },
    { place: R.lugaMissile, n: 2 },
  ],
});

/** Russian strategic counterforce: US missile fields, bombers, submarines and command, and European bases. */
const russiaCounterforce = wave({
  actor: 'russia', t0: 3.75 * H, t1: 4.0 * H, yields: [800, 500, 150, 800], launcher: ruIcbm, spreadKm: 2,
  strikes: [
    field(U.malmstromIcbm, 200, 70),
    field(U.minotIcbm, 200, 60),
    field(U.warrenIcbm, 200, 75),
    { place: U.omahaCommand, n: 4, burst: 'surface' },
    { place: U.coloradoCommand, n: 4, burst: 'surface' },
    { place: U.barksdaleBomber, n: 4 },
    { place: U.whitemanBomber, n: 4 },
    { place: U.minotBomber, n: 4 },
    { place: U.ellsworthBomber, n: 3 },
    { place: U.dyessBomber, n: 3 },
    { place: U.vandenbergAir, n: 2 },
    { place: U.bealeRadar, n: 2 },
    { place: U.pituffikRadar, n: 2 },
    { place: E.ileLongueSsbn, n: 4, burst: 'surface' },
    { place: E.buchelAir, n: 2 },
    { place: E.kleineBrogelAir, n: 2 },
    { place: E.volkelAir, n: 2 },
    { place: E.avianoAir, n: 2 },
    { place: E.ramsteinAir, n: 2 },
    { place: E.saintDizierAir, n: 2 },
    { place: E.istresAir, n: 3 },
    { place: E.rotaNaval, n: 3 },
    { place: E.naplesNaval, n: 3 },
    { place: E.soudaNaval, n: 2 },
    { place: E.incirlikAir, n: 3 },
    { place: E.monsCommand, n: 2, burst: 'surface' },
  ],
});
const russiaCounterforceSea = wave({
  actor: 'russia', t0: 3.8 * H, t1: 4.1 * H, yields: [100, 100, 455], launcher: ruSlbm, spreadKm: 2,
  strikes: [
    { place: U.kingsBaySsbn, n: 9 },
    { place: U.bangorSsbn, n: 9 },
    { place: U.norfolkNaval, n: 8 },
    { place: U.sanDiegoNaval, n: 6 },
    { place: U.capeCodRadar, n: 3 },
    { place: U.travisAir, n: 4 },
    { place: U.lewisMcChordAir, n: 4 },
    { place: U.elmendorfAir, n: 4 },
  ],
});

/** US strategic counterforce on Russian missile forces, bombers, submarines and command. */
const usCounterforce = wave({
  actor: 'usa', t0: 3.85 * H, t1: 4.1 * H, yields: [300, 335, 300], launcher: usIcbm, spreadKm: 2,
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
  actor: 'usa', t0: 3.9 * H, t1: 4.2 * H, yields: [90, 90, 455], launcher: usSlbm, spreadKm: 2,
  strikes: [
    { place: R.gadzhiyevoSsbn, n: 12 },
    { place: R.vilyuchinskSsbn, n: 12 },
    { place: R.severomorskNaval, n: 9 },
    { place: R.sevastopolNaval, n: 6 },
    { place: R.novorossiyskNaval, n: 6 },
    { place: R.vladivostokNaval, n: 8 },
    { place: R.engelsBomber, n: 8 },
    { place: R.ukrainkaBomber, n: 8 },
    { place: R.olenyaBomber, n: 8 },
    { place: R.shaykovkaBomber, n: 8 },
    { place: R.lipetskAir, n: 6 },
    { place: R.voronezhAir, n: 6 },
    { place: R.millerovoAir, n: 6 },
    { place: R.smolenskGarrison, n: 4 },
    { place: R.bryanskGarrison, n: 4 },
  ],
});

/** Countervalue: cities. */
const russiaCities = wave({
  actor: 'russia', t0: 4.6 * H, t1: 5.0 * H, yields: [800, 500, 100, 800, 455], launcher: (p, i, at) => (i % 3 === 2 ? ruSlbm(p, i, at) : ruIcbm(p, i, at)), spreadKm: 4,
  strikes: [
    city(UC.washington, 12), city(UC.newYork, 18), city(UC.losAngeles, 14), city(UC.chicago, 12),
    city(UC.houston, 9), city(UC.philadelphia, 7), city(UC.phoenix, 6), city(UC.sanFrancisco, 8),
    city(UC.seattle, 7), city(UC.sanDiego, 5), city(UC.dallas, 7), city(UC.boston, 7),
    city(UC.atlanta, 6), city(UC.miami, 5), city(UC.detroit, 5), city(UC.denver, 5),
    city(UC.minneapolis, 4), city(UC.stLouis, 4), city(UC.portland, 3), city(UC.baltimore, 4),
    city(UC.pittsburgh, 3), city(UC.kansasCity, 3), city(UC.sacramento, 3), city(UC.norfolk, 3),
    city(EC.london, 14), city(EC.paris, 12), city(EC.berlin, 10), city(EC.warsaw, 8),
    city(EC.brussels, 6), city(EC.hamburg, 6), city(EC.munich, 6), city(EC.frankfurt, 6),
    city(EC.rome, 6), city(EC.milan, 5), city(EC.madrid, 6), city(EC.amsterdam, 5),
    city(EC.birmingham, 4), city(EC.manchester, 4), city(EC.glasgow, 3), city(EC.lyon, 3),
    city(EC.marseille, 3), city(EC.vilnius, 3), city(EC.riga, 3), city(EC.tallinn, 3),
  ],
});
const usCities = wave({
  actor: 'usa', t0: 4.65 * H, t1: 5.0 * H, yields: [90, 455, 90, 300], launcher: (p, i, at) => (i % 3 === 0 ? usIcbm(p, i, at) : usSlbm(p, i, at)), spreadKm: 4,
  strikes: [
    city(RC.moscow, 30), city(RC.stPetersburg, 16), city(RC.novosibirsk, 7), city(RC.yekaterinburg, 7),
    city(RC.kazan, 6), city(RC.nizhnyNovgorod, 6), city(RC.chelyabinsk, 6), city(RC.samara, 6),
    city(RC.omsk, 5), city(RC.rostov, 6), city(RC.ufa, 5), city(RC.krasnoyarsk, 5),
    city(RC.perm, 5), city(RC.voronezh, 5), city(RC.volgograd, 5), city(RC.saratov, 5),
    city(RC.murmansk, 3), city(RC.kaliningrad, 4), city(RC.vladivostok, 4), city(RC.irkutsk, 4),
    city(RC.tula, 4), city(RC.yaroslavl, 4), city(RC.khabarovsk, 4), city(RC.minsk, 5),
  ],
});
const ukCities = wave({
  actor: 'uk', t0: 4.7 * H, t1: 4.9 * H, yields: [100], launcher: ukSlbm, spreadKm: 4,
  strikes: [city(RC.moscow, 24), city(RC.stPetersburg, 12), city(RC.nizhnyNovgorod, 4), city(RC.kazan, 4), city(RC.voronezh, 4)],
});
const franceCities = wave({
  actor: 'france', t0: 4.7 * H, t1: 4.9 * H, yields: [100], launcher: frSlbm, spreadKm: 4,
  strikes: [city(RC.moscow, 24), city(RC.stPetersburg, 10), city(RC.samara, 4), city(RC.rostov, 4), city(RC.volgograd, 4), city(RC.yekaterinburg, 4)],
});

// ------------------------------------------------------------------------------------------------ scenario

export const natoRussia: Scenario = {
  id: 'nato-russia',
  type: 'real',
  year: 2028,
  title: L('NATO–Russia', 'NATO–Russland', 'NATO–Oroszország'),
  summary: L(
    'A clash over the Baltic becomes a war in Europe. A single warning shot leads, within six hours, to a nuclear exchange of more than 2,000 warheads across Europe, Russia and North America.',
    'Ein Zwischenfall über der Ostsee wird zum Krieg in Europa. Ein einzelner Warnschuss führt binnen sechs Stunden zu einem Atomkrieg mit mehr als 2000 Sprengköpfen in Europa, Russland und Nordamerika.',
    'Egy balti-tengeri incidensből háború lesz Európában. Egyetlen figyelmeztető lövés hat órán belül több mint 2000 robbanófejes atomháborúhoz vezet Európában, Oroszországban és Észak-Amerikában.',
  ),
  startUtc: '2028-02-17T21:00:00Z',
  durationSec: 6 * H,
  seed: 2028,
  actors: [
    { id: 'russia', name: L('Russia', 'Russland', 'Oroszország'), color: [235, 84, 60], countries: ['RUS', 'BLR'], warheads: ARSENALS.russia },
    { id: 'usa', name: L('United States', 'Vereinigte Staaten', 'Egyesült Államok'), color: [110, 170, 255], countries: ['USA'], warheads: ARSENALS.usa },
    { id: 'uk', name: L('United Kingdom', 'Vereinigtes Königreich', 'Egyesült Királyság'), color: [150, 200, 255], countries: ['GBR'], warheads: ARSENALS.uk },
    { id: 'france', name: L('France', 'Frankreich', 'Franciaország'), color: [130, 140, 255], countries: ['FRA'], warheads: ARSENALS.france },
  ],
  events: [
    // ---- conventional war
    { kind: 'camera', t: 0, center: [22.5, 55.5], zoom: 5.0, durationSec: 0 },
    {
      kind: 'caption', t: 5, durationSec: 1500,
      text: L(
        'Night over the Baltic Sea. A Russian fighter and a NATO patrol aircraft collide; both crews are killed. Each side accuses the other.',
        'Nacht über der Ostsee. Ein russischer Kampfjet und ein NATO-Aufklärungsflugzeug stoßen zusammen; beide Besatzungen sterben. Jede Seite beschuldigt die andere.',
        'Éjszaka a Balti-tenger felett. Egy orosz vadászgép és egy NATO-járőrgép összeütközik; mindkét személyzet meghal. A felek egymást vádolják.',
      ),
    },
    { kind: 'defcon', t: 10, level: 4 },
    {
      kind: 'log', t: 900, severity: 'warn',
      text: L(
        'Russian forces in Kaliningrad and Belarus are placed on high alert.',
        'Russische Streitkräfte in Kaliningrad und Belarus werden in hohe Alarmbereitschaft versetzt.',
        'A kalinyingrádi és fehéroroszországi orosz erőket fokozott készültségbe helyezik.',
      ),
    },
    { kind: 'defcon', t: 1800, level: 3 },
    {
      kind: 'caption', t: 1800, durationSec: 1700,
      text: L(
        'Russian units cross into Lithuania and Latvia to close the gap between Belarus and Kaliningrad. NATO invokes collective defence.',
        'Russische Einheiten dringen nach Litauen und Lettland vor, um die Lücke zwischen Belarus und Kaliningrad zu schließen. Die NATO ruft den Bündnisfall aus.',
        'Orosz egységek nyomulnak be Litvániába és Lettországba, hogy lezárják a Fehéroroszország és Kalinyingrád közötti folyosót. A NATO kollektív védelmi esetet hirdet.',
      ),
    },
    {
      kind: 'log', t: 2400, severity: 'warn',
      text: L(
        'Heavy fighting near Suwałki and Šiauliai. NATO aircraft strike Russian air defences in Kaliningrad.',
        'Schwere Kämpfe bei Suwałki und Šiauliai. NATO-Flugzeuge greifen die russische Luftabwehr in Kaliningrad an.',
        'Súlyos harcok Suwałki és Šiauliai közelében. NATO-repülőgépek csapást mérnek a kalinyingrádi orosz légvédelemre.',
      ),
    },
    {
      kind: 'caption', t: 3600, durationSec: 1700,
      text: L(
        'NATO reinforcements advance. Russian forces in Kaliningrad are cut off. Moscow warns that the survival of the state is at stake.',
        'NATO-Verstärkungen rücken vor. Die russischen Truppen in Kaliningrad sind abgeschnitten. Moskau warnt, das Überleben des Staates stehe auf dem Spiel.',
        'A NATO-erősítések előrenyomulnak. A kalinyingrádi orosz erőket elvágják. Moszkva figyelmeztet: az állam fennmaradása a tét.',
      ),
    },
    { kind: 'defcon', t: 4800, level: 2 },
    {
      kind: 'log', t: 4800, severity: 'critical',
      text: L(
        'Russian short-range missile units in Kaliningrad receive nuclear warheads.',
        'Russische Kurzstreckenraketen-Einheiten in Kaliningrad erhalten nukleare Sprengköpfe.',
        'A kalinyingrádi orosz rövid hatótávolságú rakétaegységek nukleáris robbanófejeket kapnak.',
      ),
    },

    // ---- warning shot
    { kind: 'camera', t: 1.5 * H - 30, center: [20.0, 55.6], zoom: 6.4, durationSec: 3 },
    {
      kind: 'caption', t: 1.5 * H, durationSec: 1700,
      text: L(
        'A single 10-kiloton warhead detonates over the Baltic Sea. It is meant as a warning: stop, or the next ones will not fall on water.',
        'Ein einzelner 10-Kilotonnen-Sprengkopf detoniert über der Ostsee. Er ist als Warnung gedacht: Haltet an, sonst fallen die nächsten nicht ins Wasser.',
        'Egyetlen 10 kilotonnás robbanófej robban a Balti-tenger felett. Figyelmeztetésnek szánják: álljanak meg, különben a következők nem a vízbe hullanak.',
      ),
    },
    ...demonstration,
    {
      kind: 'caption', t: 1.5 * H + 1800, durationSec: 1500,
      text: L(
        'NATO must answer within the hour. Not answering could invite more; answering could start what the warning threatened.',
        'Die NATO muss binnen einer Stunde antworten. Keine Antwort könnte zu weiteren Schlägen einladen; eine Antwort könnte auslösen, was die Warnung androhte.',
        'A NATO-nak egy órán belül válaszolnia kell. Ha nem válaszol, újabb csapásokat kockáztat; ha válaszol, azt indíthatja el, amivel a figyelmeztetés fenyegetett.',
      ),
    },
    { kind: 'camera', t: 2 * H - 30, center: [20.8, 55.0], zoom: 6.2, durationSec: 3 },
    {
      kind: 'caption', t: 2 * H, durationSec: 1700,
      text: L(
        'NATO answers with two low-yield warheads, launched from a submarine, on the units that fired.',
        'Die NATO antwortet mit zwei Sprengköpfen geringer Sprengkraft, von einem U-Boot gestartet, auf die Einheiten, die gefeuert haben.',
        'A NATO két kis hatóerejű, tengeralattjáróról indított robbanófejjel válaszol, a tüzelő egységekre.',
      ),
    },
    ...natoResponse,
    { kind: 'defcon', t: 2 * H + 600, level: 1 },

    // ---- theatre exchange
    { kind: 'camera', t: 2.5 * H - 30, center: [17.0, 52.5], zoom: 4.3, durationSec: 4 },
    {
      kind: 'caption', t: 2.5 * H, durationSec: 2400,
      text: L(
        'Russia strikes NATO forces, air bases and ports across Europe with short-range missiles and cruise missiles. The exchange spreads faster than either side planned.',
        'Russland greift NATO-Truppen, Luftwaffenstützpunkte und Häfen in ganz Europa mit Kurzstrecken- und Marschflugkörpern an. Der Schlagabtausch weitet sich schneller aus, als eine der Seiten geplant hatte.',
        'Oroszország rövid hatótávolságú rakétákkal és robotrepülőgépekkel támadja a NATO csapatait, légibázisait és kikötőit Európa-szerte. A csapásváltás gyorsabban terjed, mint ahogy bármelyik fél tervezte.',
      ),
    },
    ...russiaTheatre,
    {
      kind: 'log', t: 2.6 * H, severity: 'critical',
      text: L(
        'NATO aircraft, including allied air forces under nuclear sharing, take off with US nuclear bombs.',
        'NATO-Flugzeuge, darunter Verbündete im Rahmen der nuklearen Teilhabe, starten mit US-Atombomben.',
        'NATO-repülőgépek – köztük a nukleáris megosztásban részt vevő szövetséges légierők gépei – amerikai atombombákkal szállnak fel.',
      ),
    },
    ...natoTheatre,
    ...franceTheatre,
    ...russiaBombers,
    {
      kind: 'caption', t: 3.1 * H, durationSec: 1800,
      text: L(
        'Most targets are military, but many bases lie beside towns. In Poland and the Baltic states, whole regions are under fallout.',
        'Die meisten Ziele sind militärisch, doch viele Stützpunkte liegen neben Städten. In Polen und im Baltikum liegen ganze Regionen unter Fallout.',
        'A célpontok többsége katonai, de sok bázis városok mellett fekszik. Lengyelországban és a balti államokban egész régiókat borít radioaktív csapadék.',
      ),
    },
    {
      kind: 'log', t: 3.5 * H, severity: 'critical',
      text: L(
        'Early-warning radars report preparations at Russian missile fields. US strategic forces ordered to launch.',
        'Frühwarnradare melden Vorbereitungen in russischen Raketenfeldern. US-Strategiestreitkräften wird der Start befohlen.',
        'A korai előrejelző radarok előkészületeket jeleznek az orosz rakétamezőkön. Az amerikai hadászati erők indítási parancsot kapnak.',
      ),
    },

    // ---- strategic counterforce
    { kind: 'camera', t: 3.75 * H - 30, center: [-30, 58], zoom: 1.9, durationSec: 5 },
    {
      kind: 'caption', t: 3.75 * H, durationSec: 2400,
      text: L(
        'The strategic exchange begins. Each side aims first at the other’s missiles, bombers and submarine bases, hoping to limit what can still be launched against it.',
        'Der strategische Schlagabtausch beginnt. Jede Seite zielt zuerst auf die Raketen, Bomber und U-Boot-Stützpunkte der anderen, in der Hoffnung, zu begrenzen, was noch gegen sie gestartet werden kann.',
        'Megkezdődik a hadászati csapásváltás. Mindkét fél először a másik rakétáit, bombázóit és tengeralattjáró-bázisait veszi célba, abban a reményben, hogy korlátozhatja, mit indíthatnak még ellene.',
      ),
    },
    ...russiaCounterforce,
    ...russiaCounterforceSea,
    ...usCounterforce,
    ...usCounterforceSea,
    {
      kind: 'log', t: 4.0 * H, severity: 'critical',
      text: L(
        'Well over a thousand strategic warheads in flight over the Arctic and the North Atlantic.',
        'Weit über tausend strategische Sprengköpfe im Flug über der Arktis und dem Nordatlantik.',
        'Jóval több mint ezer hadászati robbanófej repül az Északi-sarkvidék és az Észak-atlanti-óceán felett.',
      ),
    },
    {
      kind: 'caption', t: 4.3 * H, durationSec: 1700,
      text: L(
        'Missile fields in Montana, North Dakota and Wyoming are struck with surface bursts. Their fallout will cover much of the American Midwest.',
        'Die Raketenfelder in Montana, North Dakota und Wyoming werden mit Bodendetonationen getroffen. Ihr Fallout wird große Teile des Mittleren Westens bedecken.',
        'A montanai, észak-dakotai és wyomingi rakétamezőket földfelszíni robbanások érik. A radioaktív csapadék az amerikai Közép-Nyugat nagy részét beborítja.',
      ),
    },

    // ---- countervalue
    { kind: 'camera', t: 4.6 * H - 30, center: [-25, 50], zoom: 1.7, durationSec: 5 },
    {
      kind: 'caption', t: 4.6 * H, durationSec: 2400,
      text: L(
        'With command systems failing, the remaining forces are launched at cities, as their standing orders foresee.',
        'Da die Führungssysteme versagen, werden die verbleibenden Kräfte gegen Städte eingesetzt, wie es ihre Befehle vorsehen.',
        'Mivel a vezetési rendszerek összeomlanak, a megmaradt erőket városok ellen indítják, ahogy állandó parancsaik előírják.',
      ),
    },
    ...russiaCities,
    ...usCities,
    ...ukCities,
    ...franceCities,
    {
      kind: 'log', t: 4.75 * H, severity: 'critical',
      text: L(
        'British and French submarines launch against Moscow and Saint Petersburg.',
        'Britische und französische U-Boote starten gegen Moskau und Sankt Petersburg.',
        'Brit és francia tengeralattjárók indítanak Moszkva és Szentpétervár ellen.',
      ),
    },
    {
      kind: 'caption', t: 5.2 * H, durationSec: 1800,
      text: L(
        'Within half an hour, many of the largest cities of Europe, Russia and the United States are struck.',
        'Innerhalb einer halben Stunde werden viele der größten Städte Europas, Russlands und der Vereinigten Staaten getroffen.',
        'Fél órán belül Európa, Oroszország és az Egyesült Államok legnagyobb városai közül sokat találat ér.',
      ),
    },

    // ---- aftermath
    { kind: 'camera', t: 5.5 * H, center: [-20, 50], zoom: 1.6, durationSec: 6 },
    {
      kind: 'log', t: 5.5 * H, severity: 'info',
      text: L('No further launches detected.', 'Keine weiteren Starts registriert.', 'További indítást nem észleltek.'),
    },
    {
      kind: 'caption', t: 5.55 * H, durationSec: 1600,
      text: L(
        'Six hours after a collision over the sea, the war is over. Burning cities send smoke into the stratosphere; studies of exchanges of this size foresee years of colder, darker summers.',
        'Sechs Stunden nach einem Zusammenstoß über dem Meer ist der Krieg vorbei. Brennende Städte schicken Rauch in die Stratosphäre; Studien zu Konflikten dieser Größe sagen Jahre mit kälteren, dunkleren Sommern voraus.',
        'Hat órával egy tenger feletti ütközés után véget ér a háború. Az égő városok füstje a sztratoszférába száll; az ilyen méretű csapásváltásokról készült tanulmányok évekig tartó hidegebb, sötétebb nyarakat jeleznek előre.',
      ),
    },
  ],
};
