<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { Globe2, Sun, Moon, Monitor } from '@lucide/vue'
import { theme } from '../preferences'
import Choice from './Choice.vue'
withDefaults(defineProps<{ compact?: boolean }>(), { compact: false })
const { t, locale } = useI18n()
</script>
<template>
  <template v-if="compact">
    <Choice
      :label="t('theme')"
      :value="theme"
      :compact="true"
      :options="{ auto: t('auto'), light: t('light'), dark: t('dark') }"
      @choose="theme = $event as typeof theme"
    >
      <component :is="theme === 'auto' ? Monitor : theme === 'dark' ? Moon : Sun" />
    </Choice>
    <Choice
      :label="t('language')"
      :value="locale"
      :compact="true"
      :options="{ 'zh-CN': '简体中文', 'zh-TW': '繁體中文', en: 'English' }"
      @choose="locale = $event"
    >
      <Globe2 />
    </Choice>
  </template>
  <template v-else>
    <div class="preference">
      <component :is="theme === 'auto' ? Monitor : theme === 'dark' ? Moon : Sun" />
      {{ t('theme') }}
      <Choice
        :label="t('theme')"
        :value="theme"
        :options="{ auto: t('auto'), light: t('light'), dark: t('dark') }"
        @choose="theme = $event as typeof theme"
      />
    </div>
    <div class="preference">
      <Globe2 />
      {{ t('language') }}
      <Choice
        :label="t('language')"
        :value="locale"
        :options="{ 'zh-CN': '简体中文', 'zh-TW': '繁體中文', en: 'English' }"
        @choose="locale = $event"
      />
    </div>
  </template>
</template>
