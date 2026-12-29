<script setup lang="ts">
import { ref, watch, onMounted, onBeforeUnmount } from 'vue'
import { useI18n } from 'vue-i18n'
import { Search, X, CloudUpload, Settings2, UserRound, ChevronDown, LogOut } from '@lucide/vue'
import type { Session } from '../api'

import Preferences from './Preferences.vue'
defineProps<{ session: Session; running: boolean }>()
defineEmits<{ home: []; logout: [] }>()
const uploads = defineModel<boolean>('uploads', { required: true })
const trigger = ref<HTMLButtonElement>()
const panel = ref<HTMLElement>()
const uploadContent = ref<HTMLElement>()
function positionUploads() {
  if (!trigger.value || !panel.value) return
  const rect = trigger.value.getBoundingClientRect()
  const center = rect.left + rect.width / 2
  const width = panel.value.offsetWidth
  const left = Math.max(12, Math.min(center - width / 2, document.documentElement.clientWidth - width - 12))
  panel.value.style.left = (left - rect.left) + 'px'
  panel.value.style.setProperty('--arrow', (center - left) + 'px')
}
watch(uploads, (open, _, cleanup) => {
  if (!open) return
  settings.value = userMenu.value = false
  positionUploads()
  const content = uploadContent.value
  const container = content?.parentElement
  if (content && container) {
    const observer = new ResizeObserver(() => {
      container.style.height = content.offsetHeight + 'px'
    })
    observer.observe(content, { box: 'border-box' })
    cleanup(() => observer.disconnect())
  }
  window.addEventListener('resize', positionUploads)
  cleanup(() => window.removeEventListener('resize', positionUploads))
}, { flush: 'post' })
const query = defineModel<string>({ required: true })
const { t } = useI18n()
const settings = ref(false),
  userMenu = ref(false),
  search = ref<HTMLInputElement>()
function outside(e: Event) {
  const el = e.target as Element
  if (!el.closest('.transfers')) uploads.value = false
  if (!el.closest('.settings')) settings.value = false
  if (!el.closest('.account')) userMenu.value = false
}

function escape() {
  if (uploads.value) {
    uploads.value = false
    trigger.value?.focus()
    return true
  }
  if (!settings.value && !userMenu.value) return false
  settings.value = userMenu.value = false
  return true
}
defineExpose({ escape, focus: () => search.value?.focus() })
onMounted(() => window.addEventListener('pointerdown', outside))
onBeforeUnmount(() => window.removeEventListener('pointerdown', outside))
</script>
<template>
  <header class="top">
    <button class="brand" aria-label="Sharer" @click="$emit('home')">
      <img src="/sharer.svg" alt="" draggable="false" />
      <span>Sharer</span>
    </button>
    <label class="search">
      <Search />
      <input
        ref="search"
        v-model="query"
        type="search"
        :placeholder="t('search')"
        :aria-label="t('search')"
      />
      <kbd v-if="!query">/</kbd>
    </label>
    <div class="spacer"></div>
    <div v-if="!session.readOnly" class="transfers" @mousedown.stop>
      <button
        ref="trigger"
        class="icon transfer"
        :class="{ running, on: uploads }"
        :title="t('uploads')"
        :aria-label="t('uploads')"
        :aria-expanded="uploads"
        @click="uploads = !uploads"
      >
        <CloudUpload />
      </button>
      <Transition name="overlay">
        <section v-if="uploads" ref="panel" class="surface upload-panel" :aria-label="t('uploads')">
          <div class="upload-viewport">
            <div ref="uploadContent" class="upload-content">
              <header>
                <strong>{{ t('uploads') }}</strong>
                <button class="icon" :aria-label="t('close')" @click="escape"><X /></button>
              </header>
              <slot name="uploads" />
            </div>
          </div>
        </section>
      </Transition>
    </div>
    <div class="settings">
      <button
        class="icon"
        :class="{ on: settings }"
        :aria-label="t('settings')"
        :title="t('settings')"
        @click="settings = !settings"
      >
        <Settings2 />
      </button>
      <Transition name="overlay">
        <div v-if="settings" class="surface pop">
          <strong>{{ t('settings') }}</strong>
          <Preferences />
        </div>
      </Transition>
    </div>
    <i class="divider"></i>
    <div class="account">
      <button class="profile" :aria-label="session.username || t('guest')" @click="userMenu = !userMenu">
        <span class="avatar">
          <template v-if="session.username">{{ session.username[0].toUpperCase() }}</template>
          <UserRound v-else />
        </span>
        <span>{{ session.username || t('guest') }}</span>
        <ChevronDown />
      </button>
      <Transition name="overlay">
        <div class="surface pop" v-if="userMenu">
          <strong>{{ session.username || t('guest') }}</strong>
          <small>{{ t(session.readOnly ? 'readonly' : 'writable') }}</small>
          <button v-if="session.username" @click="$emit('logout')">
            <LogOut />
            {{ t('logout') }}
          </button>
        </div>
      </Transition>
    </div>
  </header>
</template>
