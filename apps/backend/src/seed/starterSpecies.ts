/**
 * ============================================================================================
 *  STARTER SPECIES LIST — NEEDS REVIEW BEFORE ITS CARE RANGES ARE RELIED ON
 * ============================================================================================
 *
 * The shared species list Leaf Node starts with, loaded into the database by the seed script
 * (`npm run db:seed`), which checks every entry against `speciesEntrySchema` first. Running the
 * seed again adds new entries and updates changed ones; it never creates duplicates and never
 * deletes a species, because plants may use it. Changes to this file go through code review.
 *
 * Names: real, accepted botanical names, spelled as Plants of the World Online (Kew) lists them.
 * Where a plant has moved genus, the current name is used and the familiar one is kept as its
 * common name (for example Goeppertia orbifolia, sold as "Calathea orbifolia"). Rare aroids
 * without a widely used common name use their botanical name as the common name, as collectors
 * do. Cultivar names are written without quotes.
 *
 * Care ranges: SUGGESTIONS, written as general houseplant guidance and not yet reviewed. Most
 * species share one of the named profiles below, so reviewing a profile reviews every species
 * that uses it; a few species adjust one range. Units, as stored:
 *   soilMoisturePct  soil moisture, %
 *   airTemperatureF  air temperature, °F (the app's storage unit; shown in °C on request)
 *   humidityPct      relative humidity, %
 *   dailyLightMol    the day's total light (daily light integral), mol/m²/day
 */
import type { CareRanges, SpeciesEntry } from './speciesEntry.ts'

// --------------------------------------------------------------------------------------------
// Care profiles
// --------------------------------------------------------------------------------------------

/** Most climbing and self-heading aroids: Monstera, Philodendron, Epipremnum, Syngonium. */
const AROID: CareRanges = {
  soilMoisturePct: [40, 70],
  airTemperatureF: [65, 85],
  humidityPct: [50, 80],
  dailyLightMol: [6, 15],
}

/** Velvet-leaved aroids that need more humidity and less light. */
const VELVET_AROID: CareRanges = {
  soilMoisturePct: [45, 70],
  airTemperatureF: [65, 85],
  humidityPct: [65, 90],
  dailyLightMol: [5, 12],
}

/** Alocasia: evenly moist, warm and humid, bright indirect light. */
const ALOCASIA: CareRanges = {
  soilMoisturePct: [45, 70],
  airTemperatureF: [65, 85],
  humidityPct: [60, 85],
  dailyLightMol: [8, 16],
}

/** Tough foliage plants that tolerate dry soil and low light. */
const TOUGH_FOLIAGE: CareRanges = {
  soilMoisturePct: [15, 45],
  airTemperatureF: [60, 85],
  humidityPct: [30, 60],
  dailyLightMol: [3, 15],
}

/** Everyday tropical foliage plants. */
const TROPICAL_FOLIAGE: CareRanges = {
  soilMoisturePct: [40, 65],
  airTemperatureF: [62, 85],
  humidityPct: [40, 70],
  dailyLightMol: [6, 15],
}

/** Hoya and Dischidia: epiphytes that dry out between waterings and like bright light. */
const HOYA: CareRanges = {
  soilMoisturePct: [20, 50],
  airTemperatureF: [60, 85],
  humidityPct: [40, 70],
  dailyLightMol: [8, 20],
}

/** The prayer-plant family (Marantaceae): moist, humid, low to medium light. */
const MARANTA: CareRanges = {
  soilMoisturePct: [50, 75],
  airTemperatureF: [65, 80],
  humidityPct: [60, 85],
  dailyLightMol: [4, 10],
}

/** Begonia: lightly moist, humid, medium light. */
const BEGONIA: CareRanges = {
  soilMoisturePct: [40, 65],
  airTemperatureF: [62, 80],
  humidityPct: [50, 80],
  dailyLightMol: [5, 12],
}

/** Terrarium begonias that want very high humidity. */
const TERRARIUM_BEGONIA: CareRanges = { ...BEGONIA, humidityPct: [70, 95], dailyLightMol: [3, 8] }

/** Peperomia: semi-succulent leaves, so drier soil than most foliage plants. */
const PEPEROMIA: CareRanges = {
  soilMoisturePct: [25, 55],
  airTemperatureF: [65, 85],
  humidityPct: [40, 70],
  dailyLightMol: [5, 12],
}

/** Ferns: never dry out, humid, low to medium light. */
const FERN: CareRanges = {
  soilMoisturePct: [50, 80],
  airTemperatureF: [60, 80],
  humidityPct: [60, 90],
  dailyLightMol: [4, 10],
}

/** Succulents: dry between waterings, low humidity, bright light. */
const SUCCULENT: CareRanges = {
  soilMoisturePct: [10, 35],
  airTemperatureF: [60, 90],
  humidityPct: [20, 50],
  dailyLightMol: [15, 35],
}

/** Forest cacti (epiphytes): more moisture and humidity, less light than desert cacti. */
const FOREST_CACTUS: CareRanges = {
  soilMoisturePct: [25, 55],
  airTemperatureF: [60, 85],
  humidityPct: [40, 70],
  dailyLightMol: [6, 15],
}

/** Phalaenopsis and similar epiphytic orchids, in bark. */
const ORCHID: CareRanges = {
  soilMoisturePct: [30, 60],
  airTemperatureF: [65, 85],
  humidityPct: [50, 80],
  dailyLightMol: [5, 12],
}

