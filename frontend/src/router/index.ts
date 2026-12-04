import { createRouter, createWebHistory } from 'vue-router'

import Overview from '@/views/Overview.vue'
import WorkbenchView from '@/views/WorkbenchView.vue'
import SketchCompareView from '@/views/SketchCompareView.vue'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'overview', component: Overview },
    { path: '/sketch-compare', name: 'sketch-compare', component: SketchCompareView },
    // 地质素描模块下的对照视图别名，便于从 /geo_desc/compare 直达。
    { path: '/geo_desc/compare', name: 'geo-sketch-compare', component: SketchCompareView },
    { path: '/:moduleKey', name: 'module', component: WorkbenchView, props: true },
  ],
})

export default router
