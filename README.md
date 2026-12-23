---
AIGC:
    Label: "1"
    ContentProducer: 001191440300708461136T1XGW3
    ProduceID: 2a443055bea937807057272501dcbb7b_2c90e4d1fe4011f1912e5254009b0b6d
    ReservedCode1: PCouaL2C3Uw14nVdgXCkLaBuuJjr2clW4A8WdPyK3dSyCoMXdV1iJdT9mfeLQAfR6DbljE2WYCSAcxoQw3SokXGl6gHJqC7LTXihW/AwJZYnUmwbwmGROUfCu/vVojngXjB/jFB9b9heV+9avq9Lv7asz8naTqsGohIwWKb88I/iuiLRwb2P9DDV4ys=
    ContentPropagator: 001191440300708461136T1XGW3
    PropagateID: 2a443055bea937807057272501dcbb7b_2c90e4d1fe4011f1912e5254009b0b6d
    ReservedCode2: PCouaL2C3Uw14nVdgXCkLaBuuJjr2clW4A8WdPyK3dSyCoMXdV1iJdT9mfeLQAfR6DbljE2WYCSAcxoQw3SokXGl6gHJqC7LTXihW/AwJZYnUmwbwmGROUfCu/vVojngXjB/jFB9b9heV+9avq9Lv7asz8naTqsGohIwWKb88I/iuiLRwb2P9DDV4ys=
---

# 造纸工艺智能云台账 · Vue3 版

