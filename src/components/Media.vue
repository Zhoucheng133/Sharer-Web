<script setup lang="ts">
import '@videojs/html/video/player'
import '@videojs/html/video/skin'
import '@videojs/html/audio/player'
import '@videojs/html/audio/skin'
defineProps<{ src: string; audio: boolean }>()
</script>
<template>
  <audio-player v-if="audio" class="player audio">
    <audio-skin><audio :src="src" preload="metadata" /></audio-skin>
  </audio-player>
  <video-player v-else class="player" style="--media-border-radius: 0px;">
    <video-skin><video :src="src" preload="metadata" playsinline /></video-skin>
  </video-player>
</template>