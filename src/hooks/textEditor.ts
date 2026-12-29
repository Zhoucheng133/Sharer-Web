import { computed, nextTick, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { ApiError, can, message, request } from '../api'

export const textLimit = 1024 * 1024

export function useTextEditor(saved: () => void) {
  const { t } = useI18n()
  const content = ref('')
  const draft = ref('')
  const editing = ref(false)
  const saving = ref(false)
  const error = ref('')
  const editor = ref<HTMLTextAreaElement>()
  const valid = ref(false)
  const editable = computed(() => valid.value && can('upload'))
  const normalized = computed(() => content.value.replace(/\r\n?/g, '\n'))
  const dirty = computed(() => editing.value && draft.value !== normalized.value)
  let original = ''
  let bom = ''
  let newline = '\n'

  function decode(bytes: ArrayBuffer, complete: boolean) {
    valid.value = false
    if (!complete) {
      content.value = new TextDecoder().decode(bytes)
      return false
    }
    try {
      original = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes)
    } catch {
      content.value = new TextDecoder().decode(bytes)
      return false
    }
    bom = original.startsWith('\uFEFF') ? '\uFEFF' : ''
    newline = original.match(/\r\n?|\n/)?.[0] ?? '\n'
    content.value = original.slice(bom.length)
    valid.value = !/[\x00-\x08\x0b\x0e-\x1f]/.test(original)
    return valid.value
  }

  function edit() {
    draft.value = normalized.value
    error.value = ''
    editing.value = true
    nextTick(() => editor.value?.focus())
  }

  function cancel() {
    if (saving.value || (dirty.value && !window.confirm(t('discardText')))) return false
    editing.value = false
    return true
  }

  function warn(event: BeforeUnloadEvent) {
    event.preventDefault()
    event.returnValue = true
  }
  watch(dirty, (changed, _, cleanup) => {
    if (!changed || typeof window === 'undefined') return
    window.addEventListener('beforeunload', warn)
    cleanup(() => window.removeEventListener('beforeunload', warn))
  })

  async function save(path: string) {
    if (!dirty.value || saving.value || !editable.value) return
    const text = bom + draft.value.replace(/\n/g, newline)
    if (new TextEncoder().encode(text).length > textLimit) {
      error.value = t('textLimit')
      return
    }
    saving.value = true
    try {
      await request('edit', { path, original, content: text })
      original = text
      content.value = text.slice(bom.length)
      editing.value = false
      saved()
    } catch (err) {
      error.value = t(err instanceof ApiError && err.status === 409 ? 'textChanged' : message(err))
    } finally {
      saving.value = false
    }
  }
  return { content, draft, editor, editing, editable, saving, dirty, error, decode, edit, cancel, save }
}
