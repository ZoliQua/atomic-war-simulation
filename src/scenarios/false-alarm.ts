// False alarm, 2026. A nuclear war with no political cause: a fault in an early-warning system, read under a
// launch-under-attack posture. The decision times follow public descriptions of both states' alert postures and
// missile flight times (e.g. the Union of Concerned Scientists and Global Zero on "hair-trigger" alert; the
// 1983 Soviet early-warning incident). Targets are generic site descriptions and cities; this is not either
// state's war plan.
import type { LngLat } from '../sim/geo';
import type { Scenario } from '../sim/types';
import { ARSENALS } from './arsenals';
import { H, L, ballistic, city, field, wave, type Launcher } from './build';
import { LAUNCH, PATROL, RU_CITY, RU_SITE, US_CITY, US_SITE } from './places';

// ------------------------------------------------------------------------------------------------ launchers

const RU_ICBM_FROM: LngLat[] = [
  LAUNCH.ruKozelsk, LAUNCH.ruTatishchevo, LAUNCH.ruDombarovsky, LAUNCH.ruUzhur,
  LAUNCH.ruTeykovo, LAUNCH.ruYoshkarOla, LAUNCH.ruNovosibirsk, LAUNCH.ruIrkutsk,
];
const US_ICBM_FROM: LngLat[] = [LAUNCH.usMontana, LAUNCH.usNorthDakota, LAUNCH.usWyoming];

const ruIcbm: Launcher = (p, i) => ballistic(RU_ICBM_FROM[i % RU_ICBM_FROM.length]!, p.at);
/** Pacific coast and Alaska from the Sea of Okhotsk, everything else from the Barents Sea. */
const ruSlbm: Launcher = (p) => ({ carrier: 'slbm', from: p.at[0] < -110 ? PATROL.ruOkhotsk : PATROL.ruBarentsSea });
const usIcbm: Launcher = (p, i) => ballistic(US_ICBM_FROM[i % US_ICBM_FROM.length]!, p.at);
/** Far East from the Pacific, the rest from the Norwegian Sea and the North Atlantic. */
const usSlbm: Launcher = (p, i) => ({ carrier: 'slbm', from: p.at[0] > 90 ? PATROL.usPacific : i % 2 === 0 ? PATROL.usNorwegianSea : PATROL.usAtlantic });

// ------------------------------------------------------------------------------------------------ waves

const US = US_SITE;
const UC = US_CITY;
const RU = RU_SITE;
const RC = RU_CITY;

/** Russian ICBMs: launched "under attack" at US missile fields, bombers, command and the capital. */
const russiaIcbm = wave({
  actor: 'russia', t0: 480, t1: 780, yields: [800, 500, 800, 150], launcher: ruIcbm, spreadKm: 2,
  strikes: [
    field(US.malmstromIcbm, 85, 70),
    field(US.minotIcbm, 85, 60),
    field(US.warrenIcbm, 85, 75),
    { place: US.omahaCommand, n: 3, burst: 'surface' },
    { place: US.coloradoCommand, n: 3, burst: 'surface' },
    { place: US.barksdaleBomber, n: 3 },
    { place: US.whitemanBomber, n: 3 },
    { place: US.minotBomber, n: 3 },
    { place: US.ellsworthBomber, n: 2 },
    { place: US.dyessBomber, n: 2 },
    { place: US.vandenbergAir, n: 2 },
    { place: US.bealeRadar, n: 1 },
    city(UC.washington, 8),
  ],
});

/** Russian submarine-launched missiles: submarine bases, ports, coastal radars and cities. */
const russiaSlbm = wave({
  actor: 'russia', t0: 600, t1: 1080, yields: [100, 100, 455], launcher: ruSlbm, spreadKm: 2,
  strikes: [
    { place: US.kingsBaySsbn, n: 4 },
    { place: US.bangorSsbn, n: 4 },
    { place: US.norfolkNaval, n: 3 },
    { place: US.sanDiegoNaval, n: 3 },
    { place: US.capeCodRadar, n: 1 },
    { place: US.travisAir, n: 2 },
    { place: US.lewisMcChordAir, n: 2 },
    { place: US.elmendorfAir, n: 2 },
    city(UC.newYork, 9),
    city(UC.losAngeles, 8),
    city(UC.chicago, 7),
    city(UC.houston, 5),
    city(UC.philadelphia, 4),
    city(UC.sanFrancisco, 5),
    city(UC.seattle, 5),
    city(UC.boston, 4),
    city(UC.atlanta, 4),
    city(UC.dallas, 4),
    city(UC.detroit, 3),
    city(UC.sanDiego, 3),
    city(UC.denver, 3),
    city(UC.miami, 3),
    city(UC.baltimore, 3),
    city(UC.minneapolis, 2),
    city(UC.stLouis, 2),
    city(UC.pittsburgh, 2),
    city(UC.portland, 2),
  ],
});

