<script setup lang="ts">
import { computed, ref, onMounted, onBeforeUnmount, watch, nextTick } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronRight,
  CloudUpload,
  Copy,
  Download,
  Ellipsis,
  Eye,
  EyeOff,
  FileUp,
  FolderInput,
  FolderOpen,
  FolderPlus,
  FolderUp,
  Grid2X2,
  HardDrive,
  House,
  List,
  Pencil,
  RefreshCw,
  Save,
  Trash2,
  Undo2,
  X,
} from '@lucide/vue'
import { type Session, can, download, request, message } from '../api'
import { type Category, type FileItem, type SortKey, join, size, kind } from '../files'
import { hidden, view } from '../preferences'
import { useBrowser } from '../hooks/browser'
import { useDrag } from '../hooks/drag'
import { picked, useUploads } from '../hooks/uploads'
import FileIcon from '../components/FileIcon.vue'
import Choice from '../components/Choice.vue'
import TopBar from '../components/TopBar.vue'
import Preview from '../components/Preview.vue'
import ContextMenu from '../components/ContextMenu.vue'
import Popup from '../components/Popup.vue'

defineProps<{ session: Session }>()
defineEmits<{ logout: [] }>()
const { t, locale } = useI18n()
const browser = useBrowser()
const {
  parts,
  path,
  files,
  filter,
  query,
  sort,
  desc,
  order,
  loading,
  error,
  reset,
  load,
  selected,
  names,
  all,
  box,
  clear,
  toggleAll,
  toggle,
  focus,
  begin,
} = browser
const { jobs, pending, show, enqueue } = useUploads(() => load())
const columns: SortKey[] = ['name', 'modTime', 'size']
const date = computed(
  () =>
    new Intl.DateTimeFormat(locale.value, {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }),
)
const top = ref<InstanceType<typeof TopBar>>()
const filePicker = ref<HTMLInputElement>(),
  folderPicker = ref<HTMLInputElement>(),
  area = ref<HTMLElement>(),
  uploadBtn = ref<HTMLButtonElement>()
const preview = ref<FileItem>()
const viewer = ref<InstanceType<typeof Preview>>()
function closePreview() {
  if (!viewer.value?.editing || viewer.value.cancel()) preview.value = undefined
}
const dialog = ref<'mkdir' | 'rename' | 'delete'>(),
  input = ref(''),
  busy = ref(false),
  issue = ref('')
