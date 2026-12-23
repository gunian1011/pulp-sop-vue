import { defineStore } from 'pinia'

export const useUiStore = defineStore('ui', {
  state: () => ({
    sidebarOpen: typeof window !== 'undefined' ? window.innerWidth > 900 : true,
    toast: '',
    moreOpen: false,
    // 顶栏「+ 新增生产班次」信号：自增触发生产页打开空白班次表单
    prodNewTick: 0,
    modal: null // null | 'editor' | 'ai' | 'gai' | 'cloud' | 'defect' | 'coater' | 'role' | 'plugin' | 'calc'
      // | 'version' | 'wetChem' | 'transition' | 'paperMachine' | 'origImage' | 'data'
  }),
  actions: {
    toggleSidebar(force) {
      this.sidebarOpen = typeof force === 'boolean' ? force : !this.sidebarOpen
    },
    say(msg, ms = 2000) {
      this.toast = msg
      clearTimeout(this._t)
      this._t = setTimeout(() => (this.toast = ''), ms)
    },
    openModal(name) {
      this.modal = name
      this.moreOpen = false
    },
    closeModal() {
      this.modal = null
    },
    toggleMore() {
      this.moreOpen = !this.moreOpen
    },
    requestNewProduction() {
      this.moreOpen = false
      this.prodNewTick++
    }
  }
})
