<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { ArrowRight, LoaderCircle, Eye, EyeOff } from '@lucide/vue'
import { request, account, type Session, ApiError } from './api'
import Preferences from './components/Preferences.vue'
import Home from './views/Home.vue'
const { t } = useI18n()
const user = ref(''),
  password = ref(''),
  error = ref(''),
  busy = ref(false),
  reveal = ref(false)
async function check() {
  error.value = ''
  try {
    account.value = await request<Session>('auth')
  } catch {
    error.value = 'failed'
  }
}
async function signIn() {
  busy.value = true
  try {
    account.value = await request<Session>('login', { username: user.value, password: password.value })
    password.value = ''
    reveal.value = false
    error.value = ''
    history.replaceState(null, '', '/')
  } catch (err) {
    error.value = err instanceof ApiError && err.status === 401 ? 'wrong' : 'failed'
  } finally {
    busy.value = false
  }
}
function expired() {
  account.value = undefined
  void check()
}
async function logout() {
  try {
    await request('logout', {})
    expired()
  } catch {
    account.value = undefined
    error.value = 'failed'
  }
}
onMounted(() => {
  localStorage.removeItem('token')
  window.addEventListener('session-expired', expired)
  void check()
})
onBeforeUnmount(() => window.removeEventListener('session-expired', expired))
</script>
<template>
  <svg width="0" height="0" style="position: absolute" aria-hidden="true">
    <defs>
      <linearGradient id="folder-face" x2="0" y2="1">
        <stop stop-color="#ffda75" />
        <stop offset="1" stop-color="#ffb638" />
      </linearGradient>
    </defs>
  </svg>
  <div v-if="!account" class="center">
    <template v-if="error">
      {{ t(error) }}
      <button class="btn" @click="check">{{ t('retry') }}</button>
    </template>
    <LoaderCircle v-else class="spin" />
  </div>
  <div v-else-if="account.useAuth && !account.username" class="login">
    <div class="login-prefs">
      <Preferences compact />
    </div>
    <form @submit.prevent="signIn">
      <img src="/sharer.svg" alt="" width="56" draggable="false" />
      <h1>{{ t('welcome') }}</h1>
      <label>
        {{ t('username') }}
        <input v-model="user" required autofocus autocomplete="username" class="field" />
      </label>
      <label>
        {{ t('password') }}
        <span class="secret">
          <input
            v-model="password"
            required
            :type="reveal ? 'text' : 'password'"
            autocomplete="current-password"
            class="field"
          />
          <button type="button" class="icon" :aria-label="t('password')" @click="reveal = !reveal">
            <EyeOff v-if="reveal" />
            <Eye v-else />
          </button>
        </span>
      </label>
      <p class="error" v-if="error" role="alert">{{ t(error) }}</p>
      <button class="btn primary" :disabled="busy">
        {{ t('login') }}
        <ArrowRight />
      </button>
    </form>
  </div>
  <Home v-else :session="account" @logout="logout" />
</template>