const clipboard = ref<{ op: 'copy' | 'move'; from: string; files: string[] }>()
const toast = ref('')
let timer = 0
function notify(key: string) {
  clearTimeout(timer)
  toast.value = t(key)
  timer = window.setTimeout(() => (toast.value = ''), 3000)
}
watch([path, query, filter, view], () => area.value?.scrollTo(0, 0))
watch(path, () =>
  nextTick(() => {
    const crumbs = document.querySelector('.crumbs')
    if (crumbs) crumbs.scrollLeft = crumbs.scrollWidth
  }),
)
function pinLeavingEntry(element: Element) {
  const entry = element as HTMLElement
  const { offsetTop, offsetLeft, offsetWidth, offsetHeight } = entry
  Object.assign(entry.style, {
    top: offsetTop + 'px',
    left: offsetLeft + 'px',
    width: offsetWidth + 'px',
    height: offsetHeight + 'px',
  })
}
function open(item: FileItem) {
  if (item.isDir) void load([...parts.value, item.name])
  else preview.value = item
}
function click(e: MouseEvent, item: FileItem) {
  if (e.shiftKey || e.ctrlKey || e.metaKey) toggle(item.name, e)
  else open(item)
}
function pick(e: Event) {
  const target = e.target as HTMLInputElement
  if (target.files) enqueue(picked(target.files), path.value)
  target.value = ''
}
function prompt(op: 'mkdir' | 'rename' | 'delete') {
  issue.value = ''
  dialog.value = op
  input.value = op === 'rename' ? names.value[0] : ''
  nextTick(() => document.querySelector<HTMLInputElement>('dialog input')?.select())
}
async function perform(op: string, data: object) {
  if (busy.value) return
  busy.value = true
  issue.value = ''
  try {
    await request(op, data)
    clear()
    dialog.value = undefined
    if (op === 'copy' || op === 'move') clipboard.value = undefined
    notify('success')
    await load()
  } catch (e) {
    if (dialog.value) issue.value = message(e)
    else notify(message(e))
    await load()
  } finally {
    busy.value = false
  }
}
function submit() {
  const base = { path: path.value }
  if (dialog.value === 'delete') return perform('del', { ...base, files: names.value })
  if (!input.value.trim() || /[/\\]/.test(input.value) || ['.', '..'].includes(input.value)) {
    issue.value = 'invalid'
    return
  }
  if (dialog.value === 'mkdir') return perform('mkdir', { ...base, name: input.value })
  return perform('rename', { ...base, newName: input.value, oldName: names.value[0] })
}
function paste() {
  const data = clipboard.value
  if (data) void perform(data.op, { from: data.from, files: data.files, to: path.value })
}
const actions = computed(() => [
  { key: 'download', icon: Download },
  ...(can('copy') ? [{ key: 'copy', icon: Copy }] : []),
  ...(can('move') ? [{ key: 'move', icon: FolderInput }] : []),
  ...(can('delete') ? [{ key: 'delete', icon: Trash2 }] : []),
])
const uploadActions = [
  { key: 'fileUpload', icon: FileUp },
  { key: 'folderUpload', icon: FolderUp },
]
const context = ref<{ x: number; y: number; trigger?: HTMLElement; type: 'upload' | 'blank' | 'file' }>()
const menuActions = computed(() => {
  if (context.value?.type === 'upload') return uploadActions
  if (context.value?.type === 'blank')
    return [
      ...(clipboard.value ? [{ key: clipboard.value.op + 'Here', icon: FolderInput }] : []),
      { key: 'refresh', icon: RefreshCw },
      ...(can('mkdir') ? [{ key: 'mkdir', icon: FolderPlus }] : []),
      ...(can('upload') ? uploadActions : []),
    ]
  return [
    ...(names.value.length === 1
      ? [{ key: 'open', icon: FolderOpen }, ...(can('rename') ? [{ key: 'rename', icon: Pencil }] : [])]
      : []),
    ...actions.value,
  ]
})
function menu(e: MouseEvent, item?: FileItem) {
  if (item) focus(item.name)
  const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
  const atButton = e.type === 'click'
  const trigger = atButton ? (e.currentTarget as HTMLElement) : undefined
  if (trigger && context.value?.trigger === trigger) {
    context.value = undefined
    return
  }
  context.value = {
    trigger,
    x: atButton ? rect.right - 182 : e.clientX,
    y: atButton ? rect.bottom + 5 : e.clientY,
    type: item ? 'file' : 'blank',
  }
}
function toggleUpload(e: MouseEvent) {
  if (context.value?.type === 'upload') {
    context.value = undefined
    return
  }
  const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
  context.value = {
    trigger: uploadBtn.value,
    x: rect.right - 182,
    y: rect.bottom + 5,
    type: 'upload',
  }
}
function action(key: string) {
  context.value = undefined
  switch (key) {
    case 'open': {
      const item = files.value.find((x) => selected.value.has(x.name))
      if (item) open(item)
      break
    }
    case 'fileUpload':
      filePicker.value?.click()
      break
    case 'folderUpload':
      folderPicker.value?.click()
      break
    case 'refresh':
      void load()
      break
    case 'download':
      download(path.value, names.value)
      break
    case 'delete':
    case 'mkdir':
    case 'rename':
      prompt(key)
      break
    case 'copy':
    case 'move':
      clipboard.value = { op: key, from: path.value, files: names.value }
      clear()
      reset()
      break
    case 'copyHere':
    case 'moveHere':
      paste()
  }
}

