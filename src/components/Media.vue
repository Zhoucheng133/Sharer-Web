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
import skinControls from '../styles/media-controls.css?inline'
import '@videojs/html/video/neutral-skin'
defineProps<{ src: string; audio: boolean }>()
const emit = defineEmits(['ready', 'error'])
const { locale } = useI18n()

// Video.js renders its controls in a shadow root, outside the global stylesheet.
const vSkinStyle = {
  mounted(skin: HTMLElement) {
    for (const css of [skinFocus, skinControls]) {
      const style = document.createElement('style')
      style.textContent = css
      skin.shadowRoot?.append(style)
    }
    const container = skin.shadowRoot?.querySelector<HTMLElement>('media-container')
    container?.addEventListener('pointerup', (event) => {
      if (event.button !== 0) return
      if (!(event.target instanceof Element)) return
      if (!event.target.closest('media-time-slider, media-time')) return
      container.focus({ preventScroll: true })
    }, { capture: true })
  },
}
</script>
<template>
  <media-i18n :lang.attr="locale">
    <audio-player v-if="audio" class="player audio">
      <audio-skin v-skin-style><audio :src="src" preload="metadata" @loadedmetadata="emit('ready')" @error="emit('error')" /></audio-skin>
    </audio-player>
    <video-player v-else class="player" style="--media-border-radius: 0px;">
      <video-neutral-skin v-skin-style class="preview-video"><video :src="src" preload="auto" @loadeddata="emit('ready')" @error="emit('error')" playsinline /></video-neutral-skin>
    </video-player>
  </media-i18n>
</template>
