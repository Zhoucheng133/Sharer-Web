<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import { Maximize, Minimize, X } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
defineProps<{ title: string; wide?: boolean }>()
const emit = defineEmits<{ close: [] }>()
const expanded = ref(false)
const el = ref<HTMLDialogElement>()
const { t } = useI18n()
onMounted(() => el.value?.showModal())
onUnmounted(() => el.value?.close())
</script>
<template>
  <dialog
    ref="el"
    :class="{ wide, expanded }"
    :aria-label="title"
    @cancel.prevent="emit('close')"
    @click.self="emit('close')"
  >
    <section>
      <header>
        <h3>{{ title }}</h3>
        <slot name="actions" />
        <button
          v-if="wide"
          class="icon"
          :aria-label="t(expanded ? 'shrinkPreview' : 'expandPreview')"
          @click="expanded = !expanded"
        >
          <Minimize v-if="expanded" />
          <Maximize v-else />
        </button>
        <button class="icon" :aria-label="t('close')" @click="emit('close')">
          <X />
        </button>
      </header>
      <slot />
    </section>
  </dialog>
</template>
