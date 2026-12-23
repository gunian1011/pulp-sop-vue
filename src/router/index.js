import { createRouter, createWebHashHistory } from 'vue-router'
import ProcessView from '../views/ProcessView.vue'
import ProductionView from '../views/ProductionView.vue'
import AnalysisView from '../views/AnalysisView.vue'
import ChatView from '../views/ChatView.vue'

// hash 路由：保证 dist 与单文件 HTML 在 file:// 直接双击打开时也能正常运行
const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', redirect: '/process' },
    { path: '/process', name: 'process', component: ProcessView, meta: { label: '标准工艺单', icon: '📋' } },
    { path: '/production', name: 'production', component: ProductionView, meta: { label: '实际生产', icon: '🏭' } },
    { path: '/analysis', name: 'analysis', component: AnalysisView, meta: { label: '预测分析', icon: '🔍' } },
    { path: '/chat', name: 'chat', component: ChatView, meta: { label: 'AI顾问', icon: '💬' } },
    { path: '/:pathMatch(.*)*', redirect: '/process' }
  ]
})

export default router
