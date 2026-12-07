// Named places shared by scenarios. City coordinates are city centres; military sites are generic descriptions
// ("air base near X") at approximate, publicly known locations, not targeting data.
import type { LocalizedText } from '../i18n';
import type { LngLat } from '../sim/geo';
import type { Target } from '../sim/types';

export interface Place {
  name: LocalizedText;
  at: LngLat;
}

const city = (en: string, de: string, hu: string, lng: number, lat: number): Place => ({ name: { en, de, hu }, at: [lng, lat] });

/** Town name in each language, for site descriptions. */
type Town = LocalizedText;
const town = (en: string, de = en, hu = en): Town => ({ en, de, hu });

const site =
  (en: string, de: string, hu: string) =>
  (near: Town, lng: number, lat: number): Place => ({
    name: { en: `${en} ${near.en}`, de: `${de} ${near.de}`, hu: `${hu.replace('{x}', near.hu)}` },
    at: [lng, lat],
  });
const airBase = site('Air base near', 'Luftwaffenstützpunkt bei', 'Légibázis {x} közelében');
const garrison = site('Military garrison near', 'Militärgarnison bei', 'Katonai helyőrség {x} közelében');
const armour = site('Armoured formations near', 'Panzerverbände bei', 'Páncélos alakulatok {x} közelében');
const nuclear = site('Nuclear facility near', 'Nuklearanlage bei', 'Nukleáris létesítmény {x} közelében');
const naval = site('Naval base near', 'Marinestützpunkt bei', 'Haditengerészeti bázis {x} közelében');
const icbmField = site('ICBM silo field near', 'Interkontinentalraketen-Silos bei', 'Interkontinentális rakétasilók {x} közelében');
const icbmBase = site('Mobile ICBM base near', 'Basis mobiler Interkontinentalraketen bei', 'Mobil interkontinentális rakéták bázisa {x} közelében');
const ssbnBase = site('Missile submarine base near', 'Stützpunkt für Raketen-U-Boote bei', 'Rakétahordozó tengeralattjárók bázisa {x} közelében');
const bomberBase = site('Bomber base near', 'Bomberstützpunkt bei', 'Bombázóbázis {x} közelében');
const command = site('Command centre near', 'Kommandozentrale bei', 'Vezetési központ {x} közelében');
const missileBase = site('Missile base near', 'Raketenbasis bei', 'Rakétabázis {x} közelében');
const radar = site('Early-warning radar near', 'Frühwarnradar bei', 'Korai előrejelző radar {x} közelében');
const missileDefence = site('Missile defence site near', 'Raketenabwehrstellung bei', 'Rakétavédelmi létesítmény {x} közelében');

/** Build a scenario target from a place. */
export const target = (p: Place, weight?: number): Target => (weight === undefined ? { at: p.at, name: p.name } : { at: p.at, name: p.name, weight });

// ------------------------------------------------------------------------------------------------ South Asia
export const CITY = {
  // India
  newDelhi: city('New Delhi', 'Neu-Delhi', 'Újdelhi', 77.209, 28.6139),
  mumbai: city('Mumbai', 'Mumbai', 'Mumbai', 72.8777, 19.076),
  kolkata: city('Kolkata', 'Kalkutta', 'Kalkutta', 88.3639, 22.5726),
  chennai: city('Chennai', 'Chennai', 'Csennai', 80.2707, 13.0827),
  bengaluru: city('Bengaluru', 'Bengaluru', 'Bengaluru', 77.5946, 12.9716),
  hyderabad: city('Hyderabad', 'Hyderabad', 'Haidarábád', 78.4867, 17.385),
  ahmedabad: city('Ahmedabad', 'Ahmedabad', 'Ahmadábád', 72.5714, 23.0225),
  pune: city('Pune', 'Pune', 'Puné', 73.8567, 18.5204),
  surat: city('Surat', 'Surat', 'Szúrat', 72.8311, 21.1702),
  jaipur: city('Jaipur', 'Jaipur', 'Dzsaipur', 75.7873, 26.9124),
  lucknow: city('Lucknow', 'Lucknow', 'Lakhnau', 80.9462, 26.8467),
  kanpur: city('Kanpur', 'Kanpur', 'Kánpur', 80.3319, 26.4499),
  amritsar: city('Amritsar', 'Amritsar', 'Amritszár', 74.8723, 31.634),
  ludhiana: city('Ludhiana', 'Ludhiana', 'Ludhiána', 75.8573, 30.901),
  jalandhar: city('Jalandhar', 'Jalandhar', 'Dzsalandhar', 75.5762, 31.326),
  chandigarh: city('Chandigarh', 'Chandigarh', 'Csandígarh', 76.7794, 30.7333),
  jodhpur: city('Jodhpur', 'Jodhpur', 'Dzsodhpur', 73.0243, 26.2389),
  vadodara: city('Vadodara', 'Vadodara', 'Vadodara', 73.1812, 22.3072),
  agra: city('Agra', 'Agra', 'Ágra', 78.0081, 27.1767),
  nagpur: city('Nagpur', 'Nagpur', 'Nágpur', 79.0882, 21.1458),
  indore: city('Indore', 'Indore', 'Indaur', 75.8577, 22.7196),
  bhopal: city('Bhopal', 'Bhopal', 'Bhópál', 77.4126, 23.2599),
  jammu: city('Jammu', 'Jammu', 'Dzsammu', 74.857, 32.7266),
  srinagar: city('Srinagar', 'Srinagar', 'Szrínagar', 74.7973, 34.0837),
  // Pakistan
  lahore: city('Lahore', 'Lahore', 'Lahor', 74.3587, 31.5204),
  karachi: city('Karachi', 'Karatschi', 'Karacsi', 67.0011, 24.8607),
  islamabad: city('Islamabad', 'Islamabad', 'Iszlámábád', 73.0479, 33.6844),
  rawalpindi: city('Rawalpindi', 'Rawalpindi', 'Rávalpindi', 73.0169, 33.5651),
  faisalabad: city('Faisalabad', 'Faisalabad', 'Faiszalábád', 73.135, 31.4504),
  multan: city('Multan', 'Multan', 'Multán', 71.5249, 30.1575),
  gujranwala: city('Gujranwala', 'Gujranwala', 'Gudzsránvála', 74.1945, 32.1877),
  peshawar: city('Peshawar', 'Peschawar', 'Pesávar', 71.5249, 34.0151),
  hyderabadSindh: city('Hyderabad (Sindh)', 'Hyderabad (Sindh)', 'Haidarábád (Szindh)', 68.3578, 25.396),
  quetta: city('Quetta', 'Quetta', 'Kvetta', 66.975, 30.1798),
  sialkot: city('Sialkot', 'Sialkot', 'Szialkot', 74.5229, 32.4945),
  sargodha: city('Sargodha', 'Sargodha', 'Szargodha', 72.6861, 32.074),
  bahawalpur: city('Bahawalpur', 'Bahawalpur', 'Bahávalpur', 71.6836, 29.3956),
  sukkur: city('Sukkur', 'Sukkur', 'Szukkur', 68.8574, 27.7052),
  larkana: city('Larkana', 'Larkana', 'Lárkána', 68.2141, 27.5570),
  sahiwal: city('Sahiwal', 'Sahiwal', 'Száhivál', 73.1076, 30.6682),
  jhelum: city('Jhelum', 'Jhelum', 'Dzselam', 73.7257, 32.9425),
} satisfies Record<string, Place>;

