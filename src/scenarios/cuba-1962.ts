// Cuban missile crisis, 27 October 1962: a historical "what if". In history, the Soviet submarine B-59, forced to
// the surface by US destroyers dropping signalling depth charges, did not fire its nuclear torpedo: by later
// accounts the flotilla's chief of staff on board, Vasily Arkhipov, talked the captain out of it. This scenario
// follows the other path.
// Sources: National Security Archive, "The Submarines of October" (Electronic Briefing Book 75, 2002); M. Dobbs,
// "One Minute to Midnight" (2008); R. S. Norris & H. M. Kristensen, "The Cuban Missile Crisis: A nuclear order of
// battle", Bulletin of the Atomic Scientists 68(6), 2012. Forces and yields are rounded from these and from public
// data on the weapons of the time (Atlas, Titan I, Polaris A-1/A-2, Jupiter, B-52 bombs; R-7, R-16, R-12, R-14,
// Tu-95, 3M), above all Norris's detailed order of battle (Wilson Center, 24 October 2012). The 60 Thor missiles in
// Britain are not shown.
// Targets are generic site descriptions and cities, not the war plans of either side.
import type { LngLat } from '../sim/geo';
import type { Scenario } from '../sim/types';
import { H, L, ballistic, city, nearest, wave, type Launcher } from './build';
import { EU_CITY, EU_SITE, HIST_CITY, HIST_LAUNCH, HIST_SITE, LAUNCH, RU_CITY, RU_SITE, US_CITY, US_SITE } from './places';

const HL = HIST_LAUNCH;
const HS = HIST_SITE;
const HC = HIST_CITY;
const UC = US_CITY;
const RC = RU_CITY;
const RU = RU_SITE;

/**
 * Nuclear stockpiles in 1962, rounded: United States 25 540 at the end of fiscal 1962 (US Department of Defense,
 * stockpile transparency fact sheet, 2010; ~26 400 by October per Norris 2012), Soviet Union 3 322–3 346 (FAS
 * "Estimated Global Nuclear Warhead Inventories"; older Norris & Kristensen tables).
 */
const STOCKPILE_1962 = { usa: 25500, ussr: 3300 } as const;

// ------------------------------------------------------------------------------------------------ launchers

const cuba: Launcher = (_p, _i, at) => ballistic(nearest([HL.cuSanCristobal, HL.cuSaguaLaGrande], at), at);
const suIcbm: Launcher = (_p, i, at) => ballistic(i % 3 === 0 ? HL.suBaikonur : HL.suPlesetsk, at);
const SU_MRBM_FROM: LngLat[] = [LAUNCH.ruBelarus, LAUNCH.ruLuga, LAUNCH.ruBryansk, LAUNCH.ruKursk, [30.0, 47.0]];
const suMrbm: Launcher = (_p, _i, at) => ballistic(nearest(SU_MRBM_FROM, at), at);
const suBomber: Launcher = () => ({ carrier: 'bomber', from: LAUNCH.ruBomberArctic });
const usIcbm: Launcher = (_p, i, at) => ballistic(i % 3 === 0 ? LAUNCH.usMontana : LAUNCH.usWyoming, at);
/** Polaris submarines in the Norwegian Sea and off Scotland. */
const POLARIS_FROM: LngLat[] = [[15.0, 71.0], [5.0, 64.0]];
const polaris: Launcher = (_p, _i, at) => ({ carrier: 'slbm', from: nearest(POLARIS_FROM, at) });
const jupiter: Launcher = (_p, _i, at) => ballistic(nearest([HL.usJupiterTurkey, HL.usJupiterItaly], at), at);
/** B-52s on airborne alert: over the Arctic, off Alaska and over the Mediterranean, each target from the closest. */
const BOMBER_FROM: LngLat[] = [LAUNCH.usBomberArctic, HL.usBomberAlaska, HL.usBomberMediterranean];
const usBomber: Launcher = (_p, _i, at) => ({ carrier: 'bomber', from: nearest(BOMBER_FROM, at) });

// ------------------------------------------------------------------------------------------------ waves