原项目 [gunian1011/pulp-sop](https://github.com/gunian1011/pulp-sop)（原生 HTML/CSS/JS 单页应用，约 1270 行）的 Vue3 重构骨架。

## 技术栈

| 项 | 选型 |
| --- | --- |
| 框架 | Vue 3.5（`<script setup>`） |
| 状态 | Pinia 2（`db` / `settings` / `ui` 三个 store） |
| 路由 | Vue Router 4（hash 模式，兼容 `file://` 与 GitHub Pages） |
| 构建 | Vite 6 |
| 样式 | 沿用原 `style.css`（转为 `src/styles/main.css`） |
| 存储 | 原有 IndexedDB 封装为 `services/idb.js`，localStorage 配置收口到 settings store |

## 目录结构

```
src/
├── App.vue                 # 布局 + 弹窗分发
├── main.js
├── router/index.js         # /process /production /analysis /chat
├── stores/
│   ├── db.js               # 工艺单库、筛选、CRUD、外部数据导入（无内置业务数据）
│   ├── settings.js         # 字体、AI 配置、云同步配置
│   └── ui.js               # 侧栏、Toast、弹窗、更多菜单
├── services/idb.js         # IndexedDB 封装
├── services/exchange.js    # 数据交换（JSON/CSV 导入导出，仅逻辑不含数据）
├── utils/format.js         # pad2/todayStr/normDate/cleanList/deepAudit 等纯函数
├── views/                  # 四个主视图
├── components/             # 侧栏、工具栏、标签页、8 个弹窗
└── styles/                 # main.css（原样式）+ app.css（Vue 补丁）
```

## 快速开始

```bash
npm install
npm run dev        # 开发服务器
npm run build      # 产物输出 dist/
npm run build:single  # 单文件 HTML（dist-single/index.html，可双击直接打开）
```

## 数据与框架分离（重要）

本仓库是**纯框架**：源码、构建产物、`docs/index.html` 中均不含任何工艺单、示例数据或模板业务数据。

| 项 | 位置 |
| --- | --- |
| 框架代码 | 本仓库（不含任何业务数据） |
| 运行时数据 | 浏览器 IndexedDB（`pulp_sop_vue` / `sheets`），首次打开为空 |
| 权威数据源 | 你的独立存储：GitHub 私有 Gist 或自定义 REST JSON 接口，打开即拉取 |

数据进入本机的三条通道：

1. **云端拉取**：`☁️ 云同步` 填 Token + Gist ID（或自定义接口），一键 `⬇️ 拉取到本机`；勾选「自动同步」后每次打开自动拉取。
2. **文件导入**：`📥 导入` → 选择 JSON（工艺单数组 / `{ sheets: [...] }` / 单份对象均可）→ 合并导入或覆盖导入。
3. **手动新建**：`✏️ 手动新建工艺单`。

数据导出（`📥 导入` 面板内）：全库 JSON（与原单文件版结构一致，可直接回灌旧版）、当前单 JSON、工艺单清单 CSV、生产记录明细 CSV（UTF-8 BOM，Excel 双击不乱码）。

保护规则：本机库为空时**不会**自动上传云端，避免清空本机后误清云端；清空库只影响本机，云端数据需重新拉取即可恢复。

## 已迁移能力

- 侧栏目录：搜索、分类筛选、快速筛选（全部 / 含生产 / 重点）、选中态
- 工艺单详情：原料磨浆、配比、注意事项、转产红线、抄纸标准
- 关键项缺失审计（`deepAudit`）
- 实际生产记录列表 + 新增班次（表单校验、写回 IndexedDB）
- 预测分析：标准值 vs 实际均值、完整性提示、分析结论沉淀
- **AI 识图全链路（第二阶段已完成）**
  - `callGai`（`src/services/ai.js`）：Gemini 原生 `generateContent`（inlineData）+ OpenAI 官方 + 任意 OpenAI 兼容中转，120s 超时、429 免费额度提示、thinking 段过滤
  - 提示词逐字迁移（`src/services/prompts.js`）：工艺单识别、生产记录识别、班次补漏二次复核三段提示词，仅参数化日期与补充文字
  - 解析入库（`src/services/aiParse.js`）：markdown 清洗、无年份强制当年、班次归一、`sheetFromAi` / `prodRecordFromAi` / `smartMatchSheet` / `chkMatch` / `applyAiCraft`
  - 全链路调度（`src/stores/ai.js`）：多图读取进度、工艺单入库、生产记录按班次入库 + 不足 3 班二次复核、自动匹配或指定工艺单、逐条日志与错误回执
  - 识图面板（`src/components/AiGaiDialog.vue`）：模式切换、点击/拖拽多图、预览删除、补充文字信息、进度条、日志、入库回执、跳转结果工艺单
  - 入口：顶部「🤖 AI识图」/ 侧栏「AI 识图入库」/ 更多菜单 / AI 配置弹窗
- **云同步全链路（第三阶段已完成）**
  - 底层接口（`src/services/cloudApi.js`）：GitHub Gist `create / push / pull / list` 与自定义 REST JSON `GET / PUT`，401/403/404/422 统一中文错误，Gist 内容 `truncated` 时自动走 `raw_url` 取全文
  - 同步调度（`src/stores/cloud.js`）：`mkBundle`（工艺单 + 插件 + 湿化学品 + 纸病 + 对话，`__bundle:2`）、`mkGist` 一键建库、`push` / `pull`、`scan` 扫描账号下已有云库、`schedulePush` 变更后 1.2s 防抖上传、拉取后 3s 内不回传
  - 旧数据兼容（`src/utils/normalize.js`）：单文件版 V1.x/V14 字段 `category/subtitle/specs/certTag/lines.name·furnish·csf·highlight/ratios.actual/notices/transitionAlerts/paperMachine` 双向映射，原字段保留以便回传
  - 配置弹窗（`src/components/CloudSync.vue`）：模式切换、Token / Gist ID、扫描并选择已有云库、自动同步开关、一键新建、拉取、上传、状态与日志
  - 自动同步：打开即拉取（`auto` + 已绑定时），工艺单变更自动上传；本机空库时跳过上传
  - 与单文件版共用同一 Gist，数据包向后兼容（原有字段全部保留）
- AI 顾问：会话 UI、模型配置读取、占位回复
- 湿部/纸病/改纸/岗位/插件/计算器：可用入口与本地可用逻辑
  - 纸病预测：本地经验库 + 关键词检索
  - 改纸分析：双工艺单结构化差异表
  - 岗位分析：本地快生成，可写回工艺单
  - 计算器：松厚度/紧度、助剂流量、边渗速查
  - 插件：JSON 安装到本机并展示列表

## 待迁移（第三阶段）

- 导入导出增强：Excel（.xlsx）多工作表往返（当前为 JSON + CSV）
- 插件运行时：`runAllPlgs()` 执行沙箱
- 打印模板、原图对照、排产禁忌、湿部化工百科的完整交互
- AI 顾问真实多轮：`sendChat / adoptChat` 接入 `callGai`

## 迁移策略说明

原项目为全局函数 + 直接 DOM 写入（`$()` 173 处、`innerHTML` 33 处、字符串 `onclick` 50 处、`localStorage` 47 处），
Vue3 版采取「先收口数据层与布局，再逐步组件化交互」的重构路线，而非机械包装：
样式表原样复用，`localStorage` 键名与原项目对齐，便于后续把旧数据直接搬入新库。
*（内容由AI生成，仅供参考）*
