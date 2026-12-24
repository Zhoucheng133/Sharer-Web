<script setup lang="ts">
import {
  Image,
  Music2,
  Film,
  FileText,
  FileCode2,
  FileArchive,
  File,
  FileSpreadsheet,
  Presentation,
  FileDown,
} from '@lucide/vue'
import type { Kind } from '../files'
defineProps<{ type: Kind }>()
const labels: Partial<Record<Kind, string>> = { pdf: 'PDF', word: 'W', sheet: 'X', slides: 'P' }
const icons = {
  image: Image,
  audio: Music2,
  video: Film,
  pdf: FileText,
  word: FileText,
  sheet: FileSpreadsheet,
  slides: Presentation,
  text: FileText,
  code: FileCode2,
  archive: FileArchive,
  torrent: FileDown,
  other: File,
}
</script>
<template>
  <span class="file-icon" :class="'kind-' + type" aria-hidden="true">
    <svg v-if="type === 'folder'" viewBox="0 0 40 36" fill="none">
      <path
        fill="#F2A533"
        d="M1 7a4 4 0 014-4h9c3 0 4 5 7 5h14a4 4 0 014 4v16a5 5 0 01-5 5H6a5 5 0 01-5-5z"
      />
      <rect x="4" y="10" width="32" height="12" rx="2" fill="#FFF5D9" />
      <path fill="url(#folder-face)" d="M1 16a4 4 0 014-4h30a4 4 0 014 4v12a5 5 0 01-5 5H6a5 5 0 01-5-5z" />
    </svg>
    <template v-else>
      <svg viewBox="0 0 36 40" fill="none">
        <path d="M3 6a5 5 0 015-5h13l12 12v21a5 5 0 01-5 5H8a5 5 0 01-5-5z" fill="currentColor" />
        <path d="M21 1v8a4 4 0 004 4h8" fill="white" opacity=".55" />
      </svg>
      <b v-if="labels[type]">{{ labels[type] }}</b>
      <component :is="icons[type]" v-else class="symbol" />
    </template>
  </span>
</template>
