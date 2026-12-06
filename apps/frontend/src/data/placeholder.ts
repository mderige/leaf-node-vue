/**
 * Hard-coded sample content for the static page shells.
 * Delete once real data fetching is wired up.
 */
import type { CollectorSummary, ListingSummary, PlantSummary } from '@/types'

export const currentUser: CollectorSummary = {
  username: 'fernwood',
  displayName: 'Mara Lindqvist',
  location: 'Portland, OR',
}

export const collectors: CollectorSummary[] = [
  { username: 'aroidhollow', displayName: 'Theo Achterberg', location: 'Asheville, NC' },
  { username: 'velvetleaf', displayName: 'Priya Raman', location: 'Austin, TX' },
  { username: 'mossandmist', displayName: 'June Okafor', location: 'Seattle, WA' },
  { username: 'terrariumtom', displayName: 'Tomás Herrera', location: 'Tucson, AZ' },
]

const [theo, priya, june, tomas] = collectors as [
  CollectorSummary,
  CollectorSummary,
  CollectorSummary,
  CollectorSummary,
]

export const listings: ListingSummary[] = [
  {
    id: 'l-101',
    name: "Monstera deliciosa 'Thai Constellation'",
    genus: 'Monstera',
    growthStage: 'Juvenile',
    priceUsd: 185,
    seller: theo,
    tone: 'fern',
  },
  {
    id: 'l-102',
    name: 'Anthurium warocqueanum',
    genus: 'Anthurium',
    growthStage: 'Rooted cutting',
    priceUsd: 240,
    seller: priya,
    tone: 'moss',
  },
  {
    id: 'l-103',
    name: "Philodendron 'Pink Princess'",
    genus: 'Philodendron',
    growthStage: 'Established',
    priceUsd: 95,
    seller: june,
    tone: 'clay',
  },
  {
    id: 'l-104',
    name: 'Alocasia cuprea',
    genus: 'Alocasia',
    growthStage: 'Corm',
    priceUsd: 48,
    seller: tomas,
    tone: 'sand',
  },
  {
    id: 'l-105',
    name: 'Begonia darthvaderiana',
    genus: 'Begonia',
    growthStage: 'Juvenile',
    priceUsd: 72,
    seller: priya,
    tone: 'moss',
  },
  {
    id: 'l-106',
    name: 'Hoya callistophylla',
    genus: 'Hoya',
    growthStage: 'Rooted cutting',
    priceUsd: 38,
    seller: theo,
    tone: 'fern',
  },
  {
    id: 'l-107',
    name: "Philodendron spiritus-sancti",
    genus: 'Philodendron',
    growthStage: 'Juvenile',
    priceUsd: 420,
    seller: june,
    tone: 'clay',
  },
  {
    id: 'l-108',
    name: "Syngonium 'Albo Variegatum'",
    genus: 'Syngonium',
    growthStage: 'Established',
    priceUsd: 55,
    seller: tomas,
    tone: 'sand',
  },
]

export const plants: PlantSummary[] = [
  {
    id: 'p-1',
    name: 'Anthurium crystallinum',
    nickname: 'Velvet',
    genus: 'Anthurium',
    health: 'healthy',
    acquired: 'Mar 2025',
    tone: 'moss',
  },
  {
    id: 'p-2',
    name: "Monstera 'Albo Borsigiana'",
    genus: 'Monstera',
    health: 'at-risk',
    acquired: 'Jun 2024',
    tone: 'fern',
  },
  {
    id: 'p-3',
    name: 'Philodendron gloriosum',
    nickname: 'Gloria',
    genus: 'Philodendron',
    health: 'healthy',
    acquired: 'Jan 2025',
    forSale: true,
    tone: 'clay',
  },
  {
    id: 'p-4',
    name: 'Alocasia dragon scale',
    genus: 'Alocasia',
    health: 'attention',
    acquired: 'Aug 2025',
    tone: 'sand',
  },
  {
    id: 'p-5',
    name: 'Hoya kerrii variegata',
    genus: 'Hoya',
    health: 'healthy',
    acquired: 'Oct 2023',
    tone: 'fern',
  },
  {
    id: 'p-6',
    name: 'Begonia maculata',
    nickname: 'Polka',
    genus: 'Begonia',
    health: 'offline',
    acquired: 'Feb 2024',
    tone: 'moss',
  },
  {
    id: 'p-7',
    name: 'Marcgravia sintenisii',
    genus: 'Marcgravia',
    health: 'healthy',
    acquired: 'May 2025',
    forSale: true,
    tone: 'clay',
  },
  {
    id: 'p-8',
    name: 'Scindapsus treubii moonlight',
    genus: 'Scindapsus',
    health: 'healthy',
    acquired: 'Sep 2025',
    tone: 'sand',
  },
]
