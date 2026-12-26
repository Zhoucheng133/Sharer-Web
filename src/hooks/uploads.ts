import { computed, onBeforeUnmount, reactive, ref } from 'vue'
import { fail, identity, message } from '../api'

type Source = { file?: File; name: string }
type Job = Source & {
  id: number
  path: string
  progress: number
  bytesPerSecond?: number
  status: string
  cancel?: () => void
}

export function picked(files: FileList): Source[] {
  return Array.from(files, (file) => ({ file, name: file.webkitRelativePath || file.name }))
}

async function walk(entry: FileSystemEntry, result: Source[]) {
  const name = entry.fullPath.replace(/^\//, '')
  if (entry.isFile) {
    const file = await new Promise<File>((resolve, reject) =>
      (entry as FileSystemFileEntry).file(resolve, reject),
    )
    result.push({ name, file })
  } else {
    const reader = (entry as FileSystemDirectoryEntry).createReader()
    let empty = true
    while (true) {
      const batch = await new Promise<FileSystemEntry[]>((resolve, reject) =>
        reader.readEntries(resolve, reject),
      )
      if (!batch.length) break
      empty = false
      for (const child of batch) await walk(child, result)
    }
    if (empty) result.push({ name })
  }
}
export async function dropped(data: DataTransfer) {
  const entries = Array.from(data.items, (item) => item.webkitGetAsEntry?.()).filter(
    (e): e is FileSystemEntry => !!e,
  )
  if (!entries.length) return picked(data.files)
  const result: Source[] = []
  for (const entry of entries) await walk(entry, result)
  return result
}

function send(job: Job) {
  const form = new FormData()
  const folder = !job.file || job.name.includes('/')
  if (job.file) {
    if (folder) form.append('paths', job.name)
    form.append('files', job.file)
  } else form.append('directories', job.name)
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open(
      'POST',
      '/api/' + (folder ? 'uploadFolder' : 'upload') + '?' + new URLSearchParams({ path: job.path }),
    )
    xhr.setRequestHeader('X-Sharer-User', identity())
    let loaded = 0
    xhr.upload.onprogress = (e) => {
      loaded = e.loaded
      if (e.lengthComputable) job.progress = Math.min(99, Math.round((100 * e.loaded) / e.total))
    }
    xhr.onload = () => (xhr.status === 200 ? resolve() : reject(fail(xhr.status)))
    xhr.onerror = () => reject(new Error())
    xhr.onabort = () => reject(new DOMException('Canceled', 'AbortError'))
    job.cancel = () => xhr.abort()
    xhr.send(form)
    if (job.file) {
      let lastTime = performance.now()
      let lastLoaded = 0
      const timer = window.setInterval(() => {
        const now = performance.now()
        job.bytesPerSecond = Math.round(((loaded - lastLoaded) * 1000) / (now - lastTime))
        lastTime = now
        lastLoaded = loaded
      }, 1000)
      xhr.upload.onloadend = () => {
        window.clearInterval(timer)
        job.bytesPerSecond = undefined
      }
    }
  })
}
export function useUploads(refresh: () => void) {
  const jobs = ref<Job[]>([])
  const pending = computed(() => jobs.value.filter((j) => j.status === 'waiting' || j.status === 'upload'))
  const show = ref(false)
  const queue: Job[] = []
  let disposed = false,
    active = 0,
    id = 0
  let refreshTimer: number | undefined
  function refreshAfterInterruption() {
    // The browser can report abort before the server removes the partial file.
    window.clearTimeout(refreshTimer)
    refreshTimer = window.setTimeout(() => {
      refreshTimer = undefined
      if (navigator.onLine) refresh()
      else window.addEventListener('online', refreshAfterInterruption, { once: true })
    }, 350)
  }
  async function run() {
    active++
    while (queue.length && !disposed) {
      const job = queue.shift()!
      if (job.status === 'canceled') continue
      job.status = 'upload'
      try {
        await send(job)
        job.progress = 100
        job.status = 'done'
      } catch (e) {
        job.status = e instanceof DOMException && e.name === 'AbortError' ? 'canceled' : message(e)
        if (!disposed) refreshAfterInterruption()
      } finally {
        job.cancel = undefined
        job.file = undefined
      }
    }
    if (--active === 0 && !disposed && refreshTimer === undefined) refresh()
  }
  function enqueue(files: Source[], path: string) {
    if (!files.length || disposed) return
    for (const source of files) {
      const job: Job = reactive({ ...source, path, id: ++id, status: 'waiting', progress: 0 })
      job.cancel = () => {
        job.status = 'canceled'
        job.file = undefined
        job.cancel = undefined
      }
      jobs.value.push(job)
      queue.push(job)
    }
    show.value = true
    while (active < 3 && queue.length) void run()
  }
  onBeforeUnmount(() => {
    disposed = true
    window.clearTimeout(refreshTimer)
    window.removeEventListener('online', refreshAfterInterruption)
    for (const job of pending.value) job.cancel?.()
  })
  return { jobs, pending, show, enqueue }
}