const T = {
  sargodha: CITY.sargodha.name,
  lahore: CITY.lahore.name,
  multan: CITY.multan.name,
  bahawalpur: CITY.bahawalpur.name,
  gujranwala: CITY.gujranwala.name,
  sialkot: CITY.sialkot.name,
  jhelum: CITY.jhelum.name,
  peshawar: CITY.peshawar.name,
  quetta: CITY.quetta.name,
  karachi: CITY.karachi.name,
  srinagar: CITY.srinagar.name,
  jodhpur: CITY.jodhpur.name,
  agra: CITY.agra.name,
  jalandhar: CITY.jalandhar.name,
};

export const SITE = {
  // Pakistan
  sargodhaAir: airBase(T.sargodha, 72.67, 32.05),
  kamraAir: airBase(town('Kamra'), 72.4, 33.87),
  karachiAir: airBase(T.karachi, 66.94, 24.89),
  jacobabadAir: airBase(town('Jacobabad', 'Jacobabad', 'Dzsakobábád'), 68.45, 28.28),
  shorkotAir: airBase(town('Shorkot', 'Shorkot', 'Sorkot'), 72.28, 30.76),
  peshawarAir: airBase(T.peshawar, 71.51, 33.99),
  quettaAir: airBase(T.quetta, 66.94, 30.25),
  mianwaliAir: airBase(town('Mianwali', 'Mianwali', 'Miánváli'), 71.57, 32.56),
  chakwalAir: airBase(town('Chakwal', 'Chakwal', 'Csakvál'), 72.79, 32.91),
  khushabNuclear: nuclear(town('Khushab', 'Khushab', 'Khusáb'), 72.21, 32.02),
  kahutaNuclear: nuclear(town('Kahuta', 'Kahuta', 'Kahúta'), 73.38, 33.62),
  gujranwalaGarrison: garrison(T.gujranwala, 74.17, 32.16),
  panoAqilGarrison: garrison(town('Pano Aqil', 'Pano Aqil', 'Pano Akil'), 69.11, 27.85),
  khuzdarGarrison: garrison(town('Khuzdar', 'Khuzdar', 'Khuzdár'), 66.61, 27.8),
  okaraArmour: armour(town('Okara', 'Okara', 'Okára'), 73.45, 30.81),
  bahawalpurGarrison: garrison(T.bahawalpur, 71.7, 29.38),
  multanGarrison: garrison(T.multan, 71.43, 30.2),
  lahoreGarrison: garrison(T.lahore, 74.39, 31.52),
  sialkotGarrison: garrison(T.sialkot, 74.55, 32.5),
  jhelumGarrison: garrison(T.jhelum, 73.7, 32.93),
  ormaraNaval: naval(town('Ormara', 'Ormara', 'Ormára'), 64.63, 25.21),
  // India
  ambalaAir: airBase(town('Ambala', 'Ambala', 'Ambála'), 76.82, 30.37),
  adampurAir: airBase(town('Adampur', 'Adampur', 'Ádampur'), 75.76, 31.43),
  pathankotAir: airBase(town('Pathankot', 'Pathankot', 'Pathánkot'), 75.63, 32.23),
  halwaraAir: airBase(town('Halwara', 'Halwara', 'Halvára'), 75.63, 30.75),
  bathindaAir: airBase(town('Bathinda', 'Bathinda', 'Bathinda'), 74.76, 30.27),
  sirsaAir: airBase(town('Sirsa', 'Sirsa', 'Szirsza'), 75.01, 29.56),
  jodhpurAir: airBase(T.jodhpur, 73.05, 26.25),
  srinagarAir: airBase(T.srinagar, 74.77, 33.99),
  gwaliorAir: airBase(town('Gwalior', 'Gwalior', 'Gválijar'), 78.23, 26.29),
  barmerAir: airBase(town('Barmer', 'Barmer', 'Bármer'), 71.48, 25.81),
  bikanerAir: airBase(town('Bikaner', 'Bikaner', 'Bíkáner'), 73.21, 28.07),
  ghaziabadAir: airBase(town('Ghaziabad', 'Ghaziabad', 'Gáziábád'), 77.36, 28.7),
  agraAir: airBase(T.agra, 77.96, 27.16),
  mathuraGarrison: garrison(town('Mathura', 'Mathura', 'Mathura'), 77.67, 27.49),
  jalandharGarrison: garrison(T.jalandhar, 75.62, 31.28),
  karwarNaval: naval(town('Karwar', 'Karwar', 'Kárvár'), 74.12, 14.8),
  visakhapatnamNaval: naval(town('Visakhapatnam', 'Visakhapatnam', 'Visákhapatnam'), 83.28, 17.7),
  ferozepurArmour: armour(town('Ferozepur', 'Ferozepur', 'Firózpur'), 74.62, 30.9),
  fazilkaArmour: armour(town('Fazilka', 'Fazilka', 'Fázilka'), 74.08, 30.38),
  ganganagarArmour: armour(town('Sri Ganganagar', 'Sri Ganganagar', 'Srí Ganganagar'), 73.92, 29.88),
  anupgarhArmour: armour(town('Anupgarh', 'Anupgarh', 'Anúpgarh'), 73.22, 29.17),
  barmerArmour: armour(town('Barmer', 'Barmer', 'Bármer'), 71.05, 25.6),
  munabaoArmour: armour(town('Munabao', 'Munabao', 'Munábáo'), 70.35, 25.72),
} satisfies Record<string, Place>;

