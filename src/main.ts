import { createApp } from 'vue'
import App from './App.vue'
import { i18n } from './preferences'
import './styles/main.css'

createApp(App).use(i18n).mount('#app')