/**
 * Soviet missiles in Cuba (R-12, ~1 Mt, range ~2 080 km), launched before the planned US air strike can destroy
 * them. 24 launchers and 36 warheads were on the island; by the later account of their commander, General Statsenko,
 * only six to eight launchers were ready by 27 October (Norris 2012). Each target is fired at from the nearer site.
 */
const cubaMissiles = wave({
  actor: 'ussr', t0: 2700, t1: 2900, yields: [1000], launcher: cuba, spreadKm: 3,
  strikes: [
    city(UC.washington, 2),
    city(UC.atlanta, 1),
    city(UC.houston, 1),
    city(UC.dallas, 1),
    city(UC.miami, 1),
    { place: US_SITE.norfolkNaval, n: 1 },
    { place: HS.usHomesteadAir, n: 1 },
  ],
})

/** Front-line cruise missiles (FKR-1, ~14 kt) in eastern Cuba at the US naval base. */
const guantanamo = wave({
  actor: 'ussr', t0: 2760, t1: 2790, yields: [14], launcher: () => ({ carrier: 'cruise', from: [-75.3, 20.1] }), spreadKm: 1.5,
  strikes: [{ place: HS.usGuantanamoNaval, n: 2 }],
});

/** US Atlas and Titan I missiles (1.4–3.75 Mt): Soviet missile and bomber bases, command and the capital. */
const usIcbmWave = wave({
  actor: 'usa', t0: 3000, t1: 3600, yields: [3750, 3750, 3750, 1440], launcher: usIcbm, spreadKm: 3,
  strikes: [
    { place: HS.suPlesetskIcbm, n: 8, burst: 'surface' },
    { place: HS.suBaikonurIcbm, n: 6, burst: 'surface' },
    { place: RU.engelsBomber, n: 4 },
    { place: RU.ukrainkaBomber, n: 3 },
    { place: RU.olenyaBomber, n: 3 },
    { place: RU.shaykovkaBomber, n: 3 },
    { place: RU.moscowCommand, n: 6, burst: 'surface' },
    city(RC.moscow, 12),
    city(RC.stPetersburg, 6),
    city(RC.kazan, 3),
    city(RC.samara, 3),
    city(RC.nizhnyNovgorod, 3),
    city(RC.yekaterinburg, 3),
    city(RC.chelyabinsk, 3),
    city(RC.novosibirsk, 3),
  ],
});

/** Polaris submarine missiles (0.6–1.2 Mt): naval bases and cities in the western Soviet Union. */
const polarisWave = wave({
  actor: 'usa', t0: 3300, t1: 4200, yields: [600, 600, 600, 1200], launcher: polaris, spreadKm: 3,
  strikes: [
    { place: RU.severomorskNaval, n: 4 },
    { place: HS.suSeverodvinskSsbn, n: 4 },
    { place: RU.baltiyskNaval, n: 3 },
    city(RC.murmansk, 4),
    city(RC.stPetersburg, 8),
    city(RC.moscow, 10),
    city(RC.kaliningrad, 4),
    city(RC.minsk, 5),
    city(EU_CITY.riga, 4),
    city(EU_CITY.tallinn, 3),
    city(EU_CITY.vilnius, 3),
    city(RC.yaroslavl, 3),
    city(RC.tula, 3),
  ],
});

/** Jupiter missiles in Turkey and Italy (1.44 Mt). */
const jupiterWave = wave({
  actor: 'usa', t0: 3000, t1: 3300, yields: [1440], launcher: jupiter, spreadKm: 3,
  strikes: [
    city(HC.kyiv, 6),
    city(HC.kharkiv, 5),
    city(RC.rostov, 5),
    city(RC.volgograd, 5),
    city(RC.voronezh, 4),
    { place: RU.sevastopolNaval, n: 5 },
    { place: RU.novorossiyskNaval, n: 5 },
    city(RC.moscow, 5),
    city(RC.saratov, 5),
  ],
});