/** US ICBMs, launched before the incoming warheads arrive: Russian missile forces, bases and command. */
const usIcbmWave = wave({
  actor: 'usa', t0: 1020, t1: 1320, yields: [300, 335, 300], launcher: usIcbm, spreadKm: 2,
  strikes: [
    field(RU.kozelskIcbm, 60, 25),
    field(RU.tatishchevoIcbm, 60, 35),
    field(RU.dombarovskyIcbm, 40, 35),
    field(RU.uzhurIcbm, 40, 30),
    { place: RU.teykovoIcbm, n: 15, spreadKm: 12 },
    { place: RU.yoshkarOlaIcbm, n: 15, spreadKm: 12 },
    { place: RU.novosibirskIcbm, n: 15, spreadKm: 12 },
    { place: RU.barnaulIcbm, n: 15, spreadKm: 12 },
    { place: RU.irkutskIcbm, n: 15, spreadKm: 12 },
    { place: RU.nizhnyTagilIcbm, n: 15, spreadKm: 12 },
    { place: RU.yuryaIcbm, n: 15, spreadKm: 12 },
    { place: RU.vypolzovoIcbm, n: 12, spreadKm: 10 },
    { place: RU.moscowCommand, n: 30, spreadKm: 12, burst: 'surface' },
    { place: RU.engelsBomber, n: 4 },
    { place: RU.ukrainkaBomber, n: 4 },
    { place: RU.olenyaBomber, n: 4 },
    { place: RU.shaykovkaBomber, n: 4 },
    { place: RU.lipetskAir, n: 3 },
    { place: RU.kurskAir, n: 3 },
    { place: RU.voronezhAir, n: 3 },
    { place: RU.millerovoAir, n: 3 },
    { place: RU.chkalovskAir, n: 3 },
    { place: RU.pskovGarrison, n: 3 },
    { place: RU.smolenskGarrison, n: 3 },
    { place: RU.bryanskGarrison, n: 3 },
    { place: RU.belgorodGarrison, n: 3 },
    { place: RU.kaliningradMissile, n: 3 },
    { place: RU.lugaMissile, n: 3 },
  ],
});

/** US submarine-launched missiles: naval bases, the capital region and cities. */
const usSlbmWave = wave({
  actor: 'usa', t0: 1080, t1: 1980, yields: [90, 90, 455], launcher: usSlbm, spreadKm: 2,
  strikes: [
    { place: RU.gadzhiyevoSsbn, n: 9 },
    { place: RU.vilyuchinskSsbn, n: 9 },
    { place: RU.severomorskNaval, n: 6 },
    { place: RU.baltiyskNaval, n: 4 },
    { place: RU.sevastopolNaval, n: 4 },
    { place: RU.novorossiyskNaval, n: 4 },
    { place: RU.vladivostokNaval, n: 6 },
    city(RC.moscow, 90),
    city(RC.stPetersburg, 41),
    city(RC.novosibirsk, 20),
    city(RC.yekaterinburg, 20),
    city(RC.kazan, 18),
    city(RC.nizhnyNovgorod, 18),
    city(RC.chelyabinsk, 18),
    city(RC.samara, 18),
    city(RC.omsk, 15),
    city(RC.rostov, 15),
    city(RC.ufa, 15),
    city(RC.krasnoyarsk, 15),
    city(RC.perm, 15),
    city(RC.voronezh, 14),
    city(RC.volgograd, 14),
    city(RC.saratov, 14),
    city(RC.murmansk, 8),
    city(RC.kaliningrad, 8),
    city(RC.vladivostok, 11),
    city(RC.irkutsk, 11),
    city(RC.tula, 11),
    city(RC.yaroslavl, 11),
    city(RC.khabarovsk, 11),
  ],
});

/** Limited follow-up from surviving submarines on both sides. */
const russiaFollowUp = wave({
  actor: 'russia', t0: 3900, t1: 4500, yields: [100, 455], launcher: ruSlbm, spreadKm: 3,
  strikes: [
    city(UC.phoenix, 4), city(UC.sacramento, 3), city(UC.kansasCity, 3), city(UC.norfolk, 3),
    city(UC.honolulu, 3), city(UC.anchorage, 2), city(UC.washington, 4), city(UC.chicago, 4),
  ],
});
const usFollowUp = wave({
  actor: 'usa', t0: 4200, t1: 4800, yields: [90, 455], launcher: usSlbm, spreadKm: 3,
  strikes: [
    city(RC.moscow, 8), city(RC.stPetersburg, 4), city(RC.minsk, 3), city(RC.yekaterinburg, 3),
    city(RC.novosibirsk, 3), city(RC.chelyabinsk, 3), city(RC.kazan, 2), city(RC.samara, 2),
  ],
});

