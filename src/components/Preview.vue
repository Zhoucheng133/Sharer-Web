<script setup lang="ts">
import { ref, computed, watch, onMounted, onBeforeUnmount, defineAsyncComponent } from 'vue'
import { useI18n } from 'vue-i18n'
import { useTextEditor, textLimit } from '../hooks/textEditor'
import { fileURL } from '../api'
import { kind, type FileItem } from '../files'
import FileIcon from './FileIcon.vue'
import PdfPage from './PdfPage.vue'
const Media = defineAsyncComponent(() => import('./Media.vue'))
const props = defineProps<{ item: FileItem; path: string; small?: boolean }>()
const { t, locale } = useI18n()
const type = computed(() => kind(props.item))
const usePanzoom = computed(() => !props.small && type.value === 'image' && !/\.svg$/i.test(props.item.name))
const visible = ref(!props.small),
  ready = ref(false),
  failed = ref(false),
  duration = ref('')
const probeText = computed(() => !props.small && type.value === 'other' && props.item.size <= textLimit)
const previewable = computed(() => probeText.value || ['image', 'video', 'pdf', 'text', 'code'].includes(type.value))
const src = computed(() => fileURL(props.small && type.value === 'image' ? 'preview' : 'raw', props.path))
function done() {
  ready.value = true
}
let panzoom: ReturnType<typeof import('./lightbox').initImage>
async function imageLoaded(event: Event) {
  const image = event.currentTarget as HTMLImageElement
  try {
    await image.decode()
    if (usePanzoom.value) {
      const { initImage } = await import('./lightbox')
      if (abort.signal.aborted || !image.parentElement) return
      panzoom = initImage(image.parentElement, locale.value)
    }
    done()
  } catch {
    failed.value = true
  }
}
watch(
  () => props.path,
  () => {
    ready.value = false
    failed.value = false
    content.value = ''
    duration.value = ''
  },
)
const frame = ref<HTMLElement>()
function togglePlayback(event: KeyboardEvent) {
  if (props.small || (type.value !== 'audio' && type.value !== 'video')) return
  event.preventDefault()
  if (event.repeat) return
  const media = frame.value?.querySelector<HTMLMediaElement>('audio, video')
  if (!media) return
  if (media.paused) void media.play().catch(() => {
    if (media.error) failed.value = true
  })
  else media.pause()
}
const abort = new AbortController()
let observer: IntersectionObserver | undefined
const limit = props.small ? 1024 : textLimit
const emit = defineEmits<{ saved: [] }>()
const { content, draft, editor, editing, editable, saving, dirty, error, decode, edit, cancel, save } =
  useTextEditor(() => emit('saved'))
const truncated = ref(false)
defineExpose({ editable, editing, saving, dirty, edit, cancel, save: () => save(props.path) })
async function load() {
  visible.value = true
  const isText = probeText.value || type.value === 'text' || type.value === 'code'
  if (!props.item.isDir && !props.item.size && (!isText || props.small)) {
    failed.value = true
    return
  }
  if (isText) {
    try {
      const res = await fetch(src.value, {
        signal: abort.signal,
        headers: props.item.size ? { Range: 'bytes=0-' + limit } : undefined,
      })
      if (!res.ok) throw new Error()
      const bytes = await res.arrayBuffer()
      const total = res.status === 206 ? Number(res.headers.get('Content-Range')?.split('/')[1]) : bytes.byteLength
      truncated.value = bytes.byteLength > limit || total !== bytes.byteLength
      const valid = decode(truncated.value ? bytes.slice(0, limit) : bytes, !props.small && !truncated.value)
      if (probeText.value && !valid) failed.value = true
      else done()
    } catch {
      failed.value = true
    }
  }
}
function metadata(e: Event) {
  const time = (e.target as HTMLMediaElement).duration
  if (Number.isFinite(time))
    duration.value = Math.floor(time / 60) + ':' + String(Math.floor(time % 60)).padStart(2, '0')
}
onMounted(() => {
  if (!props.small || !window.IntersectionObserver) {
    void load()
    return
  }
  observer = new IntersectionObserver(
    ([entry]) => {
      const heavy = ['audio', 'video', 'pdf'].includes(type.value)
      if (entry.isIntersecting) {
        if (!heavy) observer?.disconnect()
        void load()
      } else if (heavy) visible.value = false
    },
    { rootMargin: '100px' },
  )
  observer.observe(frame.value!)
})
onBeforeUnmount(() => {
  observer?.disconnect()
  abort.abort()
  panzoom?.destroy()
})
</script>
<template>
  <div
    ref="frame"
    :tabindex="small ? undefined : -1"
    :autofocus="!small"
    @keydown.space.self.exact="togglePlayback"
    :class="[small ? 'thumb' : 'viewer', { ready, loading: !ready && !failed && (previewable || (!small && type === 'audio')) }]"
  >
    <template v-if="visible && !failed">
      <div v-if="usePanzoom" class="image-viewer">
        <img class="f-panzoom__content" :src="src" :alt="item.name" @load="imageLoaded" @error="failed = true" />
      </div>
      <img
        v-else-if="type === 'image'"
        :src="src"
        :alt="item.name"
        draggable="false"
        :loading="small ? 'lazy' : 'eager'"
        decoding="async"
        @load="imageLoaded"
        @error="failed = true"
      />
      <PdfPage v-else-if="type === 'pdf'" :src="src" :small="small" @ready="done" @error="failed = true" />
      <template v-else-if="type === 'video' || type === 'audio'">
        <FileIcon v-if="type === 'audio'" :type="type" />
        <template v-if="small">
          <component
            :is="type"
            muted
            playsinline
            preload="metadata"
            :src="src + (type === 'video' ? '#t=0.1' : '')"
            @loadedmetadata="metadata"
            @loadeddata="done"
            @error="failed = true"
          />
          <span v-if="duration" class="duration">{{ duration }}</span>
        </template>
        <Media v-else @ready="done" @error="failed = true" :src="src" :audio="type === 'audio'" />
      </template>
      <template v-else-if="probeText || type === 'text' || type === 'code'">
        <template v-if="editing">
          <textarea
            ref="editor"
            v-model="draft"
            :aria-label="item.name"
            :readonly="saving"
            spellcheck="false"
            autocapitalize="off"
            autocorrect="off"
            @keydown.ctrl.s.prevent="save(path)"
            @keydown.meta.s.prevent="save(path)"
          />
          <p v-if="error" class="error" role="alert">{{ error }}</p>
        </template>
        <pre v-else>{{ content }}<small v-if="!small && truncated">{{ t('truncated') }}</small></pre>
      </template>
      <template v-else>
        <FileIcon :type="type" />
        <span v-if="!small">{{ t('noPreview') }}</span>
      </template>
    </template>
    <template v-else>
      <FileIcon :type="type" />
      <span v-if="!small">{{ t('noPreview') }}</span>
    </template>
  </div>
</template>