/** Jewel orchids: terrestrial, grown for their leaves, humid and shaded. */
const JEWEL_ORCHID: CareRanges = {
  soilMoisturePct: [50, 75],
  airTemperatureF: [65, 80],
  humidityPct: [65, 90],
  dailyLightMol: [3, 8],
}

/** Ficus and other indoor trees: bright light, dry slightly between waterings. */
const INDOOR_TREE: CareRanges = {
  soilMoisturePct: [30, 60],
  airTemperatureF: [60, 85],
  humidityPct: [40, 70],
  dailyLightMol: [10, 25],
}

/** Indoor palms. */
const PALM: CareRanges = {
  soilMoisturePct: [40, 65],
  airTemperatureF: [60, 85],
  humidityPct: [40, 70],
  dailyLightMol: [5, 15],
}

/** Gesneriads: African violets, lipstick plants and their relatives. */
const GESNERIAD: CareRanges = {
  soilMoisturePct: [40, 65],
  airTemperatureF: [65, 80],
  humidityPct: [50, 75],
  dailyLightMol: [5, 12],
}

/** Tank bromeliads. */
const BROMELIAD: CareRanges = {
  soilMoisturePct: [30, 60],
  airTemperatureF: [60, 85],
  humidityPct: [50, 75],
  dailyLightMol: [6, 15],
}

/** Tropical pitcher plants (Nepenthes). */
const PITCHER_PLANT: CareRanges = {
  soilMoisturePct: [50, 80],
  airTemperatureF: [65, 85],
  humidityPct: [60, 90],
  dailyLightMol: [10, 20],
}

// --------------------------------------------------------------------------------------------
// Species
// --------------------------------------------------------------------------------------------