/** Strategic Air Command bombers (gravity bombs, 1.1–3.8 Mt), arriving hours later across the whole country. */
const usBomberWave = wave({
  actor: 'usa', t0: 3000, t1: 6600, yields: [1100, 1100, 3800], launcher: usBomber, spreadKm: 4,
  strikes: [
    city(RC.moscow, 40),
    city(RC.stPetersburg, 24),
    city(HC.kyiv, 18),
    city(HC.kharkiv, 12),
    city(RC.novosibirsk, 14),
    city(RC.yekaterinburg, 14),
    city(RC.kazan, 12),
    city(RC.nizhnyNovgorod, 12),
    city(RC.chelyabinsk, 12),
    city(RC.samara, 12),
    city(RC.omsk, 12),
    city(RC.rostov, 10),
    city(RC.ufa, 10),
    city(RC.krasnoyarsk, 10),
    city(RC.perm, 10),
    city(RC.voronezh, 8),
    city(RC.volgograd, 8),
    city(RC.saratov, 8),
    city(RC.irkutsk, 8),
    city(RC.vladivostok, 8),
    city(RC.khabarovsk, 8),
    city(RC.minsk, 8),
    city(RC.tula, 6),
    city(RC.yaroslavl, 6),
    city(EU_CITY.riga, 4),
    { place: RU.vladivostokNaval, n: 6 },
    { place: RU.vilyuchinskSsbn, n: 4 },
    { place: RU.lipetskAir, n: 4 },
    { place: RU.kurskAir, n: 4 },
    { place: RU.voronezhAir, n: 4 },
    { place: RU.millerovoAir, n: 4 },
    { place: RU.chkalovskAir, n: 4 },
    { place: RU.lidaAir, n: 4 },
    { place: RU.baranovichiAir, n: 4 },
    { place: HS.suPlesetskIcbm, n: 6, burst: 'surface' },
    { place: HS.suBaikonurIcbm, n: 4, burst: 'surface' },
  ],
});

/** The few Soviet intercontinental missiles of 1962 (R-7, R-16; ~3 Mt). */
const suIcbmWave = wave({
  actor: 'ussr', t0: 3600, t1: 4500, yields: [3000], launcher: suIcbm, spreadKm: 3,
  strikes: [
    city(UC.newYork, 4),
    city(UC.washington, 2),
    city(UC.chicago, 3),
    city(UC.losAngeles, 2),
    city(UC.philadelphia, 2),
    city(UC.detroit, 2),
    city(UC.boston, 1),
    city(UC.sanFrancisco, 1),
    city(UC.seattle, 1),
    { place: US_SITE.omahaCommand, n: 2, burst: 'surface' },
  ],
});

/** Soviet medium- and intermediate-range missiles (R-12, R-14; ~1 Mt) on NATO Europe. */
const europeWave = wave({
  actor: 'ussr', t0: 3300, t1: 4800, yields: [1000], launcher: suMrbm, spreadKm: 3,
  strikes: [
    city(EU_CITY.london, 8),
    city(EU_CITY.paris, 8),
    city(EU_CITY.hamburg, 5),
    city(EU_CITY.munich, 5),
    city(EU_CITY.frankfurt, 5),
    city(HC.bonn, 3),
    city(EU_CITY.brussels, 4),
    city(EU_CITY.amsterdam, 4),
    city(EU_CITY.rome, 5),
    city(EU_CITY.milan, 4),
    city(HC.naples, 3),
    city(HC.istanbul, 4),
    city(HC.izmir, 2),
    city(EU_CITY.birmingham, 3),
    city(EU_CITY.manchester, 3),
    city(EU_CITY.glasgow, 2),
    city(EU_CITY.lyon, 2),
    city(EU_CITY.marseille, 2),
    { place: EU_SITE.ramsteinAir, n: 3 },
    { place: EU_SITE.lakenheathAir, n: 3 },
    { place: EU_SITE.buchelAir, n: 2 },
    { place: EU_SITE.avianoAir, n: 2 },
    { place: EU_SITE.incirlikAir, n: 3 },
    { place: EU_SITE.rotaNaval, n: 2 },
    { place: EU_SITE.naplesNaval, n: 2 },
    { place: HS.usHolyLochSsbn, n: 3 },
    { place: HS.suJupiterTurkeyTarget, n: 4, burst: 'surface' },
    { place: HS.suJupiterItalyTarget, n: 4, burst: 'surface' },
    { place: HS.thorFeltwell, n: 4, burst: 'surface' },
  ],
});