const { pressed, moving, target, external, start, end, over, drop, dropPath } = useDrag(
  browser,
  enqueue,
  (data) => perform('move', data),
  notify,
)
function keyboard(e: KeyboardEvent) {
  if (dialog.value) return
  if (preview.value) {
    if (viewer.value?.editing) return
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.isComposing) return
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    const current = preview.value
    if (['audio', 'video'].includes(kind(current))) return
    const step = e.key === 'ArrowLeft' ? -1 : 1
    const index = files.value.findIndex((item) => item.name === current.name)
    if (index < 0) return
    e.preventDefault()
    for (let i = index + step; i >= 0 && i < files.value.length; i += step) {
      const item = files.value[i]
      if (['folder', 'audio', 'video'].includes(kind(item))) continue
      preview.value = item
      break
    }
    return
  }
  if (e.key === 'Escape') {
    if (context.value) context.value = undefined
    else if (top.value?.escape()) return
    else if (names.value.length) clear()
    else clipboard.value = undefined
  }
  if ((e.target as Element).closest('input:not([type=checkbox]),select')) return
  if (e.key === '/') {
    e.preventDefault()
    top.value?.focus()
  }
  if ((e.metaKey || e.ctrlKey) && e.key === 'a') {
    e.preventDefault()
    if (!all.value) toggleAll()
  }
  if (e.key === 'Delete' && can('delete') && names.value.length) prompt('delete')
}
onMounted(() => {
  void load()
  window.addEventListener('keydown', keyboard)
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', keyboard)

  clearTimeout(timer)
})
</script>

