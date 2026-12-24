import { ref } from 'vue'
import { can } from '../api'
import { join, type FileItem } from '../files'
import { dropped, type useUploads } from './uploads'
import type { useBrowser } from './browser'

export function useDrag(
  { path, parts, names, focus }: ReturnType<typeof useBrowser>,
  enqueue: ReturnType<typeof useUploads>['enqueue'],
  move: (data: { from: string; to: string; files: string[] }) => void,
  notify: (key: string) => void,
) {
  const moving = ref<string[]>([]),
    target = ref(''),
    external = ref(false)
  // Scrolling during a drag can put a different row beneath the original pointer.
  const pressed = ref('')
  function start(e: DragEvent, item: FileItem) {
    if (!can('move') || !e.dataTransfer) return e.preventDefault()
    focus(pressed.value || item.name)
    moving.value = names.value
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('application/x-sharer', 'move')
  }
  function end() {
    pressed.value = ''
    moving.value = []
    target.value = ''
    external.value = false
  }
  function over(e: DragEvent, to = '') {
    if (!e.dataTransfer) return
    if (e.dataTransfer.types.includes('Files')) {
      external.value = can('upload')
      e.dataTransfer.dropEffect = external.value ? 'copy' : 'none'
    } else if (moving.value.length) {
      target.value = to
      e.dataTransfer.dropEffect = to ? 'move' : 'none'
    }
  }
  async function drop(e: DragEvent, to = '') {
    const data = e.dataTransfer,
      from = path.value,
      files = moving.value
    end()
    if (data?.types.includes('Files')) {
      if (!can('upload')) return notify('denied')
      try {
        enqueue(await dropped(data), from)
      } catch {
        notify('failed')
      }
    } else if (files.length && to && can('move')) move({ from, to, files })
  }
  function dropPath(item: FileItem) {
    return item.isDir && !moving.value.includes(item.name) ? join([...parts.value, item.name]) : ''
  }

  return { pressed, moving, target, external, start, end, over, drop, dropPath }
}