/** Approximate launch areas (dispersal regions, not specific sites). */
export const LAUNCH = {
  indiaNorth: [77.0, 29.6],
  indiaWest: [73.5, 26.8],
  indiaCentral: [78.5, 25.4],
  indiaPunjabAir: [76.2, 30.6],
  pakistanNorth: [72.6, 32.1],
  pakistanSindh: [69.1, 27.8],
  pakistanBalochistan: [66.6, 27.8],
  pakistanPunjabAir: [72.9, 31.4],
  pakistanOkara: [73.45, 30.81],
  pakistanKasur: [74.35, 31.05],
  pakistanBahawalnagar: [73.27, 29.99],
  pakistanMirpurKhas: [69.0, 25.53],
  // United States (silo fields and bomber standoff areas)
  usMontana: [-110.6, 47.4],
  usNorthDakota: [-101.3, 48.2],
  usWyoming: [-104.3, 41.4],
  usBomberArctic: [-30.0, 78.0],
  usBomberPacific: [175.0, 52.0],
  usEuropeAir: [7.6, 49.44],
  usItalyAir: [12.6, 46.03],
  ukLakenheathAir: [0.56, 52.41],
  frSaintDizierAir: [4.9, 48.64],
  usGuamAir: [144.93, 13.58],
  // Russia and Belarus
  ruKozelsk: [35.8, 54.0],
  ruTatishchevo: [45.6, 51.7],
  ruDombarovsky: [59.8, 51.0],
  ruUzhur: [89.8, 55.3],
  ruTeykovo: [40.5, 56.85],
  ruYoshkarOla: [47.9, 56.6],
  ruNovosibirsk: [83.3, 55.3],
  ruIrkutsk: [104.3, 52.5],
  ruKaliningrad: [20.6, 54.65],
  ruLuga: [29.85, 58.74],
  ruBelarus: [26.0, 53.1],
  ruBryansk: [34.37, 53.25],
  ruBomberArctic: [20.0, 82.0],
  ruBomberNorwegianSea: [0.0, 70.0],
  ruKursk: [36.3, 51.75],
  // China
  cnYumen: [96.85, 40.15],
  cnHami: [92.6, 42.6],
  cnOrdos: [108.3, 40.2],
  cnLuoyang: [112.4, 34.6],
  cnShangrao: [117.97, 28.45],
  cnYongan: [117.36, 25.98],
  cnGanzhou: [114.93, 25.83],
  cnNeixiangAir: [111.85, 33.05],
  // others
  inSouth: [79.5, 17.5],
  ilZekharia: [34.93, 31.72],
  ilNevatimAir: [35.01, 31.21],
  kpPyongyang: [125.6, 39.2],
  kpNorth: [127.4, 40.7],
} satisfies Record<string, LngLat>;

/** Submarine patrol areas (open-ocean boxes, centre point). */
export const PATROL = {
  indiaArabianSea: [69.0, 18.0],
  indiaBayOfBengal: [87.5, 17.0],
  pakistanArabianSea: [70.5, 19.0],
  usAtlantic: [-35.0, 52.0],
  usNorwegianSea: [2.0, 69.0],
  usPacific: [-165.0, 42.0],
  usPhilippineSea: [140.0, 22.0],
  ukNorthAtlantic: [-15.0, 60.0],
  frBayOfBiscay: [-10.0, 46.0],
  ruBarentsSea: [40.0, 74.0],
  ruOkhotsk: [150.0, 54.0],
  ruNorthAtlantic: [-40.0, 48.0],
  cnSouthChinaSea: [114.0, 16.0],
  cnWesternPacific: [150.0, 30.0],
  ilGulfOfOman: [59.5, 23.8],
} satisfies Record<string, LngLat>;

