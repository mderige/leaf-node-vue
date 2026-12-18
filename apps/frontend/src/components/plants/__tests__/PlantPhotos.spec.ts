import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { VueDraggable } from 'vue-draggable-plus'
import type {
  Photo,
  PhotoConfirmResponse,
  PhotoDeleteResponse,
  PhotoFileUploadResponse,
  PhotoListResponse,
  PhotoOrderResponse,
  PhotoUploadAddress,
  PhotoUploadRequest,
  PhotoUploadRequestResponse,
} from '@leaf-node/shared'
import { samplePlant } from '@/__tests__/plantFixtures'
import type { PrepareResult } from '@/lib/preparePhoto'
import PlantPhotos from '../PlantPhotos.vue'

const api = vi.hoisted(() => ({
  fetchPhotos: vi.fn<(plantId: string) => Promise<PhotoListResponse>>(),
  requestPhotoUpload:
    vi.fn<(plantId: string, request: PhotoUploadRequest) => Promise<PhotoUploadRequestResponse>>(),
  sendPhotoFile:
    vi.fn<(address: PhotoUploadAddress, file: Blob) => Promise<PhotoFileUploadResponse>>(),
  confirmPhoto: vi.fn<(plantId: string, uploadId: string) => Promise<PhotoConfirmResponse>>(),
  putPhotoOrder: vi.fn<(plantId: string, photoIds: string[]) => Promise<PhotoOrderResponse>>(),
  deletePhoto: vi.fn<(plantId: string, photoId: string) => Promise<PhotoDeleteResponse>>(),
}))
vi.mock('@/api/photos', () => api)

const { preparePhoto } = vi.hoisted(() => ({
  preparePhoto: vi.fn<(file: File) => Promise<PrepareResult>>(),
}))
vi.mock('@/lib/preparePhoto', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/preparePhoto')>()),
  preparePhoto,
}))

vi.mock('@clerk/vue', () => ({
  useAuth: () => ({ userId: ref('user_fern') }),
  getToken: async () => null,
}))

const plant = samplePlant({ nickname: 'Constance' })
const PLANT_PHOTO_URL = `/api/plants/${plant.id}/photos`

