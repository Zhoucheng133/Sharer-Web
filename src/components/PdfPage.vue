<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref } from 'vue'
import { ChevronLeft, ChevronRight } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import worker from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import type { PDFDocumentLoadingTask, PDFDocumentProxy, RenderTask } from 'pdfjs-dist'
const props = defineProps<{ src: string; small?: boolean }>()
const emit = defineEmits<{ error: []; ready: [] }>()
const { t } = useI18n()
const canvas = ref<HTMLCanvasElement>()
const page = ref(1),
  count = ref(0),
  busy = ref(false)
let task: PDFDocumentLoadingTask | undefined,
  doc: PDFDocumentProxy | undefined,
  render: RenderTask | undefined
async function draw(num: number) {
  if (!doc || busy.value) return
  busy.value = true
  try {
    const pdfPage = await doc.getPage(num)
    if (!canvas.value) return
    const bounds = pdfPage.getViewport({ scale: 1 })
    const viewport = pdfPage.getViewport({
      scale: (props.small ? 380 : 1920) / Math.max(bounds.width, bounds.height),
    })
    canvas.value.width = viewport.width
    canvas.value.height = viewport.height
    render = pdfPage.render({ canvas: canvas.value, viewport })
    await render.promise
    page.value = num
    pdfPage.cleanup()
    emit('ready')
  } catch {
    if (canvas.value) emit('error')
  } finally {
    busy.value = false
  }
}
onMounted(async () => {
  try {
    const pdf = await import('pdfjs-dist')
    if (!canvas.value) return
    pdf.GlobalWorkerOptions.workerSrc = worker
    task = pdf.getDocument({ url: props.src, disableAutoFetch: true, disableStream: true })
    doc = await task.promise
    count.value = doc.numPages
    await draw(1)
  } catch {
    if (canvas.value) emit('error')
  }
})
onBeforeUnmount(() => {
  render?.cancel()
  void task?.destroy()
})
</script>
<template>
  <canvas ref="canvas" />
  <div class="pager" v-if="!small && count > 1">
    <button :aria-label="t('previous')" :disabled="page === 1 || busy" @click="draw(page - 1)">
      <ChevronLeft />
    </button>
    {{ page }} / {{ count }}
    <button :aria-label="t('next')" :disabled="page === count || busy" @click="draw(page + 1)">
      <ChevronRight />
    </button>
  </div>
</template>
