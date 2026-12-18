import { computed, shallowRef } from 'vue'
import { defineStore } from 'pinia'
import { useAuth } from '@clerk/vue'
import type {
  CoverPhoto,
  Photo,
  PhotoConfirmResponse,
  PhotoDeleteResponse,
  PhotoOrderResponse,
  Plant,
  PlantCreate,
  PlantDeleteResponse,
  PlantResponse,
  PlantSaveResponse,
  PlantUpdate,
} from '@leaf-node/shared'
import { confirmPhoto, deletePhoto, fetchPhotos, putPhotoOrder } from '@/api/photos'
import { deletePlant, fetchPlant, patchPlant, postPlant } from '@/api/plants'

/**
 * The signed-in collector's plant being viewed, and that plant's photos. Both are kept with the
 * Clerk user they were fetched for, so nobody ever sees the previous collector's plant after a
 * change of account. Lists of plants are loaded where they're shown (see `usePlantList`).
 */
export const useCollectionStore = defineStore('collection', () => {
  const { userId } = useAuth()

  const viewed = shallowRef<{ userId: string; plant: Plant } | null>(null)
  const viewedPhotos = shallowRef<{ userId: string; plantId: string; photos: Photo[] } | null>(null)
  /** The most photos a plant can have, as the API last said; null until photos are loaded. */
  const photoLimit = shallowRef<number | null>(null)

  /** The plant last opened, added or saved; null until there is one. */
  const plant = computed(() =>
    viewed.value && viewed.value.userId === userId.value ? viewed.value.plant : null,
  )
  /** The photos of the plant whose photos were loaded last, cover first. */
  const photos = computed(() =>
    viewedPhotos.value && viewedPhotos.value.userId === userId.value
      ? { plantId: viewedPhotos.value.plantId, photos: viewedPhotos.value.photos }
      : null,
  )

  /** Keeps a plant the server returned as the plant being viewed. */
  function keep(saved: Plant) {
    const owner = userId.value
    if (!owner) return
    viewed.value = { userId: owner, plant: saved }
  }

  function forget(plantId: string) {
    if (plant.value?.id === plantId) viewed.value = null
  }

  /** Gives the plant being viewed its new cover. */
  function setCover(plantId: string, coverPhoto: CoverPhoto | null) {
    const owner = userId.value
    if (!owner || plant.value?.id !== plantId) return
    viewed.value = { userId: owner, plant: { ...plant.value, coverPhoto } }
  }

  /** Keeps a plant's photos as the server has them; the first is the plant's cover. */
  function keepPhotos(plantId: string, kept: Photo[]) {
    const owner = userId.value
    if (!owner) return
    viewedPhotos.value = { userId: owner, plantId, photos: kept }
    const [cover] = kept
    setCover(plantId, cover ? { id: cover.id, url: cover.url } : null)
  }

  function photosOf(plantId: string): Photo[] {
    return photos.value?.plantId === plantId ? photos.value.photos : []
  }

  async function loadPlant(plantId: string): Promise<PlantResponse> {
    const answer = await fetchPlant(plantId)
    if (answer.status === 'found') keep(answer.plant)
    else forget(plantId)
    return answer
  }

  async function addPlant(newPlant: PlantCreate): Promise<PlantSaveResponse> {
    const answer = await postPlant(newPlant)
    if (answer.status === 'saved') keep(answer.plant)
    return answer
  }

  async function updatePlant(plantId: string, changes: PlantUpdate): Promise<PlantSaveResponse> {
    const answer = await patchPlant(plantId, changes)
    if (answer.status === 'saved') keep(answer.plant)
    else if (answer.status === 'not-found') forget(plantId)
    return answer
  }

  async function removePlant(plantId: string): Promise<PlantDeleteResponse> {
    const answer = await deletePlant(plantId)
    // Either way, the plant is no longer the collector's.
    forget(plantId)
    return answer
  }

  async function loadPhotos(plantId: string): Promise<Photo[]> {
    const loaded = await fetchPhotos(plantId)
    photoLimit.value = loaded.limit
    keepPhotos(plantId, loaded.photos)
    return loaded.photos
  }

  /** Upload step 3: attaches an uploaded file to the plant, as its last photo. */
  async function attachPhoto(plantId: string, uploadId: string): Promise<PhotoConfirmResponse> {
    const answer = await confirmPhoto(plantId, uploadId)
    if (answer.status === 'attached') keepPhotos(plantId, [...photosOf(plantId), answer.photo])
    return answer
  }

  /**
   * Puts the plant's photos in a new order straight away, then saves it. If saving fails, the old
   * order comes back.
   */
  async function reorderPhotos(plantId: string, photoIds: string[]): Promise<PhotoOrderResponse> {
    const before = photosOf(plantId)
    const byId = new Map(before.map((photo) => [photo.id, photo]))
    const moved = photoIds.flatMap((id, position) => {
      const photo = byId.get(id)
      return photo ? [{ ...photo, position }] : []
    })
    keepPhotos(plantId, moved)
    try {
      const answer = await putPhotoOrder(plantId, photoIds)
      keepPhotos(plantId, answer.status === 'reordered' ? answer.photos : before)
      return answer
    } catch (error) {
      keepPhotos(plantId, before)
      throw error
    }
  }

  async function removePhoto(plantId: string, photoId: string): Promise<PhotoDeleteResponse> {
    const answer = await deletePhoto(plantId, photoId)
    if (answer.status === 'deleted') keepPhotos(plantId, answer.photos)
    return answer
  }

  return {
    plant,
    photos,
    photoLimit,
    loadPlant,
    addPlant,
    updatePlant,
    removePlant,
    loadPhotos,
    attachPhoto,
    reorderPhotos,
    removePhoto,
  }
})
