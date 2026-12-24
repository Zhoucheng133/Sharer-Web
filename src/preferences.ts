import { ref, watch, watchEffect } from 'vue'
import { createI18n } from 'vue-i18n'
import { messages } from './i18n'
export function preference<T extends string>(key: string, values: readonly T[], fallback: T) {
  const value = localStorage.getItem(key) as T
  const state = ref<T>(values.includes(value) ? value : fallback)
  watch(state, (next) => localStorage.setItem(key, next))
  return state
}
export const theme = preference('theme', ['auto', 'light', 'dark'] as const, 'auto')
export const view = preference('viewMode', ['list', 'grid'] as const, 'list')
export const hidden = ref(localStorage.getItem('showHide') === 'true')
watch(hidden, (v) => localStorage.setItem('showHide', String(v)))
const lang = navigator.language.toLowerCase()
const locale = preference(
  'language',
  ['zh-CN', 'zh-TW', 'en'] as const,
  lang.startsWith('zh') ? (/tw|hk|hant|mo/.test(lang) ? 'zh-TW' : 'zh-CN') : 'en',
)
export const i18n = createI18n({ legacy: false, locale: locale.value, messages })
watchEffect(() => {
  document.documentElement.dataset.theme = theme.value
  document.documentElement.lang = i18n.global.locale.value
  locale.value = i18n.global.locale.value
})