export const STARTER_SPECIES: SpeciesEntry[] = [
  // ---- Araceae: Monstera ----
  {
    genus: 'Monstera',
    speciesName: 'deliciosa',
    commonName: 'Monstera',
    growthHabit: 'climbing',
    care: AROID,
    cultivars: ['Thai Constellation', 'Albo Variegata', 'Aurea'],
  },
  {
    genus: 'Monstera',
    speciesName: 'adansonii',
    commonName: 'Swiss cheese vine',
    growthHabit: 'climbing',
    care: AROID,
  },
  {
    genus: 'Monstera',
    speciesName: 'standleyana',
    commonName: 'Monstera standleyana',
    growthHabit: 'climbing',
    care: AROID,
    cultivars: ['Albo Variegata', 'Aurea'],
  },
  {
    genus: 'Monstera',
    speciesName: 'obliqua',
    commonName: 'Monstera obliqua',
    growthHabit: 'climbing',
    care: { ...VELVET_AROID, humidityPct: [70, 95] },
  },
  {
    genus: 'Monstera',
    speciesName: 'siltepecana',
    commonName: 'Silver monstera',
    growthHabit: 'climbing',
    care: AROID,
  },
  {
    genus: 'Monstera',
    speciesName: 'dubia',
    commonName: 'Shingle plant',
    growthHabit: 'climbing',
    care: AROID,
  },

  // ---- Araceae: Philodendron and Thaumatophyllum ----
  {
    genus: 'Philodendron',
    speciesName: 'gloriosum',
    commonName: 'Philodendron gloriosum',
    growthHabit: 'trailing',
    care: VELVET_AROID,
  },
  {
    genus: 'Philodendron',
    speciesName: 'melanochrysum',
    commonName: 'Black gold philodendron',
    growthHabit: 'climbing',
    care: VELVET_AROID,
  },
  {
    genus: 'Philodendron',
    speciesName: 'verrucosum',
    commonName: 'Ecuador philodendron',
    growthHabit: 'climbing',
    care: VELVET_AROID,
  },
  {
    genus: 'Philodendron',
    speciesName: 'hederaceum',
    commonName: 'Heartleaf philodendron',
    growthHabit: 'trailing',
    care: AROID,
    cultivars: ['Brasil', 'Lemon Lime', 'Micans', 'Rio'],
  },
  {
    genus: 'Philodendron',
    speciesName: 'erubescens',
    commonName: 'Blushing philodendron',
    growthHabit: 'climbing',
    care: AROID,
    cultivars: ['Pink Princess', 'White Princess'],
  },
  {
    genus: 'Philodendron',
    speciesName: 'billietiae',
    commonName: 'Philodendron billietiae',
    growthHabit: 'climbing',
    care: AROID,
  },
  {
    genus: 'Philodendron',
    speciesName: 'pastazanum',
    commonName: 'Philodendron pastazanum',
    growthHabit: 'trailing',
    care: AROID,
  },
  {
    genus: 'Philodendron',
    speciesName: 'plowmanii',
    commonName: 'Philodendron plowmanii',
    growthHabit: 'trailing',
    care: AROID,
  },
  {
    genus: 'Philodendron',
    speciesName: 'squamiferum',
    commonName: 'Red bristle philodendron',
    growthHabit: 'climbing',
    care: AROID,
  },
  {
    genus: 'Philodendron',
    speciesName: 'pedatum',
    commonName: 'Oak leaf philodendron',
    growthHabit: 'climbing',
    care: AROID,
  },
  {
    genus: 'Philodendron',
    speciesName: 'tortum',
    commonName: 'Philodendron tortum',
    growthHabit: 'climbing',
    care: AROID,
  },
  {
    genus: 'Philodendron',
    speciesName: 'brandtianum',
    commonName: 'Silver leaf philodendron',
    growthHabit: 'climbing',
    care: AROID,
  },
  {
    genus: 'Philodendron',
    speciesName: 'mexicanum',
    commonName: 'Philodendron mexicanum',
    growthHabit: 'climbing',
    care: AROID,
  },
  {
    genus: 'Philodendron',
    speciesName: 'spiritus-sancti',
    commonName: 'Philodendron spiritus-sancti',
    growthHabit: 'climbing',
    care: VELVET_AROID,
  },
  {
    genus: 'Philodendron',
    speciesName: 'rugosum',
    commonName: 'Pigskin philodendron',
    growthHabit: 'climbing',
    care: AROID,
  },
  {
    genus: 'Philodendron',
    speciesName: 'hastatum',
    commonName: 'Silver sword philodendron',
    growthHabit: 'climbing',
    care: AROID,
  },
  {
    genus: 'Thaumatophyllum',
    speciesName: 'bipinnatifidum',
    commonName: 'Tree philodendron',
    growthHabit: 'upright',
    care: { ...AROID, dailyLightMol: [8, 20] },
  },

  // ---- Araceae: Anthurium ----
  {
    genus: 'Anthurium',
    speciesName: 'crystallinum',
    commonName: 'Crystal anthurium',
    growthHabit: 'upright',
    care: VELVET_AROID,
  },
  {
    genus: 'Anthurium',
    speciesName: 'clarinervium',
    commonName: 'Velvet cardboard anthurium',
    growthHabit: 'upright',
    care: VELVET_AROID,
  },
  {
    genus: 'Anthurium',
    speciesName: 'warocqueanum',
    commonName: 'Queen anthurium',
    growthHabit: 'climbing',
    care: { ...VELVET_AROID, humidityPct: [70, 95] },
  },
  {
    genus: 'Anthurium',
    speciesName: 'veitchii',
    commonName: 'King anthurium',
    growthHabit: 'climbing',
    care: VELVET_AROID,
  },
  {
    genus: 'Anthurium',
    speciesName: 'magnificum',
    commonName: 'Anthurium magnificum',
    growthHabit: 'upright',
    care: VELVET_AROID,
  },
  {
    genus: 'Anthurium',
    speciesName: 'regale',
    commonName: 'Anthurium regale',
    growthHabit: 'upright',
    care: VELVET_AROID,
  },
  {
    genus: 'Anthurium',
    speciesName: 'forgetii',
    commonName: 'Anthurium forgetii',
    growthHabit: 'upright',
    care: VELVET_AROID,
  },
  {
    genus: 'Anthurium',
    speciesName: 'andraeanum',
    commonName: 'Flamingo flower',
    growthHabit: 'upright',
    care: { ...AROID, dailyLightMol: [8, 16] },
  },
  {
    genus: 'Anthurium',
    speciesName: 'scherzerianum',
    commonName: 'Pigtail anthurium',
    growthHabit: 'upright',
    care: { ...AROID, dailyLightMol: [8, 16] },
  },
  {
    genus: 'Anthurium',
    speciesName: 'vittarifolium',
    commonName: 'Strap leaf anthurium',
    growthHabit: 'trailing',
    care: AROID,
  },
  {
    genus: 'Anthurium',
    speciesName: 'superbum',
    commonName: 'Anthurium superbum',
    growthHabit: 'rosette',
    care: AROID,
  },
  {
    genus: 'Anthurium',
    speciesName: 'hookeri',
    commonName: 'Bird’s nest anthurium',
    growthHabit: 'rosette',
    care: AROID,
  },
  {
    genus: 'Anthurium',
    speciesName: 'pallidiflorum',
    commonName: 'Anthurium pallidiflorum',
    growthHabit: 'trailing',
    care: VELVET_AROID,
  },

  // ---- Araceae: Alocasia and Colocasia ----
  {
    genus: 'Alocasia',
    speciesName: 'zebrina',
    commonName: 'Alocasia zebrina',
    growthHabit: 'upright',
    care: ALOCASIA,
  },
  {
    genus: 'Alocasia',
    speciesName: 'macrorrhizos',
    commonName: 'Giant taro',
    growthHabit: 'upright',
    care: ALOCASIA,
    cultivars: ['Stingray'],
  },
  {
    genus: 'Alocasia',
    speciesName: 'odora',
    commonName: 'Night-scented lily',
    growthHabit: 'upright',
    care: ALOCASIA,
    cultivars: ['Okinawa Silver'],
  },
  {
    genus: 'Alocasia',
    speciesName: 'cuprea',
    commonName: 'Red secret alocasia',
    growthHabit: 'upright',
    care: ALOCASIA,
  },
  {
    genus: 'Alocasia',
    speciesName: 'baginda',
    commonName: 'Alocasia baginda',
    growthHabit: 'upright',
    care: ALOCASIA,
    cultivars: ['Dragon Scale', 'Silver Dragon'],
  },
  {
    genus: 'Alocasia',
    speciesName: 'reginula',
    commonName: 'Black velvet alocasia',
    growthHabit: 'upright',
    care: ALOCASIA,
  },
  {
    genus: 'Alocasia',
    speciesName: 'micholitziana',
    commonName: 'Alocasia micholitziana',
    growthHabit: 'upright',
    care: ALOCASIA,
    cultivars: ['Frydek'],
  },
  {
    genus: 'Alocasia',
    speciesName: 'sanderiana',
    commonName: 'Kris plant',
    growthHabit: 'upright',
    care: ALOCASIA,
  },
  {
    genus: 'Alocasia',
    speciesName: 'lauterbachiana',
    commonName: 'Purple sword alocasia',
    growthHabit: 'upright',
    care: ALOCASIA,
  },
  {
    genus: 'Alocasia',
    speciesName: 'melo',
    commonName: 'Rhino skin alocasia',
    growthHabit: 'upright',
    care: ALOCASIA,
  },
  {
    genus: 'Colocasia',
    speciesName: 'esculenta',
    commonName: 'Taro',
    growthHabit: 'upright',
    care: { ...ALOCASIA, soilMoisturePct: [60, 90], dailyLightMol: [12, 25] },
    cultivars: ['Black Magic', 'Mojito', 'Illustris'],
  },

  // ---- Araceae: other aroids ----
  {
    genus: 'Epipremnum',
    speciesName: 'aureum',
    commonName: 'Pothos',
    growthHabit: 'trailing',
    care: { ...AROID, soilMoisturePct: [30, 60], humidityPct: [40, 70], dailyLightMol: [4, 15] },
    cultivars: ['Marble Queen', 'Neon', 'N’Joy', 'Manjula', 'Global Green'],
  },
  {
    genus: 'Epipremnum',
    speciesName: 'pinnatum',
    commonName: 'Dragon tail plant',
    growthHabit: 'climbing',
    care: AROID,
    cultivars: ['Cebu Blue'],
  },
  {
    genus: 'Scindapsus',
    speciesName: 'pictus',
    commonName: 'Satin pothos',
    growthHabit: 'trailing',
    care: { ...AROID, soilMoisturePct: [30, 60] },
    cultivars: ['Argyraeus', 'Exotica', 'Silvery Ann'],
  },
  {
    genus: 'Scindapsus',
    speciesName: 'treubii',
    commonName: 'Scindapsus treubii',
    growthHabit: 'climbing',
    care: { ...AROID, soilMoisturePct: [30, 60] },
    cultivars: ['Moonlight', 'Dark Form'],
  },
  {
    genus: 'Rhaphidophora',
    speciesName: 'tetrasperma',
    commonName: 'Mini monstera',
    growthHabit: 'climbing',
    care: AROID,
  },
  {
    genus: 'Rhaphidophora',
    speciesName: 'hayi',
    commonName: 'Shingle vine',
    growthHabit: 'climbing',
    care: { ...AROID, humidityPct: [60, 85] },
  },
  {
    genus: 'Syngonium',
    speciesName: 'podophyllum',
    commonName: 'Arrowhead plant',
    growthHabit: 'climbing',
    care: AROID,
    cultivars: ['White Butterfly', 'Neon Robusta', 'Confetti', 'Albo Variegatum'],
  },
  {
    genus: 'Syngonium',
    speciesName: 'wendlandii',
    commonName: 'Syngonium wendlandii',
    growthHabit: 'climbing',
    care: VELVET_AROID,
  },
  {
    genus: 'Aglaonema',
    speciesName: 'commutatum',
    commonName: 'Chinese evergreen',
    growthHabit: 'clumping',
    care: TOUGH_FOLIAGE,
  },
  {
    genus: 'Aglaonema',
    speciesName: 'pictum',
    commonName: 'Camouflage aglaonema',
    growthHabit: 'clumping',
    care: { ...TROPICAL_FOLIAGE, humidityPct: [55, 80] },
    cultivars: ['Tricolor'],
  },
  {
    genus: 'Dieffenbachia',
    speciesName: 'seguine',
    commonName: 'Dumb cane',
    growthHabit: 'upright',
    care: TROPICAL_FOLIAGE,
    cultivars: ['Camille', 'Tropic Snow'],
  },
  {
    genus: 'Zamioculcas',
    speciesName: 'zamiifolia',
    commonName: 'ZZ plant',
    growthHabit: 'upright',
    care: { ...TOUGH_FOLIAGE, soilMoisturePct: [10, 40] },
    cultivars: ['Raven', 'Zenzi'],
  },
  {
    genus: 'Spathiphyllum',
    speciesName: 'wallisii',
    commonName: 'Peace lily',
    growthHabit: 'clumping',
    care: { ...TROPICAL_FOLIAGE, soilMoisturePct: [45, 70], dailyLightMol: [3, 10] },
    cultivars: ['Domino'],
  },
  {
    genus: 'Caladium',
    speciesName: 'bicolor',
    commonName: 'Caladium',
    growthHabit: 'upright',
    care: { ...ALOCASIA, airTemperatureF: [70, 90] },
    cultivars: ['Red Flash', 'Florida Sweetheart'],
  },

  // ---- Apocynaceae: Hoya and relatives ----
  {
    genus: 'Hoya',
    speciesName: 'carnosa',
    commonName: 'Wax plant',
    growthHabit: 'climbing',
    care: HOYA,
    cultivars: ['Krimson Queen', 'Krimson Princess', 'Compacta'],
  },
  {
    genus: 'Hoya',
    speciesName: 'kerrii',
    commonName: 'Sweetheart hoya',
    growthHabit: 'climbing',
    care: HOYA,
  },
  {
    genus: 'Hoya',
    speciesName: 'pubicalyx',
    commonName: 'Hoya pubicalyx',
    growthHabit: 'climbing',
    care: HOYA,
    cultivars: ['Royal Hawaiian Purple'],
  },
  {
    genus: 'Hoya',
    speciesName: 'obovata',
    commonName: 'Hoya obovata',
    growthHabit: 'climbing',
    care: HOYA,
  },
  {
    genus: 'Hoya',
    speciesName: 'australis',
    commonName: 'Hoya australis',
    growthHabit: 'climbing',
    care: HOYA,
  },
  {
    genus: 'Hoya',
    speciesName: 'linearis',
    commonName: 'Hoya linearis',
    growthHabit: 'trailing',
    care: { ...HOYA, soilMoisturePct: [30, 60], airTemperatureF: [55, 78] },
  },
  {
    genus: 'Hoya',
    speciesName: 'multiflora',
    commonName: 'Shooting star hoya',
    growthHabit: 'upright',
    care: { ...HOYA, humidityPct: [50, 80] },
  },
  {
    genus: 'Hoya',
    speciesName: 'lacunosa',
    commonName: 'Hoya lacunosa',
    growthHabit: 'climbing',
    care: HOYA,
  },
  {
    genus: 'Hoya',
    speciesName: 'curtisii',
    commonName: 'Hoya curtisii',
    growthHabit: 'trailing',
    care: HOYA,
  },
  {
    genus: 'Hoya',
    speciesName: 'krohniana',
    commonName: 'Hoya krohniana',
    growthHabit: 'trailing',
    care: HOYA,
  },
  {
    genus: 'Hoya',
    speciesName: 'polyneura',
    commonName: 'Fishtail hoya',
    growthHabit: 'trailing',
    care: { ...HOYA, humidityPct: [50, 80] },
  },
  {
    genus: 'Hoya',
    speciesName: 'macrophylla',
    commonName: 'Hoya macrophylla',
    growthHabit: 'climbing',
    care: HOYA,
  },
  {
    genus: 'Dischidia',
    speciesName: 'ruscifolia',
    commonName: 'Million hearts',
    growthHabit: 'trailing',
    care: HOYA,
  },
  {
    genus: 'Ceropegia',
    speciesName: 'woodii',
    commonName: 'String of hearts',
    growthHabit: 'trailing',
    care: { ...SUCCULENT, soilMoisturePct: [15, 40], dailyLightMol: [10, 25] },
  },

  // ---- Marantaceae: prayer plants ----
  {
    genus: 'Goeppertia',
    speciesName: 'orbifolia',
    commonName: 'Calathea orbifolia',
    growthHabit: 'clumping',
    care: MARANTA,
  },
  {
    genus: 'Goeppertia',
    speciesName: 'makoyana',
    commonName: 'Peacock plant',
    growthHabit: 'clumping',
    care: MARANTA,
  },
  {
    genus: 'Goeppertia',
    speciesName: 'roseopicta',
    commonName: 'Rose-painted calathea',
    growthHabit: 'clumping',
    care: MARANTA,
    cultivars: ['Dottie', 'Medallion'],
  },
  {
    genus: 'Goeppertia',
    speciesName: 'insignis',
    commonName: 'Rattlesnake plant',
    growthHabit: 'clumping',
    care: MARANTA,
  },
  {
    genus: 'Goeppertia',
    speciesName: 'zebrina',
    commonName: 'Zebra plant',
    growthHabit: 'clumping',
    care: MARANTA,
  },
  {
    genus: 'Goeppertia',
    speciesName: 'warszewiczii',
    commonName: 'Jungle velvet calathea',
    growthHabit: 'clumping',
    care: MARANTA,
  },
  {
    genus: 'Goeppertia',
    speciesName: 'rufibarba',
    commonName: 'Furry feather calathea',
    growthHabit: 'clumping',
    care: MARANTA,
  },
  {
    genus: 'Goeppertia',
    speciesName: 'ornata',
    commonName: 'Pinstripe calathea',
    growthHabit: 'clumping',
    care: MARANTA,
  },
  {
    genus: 'Maranta',
    speciesName: 'leuconeura',
    commonName: 'Prayer plant',
    growthHabit: 'trailing',
    care: MARANTA,
    cultivars: ['Lemon Lime'],
  },
  {
    genus: 'Ctenanthe',
    speciesName: 'burle-marxii',
    commonName: 'Fishbone prayer plant',
    growthHabit: 'clumping',
    care: MARANTA,
    cultivars: ['Amagris'],
  },
  {
    genus: 'Stromanthe',
    speciesName: 'thalia',
    commonName: 'Stromanthe',
    growthHabit: 'clumping',
    care: { ...MARANTA, dailyLightMol: [6, 14] },
    cultivars: ['Triostar'],
  },

  // ---- Begoniaceae ----
  {
    genus: 'Begonia',
    speciesName: 'maculata',
    commonName: 'Polka dot begonia',
    growthHabit: 'upright',
    care: BEGONIA,
    cultivars: ['Wightii'],
  },
  {
    genus: 'Begonia',
    speciesName: 'rex',
    commonName: 'Rex begonia',
    growthHabit: 'clumping',
    care: BEGONIA,
  },
  {
    genus: 'Begonia',
    speciesName: 'masoniana',
    commonName: 'Iron cross begonia',
    growthHabit: 'clumping',
    care: BEGONIA,
  },
  {
    genus: 'Begonia',
    speciesName: 'amphioxus',
    commonName: 'Begonia amphioxus',
    growthHabit: 'upright',
    care: TERRARIUM_BEGONIA,
  },
  {
    genus: 'Begonia',
    speciesName: 'pavonina',
    commonName: 'Peacock begonia',
    growthHabit: 'clumping',
    care: TERRARIUM_BEGONIA,
  },
  {
    genus: 'Begonia',
    speciesName: 'darthvaderiana',
    commonName: 'Begonia darthvaderiana',
    growthHabit: 'clumping',
    care: TERRARIUM_BEGONIA,
  },
  {
    genus: 'Begonia',
    speciesName: 'listada',
    commonName: 'Begonia listada',
    growthHabit: 'upright',
    care: BEGONIA,
  },
  {
    genus: 'Begonia',
    speciesName: 'ferox',
    commonName: 'Begonia ferox',
    growthHabit: 'clumping',
    care: TERRARIUM_BEGONIA,
  },

  // ---- Piperaceae: Peperomia ----
  {
    genus: 'Peperomia',
    speciesName: 'argyreia',
    commonName: 'Watermelon peperomia',
    growthHabit: 'clumping',
    care: PEPEROMIA,
  },
  {
    genus: 'Peperomia',
    speciesName: 'caperata',
    commonName: 'Emerald ripple peperomia',
    growthHabit: 'clumping',
    care: PEPEROMIA,
    cultivars: ['Rosso'],
  },
  {
    genus: 'Peperomia',
    speciesName: 'obtusifolia',
    commonName: 'Baby rubber plant',
    growthHabit: 'upright',
    care: PEPEROMIA,
  },
  {
    genus: 'Peperomia',
    speciesName: 'prostrata',
    commonName: 'String of turtles',
    growthHabit: 'trailing',
    care: { ...PEPEROMIA, humidityPct: [50, 80] },
  },
  {
    genus: 'Peperomia',
    speciesName: 'polybotrya',
    commonName: 'Raindrop peperomia',
    growthHabit: 'upright',
    care: PEPEROMIA,
  },
  {
    genus: 'Peperomia',
    speciesName: 'rotundifolia',
    commonName: 'Trailing jade',
    growthHabit: 'trailing',
    care: PEPEROMIA,
  },
  {
    genus: 'Peperomia',
    speciesName: 'clusiifolia',
    commonName: 'Red-edge peperomia',
    growthHabit: 'upright',
    care: PEPEROMIA,
    cultivars: ['Ginny'],
  },
  {
    genus: 'Peperomia',
    speciesName: 'albovittata',
    commonName: 'Peperomia albovittata',
    growthHabit: 'clumping',
    care: PEPEROMIA,
    cultivars: ['Piccolo Banda'],
  },
  {
    genus: 'Peperomia',
    speciesName: 'scandens',
    commonName: 'Cupid peperomia',
    growthHabit: 'trailing',
    care: PEPEROMIA,
  },

  // ---- Ferns ----
  {
    genus: 'Nephrolepis',
    speciesName: 'exaltata',
    commonName: 'Boston fern',
    growthHabit: 'clumping',
    care: FERN,
    cultivars: ['Bostoniensis', 'Fluffy Ruffles'],
  },
  {
    genus: 'Asplenium',
    speciesName: 'nidus',
    commonName: 'Bird’s nest fern',
    growthHabit: 'rosette',
    care: FERN,
  },
  {
    genus: 'Platycerium',
    speciesName: 'bifurcatum',
    commonName: 'Staghorn fern',
    growthHabit: 'rosette',
    care: { ...FERN, soilMoisturePct: [30, 60], dailyLightMol: [6, 14] },
  },
  {
    genus: 'Adiantum',
    speciesName: 'raddianum',
    commonName: 'Maidenhair fern',
    growthHabit: 'clumping',
    care: { ...FERN, soilMoisturePct: [60, 85] },
  },
  {
    genus: 'Microsorum',
    speciesName: 'musifolium',
    commonName: 'Crocodile fern',
    growthHabit: 'clumping',
    care: FERN,
    cultivars: ['Crocodyllus'],
  },
  {
    genus: 'Phlebodium',
    speciesName: 'aureum',
    commonName: 'Blue star fern',
    growthHabit: 'clumping',
    care: { ...FERN, soilMoisturePct: [40, 70], humidityPct: [50, 80] },
  },

  // ---- Succulents and cacti ----
  {
    genus: 'Dracaena',
    speciesName: 'trifasciata',
    commonName: 'Snake plant',
    growthHabit: 'upright',
    care: {
      ...TOUGH_FOLIAGE,
      soilMoisturePct: [10, 35],
      humidityPct: [20, 60],
      dailyLightMol: [3, 25],
    },
    cultivars: ['Laurentii', 'Moonshine', 'Hahnii'],
  },
  {
    genus: 'Dracaena',
    speciesName: 'angolensis',
    commonName: 'Cylindrical snake plant',
    growthHabit: 'upright',
    care: {
      ...TOUGH_FOLIAGE,
      soilMoisturePct: [10, 35],
      humidityPct: [20, 60],
      dailyLightMol: [3, 25],
    },
  },
  {
    genus: 'Crassula',
    speciesName: 'ovata',
    commonName: 'Jade plant',
    growthHabit: 'upright',
    care: SUCCULENT,
    cultivars: ['Gollum', 'Hummel’s Sunset'],
  },
  {
    genus: 'Curio',
    speciesName: 'rowleyanus',
    commonName: 'String of pearls',
    growthHabit: 'trailing',
    care: { ...SUCCULENT, dailyLightMol: [12, 30] },
  },
  {
    genus: 'Sedum',
    speciesName: 'morganianum',
    commonName: 'Burro’s tail',
    growthHabit: 'trailing',
    care: SUCCULENT,
  },
  {
    genus: 'Echeveria',
    speciesName: 'elegans',
    commonName: 'Mexican snowball',
    growthHabit: 'rosette',
    care: { ...SUCCULENT, dailyLightMol: [20, 40] },
  },
  {
    genus: 'Haworthiopsis',
    speciesName: 'attenuata',
    commonName: 'Zebra haworthia',
    growthHabit: 'rosette',
    care: { ...SUCCULENT, dailyLightMol: [8, 20] },
  },
  {
    genus: 'Aloe',
    speciesName: 'vera',
    commonName: 'Aloe vera',
    growthHabit: 'rosette',
    care: SUCCULENT,
  },
  {
    genus: 'Euphorbia',
    speciesName: 'trigona',
    commonName: 'African milk tree',
    growthHabit: 'upright',
    care: SUCCULENT,
    cultivars: ['Rubra'],
  },
  {
    genus: 'Schlumbergera',
    speciesName: 'truncata',
    commonName: 'Thanksgiving cactus',
    growthHabit: 'trailing',
    care: FOREST_CACTUS,
  },
  {
    genus: 'Rhipsalis',
    speciesName: 'baccifera',
    commonName: 'Mistletoe cactus',
    growthHabit: 'trailing',
    care: FOREST_CACTUS,
  },
  {
    genus: 'Portulacaria',
    speciesName: 'afra',
    commonName: 'Elephant bush',
    growthHabit: 'upright',
    care: SUCCULENT,
  },

  // ---- Orchids ----
  {
    genus: 'Phalaenopsis',
    speciesName: 'amabilis',
    commonName: 'Moon orchid',
    growthHabit: 'rosette',
    care: ORCHID,
  },
  {
    genus: 'Ludisia',
    speciesName: 'discolor',
    commonName: 'Jewel orchid',
    growthHabit: 'clumping',
    care: JEWEL_ORCHID,
  },
  {
    genus: 'Macodes',
    speciesName: 'petola',
    commonName: 'Lightning jewel orchid',
    growthHabit: 'clumping',
    care: JEWEL_ORCHID,
  },

  // ---- Moraceae: Ficus ----
  {
    genus: 'Ficus',
    speciesName: 'lyrata',
    commonName: 'Fiddle-leaf fig',
    growthHabit: 'upright',
    care: { ...INDOOR_TREE, dailyLightMol: [12, 30] },
    cultivars: ['Bambino'],
  },
  {
    genus: 'Ficus',
    speciesName: 'elastica',
    commonName: 'Rubber plant',
    growthHabit: 'upright',
    care: INDOOR_TREE,
    cultivars: ['Tineke', 'Ruby', 'Burgundy', 'Robusta'],
  },
  {
    genus: 'Ficus',
    speciesName: 'benjamina',
    commonName: 'Weeping fig',
    growthHabit: 'upright',
    care: INDOOR_TREE,
    cultivars: ['Starlight'],
  },
  {
    genus: 'Ficus',
    speciesName: 'pumila',
    commonName: 'Creeping fig',
    growthHabit: 'climbing',
    care: {
      ...INDOOR_TREE,
      soilMoisturePct: [40, 65],
      humidityPct: [50, 80],
      dailyLightMol: [6, 15],
    },
  },
  {
    genus: 'Ficus',
    speciesName: 'altissima',
    commonName: 'Council tree',
    growthHabit: 'upright',
    care: INDOOR_TREE,
  },

  // ---- Other foliage plants ----
  {
    genus: 'Pilea',
    speciesName: 'peperomioides',
    commonName: 'Chinese money plant',
    growthHabit: 'upright',
    care: { ...TROPICAL_FOLIAGE, soilMoisturePct: [30, 55], airTemperatureF: [60, 80] },
    cultivars: ['Mojito'],
  },
  {
    genus: 'Pilea',
    speciesName: 'cadierei',
    commonName: 'Aluminum plant',
    growthHabit: 'upright',
    care: TROPICAL_FOLIAGE,
  },
  {
    genus: 'Fittonia',
    speciesName: 'albivenis',
    commonName: 'Nerve plant',
    growthHabit: 'clumping',
    care: { ...MARANTA, dailyLightMol: [3, 8] },
  },
  {
    genus: 'Hypoestes',
    speciesName: 'phyllostachya',
    commonName: 'Polka dot plant',
    growthHabit: 'upright',
    care: { ...TROPICAL_FOLIAGE, soilMoisturePct: [45, 70], dailyLightMol: [8, 18] },
  },
  {
    genus: 'Tradescantia',
    speciesName: 'zebrina',
    commonName: 'Inch plant',
    growthHabit: 'trailing',
    care: { ...TROPICAL_FOLIAGE, dailyLightMol: [8, 20] },
  },
  {
    genus: 'Tradescantia',
    speciesName: 'spathacea',
    commonName: 'Moses-in-the-cradle',
    growthHabit: 'rosette',
    care: { ...TROPICAL_FOLIAGE, dailyLightMol: [8, 20] },
  },
  {
    genus: 'Callisia',
    speciesName: 'repens',
    commonName: 'Turtle vine',
    growthHabit: 'trailing',
    care: { ...TROPICAL_FOLIAGE, dailyLightMol: [8, 20] },
    cultivars: ['Pink Lady'],
  },
  {
    genus: 'Chlorophytum',
    speciesName: 'comosum',
    commonName: 'Spider plant',
    growthHabit: 'rosette',
    care: { ...TOUGH_FOLIAGE, soilMoisturePct: [30, 60] },
    cultivars: ['Vittatum', 'Variegatum', 'Bonnie'],
  },
  {
    genus: 'Aspidistra',
    speciesName: 'elatior',
    commonName: 'Cast-iron plant',
    growthHabit: 'clumping',
    care: { ...TOUGH_FOLIAGE, airTemperatureF: [50, 85], dailyLightMol: [2, 10] },
  },
  {
    genus: 'Strelitzia',
    speciesName: 'nicolai',
    commonName: 'Giant bird of paradise',
    growthHabit: 'upright',
    care: { ...INDOOR_TREE, dailyLightMol: [15, 35] },
  },
  {
    genus: 'Schefflera',
    speciesName: 'arboricola',
    commonName: 'Dwarf umbrella tree',
    growthHabit: 'upright',
    care: INDOOR_TREE,
    cultivars: ['Gold Capella'],
  },
  {
    genus: 'Codiaeum',
    speciesName: 'variegatum',
    commonName: 'Croton',
    growthHabit: 'upright',
    care: { ...INDOOR_TREE, humidityPct: [50, 80], dailyLightMol: [12, 30] },
    cultivars: ['Petra', 'Mammy'],
  },
  {
    genus: 'Cordyline',
    speciesName: 'fruticosa',
    commonName: 'Ti plant',
    growthHabit: 'upright',
    care: { ...TROPICAL_FOLIAGE, dailyLightMol: [10, 22] },
    cultivars: ['Red Sister'],
  },
  {
    genus: 'Hedera',
    speciesName: 'helix',
    commonName: 'English ivy',
    growthHabit: 'trailing',
    care: { ...TROPICAL_FOLIAGE, airTemperatureF: [50, 75] },
    cultivars: ['Glacier', 'Goldchild'],
  },
  {
    genus: 'Cissus',
    speciesName: 'discolor',
    commonName: 'Rex begonia vine',
    growthHabit: 'climbing',
    care: { ...TROPICAL_FOLIAGE, humidityPct: [60, 85] },
  },
  {
    genus: 'Dracaena',
    speciesName: 'fragrans',
    commonName: 'Corn plant',
    growthHabit: 'upright',
    care: TOUGH_FOLIAGE,
    cultivars: ['Massangeana', 'Lemon Lime'],
  },

  // ---- Gesneriads ----
  {
    genus: 'Streptocarpus',
    speciesName: 'ionanthus',
    commonName: 'African violet',
    growthHabit: 'rosette',
    care: GESNERIAD,
  },
  {
    genus: 'Aeschynanthus',
    speciesName: 'radicans',
    commonName: 'Lipstick plant',
    growthHabit: 'trailing',
    care: { ...GESNERIAD, dailyLightMol: [8, 16] },
  },
  {
    genus: 'Episcia',
    speciesName: 'cupreata',
    commonName: 'Flame violet',
    growthHabit: 'trailing',
    care: { ...GESNERIAD, humidityPct: [60, 85] },
  },

  // ---- Palms ----
  {
    genus: 'Chamaedorea',
    speciesName: 'elegans',
    commonName: 'Parlor palm',
    growthHabit: 'upright',
    care: { ...PALM, dailyLightMol: [3, 10] },
  },
  {
    genus: 'Dypsis',
    speciesName: 'lutescens',
    commonName: 'Areca palm',
    growthHabit: 'clumping',
    care: { ...PALM, dailyLightMol: [10, 20] },
  },
  {
    genus: 'Howea',
    speciesName: 'forsteriana',
    commonName: 'Kentia palm',
    growthHabit: 'upright',
    care: PALM,
  },

  // ---- Carnivorous plants and bromeliads ----
  {
    genus: 'Nepenthes',
    speciesName: 'alata',
    commonName: 'Winged pitcher plant',
    growthHabit: 'climbing',
    care: PITCHER_PLANT,
  },
  {
    genus: 'Guzmania',
    speciesName: 'lingulata',
    commonName: 'Scarlet star',
    growthHabit: 'rosette',
    care: BROMELIAD,
  },
  {
    genus: 'Neoregelia',
    speciesName: 'carolinae',
    commonName: 'Blushing bromeliad',
    growthHabit: 'rosette',
    care: { ...BROMELIAD, dailyLightMol: [10, 20] },
  },
  {
    genus: 'Aechmea',
    speciesName: 'fasciata',
    commonName: 'Urn plant',
    growthHabit: 'rosette',
    care: BROMELIAD,
  },
]
