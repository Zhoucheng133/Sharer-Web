import { computed, ref, shallowRef, watch } from 'vue'
import { request, message } from '../api'
import { join, visibleItems, type FileItem, type Category, type SortKey } from '../files'
import { hidden } from '../preferences'
import { useSelection } from './selection'
import { useI18n } from 'vue-i18n'

export function useBrowser() {
  const { locale } = useI18n()
  const parts = ref<string[]>([])
  const path = computed(() => join(parts.value))
  const items = shallowRef<FileItem[]>([])
  const filter = ref<Category | null>(null),
    query = ref('')
  const sort = ref<SortKey>('name'),
    desc = ref(false)
  const files = computed(() =>
    visibleItems(items.value, filter.value, query.value, hidden.value, sort.value, desc.value, locale.value),
  )
  const selection = useSelection(files)
  const loading = ref(false),
    error = ref('')
  let sequence = 0
  function order(key: SortKey) {
    desc.value = sort.value === key ? !desc.value : key !== 'name'
    sort.value = key
  }
  function reset() {
    query.value = ''
    filter.value = null
  }
  watch([filter, query, hidden], selection.clear, { flush: 'sync' })
  async function load(to = parts.value) {
    const ticket = ++sequence
    const navigating = join(to) !== path.value
    loading.value = true
    error.value = ''
    try {
      const data = await request<{ items: FileItem[] }>('list', { path: join(to) })
      if (sequence !== ticket) return
      items.value = data.items
      if (navigating) {
        reset()
        parts.value = to
        selection.clear()
      } else {
        const valid = new Set(files.value.map((f) => f.name))
        for (const name of selection.selected.value)
          if (!valid.has(name)) selection.selected.value.delete(name)
      }
    } catch (err) {
      if (ticket === sequence) error.value = message(err)
    } finally {
      if (ticket === sequence) loading.value = false
    }
  }
  return { parts, path, files, filter, query, sort, desc, order, loading, error, reset, load, ...selection }
}
