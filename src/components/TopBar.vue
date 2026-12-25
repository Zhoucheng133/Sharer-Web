<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { useI18n } from 'vue-i18n'
import { Search, CloudUpload, Settings2, UserRound, ChevronDown, LogOut } from '@lucide/vue'
import type { Session } from '../api'

import Preferences from './Preferences.vue'
defineProps<{ session: Session; running: boolean }>()
defineEmits<{ home: []; uploads: []; logout: [] }>()
const query = defineModel<string>({ required: true })
const { t } = useI18n()
const settings = ref(false),
  userMenu = ref(false),
  search = ref<HTMLInputElement>()
function outside(e: Event) {
  const el = e.target as Element
  if (!el.closest('.settings')) settings.value = false
  if (!el.closest('.account')) userMenu.value = false
}

function escape() {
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
    <button
      v-if="!session.readOnly"
      class="icon transfer"
      :class="{ running }"
      :title="t('uploads')"
      :aria-label="t('uploads')"
      @click="$emit('uploads')"
    >
      <CloudUpload />
    </button>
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