// ------------------------------------------------------------------------------------------------ United States
export const US_CITY = {
  washington: city('Washington, D.C.', 'Washington, D.C.', 'Washington', -77.0369, 38.9072),
  newYork: city('New York', 'New York', 'New York', -74.006, 40.7128),
  losAngeles: city('Los Angeles', 'Los Angeles', 'Los Angeles', -118.2437, 34.0522),
  chicago: city('Chicago', 'Chicago', 'Chicago', -87.6298, 41.8781),
  houston: city('Houston', 'Houston', 'Houston', -95.3698, 29.7604),
  philadelphia: city('Philadelphia', 'Philadelphia', 'Philadelphia', -75.1652, 39.9526),
  phoenix: city('Phoenix', 'Phoenix', 'Phoenix', -112.074, 33.4484),
  sanFrancisco: city('San Francisco', 'San Francisco', 'San Francisco', -122.4194, 37.7749),
  seattle: city('Seattle', 'Seattle', 'Seattle', -122.3321, 47.6062),
  sanDiego: city('San Diego', 'San Diego', 'San Diego', -117.1611, 32.7157),
  dallas: city('Dallas', 'Dallas', 'Dallas', -96.797, 32.7767),
  boston: city('Boston', 'Boston', 'Boston', -71.0589, 42.3601),
  atlanta: city('Atlanta', 'Atlanta', 'Atlanta', -84.388, 33.749),
  miami: city('Miami', 'Miami', 'Miami', -80.1918, 25.7617),
  detroit: city('Detroit', 'Detroit', 'Detroit', -83.0458, 42.3314),
  denver: city('Denver', 'Denver', 'Denver', -104.9903, 39.7392),
  minneapolis: city('Minneapolis', 'Minneapolis', 'Minneapolis', -93.265, 44.9778),
  stLouis: city('St. Louis', 'St. Louis', 'St. Louis', -90.1994, 38.627),
  portland: city('Portland', 'Portland', 'Portland', -122.6765, 45.5152),
  sacramento: city('Sacramento', 'Sacramento', 'Sacramento', -121.4944, 38.5816),
  honolulu: city('Honolulu', 'Honolulu', 'Honolulu', -157.8583, 21.3069),
  anchorage: city('Anchorage', 'Anchorage', 'Anchorage', -149.9003, 61.2181),
  norfolk: city('Norfolk', 'Norfolk', 'Norfolk', -76.2859, 36.8508),
  pittsburgh: city('Pittsburgh', 'Pittsburgh', 'Pittsburgh', -79.9959, 40.4406),
  baltimore: city('Baltimore', 'Baltimore', 'Baltimore', -76.6122, 39.2904),
  kansasCity: city('Kansas City', 'Kansas City', 'Kansas City', -94.5786, 39.0997),
} satisfies Record<string, Place>;

export const US_SITE = {
  malmstromIcbm: icbmField(town('Great Falls'), -110.6, 47.4),
  minotIcbm: icbmField(town('Minot'), -101.3, 48.2),
  warrenIcbm: icbmField(town('Cheyenne'), -104.3, 41.4),
  barksdaleBomber: bomberBase(town('Shreveport'), -93.66, 32.5),
  whitemanBomber: bomberBase(town('Knob Noster'), -93.55, 38.73),
  minotBomber: bomberBase(town('Minot'), -101.36, 48.42),
  ellsworthBomber: bomberBase(town('Rapid City'), -103.1, 44.15),
  dyessBomber: bomberBase(town('Abilene'), -99.85, 32.42),
  kingsBaySsbn: ssbnBase(town('St. Marys'), -81.54, 30.8),
  bangorSsbn: ssbnBase(town('Bremerton'), -122.72, 47.72),
  omahaCommand: command(town('Omaha'), -95.91, 41.12),
  coloradoCommand: command(town('Colorado Springs'), -104.85, 38.74),
  norfolkNaval: naval(town('Norfolk'), -76.3, 36.95),
  sanDiegoNaval: naval(town('San Diego'), -117.2, 32.68),
  pearlHarborNaval: naval(town('Honolulu'), -157.95, 21.35),
  travisAir: airBase(town('Fairfield'), -121.93, 38.26),
  lewisMcChordAir: airBase(town('Tacoma'), -122.55, 47.11),
  elmendorfAir: airBase(town('Anchorage'), -149.8, 61.25),
  vandenbergAir: airBase(town('Lompoc'), -120.57, 34.73),
  bealeRadar: radar(town('Marysville'), -121.44, 39.14),
  capeCodRadar: radar(town('Cape Cod'), -70.54, 41.75),
  pituffikRadar: radar(town('Pituffik'), -68.7, 76.53),
  andersenAir: airBase(town('Guam'), 144.93, 13.58),
  guamNaval: naval(town('Guam'), 144.66, 13.44),
} satisfies Record<string, Place>;