<template>
  <div
    class="workspace"
    @dragover.prevent="over($event)"
    @drop.prevent="drop($event)"
    @dragleave="!$event.relatedTarget && (external = false)"
    @dragend="end"
  >
    <main @contextmenu.self.prevent="menu($event)">
      <div class="page-scroll browser" ref="area" @mousedown="begin">
        <div class="page-header">
          <TopBar
            ref="top"
            v-model="query"
            :session="session"
            :running="pending.length > 0"
            @home="load([])"
            v-model:uploads="show"
            @logout="$emit('logout')"
          >
            <template #uploads>
              <section class="jobs">
                <div v-if="!jobs.length" class="state">
                  <CloudUpload />
                  {{ t('noUploads') }}
                </div>
                <div class="job" v-for="job in jobs" :key="job.id">
                  <span :title="job.name">{{ job.name }}</span>
                  <small :class="{ error: !job.cancel && job.status !== 'done' }">
                    <template v-if="job.status === 'upload'">
                      <template v-if="job.bytesPerSecond !== undefined">{{ size(job.bytesPerSecond) }}/s · </template>
                      {{ job.progress }}%
                    </template>
                    <template v-else>{{ t(job.status) }}</template>
                  </small>
                  <button class="icon" v-if="job.cancel" @click="job.cancel()" :aria-label="t('cancel')">
                    <X />
                  </button>
                  <Check v-else-if="job.status === 'done'" />
                  <div
                    v-if="job.status === 'upload'"
                    class="upload-progress"
                    role="progressbar"
                    :aria-label="job.name"
                    :aria-valuenow="job.progress"
                    :style="{ '--progress': job.progress + '%' }"
                  ></div>
                </div>
              </section>
              <footer v-if="jobs.length">
                <button class="btn" @click="jobs = pending.slice()">{{ t('clearDone') }}</button>
              </footer>
            </template>
          </TopBar>
          <section class="content" @contextmenu.prevent="menu($event)">
            <div class="title-row">
              <Choice
                class="title-choice"
                :label="t('categories')"
                :value="filter || 'all'"
                :options="
                  Object.fromEntries(
                    ['all', 'image', 'video', 'audio', 'document', 'archive', 'other'].map((k) => [k, t(k)]),
                  )
                "
                @choose="filter = $event === 'all' ? null : ($event as Category)"
              />
              <span class="count">{{ t('items', { n: files.length }) }}</span>
              <div class="spacer"></div>
              <button
                v-if="can('mkdir')"
                class="btn create"
                :title="t('mkdir')"
                :aria-label="t('mkdir')"
                @click="prompt('mkdir')"
              >
                <FolderPlus />
                <span>{{ t('mkdir') }}</span>
              </button>
              <button
                v-if="can('upload')"
                ref="uploadBtn"
                class="btn primary"
                :aria-expanded="context?.type === 'upload'"
                @click.stop="toggleUpload"
              >
                <CloudUpload />
                {{ t('upload') }}
                <ChevronDown />
              </button>
              <span v-if="session.readOnly" class="access">{{ t('readonly') }}</span>
            </div>
            <div class="tools">
              <div class="crumbs">
                <template v-for="(part, index) in [t('root'), ...parts]" :key="index">
                  <ChevronRight v-if="index" />
                  <button
                    :class="{ destination: target === join(parts.slice(0, index)) }"
                    :title="part"
                    @click="load(parts.slice(0, index))"
                    @dragover.prevent.stop="over($event, join(parts.slice(0, index)))"
                    @drop.prevent.stop="drop($event, join(parts.slice(0, index)))"
                  >
                    <House v-if="!index" />
                    <span>{{ part }}</span>
                  </button>
                </template>
              </div>
              <div class="spacer"></div>
              <button class="icon" :title="t('refresh')" :aria-label="t('refresh')" @click="load()">
                <RefreshCw :class="{ spin: loading }" />
              </button>
              <button
                class="icon"
                :title="t(hidden ? 'hide' : 'show')"
                :aria-label="t(hidden ? 'hide' : 'show')"
                :aria-pressed="hidden"
                @click="hidden = !hidden"
              >
                <Eye v-if="hidden" />
                <EyeOff v-else />
              </button>
              <div class="switch">
                <button
                  class="icon"
                  :aria-label="t('list')"
                  :title="t('list')"
                  :aria-pressed="view === 'list'"
                  @click="view = 'list'"
                >
                  <List />
                </button>
                <button
                  class="icon"
                  :aria-label="t('grid')"
                  :title="t('grid')"
                  :aria-pressed="view === 'grid'"
                  @click="view = 'grid'"
                >
                  <Grid2X2 />
                </button>
              </div>
            </div>


            <div :class="['columns', view]">
              <input
                type="checkbox"
                :aria-label="t('selectAll')"
                :checked="all"
                :indeterminate="!all && names.length > 0"
                :disabled="!files.length"
                @change="toggleAll"
              />
              <template v-if="view === 'list'">
                <button v-for="key in columns" :key="key" @click="order(key)" :class="{ sorted: sort === key }">
                  {{ t(key) }}
                  <component v-if="sort === key" :is="desc ? ArrowDown : ArrowUp" />
                </button>
              </template>
              <button v-else @click="toggleAll">{{ t('selectAll') }}</button>
            </div>
          </section>
        </div>
        <section class="file-body" @contextmenu.prevent="menu($event)">
          <div v-if="error" class="state">
            <HardDrive />
            {{ t(error) }}
            <button class="btn" @click="load()">{{ t('retry') }}</button>
          </div>
          <div v-else-if="!files.length" class="state">
            <img v-if="!loading" src="/drop.svg" alt="" draggable="false" />
            {{ t(loading ? 'loading' : query || filter ? 'noResults' : 'empty') }}
            <button v-if="query || filter" class="link" @click="reset">{{ t('clear') }}</button>
          </div>
          <TransitionGroup
            appear
            name="file"
            tag="div"
            :class="['entries', view]"
            :key="view + path"
            @before-leave="pinLeavingEntry"
          >
            <article
              v-for="item in error ? [] : files"
              :key="item.name + ':' + item.modTime"
              :data-name="item.name"
              :class="[
                'entry',
                {
                  chosen: selected.has(item.name),
                  destination: target && target === dropPath(item),
                  dragged: moving.includes(item.name),
                },
              ]"
              :draggable="can('move')"
              @mousedown.left="pressed = item.name"
              @dragstart="start($event, item)"
              @dragover.stop.prevent="over($event, dropPath(item))"
              @drop.stop.prevent="drop($event, dropPath(item))"
              @click="click($event, item)"
              @contextmenu.stop.prevent="menu($event, item)"
            >
              <input
                type="checkbox"
                :aria-label="item.name"
                :checked="selected.has(item.name)"
                @click.stop="toggle(item.name, $event)"
              />
              <Preview v-if="view === 'grid'" :item="item" :path="join([...parts, item.name])" small />
              <button class="filename" :title="item.name">
                <FileIcon v-if="view === 'list'" :type="kind(item)" />
                <span>{{ item.name }}</span>
              </button>
              <time>{{ date.format(item.modTime) }}</time>
              <span class="size">
                {{ item.isDir ? (view === 'grid' ? t('folder') : '—') : size(item.size) }}
              </span>
              <div class="row-actions">
                <button
                  class="icon quick"
                  :title="t('download')"
                  :aria-label="t('download')"
                  @click.stop="download(path, [item.name])"
                >
                  <Download />
                </button>
                <button
                  class="icon more"
                  :title="t('menu')"
                  :aria-label="t('menu')"
                  @click.stop="menu($event, item)"
                >
                  <Ellipsis />
                </button>
              </div>
            </article>
          </TransitionGroup>
        </section>
      </div>

      <Transition name="slide">
        <div class="selection" v-if="names.length">
          <button class="icon" :aria-label="t('cancel')" @click="clear"><X /></button>
          <strong>{{ t('selected', { n: names.length }) }}</strong>
          <i class="divider"></i>
          <button
            v-for="a in actions"
            :key="a.key"
            :class="{ danger: a.key === 'delete' && names.length > 1 }"
            :title="t(a.key)"
            :aria-label="t(a.key)"
            @click="action(a.key)"
          >
            <component :is="a.icon" />
            <span>{{ t(a.key) }}</span>
          </button>
        </div>
        <div class="selection" v-else-if="clipboard">
          <span>{{ t('selected', { n: clipboard.files.length }) }}</span>
          <span class="hint">{{ t('choose') }}</span>
          <button class="btn primary" :disabled="busy || path === clipboard.from" @click="paste">
            {{ t(clipboard.op + 'Here') }}
          </button>
          <button class="icon" :aria-label="t('cancel')" @click="clipboard = undefined"><X /></button>
        </div>
      </Transition>
      <Transition name="overlay">
        <ContextMenu
          v-if="context"
          :key="context.x + ',' + context.y + context.type"
          :trigger="context.trigger"
          :x="context.x"
          :y="context.y"
          :actions="menuActions"
          :count="context.type === 'file' ? names.length : 0"
          @close="context = undefined"
          @choose="action"
        />
      </Transition>
    </main>

    <input hidden type="file" multiple ref="filePicker" @change="pick" />
    <input hidden type="file" multiple webkitdirectory ref="folderPicker" @change="pick" />
    <div v-if="external" class="dropzone">
      <CloudUpload />
      {{ t('drop') }}
    </div>
    <div v-if="box" class="box" :style="box"></div>
    <Transition name="slide">
      <div v-if="toast" class="toast" role="status">{{ toast }}</div>
    </Transition>

    <Transition name="overlay">
      <Popup v-if="preview" :title="preview.name" wide @close="closePreview">
        <template #actions>
          <template v-if="viewer?.editing">
            <button class="icon" :disabled="viewer.saving || !viewer.dirty" :title="t('save')" :aria-label="t('save')" @click="viewer.save()">
              <Save />
            </button>
            <button class="icon" :disabled="viewer.saving" :title="t('cancel')" :aria-label="t('cancel')" @click="viewer.cancel()">
              <Undo2 />
            </button>
          </template>
          <button v-else-if="viewer?.editable && !session.readOnly" class="icon" :title="t('edit')" :aria-label="t('edit')" @click="viewer.edit()">
            <Pencil />
          </button>
          <button v-if="!viewer?.editing" class="icon" :aria-label="t('download')" @click="download(path, [preview.name])">
            <Download />
          </button>
        </template>
        <Preview ref="viewer" @saved="load()" :key="join([...parts, preview.name])" :item="preview" :path="join([...parts, preview.name])" />
      </Popup>
    </Transition>
    <Transition name="overlay">
      <Popup v-if="dialog" :title="t(dialog)" @close="!busy && (dialog = undefined)">
        <form @submit.prevent="submit">
          <p v-if="dialog === 'delete'">
            {{
              names.length === 1 ? t('deleteOne', { name: names[0] }) : t('deletePrompt', { n: names.length })
            }}
          </p>
          <input
            v-else
            class="field"
            required
            autofocus
            v-model="input"
            :placeholder="t('name')"
            :aria-label="t('name')"
          />
          <p v-if="issue" class="error">{{ t(issue) }}</p>
          <footer>
            <button type="button" class="btn" :disabled="busy" @click="dialog = undefined">
              {{ t('cancel') }}
            </button>
            <button :class="['btn', dialog === 'delete' ? 'destructive' : 'primary']" :disabled="busy">
              {{ t(dialog === 'delete' ? 'delete' : 'confirm') }}
            </button>
          </footer>
        </form>
      </Popup>
    </Transition>
  </div>
</template>