// ------------------------------------------------------------------------------------------------ scenario

export const falseAlarm: Scenario = {
  id: 'false-alarm',
  type: 'real',
  year: 2026,
  title: L('False alarm', 'Fehlalarm', 'Téves riasztás'),
  summary: L(
    'An early-warning satellite reports five missiles that were never launched. Under a launch-on-warning posture, a sensor fault becomes a war of some 1,300 warheads in two hours.',
    'Ein Frühwarnsatellit meldet fünf Raketen, die nie gestartet wurden. Unter der Doktrin des Starts bei Warnung wird aus einem Sensorfehler binnen zwei Stunden ein Krieg mit rund 1300 Sprengköpfen.',
    'Egy korai előrejelző műhold öt rakétát jelez, amelyeket soha nem indítottak el. A riasztásra indítás doktrínája miatt egy érzékelőhiba két óra alatt mintegy 1300 robbanófejes háborúvá válik.',
  ),
  startUtc: '2026-11-03T00:10:00Z',
  durationSec: 2 * H,
  seed: 2026,
  actors: [
    { id: 'russia', name: L('Russia', 'Russland', 'Oroszország'), color: [235, 84, 60], countries: ['RUS'], warheads: ARSENALS.russia },
    { id: 'usa', name: L('United States', 'Vereinigte Staaten', 'Egyesült Államok'), color: [110, 170, 255], countries: ['USA'], warheads: ARSENALS.usa },
  ],
  events: [
    // ---- the warning
    { kind: 'camera', t: 0, center: [60, 60], zoom: 2.2, durationSec: 0 },
    {
      kind: 'caption', t: 5, durationSec: 110,
      text: L(
        '03:10 Moscow time. A Russian early-warning satellite reports the launch of five intercontinental missiles from the central United States.',
        '03:10 Uhr Moskauer Zeit. Ein russischer Frühwarnsatellit meldet den Start von fünf Interkontinentalraketen aus der Mitte der Vereinigten Staaten.',
        'Moszkvai idő szerint 03:10. Egy orosz korai előrejelző műhold öt interkontinentális rakéta indítását jelzi az Egyesült Államok középső részéről.',
      ),
    },
    { kind: 'defcon', t: 10, level: 4 },
    {
      kind: 'log', t: 20, severity: 'warn',
      text: L(
        'Satellite warning: 5 ICBM launches detected in Montana. Confidence: high.',
        'Satellitenwarnung: 5 Interkontinentalraketen-Starts in Montana erkannt. Zuverlässigkeit: hoch.',
        'Műholdas riasztás: 5 interkontinentális rakéta indítását észlelték Montanában. Megbízhatóság: magas.',
      ),
    },
    {
      kind: 'caption', t: 120, durationSec: 115,
      text: L(
        'If the warning is real, the missiles will arrive in about 25 minutes. Ground radars cannot see them for another ten.',
        'Ist die Warnung echt, schlagen die Raketen in etwa 25 Minuten ein. Die Bodenradare können sie erst in zehn Minuten erfassen.',
        'Ha a riasztás valós, a rakéták mintegy 25 perc múlva csapódnak be. A földi radarok csak tíz perc múlva látják őket.',
      ),
    },
    {
      kind: 'log', t: 150, severity: 'warn',
      text: L(
        'The duty officer reports the warning up the chain of command. Nothing in the political situation explains it.',
        'Der diensthabende Offizier meldet die Warnung weiter. Nichts an der politischen Lage erklärt sie.',
        'Az ügyeletes tiszt továbbjelenti a riasztást a parancsnoki láncon. A politikai helyzetben semmi sem magyarázza.',
      ),
    },
    { kind: 'defcon', t: 240, level: 2 },
    {
      kind: 'caption', t: 240, durationSec: 110,
      text: L(
        'The president is woken. Missiles that wait in their silos could be destroyed there. The decision has to be made in minutes.',
        'Der Präsident wird geweckt. Raketen, die in ihren Silos warten, könnten dort zerstört werden. Die Entscheidung muss in Minuten fallen.',
        'Felkeltik az elnököt. A silókban várakozó rakétákat ott helyben megsemmisíthetik. A döntést perceken belül meg kell hozni.',
      ),
    },
    {
      kind: 'log', t: 300, severity: 'critical',
      text: L(
        'Strategic forces brought to full combat readiness. Launch authorisation requested.',
        'Strategische Streitkräfte in volle Gefechtsbereitschaft versetzt. Startfreigabe angefordert.',
        'A hadászati erőket teljes harckészültségbe helyezik. Indítási engedélyt kérnek.',
      ),
    },
    {
      kind: 'caption', t: 360, durationSec: 110,
      text: L(
        'Six minutes after the first warning, there is still no confirmation, and no way to get one in time.',
        'Sechs Minuten nach der ersten Warnung gibt es noch immer keine Bestätigung und keine Möglichkeit, rechtzeitig eine zu erhalten.',
        'Hat perccel az első riasztás után még mindig nincs megerősítés, és nincs mód arra, hogy időben legyen.',
      ),
    },
    { kind: 'defcon', t: 470, level: 1 },
    {
      kind: 'caption', t: 470, durationSec: 120,
      text: L(
        'The order is given. Russian missiles leave their silos and launch vehicles across the country.',
        'Der Befehl wird erteilt. Russische Raketen verlassen im ganzen Land ihre Silos und Startfahrzeuge.',
        'Kiadják a parancsot. Az orosz rakéták országszerte elhagyják silóikat és indítójárműveiket.',
      ),
    },
    { kind: 'camera', t: 480, center: [-20, 62], zoom: 1.7, durationSec: 4 },
    ...russiaIcbm,
    {
      kind: 'log', t: 540, severity: 'critical',
      text: L(
        'US early-warning satellites detect hundreds of launches across Russia.',
        'US-Frühwarnsatelliten erfassen Hunderte Starts in ganz Russland.',
        'Az amerikai korai előrejelző műholdak több száz indítást észlelnek Oroszország-szerte.',
      ),
    },
    {
      kind: 'caption', t: 600, durationSec: 170,
      text: L(
        'In Washington, this warning is real. Flight time: about 30 minutes. The US president has less than ten to decide.',
        'In Washington ist diese Warnung echt. Flugzeit: etwa 30 Minuten. Dem US-Präsidenten bleiben weniger als zehn, um zu entscheiden.',
        'Washingtonban ez a riasztás valós. Repülési idő: körülbelül 30 perc. Az amerikai elnöknek kevesebb mint tíz perce van a döntésre.',
      ),
    },
    ...russiaSlbm,
    {
      kind: 'log', t: 660, severity: 'critical',
      text: L(
        'Russian submarines in the Barents Sea and the Sea of Okhotsk launch their missiles.',
        'Russische U-Boote in der Barentssee und im Ochotskischen Meer starten ihre Raketen.',
        'A Barents-tengeren és az Ohotszki-tengeren járőröző orosz tengeralattjárók indítják rakétáikat.',
      ),
    },
    {
      kind: 'caption', t: 780, durationSec: 200,
      text: L(
        'Attempts to reach Moscow on the direct line get no answer that can be trusted in time. The US launch order is transmitted.',
        'Versuche, Moskau über die direkte Leitung zu erreichen, bringen keine Antwort, der man rechtzeitig trauen könnte. Der US-Startbefehl wird übermittelt.',
        'A forródróton keresztül Moszkvát próbálják elérni, de nem érkezik olyan válasz, amelyben időben megbízhatnának. Továbbítják az amerikai indítási parancsot.',
      ),
    },
    ...usIcbmWave,
    ...usSlbmWave,
    { kind: 'camera', t: 1080, center: [-30, 55], zoom: 1.6, durationSec: 5 },
    {
      kind: 'caption', t: 1080, durationSec: 400,
      text: L(
        'More than a thousand warheads are now in flight in both directions. None of them can be recalled.',
        'Mehr als tausend Sprengköpfe sind jetzt in beide Richtungen unterwegs. Keiner von ihnen kann zurückgerufen werden.',
        'Több mint ezer robbanófej repül most mindkét irányba. Egyiket sem lehet visszahívni.',
      ),
    },
    {
      kind: 'caption', t: 1500, durationSec: 420,
      text: L(
        'Submarine-launched warheads arrive first, on both sides: their paths are shorter. Against ballistic missiles in these numbers there is no defence.',
        'Die von U-Booten gestarteten Sprengköpfe schlagen auf beiden Seiten zuerst ein: Ihre Flugwege sind kürzer. Gegen ballistische Raketen in dieser Zahl gibt es keine Abwehr.',
        'Mindkét oldalon a tengeralattjáróról indított robbanófejek csapódnak be elsőként: rövidebb utat tesznek meg. Ennyi ballisztikus rakéta ellen nincs védelem.',
      ),
    },
    { kind: 'camera', t: 2100, center: [-100, 42], zoom: 3.3, durationSec: 5 },
    {
      kind: 'caption', t: 2150, durationSec: 550,
      text: L(
        'The Russian warheads arrive. Most fall on missile fields in Montana, North Dakota and Wyoming, emptied minutes earlier. Surface bursts there raise heavy fallout.',
        'Die russischen Sprengköpfe schlagen ein. Die meisten treffen Raketenfelder in Montana, North Dakota und Wyoming, die Minuten zuvor geleert wurden. Bodendetonationen erzeugen dort schweren Fallout.',
        'Becsapódnak az orosz robbanófejek. A legtöbb a montanai, észak-dakotai és wyomingi rakétamezőket éri, amelyeket percekkel korábban kiürítettek. Az ottani földfelszíni robbanások súlyos radioaktív csapadékot okoznak.',
      ),
    },
    {
      kind: 'log', t: 2200, severity: 'critical',
      text: L(
        'Contact with Washington lost.',
        'Verbindung zu Washington abgebrochen.',
        'Megszakadt a kapcsolat Washingtonnal.',
      ),
    },
    { kind: 'camera', t: 2650, center: [48, 56], zoom: 3.0, durationSec: 5 },
    {
      kind: 'caption', t: 2700, durationSec: 700,
      text: L(
        'US intercontinental missiles arrive in Russia. Moscow and the missile bases are struck again and again; the silos are empty.',
        'Amerikanische Interkontinentalraketen schlagen in Russland ein. Moskau und die Raketenbasen werden immer wieder getroffen; die Silos sind leer.',
        'Az amerikai interkontinentális rakéták becsapódnak Oroszországban. Moszkvát és a rakétabázisokat újra és újra találat éri; a silók üresek.',
      ),
    },
    {
      kind: 'log', t: 3000, severity: 'warn',
      text: L(
        'Both command systems are degraded. Surviving submarines wait for orders.',
        'Beide Führungssysteme sind beschädigt. Überlebende U-Boote warten auf Befehle.',
        'Mindkét vezetési rendszer súlyosan sérült. A túlélő tengeralattjárók parancsra várnak.',
      ),
    },

    // ---- follow-up
    { kind: 'camera', t: 3800, center: [-30, 58], zoom: 1.6, durationSec: 6 },
    {
      kind: 'caption', t: 3900, durationSec: 900,
      text: L(
        'An hour after the first warning, a smaller second exchange follows from submarines at sea. It too is launched on fragments of information.',
        'Eine Stunde nach der ersten Warnung folgt ein kleinerer zweiter Schlagabtausch von U-Booten auf See. Auch er wird auf Grundlage von Informationsfetzen ausgelöst.',
        'Egy órával az első riasztás után kisebb, második csapásváltás következik a tengeren lévő tengeralattjárókról. Ezt is töredékes információk alapján indítják.',
      ),
    },
    ...russiaFollowUp,
    ...usFollowUp,
    {
      kind: 'log', t: 5400, severity: 'info',
      text: L('No further launches detected.', 'Keine weiteren Starts registriert.', 'További indítást nem észleltek.'),
    },
    { kind: 'camera', t: 5500, center: [0, 50], zoom: 1.5, durationSec: 6 },
    {
      kind: 'caption', t: 5500, durationSec: 900,
      text: L(
        'The five missiles of the original warning never existed. The cause was a fault in the satellite data processing.',
        'Die fünf Raketen der ursprünglichen Warnung hat es nie gegeben. Ursache war ein Fehler in der Verarbeitung der Satellitendaten.',
        'Az eredeti riasztás öt rakétája soha nem létezett. Az ok a műholdas adatok feldolgozásának hibája volt.',
      ),
    },
    {
      kind: 'caption', t: 6400, durationSec: 800,
      text: L(
        'False warnings have happened before, in 1979, 1980, 1983 and 1995. Each time, someone had enough time, or doubt, to wait.',
        'Fehlalarme hat es schon gegeben: 1979, 1980, 1983 und 1995. Jedes Mal hatte jemand genug Zeit oder Zweifel, um abzuwarten.',
        'Téves riasztás korábban is volt: 1979-ben, 1980-ban, 1983-ban és 1995-ben. Valakinek mindig volt elég ideje vagy kétsége ahhoz, hogy várjon.',
      ),
    },
  ],
};