// ------------------------------------------------------------------------------------------------ Russia and Belarus
export const RU_CITY = {
  moscow: city('Moscow', 'Moskau', 'Moszkva', 37.6173, 55.7558),
  stPetersburg: city('Saint Petersburg', 'Sankt Petersburg', 'Szentpétervár', 30.3351, 59.9343),
  novosibirsk: city('Novosibirsk', 'Nowosibirsk', 'Novoszibirszk', 82.9346, 55.0084),
  yekaterinburg: city('Yekaterinburg', 'Jekaterinburg', 'Jekatyerinburg', 60.6122, 56.8389),
  kazan: city('Kazan', 'Kasan', 'Kazany', 49.1221, 55.7887),
  nizhnyNovgorod: city('Nizhny Novgorod', 'Nischni Nowgorod', 'Nyizsnyij Novgorod', 44.002, 56.3269),
  chelyabinsk: city('Chelyabinsk', 'Tscheljabinsk', 'Cseljabinszk', 61.4291, 55.1644),
  samara: city('Samara', 'Samara', 'Szamara', 50.1001, 53.2001),
  omsk: city('Omsk', 'Omsk', 'Omszk', 73.3686, 54.9885),
  rostov: city('Rostov-on-Don', 'Rostow am Don', 'Rosztov-na-Donu', 39.7015, 47.2357),
  ufa: city('Ufa', 'Ufa', 'Ufa', 55.9721, 54.7388),
  krasnoyarsk: city('Krasnoyarsk', 'Krasnojarsk', 'Krasznojarszk', 92.8932, 56.0153),
  perm: city('Perm', 'Perm', 'Perm', 56.2502, 58.0105),
  voronezh: city('Voronezh', 'Woronesch', 'Voronyezs', 39.1843, 51.672),
  volgograd: city('Volgograd', 'Wolgograd', 'Volgográd', 44.5133, 48.708),
  saratov: city('Saratov', 'Saratow', 'Szaratov', 46.0086, 51.5331),
  murmansk: city('Murmansk', 'Murmansk', 'Murmanszk', 33.0827, 68.9585),
  kaliningrad: city('Kaliningrad', 'Kaliningrad', 'Kalinyingrád', 20.4522, 54.7104),
  vladivostok: city('Vladivostok', 'Wladiwostok', 'Vlagyivosztok', 131.8869, 43.1155),
  irkutsk: city('Irkutsk', 'Irkutsk', 'Irkutszk', 104.2964, 52.287),
  tula: city('Tula', 'Tula', 'Tula', 37.6173, 54.1961),
  yaroslavl: city('Yaroslavl', 'Jaroslawl', 'Jaroszlavl', 39.8845, 57.6261),
  khabarovsk: city('Khabarovsk', 'Chabarowsk', 'Habarovszk', 135.0721, 48.4802),
  minsk: city('Minsk', 'Minsk', 'Minszk', 27.5615, 53.9045),
} satisfies Record<string, Place>;

export const RU_SITE = {
  kozelskIcbm: icbmField(town('Kozelsk', 'Koselsk', 'Kozelszk'), 35.8, 54.0),
  tatishchevoIcbm: icbmField(town('Tatishchevo', 'Tatischtschewo', 'Tatyiscsevo'), 45.6, 51.7),
  dombarovskyIcbm: icbmField(town('Dombarovsky', 'Dombarowski', 'Dombarovszkij'), 59.8, 51.0),
  uzhurIcbm: icbmField(town('Uzhur', 'Uschur', 'Uzsur'), 89.8, 55.3),
  teykovoIcbm: icbmBase(town('Teykovo', 'Teikowo', 'Tyejkovo'), 40.5, 56.85),
  yoshkarOlaIcbm: icbmBase(town('Yoshkar-Ola', 'Joschkar-Ola', 'Joskar-Ola'), 47.9, 56.6),
  novosibirskIcbm: icbmBase(RU_CITY.novosibirsk.name, 83.3, 55.3),
  barnaulIcbm: icbmBase(town('Barnaul', 'Barnaul', 'Barnaul'), 84.0, 53.3),
  irkutskIcbm: icbmBase(RU_CITY.irkutsk.name, 104.3, 52.5),
  nizhnyTagilIcbm: icbmBase(town('Nizhny Tagil', 'Nischni Tagil', 'Nyizsnyij Tagil'), 60.1, 57.9),
  yuryaIcbm: icbmBase(town('Yurya', 'Jurja', 'Jurja'), 49.3, 59.0),
  vypolzovoIcbm: icbmBase(town('Vypolzovo', 'Wypolsowo', 'Vipolzovo'), 33.7, 57.9),
  gadzhiyevoSsbn: ssbnBase(town('Gadzhiyevo', 'Gadschijewo', 'Gadzsijevo'), 33.33, 69.25),
  vilyuchinskSsbn: ssbnBase(town('Vilyuchinsk', 'Wiljutschinsk', 'Viljucsinszk'), 158.4, 52.93),
  severomorskNaval: naval(town('Severomorsk', 'Seweromorsk', 'Szeveromorszk'), 33.42, 69.07),
  baltiyskNaval: naval(town('Baltiysk', 'Baltijsk', 'Baltyijszk'), 19.9, 54.65),
  sevastopolNaval: naval(town('Sevastopol', 'Sewastopol', 'Szevasztopol'), 33.52, 44.6),
  novorossiyskNaval: naval(town('Novorossiysk', 'Noworossijsk', 'Novorosszijszk'), 37.77, 44.72),
  vladivostokNaval: naval(RU_CITY.vladivostok.name, 131.9, 43.1),
  engelsBomber: bomberBase(town('Engels', 'Engels', 'Engelsz'), 46.2, 51.48),
  ukrainkaBomber: bomberBase(town('Ukrainka', 'Ukrainka', 'Ukrainka'), 128.45, 51.17),
  olenyaBomber: bomberBase(town('Olenya', 'Olenja', 'Olenyja'), 33.46, 68.15),
  shaykovkaBomber: bomberBase(town('Shaykovka', 'Schaikowka', 'Sajkovka'), 34.0, 54.23),
  moscowCommand: command(RU_CITY.moscow.name, 37.4, 55.6),
  chkalovskAir: airBase(town('Chkalovsk', 'Tschkalowsk', 'Cskalovszk'), 20.4, 54.77),
  gusevGarrison: garrison(town('Gusev', 'Gussew', 'Guszev'), 22.2, 54.6),
  kaliningradMissile: missileBase(RU_CITY.kaliningrad.name, 20.6, 54.65),
  pskovGarrison: garrison(town('Pskov', 'Pskow', 'Pszkov'), 28.33, 57.82),
  lugaMissile: missileBase(town('Luga', 'Luga', 'Luga'), 29.85, 58.74),
  lipetskAir: airBase(town('Lipetsk', 'Lipezk', 'Lipeck'), 39.65, 52.63),
  kurskAir: airBase(town('Kursk', 'Kursk', 'Kurszk'), 36.3, 51.75),
  voronezhAir: airBase(RU_CITY.voronezh.name, 39.23, 51.81),
  smolenskGarrison: garrison(town('Smolensk', 'Smolensk', 'Szmolenszk'), 32.05, 54.78),
  bryanskGarrison: garrison(town('Bryansk', 'Brjansk', 'Brjanszk'), 34.37, 53.25),
  belgorodGarrison: garrison(town('Belgorod', 'Belgorod', 'Belgorod'), 36.6, 50.6),
  millerovoAir: airBase(town('Millerovo', 'Millerowo', 'Millerovo'), 40.37, 48.95),
  lidaAir: airBase(town('Lida', 'Lida', 'Lida'), 25.3, 53.88),
  baranovichiAir: airBase(town('Baranovichi', 'Baranowitschi', 'Baranovicsi'), 26.03, 53.1),
  grodnoArmour: armour(town('Grodno', 'Grodno', 'Grodno'), 23.9, 53.7),
  kaliningradArmour: armour(town('Chernyakhovsk', 'Tschernjachowsk', 'Csernyahovszk'), 21.8, 54.63),
} satisfies Record<string, Place>;

