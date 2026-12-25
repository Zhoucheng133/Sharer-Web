<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import '@videojs/html/i18n'
import '@videojs/html/i18n/locales/en/register'
import '@videojs/html/i18n/locales/zh-CN/register'
import '@videojs/html/i18n/locales/zh-TW/register'
import '@videojs/html/video/player'
import '@videojs/html/video/skin'
import '@videojs/html/audio/player'
import '@videojs/html/audio/skin'
import skinFocus from '../styles/media-focus.css?inline'
defineProps<{ src: string; audio: boolean }>()
const emit = defineEmits(['ready', 'error'])
const { locale } = useI18n()

// Video.js renders its controls in a shadow root, outside the global stylesheet.
const vSkinFocus = {
  mounted(skin: HTMLElement) {
    const style = document.createElement('style')
    style.textContent = skinFocus
    skin.shadowRoot?.append(style)
  },
}
</script>
<template>
  <media-i18n :lang.attr="locale">
    <audio-player v-if="audio" class="player audio">
      <audio-skin v-skin-focus><audio :src="src" preload="metadata" @loadedmetadata="emit('ready')" @error="emit('error')" /></audio-skin>
    </audio-player>
    <video-player v-else class="player" style="--media-border-radius: 0px;">
      <video-skin v-skin-focus><video :src="src" preload="metadata" @loadedmetadata="emit('ready')" @error="emit('error')" playsinline /></video-skin>
    </video-player>
  </media-i18n>
</template>
