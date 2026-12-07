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
import { deletePlant, fetchPlant, fetchPlants, patchPlant, postPlant } from '@/api/plants'

/**
 * The signed-in collector's plants: the list for My Collection, the plant being viewed, and that
 * plant's photos. All are kept with the Clerk user they were fetched for, so nobody ever sees the
 * previous collector's plants after a change of account.
 */
export const useCollectionStore = defineStore('collection', () => {
  const { userId } = useAuth()

  const list = shallowRef<{ userId: string; plants: Plant[] } | null>(null)
  const viewed = shallowRef<{ userId: string; plant: Plant } | null>(null)
  const viewedPhotos = shallowRef<{ userId: string; plantId: string; photos: Photo[] } | null>(null)

  /** The collector's plants, newest first; null until loaded. */
  const plants = computed(() =>
    list.value && list.value.userId === userId.value ? list.value.plants : null,
  )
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

  /** Keeps a plant the server returned, in the list (if loaded) and as the plant being viewed. */
  function keep(saved: Plant) {
    const owner = userId.value
    if (!owner) return
    viewed.value = { userId: owner, plant: saved }
    if (plants.value) {
      const others = plants.value.filter((other) => other.id !== saved.id)
      const isNew = others.length === plants.value.length
      list.value = {
        userId: owner,
        plants: isNew
          ? [saved, ...others]
          : plants.value.map((other) => (other.id === saved.id ? saved : other)),
      }
    }
  }

  function forget(plantId: string) {
    const owner = userId.value
    if (!owner) return
    if (plants.value) {
      list.value = { userId: owner, plants: plants.value.filter((other) => other.id !== plantId) }
    }
    if (plant.value?.id === plantId) viewed.value = null
  }

  /** Gives a plant its cover, in the list and as the plant being viewed. */
  function setCover(plantId: string, coverPhoto: CoverPhoto | null) {
    const owner = userId.value
    if (!owner) return
    const withCover = (other: Plant) => (other.id === plantId ? { ...other, coverPhoto } : other)
    if (plant.value?.id === plantId) viewed.value = { userId: owner, plant: withCover(plant.value) }
    if (plants.value) list.value = { userId: owner, plants: plants.value.map(withCover) }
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

  async function loadPlants(): Promise<Plant[]> {
    const owner = userId.value
    const loaded = await fetchPlants()
    if (owner) list.value = { userId: owner, plants: loaded }
    return loaded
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
    keepPhotos(plantId, loaded)
    return loaded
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
    plants,
    plant,
    photos,
    loadPlants,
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