// ------------------------------------------------------------------------------------------------ Europe
export const EU_CITY = {
  london: city('London', 'London', 'London', -0.1276, 51.5072),
  paris: city('Paris', 'Paris', 'Párizs', 2.3522, 48.8566),
  berlin: city('Berlin', 'Berlin', 'Berlin', 13.405, 52.52),
  warsaw: city('Warsaw', 'Warschau', 'Varsó', 21.0122, 52.2297),
  brussels: city('Brussels', 'Brüssel', 'Brüsszel', 4.3517, 50.8503),
  hamburg: city('Hamburg', 'Hamburg', 'Hamburg', 9.9937, 53.5511),
  munich: city('Munich', 'München', 'München', 11.582, 48.1351),
  frankfurt: city('Frankfurt', 'Frankfurt am Main', 'Frankfurt', 8.6821, 50.1109),
  rome: city('Rome', 'Rom', 'Róma', 12.4964, 41.9028),
  milan: city('Milan', 'Mailand', 'Milánó', 9.19, 45.4642),
  madrid: city('Madrid', 'Madrid', 'Madrid', -3.7038, 40.4168),
  amsterdam: city('Amsterdam', 'Amsterdam', 'Amszterdam', 4.9041, 52.3676),
  birmingham: city('Birmingham', 'Birmingham', 'Birmingham', -1.8904, 52.4862),
  manchester: city('Manchester', 'Manchester', 'Manchester', -2.2426, 53.4808),
  glasgow: city('Glasgow', 'Glasgow', 'Glasgow', -4.2518, 55.8642),
  lyon: city('Lyon', 'Lyon', 'Lyon', 4.8357, 45.764),
  marseille: city('Marseille', 'Marseille', 'Marseille', 5.3698, 43.2965),
  vilnius: city('Vilnius', 'Vilnius', 'Vilnius', 25.2797, 54.6872),
  riga: city('Riga', 'Riga', 'Riga', 24.1052, 56.9496),
  tallinn: city('Tallinn', 'Tallinn', 'Tallinn', 24.7536, 59.437),
  gdansk: city('Gdańsk', 'Danzig', 'Gdańsk', 18.6466, 54.352),
  klaipeda: city('Klaipėda', 'Klaipėda', 'Klaipėda', 21.1443, 55.7033),
} satisfies Record<string, Place>;

