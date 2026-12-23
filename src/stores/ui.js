import { defineStore } from 'pinia'

export const useUiStore = defineStore('ui', {
  state: () => ({
    sidebarOpen: typeof window !== 'undefined' ? window.innerWidth > 900 : true,
    toast: '',
    moreOpen: false,
    modal: null // null | 'editor' | 'ai' | 'gai' | 'cloud' | 'defect' | 'coater' | 'role' | 'plugin' | 'calc'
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
    }
  }
})
