<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount, nextTick } from 'vue'
import { Check, ChevronDown } from '@lucide/vue'
const props = defineProps<{ label: string; value: string; options: Record<string, string>; compact?: boolean }>()
const emit = defineEmits<{ choose: [value: string] }>()
const root = ref<HTMLElement>(),
  trigger = ref<HTMLButtonElement>(),
  open = ref(false),
  up = ref(false)
function outside(e: Event) {
  if (!root.value?.contains(e.target as Node)) open.value = false
}
function close() {
  open.value = false
  trigger.value?.focus()
}
function toggle() {
  up.value =
    innerHeight - trigger.value!.getBoundingClientRect().bottom < Object.keys(props.options).length * 38 + 24
  open.value = !open.value
  if (open.value)
    nextTick(() =>
      root.value?.querySelector<HTMLButtonElement>('[aria-checked=true]')?.focus({ preventScroll: true }),
    )
}
function arrows(e: KeyboardEvent) {
  if (!open.value) return toggle()
  const choices = Array.from(root.value!.querySelectorAll<HTMLButtonElement>('[role=menuitemradio]'))
  choices[
    (choices.indexOf(e.target as HTMLButtonElement) + (e.key === 'ArrowDown' ? 1 : -1) + choices.length) %
      choices.length
  ]?.focus()
}
function choose(key: string) {
  emit('choose', key)
  close()
}
onMounted(() => window.addEventListener('pointerdown', outside))
onBeforeUnmount(() => window.removeEventListener('pointerdown', outside))
</script>
<template>
  <div
    ref="root"
    class="choice"
    :class="{ compact }"
    @keydown.esc.stop="close"
    @keydown.down.prevent="arrows"
    @keydown.up.prevent="arrows"
    @focusout="$event.relatedTarget && !root?.contains($event.relatedTarget as Node) && (open = false)"
  >
    <button
      ref="trigger"
      type="button"
      class="choice-trigger"
      :class="{ compact }"
      :aria-label="label"
      :title="label"
      aria-haspopup="menu"
      :aria-expanded="open"
      @click="toggle"
    >
      <slot v-if="compact" />
      <template v-else>
        {{ options[value] }}
        <ChevronDown />
      </template>
    </button>
    <Transition name="overlay">
      <div v-if="open" role="menu" class="surface context options" :class="{ up }">
        <button
          type="button"
          v-for="(text, key) in options"
          :key="key"
          role="menuitemradio"
          :aria-checked="key === value"
          @click="choose(key)"
        >
          {{ text }}
          <Check v-if="value === key" />
        </button>
      </div>
    </Transition>
  </div>
</template>