export const EU_SITE = {
  buchelAir: airBase(town('Büchel'), 7.06, 50.17),
  kleineBrogelAir: airBase(town('Kleine Brogel'), 5.47, 51.17),
  volkelAir: airBase(town('Volkel'), 5.71, 51.66),
  avianoAir: airBase(town('Aviano'), 12.6, 46.03),
  ghediAir: airBase(town('Ghedi'), 10.27, 45.43),
  incirlikAir: airBase(town('Incirlik'), 35.43, 37.0),
  lakenheathAir: airBase(town('Lakenheath'), 0.56, 52.41),
  ramsteinAir: airBase(town('Ramstein'), 7.6, 49.44),
  saintDizierAir: airBase(town('Saint-Dizier'), 4.9, 48.64),
  istresAir: airBase(town('Istres'), 4.92, 43.52),
  rotaNaval: naval(town('Rota'), -6.35, 36.64),
  soudaNaval: naval(town('Chania', 'Chania', 'Haniá'), 24.15, 35.53),
  naplesNaval: naval(town('Naples', 'Neapel', 'Nápoly'), 14.25, 40.83),
  faslaneSsbn: ssbnBase(town('Faslane'), -4.82, 56.07),
  ileLongueSsbn: ssbnBase(town('Brest'), -4.5, 48.3),
  monsCommand: command(town('Mons'), 3.98, 50.5),
  fylingdalesRadar: radar(town('Fylingdales'), -0.67, 54.36),
  amariAir: airBase(town('Ämari'), 24.2, 59.26),
  tapaGarrison: garrison(town('Tapa'), 25.96, 59.26),
  siauliaiAir: airBase(town('Šiauliai'), 23.4, 55.89),
  ruklaGarrison: garrison(town('Rukla'), 24.2, 55.07),
  lielvardeAir: airBase(town('Lielvārde'), 24.85, 56.78),
  adaziGarrison: garrison(town('Ādaži'), 24.32, 57.08),
  laskAir: airBase(town('Łask'), 19.18, 51.55),
  powidzAir: airBase(town('Powidz'), 17.85, 52.38),
  rzeszowAir: airBase(town('Rzeszów'), 22.02, 50.11),
  redzikowoDefence: missileDefence(town('Słupsk'), 16.98, 54.48),
  orzyszArmour: armour(town('Orzysz'), 21.95, 53.82),
  suwalkiArmour: armour(town('Suwałki'), 22.93, 54.1),
  elblagGarrison: garrison(town('Elbląg'), 19.4, 54.16),
  deveseluDefence: missileDefence(town('Deveselu'), 24.41, 44.08),
  kogalniceanuAir: airBase(town('Constanța', 'Konstanza', 'Konstanca'), 28.49, 44.36),
  grafenwoehrGarrison: garrison(town('Grafenwöhr'), 11.94, 49.7),
  gdanskNaval: naval(EU_CITY.gdansk.name, 18.66, 54.4),
  klaipedaNaval: naval(EU_CITY.klaipeda.name, 21.12, 55.72),
} satisfies Record<string, Place>;

// ------------------------------------------------------------------------------------------------ China
export const CN_CITY = {
  beijing: city('Beijing', 'Peking', 'Peking', 116.4074, 39.9042),
  shanghai: city('Shanghai', 'Shanghai', 'Sanghaj', 121.4737, 31.2304),
  guangzhou: city('Guangzhou', 'Guangzhou', 'Kanton', 113.2644, 23.1291),
  shenzhen: city('Shenzhen', 'Shenzhen', 'Sencsen', 114.0579, 22.5431),
  tianjin: city('Tianjin', 'Tianjin', 'Tiencsin', 117.3616, 39.3434),
  chongqing: city('Chongqing', 'Chongqing', 'Csungking', 106.5516, 29.563),
  chengdu: city('Chengdu', 'Chengdu', 'Csengtu', 104.0665, 30.5728),
  wuhan: city('Wuhan', 'Wuhan', 'Vuhan', 114.3055, 30.5928),
  nanjing: city('Nanjing', 'Nanjing', 'Nanking', 118.7969, 32.0603),
  hangzhou: city('Hangzhou', 'Hangzhou', 'Hangcsou', 120.1551, 30.2741),
  xian: city("Xi'an", "Xi'an", 'Hszian', 108.9398, 34.3416),
  shenyang: city('Shenyang', 'Shenyang', 'Senjang', 123.4315, 41.8057),
  qingdao: city('Qingdao', 'Qingdao', 'Csingtao', 120.3826, 36.0671),
  fuzhou: city('Fuzhou', 'Fuzhou', 'Fucsou', 119.2965, 26.0745),
  xiamen: city('Xiamen', 'Xiamen', 'Hsziamen', 118.0894, 24.4798),
  harbin: city('Harbin', 'Harbin', 'Harbin', 126.535, 45.8038),
  dalian: city('Dalian', 'Dalian', 'Talien', 121.6147, 38.914),
  ningbo: city('Ningbo', 'Ningbo', 'Ningpo', 121.5503, 29.8683),
  zhengzhou: city('Zhengzhou', 'Zhengzhou', 'Csengcsou', 113.6254, 34.7466),
  kunming: city('Kunming', 'Kunming', 'Kunming', 102.8329, 24.8801),
} satisfies Record<string, Place>;

