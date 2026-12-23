<script setup>
import { reactive, computed, ref } from 'vue'
import BaseModal from './BaseModal.vue'
import { useSettingsStore } from '../stores/settings'
import { useUiStore } from '../stores/ui'
import { useCloudStore } from '../stores/cloud'

const settings = useSettingsStore()
const ui = useUiStore()
const cloud = useCloudStore()
const emit = defineEmits(['close'])

const form = reactive({ ...settings.cloud })
const isGist = computed(() => form.mode === 'gist')
const found = ref([])

async function doScan() {
  settings.saveCloud(form)
  try {
    found.value = await cloud.scan(form.token)
    if (!found.value.length) ui.say('账号下没有可用的台账 Gist', 3000)
  } catch (e) {
    ui.say('扫描失败：' + e.message, 4000)
  }
}

function pick(g) {
  form.gistId = g.id
  settings.saveCloud(form)
  ui.say('已选中云库，可点“拉取到本机”')
}

function fmtSize(n) {
  return n > 1024 ? (n / 1024).toFixed(0) + ' KB' : n + ' B'
}

function save() {
  settings.saveCloud(form)
  ui.say('云同步设置已保存')
  if (settings.cloud.auto && cloud.ready) cloud.push(true)
  emit('close')
}

async function doMkGist() {
  settings.saveCloud(form)
  try {
    const id = await cloud.mkGist()
    form.gistId = id
    ui.say('云端库已创建并上传')
  } catch (e) {
    ui.say('建库失败：' + e.message, 4000)
  }
}

async function doPull() {
  settings.saveCloud(form)
  try {
    await cloud.pull()
    ui.say('已从云端拉取到本机')
  } catch (e) {
    ui.say('拉取失败：' + e.message, 4000)
  }
}

async function doPush() {
  settings.saveCloud(form)
  try {
    await cloud.push()
    ui.say('已上传到云端')
  } catch (e) {
    ui.say('上传失败：' + e.message, 4000)
  }
}
</script>

<template>
  <BaseModal title="☁️ 云端同步（工艺单 + 插件 + 化工 + 纸病 + 对话）" width="580px" head-style="background:#0369a1" @close="$emit('close')">
    <div class="mb" :class="settings.cloudReady ? 'ok' : 'w'">
      {{ settings.cloudReady ? '已绑定云端' : '未配置' }}
      <span v-if="cloud.lastSync" style="font-weight:600;opacity:.85"> · 最后同步：{{ cloud.lastSync }}</span>
    </div>

    <div class="fg">
      <div class="fgr full">
        <label>云端模式</label>
        <select v-model="form.mode">
          <option value="gist">GitHub 私有 Gist（免费免服务器）</option>
          <option value="custom">自定义 REST JSON 接口</option>
        </select>
      </div>
    </div>

    <div v-if="isGist" class="fg" style="margin-top:8px">
      <div class="fgr full"><label>GitHub Token（只勾 gist）</label><input v-model="form.token" type="password" placeholder="ghp_..." /></div>
      <div class="fgr full"><label>Gist ID（首次留空，点下方一键新建）</label><input v-model="form.gistId" placeholder="留空即可" /></div>
      <div class="fgr full">
        <button class="btn" :disabled="cloud.busy || !form.token" style="align-self:flex-start" @click="doScan">🔍 扫描我账号下的台账云库</button>
      </div>
      <div v-if="found.length" class="fgr full">
        <label>选择已有云库（沿用旧版台账数据）</label>
        <div style="max-height:130px;overflow:auto;border:1px solid #e2e8f0;border-radius:6px">
          <div
            v-for="g in found" :key="g.id"
            style="display:flex;justify-content:space-between;gap:8px;padding:6px 8px;font-size:12px;border-bottom:1px solid #f1f5f9;cursor:pointer"
            :style="form.gistId === g.id ? 'background:#e0f2fe' : ''"
            @click="pick(g)"
          >
            <span style="font-family:monospace">{{ g.id.slice(0, 10) }}…</span>
            <span style="color:#64748b">{{ (g.updatedAt || '').replace('T', ' ').slice(0, 16) }}</span>
            <span style="color:#64748b">{{ fmtSize(g.size) }}</span>
            <span v-if="form.gistId === g.id" style="color:#0369a1;font-weight:600">已选</span>
          </div>
        </div>
      </div>
    </div>

    <div v-else class="fg" style="margin-top:8px">
      <div class="fgr full"><label>接口地址（GET 读 / PUT 写，需允许跨域）</label><input v-model="form.url" placeholder="https://example.com/api/sop.json" /></div>
      <div class="fgr full"><label>密钥（可选，以 Bearer 头发送）</label><input v-model="form.key" type="password" /></div>
    </div>

    <label style="display:flex;align-items:center;gap:6px;font-size:12.5px;margin-top:10px">
      <input v-model="form.auto" type="checkbox" /> 自动同步（打开即拉取，改动后自动上传）
    </label>

    <div style="display:flex;gap:7px;flex-wrap:wrap;margin-top:10px">
      <button v-if="isGist" class="btn a" :disabled="cloud.busy" @click="doMkGist">✨ 一键新建云端库</button>
      <button class="btn pm" :disabled="cloud.busy" @click="doPull">⬇️ 拉取到本机</button>
      <button class="btn pr" :disabled="cloud.busy" @click="doPush">⬆️ 上传到云端</button>
    </div>

    <div v-if="cloud.stage" class="sub" style="margin-top:8px;color:#0369a1">{{ cloud.stage }}</div>

    <div v-if="cloud.logs.length" style="max-height:132px;overflow:auto;background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;padding:8px;margin-top:10px;font-size:11.5px;line-height:1.7;color:#334155">
      <div v-for="(l, i) in cloud.logs" :key="i">{{ l }}</div>
    </div>

    <p class="sub" style="margin-top:8px">同步内容：工艺单（IndexedDB）+ 插件 + 湿化学品 + 纸病 + 对话会话。Gist 模式下云端为私有库，仅本 Token 可读写。</p>

    <template #footer>
      <button class="btn" @click="$emit('close')">关闭</button>
      <button class="btn p" @click="save">保存设置</button>
    </template>
  </BaseModal>
</template>
