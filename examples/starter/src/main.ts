import { createMastok } from 'mastok'
import { createApp } from 'vue'
import App from './App.vue'
import './theme.css'

createApp(App).use(createMastok({ locale: 'en' })).mount('#app')