function photo(n: number, position = n - 1): Photo {
  const id = `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
  return {
    id,
    position,
    contentType: 'image/jpeg',
    sizeBytes: 1000,
    url: `${PLANT_PHOTO_URL}/${id}/file`,
    createdAt: '2026-12-07T10:00:00.000Z',
  }
}

/** A list of photos numbered 1…count, in order. */
const photosNumbered = (...numbers: number[]) => numbers.map((n, position) => photo(n, position))

/** A picked file; its size is only pretended, so nothing big is allocated. */
function pickedFile(name: string, type = 'image/jpeg', size = 2000): File {
  const file = new File([new Uint8Array(8)], name, { type })
  Object.defineProperty(file, 'size', { value: size })
  return file
}

let attachedSoFar = 0

beforeEach(() => {
  for (const mock of Object.values(api)) mock.mockReset()
  preparePhoto.mockReset()
  attachedSoFar = 0

  api.fetchPhotos.mockResolvedValue({ photos: [], limit: 10 })
  preparePhoto.mockImplementation(async () => ({
    ok: true,
    photo: {
      blob: new Blob([new Uint8Array(500)], { type: 'image/jpeg' }),
      contentType: 'image/jpeg',
    },
  }))
  api.requestPhotoUpload.mockImplementation(async () => ({
    status: 'ready',
    upload: {
      uploadId: crypto.randomUUID(),
      url: '/api/photo-uploads/x',
      method: 'PUT',
      headers: { 'Content-Type': 'image/jpeg' },
      expiresAt: '2026-12-07T10:15:00.000Z',
    },
  }))
  api.sendPhotoFile.mockResolvedValue({ status: 'uploaded' })
  api.confirmPhoto.mockImplementation(async () => {
    attachedSoFar += 1
    return { status: 'attached', photo: photo(100 + attachedSoFar) }
  })
  // The server agrees with any order it's sent.
  api.putPhotoOrder.mockImplementation(async (_plantId, photoIds) => ({
    status: 'reordered',
    photos: photoIds.map((id, position) => ({
      ...photo(1),
      id,
      position,
      url: `${PLANT_PHOTO_URL}/${id}/file`,
    })),
  }))
})
afterEach(() => {
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})
// Registered last so it runs first: unmount, then clear the page.
enableAutoUnmount(afterEach)

/** Opens the gallery once the API has answered with these photos and its photo limit. */
async function openGallery(photos: Photo[] = [], limit = 10) {
  api.fetchPhotos.mockResolvedValue({ photos, limit })
  const wrapper = mount(PlantPhotos, {
    props: { plant },
    global: { plugins: [createPinia()] },
    attachTo: document.body,
  })
  await flushPromises()
  return wrapper
}

type Gallery = Awaited<ReturnType<typeof openGallery>>

const tiles = (wrapper: Gallery) => wrapper.findAll('[data-photo-id]')
const order = (wrapper: Gallery) => tiles(wrapper).map((tile) => tile.attributes('data-photo-id'))
const altTexts = (wrapper: Gallery) =>
  tiles(wrapper).map((tile) => tile.get('img').attributes('alt'))
/** Which photos carry the Cover label, by position. */
const coverLabels = (wrapper: Gallery) =>
  tiles(wrapper).flatMap((tile, index) => (tile.text().includes('Cover') ? [index] : []))
const uploadMessages = (wrapper: Gallery) =>
  wrapper.findAll('[data-upload-stage="failed"] p').map((message) => message.text())
const buttonNamed = (wrapper: Gallery, name: string) =>
  wrapper.findAll('button').find((button) => button.text() === name)
const pageButtonNamed = (name: string) =>
  [...document.querySelectorAll('button')].find((button) => button.textContent?.trim() === name)
const announced = (wrapper: Gallery) =>
  wrapper
    .findAll('[aria-live]')
    .map((region) => region.text())
    .filter(Boolean)

async function pick(wrapper: Gallery, files: File[]) {
  const input = wrapper.get('[data-testid="photo-picker"]')
  Object.defineProperty(input.element, 'files', { value: files, configurable: true })
  await input.trigger('change')
  await flushPromises()
}

describe('PlantPhotos', () => {
  describe('showing photos', () => {
    it('shows each photo with alt text from the plant’s name, the first labelled Cover', async () => {
      const wrapper = await openGallery(photosNumbered(1, 2, 3))

      expect(altTexts(wrapper)).toEqual([
        'Constance — photo 1 of 3',
        'Constance — photo 2 of 3',
        'Constance — photo 3 of 3',
      ])
      expect(tiles(wrapper)[0]!.get('img').attributes('src')).toBe(photo(1).url)
      expect(coverLabels(wrapper)).toEqual([0])
      expect(wrapper.text()).toContain('3 of 10')
    })

    it('says when there are no photos yet', async () => {
      const wrapper = await openGallery([])
      expect(wrapper.text()).toContain('No photos yet. Add up to 10:')
      expect(coverLabels(wrapper)).toEqual([])
    })

    it('can’t add photos until the API has said how many fit', async () => {
      api.fetchPhotos.mockReturnValue(new Promise(() => {}))
      const wrapper = mount(PlantPhotos, {
        props: { plant },
        global: { plugins: [createPinia()] },
        attachTo: document.body,
      })
      await flushPromises()

      expect(buttonNamed(wrapper, 'Add photos')!.attributes()).toHaveProperty('disabled')
      expect(wrapper.text()).not.toContain(' of ')
    })

    it('shows a photo larger, and closes it with Escape', async () => {
      const wrapper = await openGallery(photosNumbered(1, 2))

      await tiles(wrapper)[1]!.get('button[aria-label]').trigger('click')
      await flushPromises()
      const dialog = document.querySelector('[role="dialog"]')
      expect(dialog?.textContent).toContain('Constance — photo 2 of 2')
      expect(dialog?.querySelector('img')?.getAttribute('src')).toBe(photo(2).url)

      document.activeElement?.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
      )
      await flushPromises()
      expect(document.querySelector('[role="dialog"]')).toBeNull()
    })
  })

  describe('adding photos', () => {
    it('prepares each file, then requests an address, sends it and confirms it', async () => {
      const wrapper = await openGallery(photosNumbered(1))
      const file = pickedFile('IMG_0001.HEIC', '')

      await pick(wrapper, [file])

      expect(preparePhoto).toHaveBeenCalledWith(file)
      expect(api.requestPhotoUpload).toHaveBeenCalledWith(plant.id, {
        contentType: 'image/jpeg',
        sizeBytes: 500,
      })
      const address = (await api.requestPhotoUpload.mock.results[0]!.value) as {
        upload: PhotoUploadAddress
      }
      expect(api.sendPhotoFile).toHaveBeenCalledWith(address.upload, expect.any(Blob))
      expect(api.confirmPhoto).toHaveBeenCalledWith(plant.id, address.upload.uploadId)
      expect(order(wrapper)).toEqual([photo(1).id, photo(101).id])
      expect(wrapper.find('[data-upload-stage]').exists()).toBe(false)
      expect(announced(wrapper)).toContain('“IMG_0001.HEIC” added.')
    })

    it('shows which step each upload is on', async () => {
      let finishSending: (answer: PhotoFileUploadResponse) => void = () => {}
      api.sendPhotoFile.mockImplementationOnce(
        () => new Promise((resolve) => (finishSending = resolve)),
      )
      const wrapper = await openGallery([])

      await pick(wrapper, [pickedFile('leaf.jpg'), pickedFile('stem.jpg')])

      const stages = wrapper.findAll('[data-upload-stage]')
      expect(stages.map((stage) => stage.attributes('data-upload-stage'))).toEqual([
        'sending',
        'waiting',
      ])
      expect(stages[0]!.text()).toContain('Step 3 of 4: Uploading…')
      expect(stages[1]!.text()).toContain('Waiting…')

      finishSending({ status: 'uploaded' })
      await flushPromises()
      expect(wrapper.find('[data-upload-stage]').exists()).toBe(false)
      expect(tiles(wrapper)).toHaveLength(2)
    })

    it('refuses types it can’t prepare, and files over 30 MB, without uploading them', async () => {
      const wrapper = await openGallery([])

      await pick(wrapper, [
        pickedFile('leaf.gif', 'image/gif'),
        pickedFile('huge.jpg', 'image/jpeg', 31 * 1024 * 1024),
      ])

      expect(uploadMessages(wrapper)).toEqual([
        '“leaf.gif” isn’t a JPEG, PNG, WebP or HEIC photo.',
        '“huge.jpg” is over 30 MB, too large to prepare. Choose a smaller photo.',
      ])
      expect(preparePhoto).not.toHaveBeenCalled()
      expect(api.requestPhotoUpload).not.toHaveBeenCalled()
    })

    it('refuses a photo still over 10 MB once prepared', async () => {
      preparePhoto.mockResolvedValueOnce({ ok: false, problem: 'too-large' })
      const wrapper = await openGallery([])

      await pick(wrapper, [pickedFile('big.png', 'image/png')])

      expect(uploadMessages(wrapper)).toEqual([
        '“big.png” is over 10 MB, even after preparing it. Choose a smaller photo.',
      ])
      expect(api.requestPhotoUpload).not.toHaveBeenCalled()
      expect(buttonNamed(wrapper, 'Try again')).toBeUndefined()
    })

    it('says when an upload fails, and tries again', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {})
      api.sendPhotoFile.mockRejectedValueOnce(new TypeError('Failed to fetch'))
      const wrapper = await openGallery([])

      await pick(wrapper, [pickedFile('leaf.jpg')])
      expect(uploadMessages(wrapper)).toEqual([
        '“leaf.jpg” couldn’t be uploaded. Check your connection, then try again.',
      ])
      expect(tiles(wrapper)).toHaveLength(0)

      await buttonNamed(wrapper, 'Try again')!.trigger('click')
      await flushPromises()

      expect(uploadMessages(wrapper)).toEqual([])
      expect(tiles(wrapper)).toHaveLength(1)
      // The photo was prepared once; the retry asked for a fresh address.
      expect(preparePhoto).toHaveBeenCalledTimes(1)
      expect(api.requestPhotoUpload).toHaveBeenCalledTimes(2)
    })

    it('can dismiss a message', async () => {
      const wrapper = await openGallery([])
      await pick(wrapper, [pickedFile('leaf.gif', 'image/gif')])

      await wrapper.get('[data-upload-stage="failed"] button').trigger('click')
      expect(wrapper.find('[data-upload-stage]').exists()).toBe(false)
    })
  })

  describe('the photo limit', () => {
    it('uses the limit the API sends', async () => {
      const wrapper = await openGallery(photosNumbered(1, 2, 3), 3)

      expect(wrapper.text()).toContain('3 of 3')
      expect(buttonNamed(wrapper, 'Add photos')!.attributes()).toHaveProperty('disabled')
      expect(wrapper.get('#plant-photos-full').text()).toBe(
        'This plant already has 3 photos. Remove one to add another.',
      )
    })

    it('stops adding at 10 photos, and says why', async () => {
      const wrapper = await openGallery(photosNumbered(1, 2, 3, 4, 5, 6, 7, 8, 9, 10))

      const add = buttonNamed(wrapper, 'Add photos')!
      expect(add.attributes()).toHaveProperty('disabled')
      expect(wrapper.get('#plant-photos-full').text()).toBe(
        'This plant already has 10 photos. Remove one to add another.',
      )
      expect(add.attributes('aria-describedby')).toBe('plant-photos-full')
    })

    it('adds only as many of the picked files as there’s room for', async () => {
      const wrapper = await openGallery(photosNumbered(1, 2, 3, 4, 5, 6, 7, 8, 9))

      await pick(wrapper, [pickedFile('tenth.jpg'), pickedFile('eleventh.jpg')])

      expect(tiles(wrapper)).toHaveLength(10)
      expect(uploadMessages(wrapper)).toEqual([
        '“eleventh.jpg” wasn’t added. This plant already has 10 photos. Remove one to add another.',
      ])
      expect(preparePhoto).toHaveBeenCalledTimes(1)
    })

    it('says so when the server refuses for the limit, as when another tab got there first', async () => {
      api.requestPhotoUpload.mockResolvedValueOnce({ status: 'limit-reached', limit: 8 })
      const wrapper = await openGallery(photosNumbered(1))

      await pick(wrapper, [pickedFile('leaf.jpg')])

      expect(uploadMessages(wrapper)).toEqual([
        'This plant already has 8 photos. Remove one to add another.',
      ])
      expect(buttonNamed(wrapper, 'Try again')).toBeUndefined()
    })
  })

  describe('reordering', () => {
    it('moves a photo earlier with its button, and the cover follows the first photo', async () => {
      const wrapper = await openGallery(photosNumbered(1, 2, 3))

      await buttonNamed(wrapper, 'Move photo 2 earlier')!.trigger('click')
      await flushPromises()

      expect(api.putPhotoOrder).toHaveBeenCalledWith(plant.id, [
        photo(2).id,
        photo(1).id,
        photo(3).id,
      ])
      expect(order(wrapper)).toEqual([photo(2).id, photo(1).id, photo(3).id])
      expect(coverLabels(wrapper)).toEqual([0])
      expect(tiles(wrapper)[0]!.get('img').attributes('src')).toBe(photo(2).url)
      expect(announced(wrapper)).toContain('Photo moved to position 1 of 3. It’s now the cover.')
      // Now first, it can't move earlier, so focus moves to its other button.
      expect(document.activeElement?.textContent).toContain('Move photo 1 later')
    })

    it('moves a photo later with its button', async () => {
      const wrapper = await openGallery(photosNumbered(1, 2, 3))

      await buttonNamed(wrapper, 'Move photo 1 later')!.trigger('click')
      await flushPromises()

      expect(order(wrapper)).toEqual([photo(2).id, photo(1).id, photo(3).id])
      expect(announced(wrapper)).toContain('Photo moved to position 2 of 3.')
      expect(document.activeElement?.textContent).toContain('Move photo 2 later')
    })

    it('can’t move the first photo earlier or the last later', async () => {
      const wrapper = await openGallery(photosNumbered(1, 2))

      expect(buttonNamed(wrapper, 'Move photo 1 earlier')!.attributes()).toHaveProperty('disabled')
      expect(buttonNamed(wrapper, 'Move photo 2 later')!.attributes()).toHaveProperty('disabled')
      expect(buttonNamed(wrapper, 'Move photo 1 later')!.attributes()).not.toHaveProperty(
        'disabled',
      )
    })

    it('saves the order a photo is dragged into, in one request', async () => {
      const wrapper = await openGallery(photosNumbered(1, 2, 3))

      // What the drag-and-drop library hands over once a photo is dropped: the whole new order.
      wrapper.findComponent(VueDraggable).vm.$emit('update:modelValue', photosNumbered(3, 1, 2))
      await flushPromises()

      expect(api.putPhotoOrder).toHaveBeenCalledTimes(1)
      expect(api.putPhotoOrder).toHaveBeenCalledWith(plant.id, [
        photo(3).id,
        photo(1).id,
        photo(2).id,
      ])
      expect(order(wrapper)).toEqual([photo(3).id, photo(1).id, photo(2).id])
      expect(coverLabels(wrapper)).toEqual([0])
      expect(altTexts(wrapper)[0]).toBe('Constance — photo 1 of 3')
    })

    it('puts the photos back and says so when the order can’t be saved', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {})
      api.putPhotoOrder.mockRejectedValueOnce(new TypeError('Failed to fetch'))
      const wrapper = await openGallery(photosNumbered(1, 2, 3))

      await buttonNamed(wrapper, 'Move photo 3 earlier')!.trigger('click')
      await flushPromises()

      expect(order(wrapper)).toEqual([photo(1).id, photo(2).id, photo(3).id])
      expect(wrapper.get('[role="alert"]').text()).toBe(
        'The new order couldn’t be saved. Check your connection, then try again.',
      )
    })
  })

  describe('removing', () => {
    it('asks first, then removes the photo', async () => {
      api.deletePhoto.mockResolvedValue({ status: 'deleted', photos: photosNumbered(2, 3) })
      const wrapper = await openGallery(photosNumbered(1, 2, 3))

      await buttonNamed(wrapper, 'Remove photo 1')!.trigger('click')
      await flushPromises()
      expect(document.querySelector('[role="alertdialog"]')?.textContent).toContain(
        'Remove photo 1?',
      )
      expect(api.deletePhoto).not.toHaveBeenCalled()

      pageButtonNamed('Remove photo')!.click()
      await flushPromises()

      expect(api.deletePhoto).toHaveBeenCalledWith(plant.id, photo(1).id)
      expect(order(wrapper)).toEqual([photo(2).id, photo(3).id])
      expect(coverLabels(wrapper)).toEqual([0])
      expect(document.querySelector('[role="alertdialog"]')).toBeNull()
      expect(announced(wrapper)).toContain('Photo 1 removed.')
    })

    it('keeps the photo if the collector changes their mind', async () => {
      const wrapper = await openGallery(photosNumbered(1, 2))

      await buttonNamed(wrapper, 'Remove photo 2')!.trigger('click')
      await flushPromises()
      pageButtonNamed('Keep photo')!.click()
      await flushPromises()

      expect(api.deletePhoto).not.toHaveBeenCalled()
      expect(tiles(wrapper)).toHaveLength(2)
    })

    it('makes room for another photo', async () => {
      api.deletePhoto.mockResolvedValue({
        status: 'deleted',
        photos: photosNumbered(2, 3, 4, 5, 6, 7, 8, 9, 10),
      })
      const wrapper = await openGallery(photosNumbered(1, 2, 3, 4, 5, 6, 7, 8, 9, 10))

      await buttonNamed(wrapper, 'Remove photo 1')!.trigger('click')
      await flushPromises()
      pageButtonNamed('Remove photo')!.click()
      await flushPromises()

      expect(buttonNamed(wrapper, 'Add photos')!.attributes()).not.toHaveProperty('disabled')
      expect(wrapper.find('#plant-photos-full').exists()).toBe(false)
    })
  })
})