export const CN_SITE = {
  yumenIcbm: icbmField(town('Yumen', 'Yumen', 'Jümen'), 96.85, 40.15),
  hamiIcbm: icbmField(town('Hami', 'Hami', 'Hami'), 92.6, 42.6),
  ordosIcbm: icbmField(town('Ordos', 'Ordos', 'Ordosz'), 108.3, 40.2),
  luoyangMissile: missileBase(town('Luoyang', 'Luoyang', 'Lojang'), 112.4, 34.6),
  shangraoMissile: missileBase(town('Shangrao', 'Shangrao', 'Sangzsao'), 117.97, 28.45),
  yonganMissile: missileBase(town("Yong'an", "Yong'an", 'Jungan'), 117.36, 25.98),
  ganzhouMissile: missileBase(town('Ganzhou', 'Ganzhou', 'Kancsou'), 114.93, 25.83),
  meizhouMissile: missileBase(town('Meizhou', 'Meizhou', 'Mejcsou'), 116.12, 24.29),
  jinhuaMissile: missileBase(town('Jinhua', 'Jinhua', 'Csinhua'), 119.65, 29.08),
  yulinSsbn: ssbnBase(town('Sanya', 'Sanya', 'Szanja'), 109.7, 18.22),
  neixiangBomber: bomberBase(town('Neixiang', 'Neixiang', 'Nejsziang'), 111.85, 33.05),
  longtianAir: airBase(town('Fuqing', 'Fuqing', 'Fucsing'), 119.65, 25.63),
  huianAir: airBase(town("Hui'an", "Hui'an", 'Huejan'), 118.8, 25.03),
  zhangzhouAir: airBase(town('Zhangzhou', 'Zhangzhou', 'Csangcsou'), 117.7, 24.55),
  luqiaoAir: airBase(town('Taizhou', 'Taizhou', 'Tajcsou'), 121.43, 28.56),
  quzhouAir: airBase(town('Quzhou', 'Quzhou', 'Csücsou'), 118.9, 28.97),
  shuimenAir: airBase(town('Xiapu', 'Xiapu', 'Hsziapu'), 120.1, 26.98),
  ningboNaval: naval(CN_CITY.ningbo.name, 121.85, 29.93),
  zhoushanNaval: naval(town('Zhoushan', 'Zhoushan', 'Csousan'), 122.1, 30.0),
  xiamenNaval: naval(CN_CITY.xiamen.name, 118.07, 24.45),
  qingdaoNaval: naval(CN_CITY.qingdao.name, 120.45, 36.08),
  beijingCommand: command(CN_CITY.beijing.name, 116.2, 40.05),
} satisfies Record<string, Place>;

// ------------------------------------------------------------------------------------------------ East Asia and the Pacific
export const ASIA_CITY = {
  tokyo: city('Tokyo', 'Tokio', 'Tokió', 139.6917, 35.6895),
  osaka: city('Osaka', 'Osaka', 'Oszaka', 135.5023, 34.6937),
  seoul: city('Seoul', 'Seoul', 'Szöul', 126.978, 37.5665),
  busan: city('Busan', 'Busan', 'Puszan', 129.0756, 35.1796),
  pyongyang: city('Pyongyang', 'Pjöngjang', 'Phenjan', 125.7625, 39.0392),
  hamhung: city('Hamhung', 'Hamhŭng', 'Hamhung', 127.5364, 39.9183),
} satisfies Record<string, Place>;

export const ASIA_SITE = {
  kadenaAir: airBase(town('Kadena'), 127.77, 26.36),
  yokosukaNaval: naval(town('Yokosuka', 'Yokosuka', 'Jokoszuka'), 139.67, 35.29),
  misawaAir: airBase(town('Misawa', 'Misawa', 'Miszava'), 141.37, 40.7),
  iwakuniAir: airBase(town('Iwakuni', 'Iwakuni', 'Ivakuni'), 132.24, 34.14),
  saseboNaval: naval(town('Sasebo', 'Sasebo', 'Szaszebo'), 129.72, 33.16),
  osanAir: airBase(town('Osan', 'Osan', 'Oszan'), 127.03, 37.09),
  pyeongtaekGarrison: garrison(town('Pyeongtaek', 'Pyeongtaek', 'Phjongthek'), 127.03, 36.96),
  yongbyonNuclear: nuclear(town('Yongbyon', 'Yongbyon', 'Jongbjon'), 125.75, 39.8),
  sohaeMissile: missileBase(town('Sohae', 'Sohae', 'Szohe'), 124.7, 39.66),
  sinpoNaval: naval(town('Sinpo', 'Sinpo', 'Szinpho'), 128.18, 40.03),
  /** At sea, not a fixed site. */
  carrierGroup: { name: { en: 'Carrier strike group east of Taiwan', de: 'Flugzeugträgerverband östlich von Taiwan', hu: 'Repülőgép-hordozó kötelék Tajvantól keletre' }, at: [124.8, 23.6] },
} satisfies Record<string, Place>;

// ------------------------------------------------------------------------------------------------ Iran
export const IR_CITY = {
  tehran: city('Tehran', 'Teheran', 'Teherán', 51.389, 35.6892),
  isfahan: city('Isfahan', 'Isfahan', 'Iszfahán', 51.668, 32.6546),
  tabriz: city('Tabriz', 'Täbris', 'Tebriz', 46.2919, 38.08),
  shiraz: city('Shiraz', 'Schiras', 'Siráz', 52.5836, 29.5918),
  mashhad: city('Mashhad', 'Maschhad', 'Mashad', 59.6062, 36.2605),
} satisfies Record<string, Place>;

export const IR_SITE = {
  natanzNuclear: nuclear(town('Natanz'), 51.73, 33.72),
  fordowNuclear: nuclear(town('Qom', 'Ghom', 'Kom'), 50.99, 34.88),
  isfahanNuclear: nuclear(IR_CITY.isfahan.name, 51.58, 32.6),
  arakNuclear: nuclear(town('Arak', 'Arak', 'Arák'), 49.24, 34.37),
  bushehrNuclear: nuclear(town('Bushehr', 'Buschehr', 'Busehr'), 50.89, 28.83),
  kermanshahMissile: missileBase(town('Kermanshah', 'Kermanschah', 'Kermánsah'), 47.1, 34.35),
  khorramabadMissile: missileBase(town('Khorramabad', 'Chorramabad', 'Horramábád'), 48.35, 33.5),
  bandarAbbasNaval: naval(town('Bandar Abbas', 'Bandar Abbas', 'Bandar-Abbász'), 56.2, 27.15),
  tabrizMissile: missileBase(IR_CITY.tabriz.name, 46.15, 38.1),
} satisfies Record<string, Place>;