/** Soviet long-range bombers (Tu-95, 3M; ~3 Mt), of which few would have reached North America. */
const suBomberWave = wave({
  actor: 'ussr', t0: 3600, t1: 5400, yields: [3000], launcher: suBomber, spreadKm: 4,
  strikes: [
    city(UC.chicago, 2), city(UC.newYork, 2), city(UC.detroit, 2), city(UC.minneapolis, 2), city(UC.seattle, 2),
    city(UC.boston, 1), city(UC.philadelphia, 1), city(UC.pittsburgh, 1), city(UC.denver, 1), city(UC.portland, 1),
    city(UC.anchorage, 1), city(UC.sanFrancisco, 1), city(UC.losAngeles, 1),
    { place: US_SITE.minotBomber, n: 1 }, { place: US_SITE.ellsworthBomber, n: 1 }, { place: US_SITE.elmendorfAir, n: 1 },
    { place: US_SITE.pituffikRadar, n: 1 },
  ],
});

// ------------------------------------------------------------------------------------------------ scenario

export const cuba1962: Scenario = {
  id: 'cuba-1962',
  type: 'real',
  historical: true,
  sources: [
    'R. S. Norris, “The Cuban Missile Crisis: A Nuclear Order of Battle, October/November 1962”, Woodrow Wilson International Center for Scholars, 24 October 2012.',
    'H. M. Kristensen and R. S. Norris, “The Cuban Missile Crisis: A nuclear order of battle, October and November 1962”, Bulletin of the Atomic Scientists 68(6), 2012.',
    'W. Burr and T. S. Blanton (eds.), “The Submarines of October: U.S. and Soviet Naval Encounters During the Cuban Missile Crisis”, National Security Archive Electronic Briefing Book No. 75, 2002.',
    'National Security Archive, “Cuban Missile Crisis @ 60: The Most Dangerous Day”, briefing book, 27 October 2022.',
    'M. Dobbs, One Minute to Midnight: Kennedy, Khrushchev, and Castro on the Brink of Nuclear War, 2008.',
    'US Department of Defense, “Increasing Transparency in the U.S. Nuclear Weapons Stockpile”, fact sheet, 3 May 2010.',
    'H. M. Kristensen, M. Korda, R. S. Norris et al., “Estimated Global Nuclear Warhead Inventories”, Federation of American Scientists.',
  ],
  year: 1962,
  populationYear: 1962,
  title: L('Cuba, October 1962', 'Kuba, Oktober 1962', 'Kuba, 1962. október'),
  summary: L(
    'A historical what-if. On 27 October 1962 a Soviet submarine forced to the surface did not fire its nuclear torpedo. Here it does. Weapons and population of 1962.',
    'Ein historisches Was-wäre-wenn. Am 27. Oktober 1962 feuerte ein zum Auftauchen gezwungenes sowjetisches U-Boot seinen Atomtorpedo nicht ab. Hier tut es das. Waffen und Bevölkerung von 1962.',
    'Történelmi „mi lett volna, ha”. 1962. október 27-én egy felszínre kényszerített szovjet tengeralattjáró nem lőtte ki nukleáris torpedóját. Itt kilövi. 1962-es fegyverek és népesség.',
  ),
  startUtc: '1962-10-27T21:00:00Z',
  durationSec: 12 * H,
  seed: 1962,
  actors: [
    {
      id: 'ussr', name: L('Soviet Union', 'Sowjetunion', 'Szovjetunió'), color: [235, 84, 60],
      countries: ['RUS', 'UKR', 'BLR', 'KAZ', 'LTU', 'LVA', 'EST', 'GEO', 'ARM', 'AZE', 'MDA', 'UZB', 'TKM', 'KGZ', 'TJK'],
      warheads: STOCKPILE_1962.ussr,
    },
    { id: 'usa', name: L('United States', 'Vereinigte Staaten', 'Egyesült Államok'), color: [110, 170, 255], countries: ['USA'], warheads: STOCKPILE_1962.usa },
  ],
  events: [
    { kind: 'camera', t: 0, center: [-74, 26], zoom: 4.2, durationSec: 0 },
    { kind: 'defcon', t: 0, level: 2 },
    {
      kind: 'caption', t: 5, durationSec: 115,
      text: L(
        'Saturday, 27 October 1962, the twelfth of the crisis’s thirteen days. In the morning a US reconnaissance plane was shot down over Cuba; its pilot was killed.',
        'Samstag, 27. Oktober 1962, der zwölfte der dreizehn Tage der Krise. Am Morgen wurde über Kuba ein US-Aufklärungsflugzeug abgeschossen; sein Pilot kam ums Leben.',
        '1962. október 27., szombat, a válság tizenhárom napja közül a tizenkettedik. Délelőtt Kuba felett lelőttek egy amerikai felderítő repülőgépet; a pilóta meghalt.',
      ),
    },
    {
      kind: 'log', t: 20, severity: 'warn',
      text: L(
        'US Strategic Air Command has been at DEFCON 2 since 24 October. Bombers are on airborne alert.',
        'Das Strategic Air Command der USA steht seit dem 24. Oktober auf DEFCON 2. Bomber sind in ständiger Luftbereitschaft.',
        'Az amerikai Stratégiai Légi Parancsnokság október 24. óta DEFCON 2 készültségben van. A bombázók folyamatos légi készültségben repülnek.',
      ),
    },
    {
      kind: 'caption', t: 120, durationSec: 115,
      text: L(
        'In the Atlantic, US destroyers force a Soviet submarine, B-59, to the surface with signalling depth charges. Out of contact with Moscow for days, the crew cannot know whether war has begun.',
        'Im Atlantik zwingen US-Zerstörer das sowjetische U-Boot B-59 mit Signal-Wasserbomben zum Auftauchen. Seit Tagen ohne Verbindung nach Moskau, kann die Besatzung nicht wissen, ob der Krieg begonnen hat.',
        'Az Atlanti-óceánon amerikai rombolók jelző mélységi bombákkal felszínre kényszerítik a B-59 szovjet tengeralattjárót. A legénység napok óta nem tud kapcsolatot teremteni Moszkvával, így nem tudhatja, kitört-e a háború.',
      ),
    },
    {
      kind: 'caption', t: 240, durationSec: 115,
      text: L(
        'B-59 carries a torpedo with a nuclear warhead. By later accounts, the captain ordered it readied; the flotilla’s chief of staff on board, Vasily Arkhipov, talked him out of it.',
        'B-59 hat einen Torpedo mit Atomsprengkopf an Bord. Späteren Berichten zufolge ließ der Kommandant ihn einsatzbereit machen; der an Bord befindliche Stabschef der Flottille, Wassili Archipow, brachte ihn davon ab.',
        'A B-59 fedélzetén nukleáris robbanófejes torpedó van. A későbbi beszámolók szerint a parancsnok előkészíttette; a fedélzeten tartózkodó flottillatörzsfőnök, Vaszilij Arhipov lebeszélte róla.',
      ),
    },
    {
      kind: 'caption', t: 360, durationSec: 100,
      text: L(
        'This is where the what-if begins: here, the captain is not talked out of it. The torpedo is fired.',
        'Hier beginnt das Was-wäre-wenn: Hier lässt sich der Kommandant nicht abbringen. Der Torpedo wird abgefeuert.',
        'Itt kezdődik a „mi lett volna, ha”: itt a parancsnokot nem sikerül lebeszélni. A torpedót kilövik.',
      ),
    },
    { kind: 'launch', t: 400, actor: 'ussr', carrier: 'tactical', from: HL.suB59, to: { at: HS.usNavyGroup.at, name: HS.usNavyGroup.name }, yieldKt: 15, burst: 'surface' },
    { kind: 'defcon', t: 480, level: 1 },
    {
      kind: 'caption', t: 480, durationSec: 240,
      text: L(
        'A nuclear explosion at sea destroys several US warships. The report that reaches Washington says only: nuclear attack on the fleet.',
        'Eine nukleare Explosion auf See zerstört mehrere US-Kriegsschiffe. Die Meldung, die Washington erreicht, lautet nur: Atomangriff auf die Flotte.',
        'Egy tengeri nukleáris robbanás több amerikai hadihajót elpusztít. A Washingtonba érkező jelentés csak ennyi: nukleáris támadás a flotta ellen.',
      ),
    },
    {
      kind: 'log', t: 600, severity: 'critical',
      text: L('Nuclear detonation reported in the western Atlantic.', 'Nukleare Detonation im westlichen Atlantik gemeldet.', 'Nukleáris robbanást jelentenek a nyugati Atlanti-óceánon.'),
    },
    {
      kind: 'caption', t: 1200, durationSec: 600,
      text: L(
        'An air strike on the missile sites in Cuba had been planned for the coming days. Now it is ordered at once.',
        'Ein Luftangriff auf die Raketenstellungen in Kuba war für die nächsten Tage geplant. Jetzt wird er sofort befohlen.',
        'A kubai rakétaállások elleni légicsapást a következő napokra tervezték. Most azonnal elrendelik.',
      ),
    },
    { kind: 'camera', t: 2600, center: [-85, 30], zoom: 3.4, durationSec: 4 },
    {
      kind: 'caption', t: 2650, durationSec: 400,
      text: L(
        'The few missiles in Cuba that are ready, six to eight by their commander’s later account, are launched before they can be destroyed. They reach Washington in about thirteen minutes.',
        'Die wenigen einsatzbereiten Raketen in Kuba, nach späterer Aussage ihres Kommandeurs sechs bis acht, werden gestartet, bevor sie zerstört werden können. Sie erreichen Washington in etwa dreizehn Minuten.',
        'A kevés bevethető kubai rakétát, parancsnokuk későbbi állítása szerint hatot-nyolcat, kilövik, mielőtt megsemmisíthetnék őket. Mintegy tizenhárom perc alatt érik el Washingtont.',
      ),
    },
    ...cubaMissiles,
    ...guantanamo,
    {
      kind: 'log', t: 2900, severity: 'critical',
      text: L('Missile launches detected in Cuba.', 'Raketenstarts in Kuba erfasst.', 'Rakétaindításokat észleltek Kubában.'),
    },
    {
      kind: 'caption', t: 3050, durationSec: 600,
      text: L(
        'The US war plan of 1962 offers only massive options. Missiles, submarines and the bombers on alert are sent against the Soviet Union.',
        'Der US-Kriegsplan von 1962 kennt nur massive Optionen. Raketen, U-Boote und die Bomber in Bereitschaft werden gegen die Sowjetunion eingesetzt.',
        'Az Egyesült Államok 1962-es haditerve csak tömeges csapásokat ismer. Rakétákat, tengeralattjárókat és a készültségben álló bombázókat indítják a Szovjetunió ellen.',
      ),
    },
    ...usIcbmWave,
    ...jupiterWave,
    ...polarisWave,
    ...usBomberWave,
    { kind: 'camera', t: 3400, center: [10, 55], zoom: 2.0, durationSec: 6 },
    {
      kind: 'caption', t: 3700, durationSec: 700,
      text: L(
        'The Soviet Union has only a few missiles that can reach America. Its medium-range missiles are aimed at Europe.',
        'Die Sowjetunion besitzt nur wenige Raketen, die Amerika erreichen können. Ihre Mittelstreckenraketen sind auf Europa gerichtet.',
        'A Szovjetuniónak csak néhány Amerikát elérő rakétája van. Közepes hatótávolságú rakétái Európára irányulnak.',
      ),
    },
    ...suIcbmWave,
    ...europeWave,
    ...suBomberWave,
    {
      kind: 'log', t: 4300, severity: 'critical',
      text: L(
        'Explosions reported across Western Europe and the western Soviet Union.',
        'Explosionen in ganz Westeuropa und im Westen der Sowjetunion gemeldet.',
        'Robbanásokat jelentenek Nyugat-Európa-szerte és a Szovjetunió nyugati részén.',
      ),
    },
    {
      kind: 'caption', t: 4500, durationSec: 1500,
      text: L(
        'The bombers are still in the air. They will take hours to reach their targets.',
        'Die Bomber sind noch in der Luft. Sie brauchen Stunden bis zu ihren Zielen.',
        'A bombázók még a levegőben vannak. Órákba telik, mire elérik céljaikat.',
      ),
    },
    { kind: 'camera', t: 12000, center: [55, 57], zoom: 2.6, durationSec: 8 },
    {
      kind: 'caption', t: 12500, durationSec: 3000,
      text: L(
        'Four hours after the torpedo, the first bombers arrive over the Soviet Union. The war plans of the time also covered China and Eastern Europe; those strikes, and the Thor missiles in Britain, are not shown here.',
        'Vier Stunden nach dem Torpedo erreichen die ersten Bomber die Sowjetunion. Die Kriegspläne jener Zeit umfassten auch China und Osteuropa; diese Angriffe und die Thor-Raketen in Großbritannien sind hier nicht dargestellt.',
        'Négy órával a torpedó után megérkeznek az első bombázók a Szovjetunió fölé. A korabeli haditervek Kínára és Kelet-Európára is kiterjedtek; ezeket a csapásokat és a nagy-britanniai Thor rakétákat itt nem mutatjuk.',
      ),
    },
    { kind: 'camera', t: 22000, center: [-95, 42], zoom: 2.8, durationSec: 8 },
    {
      kind: 'caption', t: 22500, durationSec: 3000,
      text: L(
        'Soviet bombers that survive the air defences reach North America after crossing the Arctic.',
        'Sowjetische Bomber, die die Luftabwehr überstehen, erreichen Nordamerika über die Arktis.',
        'A légvédelmet túlélő szovjet bombázók az Északi-sarkvidéken át érik el Észak-Amerikát.',
      ),
    },
    { kind: 'camera', t: 36000, center: [0, 50], zoom: 1.5, durationSec: 8 },
    {
      kind: 'caption', t: 36500, durationSec: 3200,
      text: L(
        'In reality, B-59 surfaced without firing and later slipped away from its escorts. The next morning Khrushchev announced that the missiles would be withdrawn from Cuba; in secret, the United States agreed to remove its missiles from Turkey.',
        'In Wirklichkeit tauchte B-59 auf, ohne zu feuern, und entkam später seinen Bewachern. Am nächsten Morgen kündigte Chruschtschow den Abzug der Raketen aus Kuba an; im Geheimen sagten die Vereinigten Staaten den Abzug ihrer Raketen aus der Türkei zu.',
        'A valóságban a B-59 tüzelés nélkül felszínre emelkedett, később pedig lerázta kísérőit. Másnap reggel Hruscsov bejelentette a rakéták kivonását Kubából; titokban az Egyesült Államok vállalta, hogy kivonja rakétáit Törökországból.',
      ),
    },
    {
      kind: 'caption', t: 39800, durationSec: 3300,
      text: L(
        'Sources: National Security Archive, “The Submarines of October” (2002); M. Dobbs, One Minute to Midnight (2008); R. S. Norris, Wilson Center (2012) and Bulletin of the Atomic Scientists (2012).',
        'Quellen: National Security Archive, „The Submarines of October“ (2002); M. Dobbs, One Minute to Midnight (2008); R. S. Norris, Wilson Center (2012) und Bulletin of the Atomic Scientists (2012).',
        'Források: National Security Archive, „The Submarines of October” (2002); M. Dobbs: One Minute to Midnight (2008); R. S. Norris, Wilson Center (2012) és Bulletin of the Atomic Scientists (2012).',
      ),
    },
  ],
};

