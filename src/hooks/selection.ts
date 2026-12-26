import { computed, onBeforeUnmount, ref, type ComputedRef } from 'vue'
import type { FileItem } from '../files'

export function useSelection(items: ComputedRef<FileItem[]>) {
  const selected = ref(new Set<string>())
  const names = computed(() => Array.from(selected.value))
  const all = computed(() => items.value.length > 0 && items.value.length === selected.value.size)
  let anchor = ''
  function clear() {
    selected.value.clear()
    anchor = ''
  }
  function toggleAll() {
    if (all.value) clear()
    else selected.value = new Set(items.value.map((i) => i.name))
  }
  function toggle(name: string, e: MouseEvent) {
    const from = items.value.findIndex((i) => i.name === anchor)
    if (e.shiftKey && from !== -1) {
      const to = items.value.findIndex((i) => i.name === name)
      for (const i of items.value.slice(Math.min(from, to), Math.max(from, to) + 1))
        selected.value.add(i.name)
    } else if (selected.value.has(name)) selected.value.delete(name)
    else selected.value.add(name)
    anchor = name
  }
  function focus(name: string) {
    if (!selected.value.has(name)) selected.value = new Set([name])
    anchor = name
  }
  const box = ref<{ top: string; left: string; width: string; height: string }>()
  let move: (e: MouseEvent) => void
  function finish() {
    window.removeEventListener('mousemove', move)
    window.removeEventListener('mouseup', finish)
    box.value = undefined
  }
  function begin(e: MouseEvent) {
    if (e.button !== 0 || e.defaultPrevented) return
    if ((e.target as Element).closest('.entry, button, input, label, select, textarea, a, .pop, .context')) return
    const page = e.currentTarget as HTMLElement
    const header = page.querySelector('.page-header')
    if (!e.ctrlKey && !e.metaKey) clear()
    const initial = new Set(selected.value)
    move = (event) => {
      const [left, right] = [Math.min(e.clientX, event.clientX), Math.max(e.clientX, event.clientX)]
      const [top, bottom] = [Math.min(e.clientY, event.clientY), Math.max(e.clientY, event.clientY)]
      if (right - left + bottom - top < 5) return
      box.value = {
        top: top + 'px',
        left: left + 'px',
        width: right - left + 'px',
        height: bottom - top + 'px',
      }
      const next = new Set(initial)
      // Files scrolled behind the sticky header are outside the visible selection.
      const visibleTop = Math.max(top, header?.getBoundingClientRect().bottom ?? top)
      if (bottom <= visibleTop) {
        selected.value = next
        return
      }
      page.querySelectorAll<HTMLElement>('.entry').forEach((el) => {
        const r = el.getBoundingClientRect()
        if (r.left < right && r.right > left && r.top < bottom && r.bottom > visibleTop) next.add(el.dataset.name!)
      })
      selected.value = next
    }
    window.addEventListener('mousemove', move)
    window.addEventListener('mouseup', finish)
    e.preventDefault()
  }
  onBeforeUnmount(finish)
  return { selected, names, all, box, clear, toggleAll, toggle, focus, begin }
}
