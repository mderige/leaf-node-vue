/**
 * Front-end view models for the layout scaffold.
 * These will move to the shared package once the backend exists.
 */

export type HealthStatus = 'healthy' | 'at-risk' | 'attention' | 'offline'

/** Placeholder tones for photo blocks until real images exist. */
export type PhotoTone = 'fern' | 'moss' | 'clay' | 'sand'

export interface CollectorSummary {
  username: string
  displayName: string
  location?: string
}

export interface ListingSummary {
  id: string
  name: string
  genus: string
  growthStage: string
  /** In whole cents, as plant prices are stored. */
  priceCents: number
  seller: CollectorSummary
  tone: PhotoTone
  sold?: boolean
}

export interface PlantSummary {
  id: string
  name: string
  genus: string
  nickname?: string
  health: HealthStatus
  acquired: string
  forSale?: boolean
  tone: PhotoTone
}
