<script setup>
import { onMounted, computed, ref, watch } from 'vue'
import { useDbStore } from './stores/db'
import { useSettingsStore } from './stores/settings'
import { useCloudStore } from './stores/cloud'
import { useUiStore } from './stores/ui'
import AppSidebar from './components/AppSidebar.vue'
import TopToolbar from './components/TopToolbar.vue'
import ViewTabs from './components/ViewTabs.vue'
import SheetEditor from './components/SheetEditor.vue'
import AiCenter from './components/AiCenter.vue'
import AiGaiDialog from './components/AiGaiDialog.vue'
import CloudSync from './components/CloudSync.vue'
import DefectPredict from './components/DefectPredict.vue'
import ChangeOver from './components/ChangeOver.vue'
import RoleAnalysis from './components/RoleAnalysis.vue'
import PluginManager from './components/PluginManager.vue'
import CalcPanel from './components/CalcPanel.vue'
import DataPort from './components/DataPort.vue'
import VersionLog from './components/VersionLog.vue'
import WetChemWiki from './components/WetChemWiki.vue'
import TransitionRule from './components/TransitionRule.vue'
import PaperMachineEditor from './components/PaperMachineEditor.vue'
import OriginalImage from './components/OriginalImage.vue'

const db = useDbStore()
const settings = useSettingsStore()
const cloud = useCloudStore()
const ui = useUiStore()
const isNarrow = ref(window.innerWidth < 900)
const onResize = () => {
  isNarrow.value = window.innerWidth < 900
}

onMounted(async () => {
  await db.init()
  document.documentElement.style.setProperty('--fs', settings.fontSize + 'px')
  window.addEventListener('resize', onResize)
  // 点击空白处关闭顶栏「更多」菜单
  window.addEventListener('click', () => {
    if (ui.moreOpen) ui.toggleMore()
  })
  // 自动同步：启动即拉取云端数据
  if (settings.cloud.auto && cloud.ready) cloud.pull(true)
})

// 自动同步：工艺单变更后延迟上传
watch(
  () => db.sheets,
  () => cloud.schedulePush(),
  { deep: true }
)

const modalComponent = computed(() => ({
  editor: SheetEditor,
  ai: AiCenter,
  gai: AiGaiDialog,
  cloud: CloudSync,
  defect: DefectPredict,
  coater: ChangeOver,
  role: RoleAnalysis,
  plugin: PluginManager,
  calc: CalcPanel,
  data: DataPort,
  version: VersionLog,
  wetChem: WetChemWiki,
  transition: TransitionRule,
  paperMachine: PaperMachineEditor,
  origImage: OriginalImage
}[ui.modal] || null))

const toastText = computed(() => ui.toast)
</script>

<template>
  <div class="sb-mask" :class="{ on: ui.sidebarOpen && isNarrow }" @click="ui.toggleSidebar(false)"></div>
  <div class="toast" :class="{ hidden: !toastText }">{{ toastText }}</div>

  <AppSidebar />
  <main class="ma">
    <TopToolbar />
    <ViewTabs />
    <router-view />
  </main>

  <component :is="modalComponent" v-if="modalComponent" @close="ui.closeModal()" />
</template>
