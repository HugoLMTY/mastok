import { createApp } from 'vue'
import { createMastok } from 'mastok'
import '@fontsource-variable/sora'
import '@fontsource-variable/ibm-plex-sans'
import '@fontsource/ibm-plex-mono/400.css'
import '@fontsource/ibm-plex-mono/500.css'
import '@pg/css/_anubis.scss'
import './css/brand.scss'
import './css/ground.scss'
import './css/site.scss'
import App from './shell/App.vue'
import { locale } from './shell/prefs'

createApp(App).use(createMastok({ locale })).mount('#app')
