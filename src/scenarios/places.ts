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
} satisfies Record<string, LngLat>;

/** Submarine patrol areas (open-ocean boxes, centre point). */
export const PATROL = {
  indiaArabianSea: [69.0, 18.0],
  indiaBayOfBengal: [87.5, 17.0],
  pakistanArabianSea: [70.5, 19.0],
} satisfies Record<string, LngLat>;
