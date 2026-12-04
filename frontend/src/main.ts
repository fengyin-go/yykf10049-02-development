import { createApp } from 'vue'

import App from './App.vue'
import router from './router'
import { bootstrapScenario } from './api/revisit-service'
import './styles/global.css'

// 先补齐 Q8 素描对照场景的本地种子（含老存储的镜像行迁移），再挂载界面。
bootstrapScenario()

const app = createApp(App)
app.use(router)
app.mount('#app')
