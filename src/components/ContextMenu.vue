<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref, type Component } from 'vue'
import { useI18n } from 'vue-i18n'
const props = defineProps<{
  trigger?: HTMLElement
  x: number
  y: number
  actions: { key: string; icon: Component }[]
  count?: number
}>()
const emit = defineEmits<{ close: []; choose: [key: string] }>()
const { t } = useI18n()
const menu = ref<HTMLElement>()
function outside(e: Event) {
  if (e.type === 'pointerdown' && props.trigger?.contains(e.target as Node)) return
  if (!menu.value?.contains(e.target as Node)) emit('close')
}
function close() {
  emit('close')
}
onMounted(() => {
  const el = menu.value!
  el.style.left = Math.max(8, Math.min(props.x, innerWidth - el.offsetWidth - 10)) + 'px'
  el.style.top = Math.max(8, Math.min(props.y, innerHeight - el.offsetHeight - 10)) + 'px'
  el.querySelector('button')?.focus({ preventScroll: true })
  window.addEventListener('pointerdown', outside)
  window.addEventListener('resize', close)
  window.addEventListener('wheel', outside, true)
})
onBeforeUnmount(() => {
  window.removeEventListener('pointerdown', outside)
  window.removeEventListener('resize', close)
  window.removeEventListener('wheel', outside, true)
})
</script>
<template>
  <div class="context surface" role="menu" ref="menu" @contextmenu.prevent @keydown.esc.stop="close">
    <small v-if="count && count > 1">{{ t('selected', { n: count }) }}</small>
    <button
      v-for="a in actions"
      :key="a.key"
      role="menuitem"
      :class="{ danger: a.key === 'delete' }"
      @click="emit('choose', a.key)"
    >
      <component :is="a.icon" />
      {{ t(a.key) }}
    </button>
  </div>
</template>
