// 跨品种排产红线：与原版 app.js 的 TR 常量逐条一致（7 条，字段 f/t/w/r）
export const TRANSITION_RULES = [
  {
    f: '重包白卡(PAE 5kg/t)',
    t: '康美/利乐液包',
    w: '提前2天停湿强',
    r: '控制氯丙醇：湿强提前2天停，提前1天改抗水剂，严禁含湿强剂损纸！'
  },
  { f: '康美包', t: '白芯烟包', w: '放空冲塔', r: '放空冲洗损纸塔与白水盘，严禁混入康美 PAE/AKD/OBA！' },
  {
    f: '康美包',
    t: '咖啡杯',
    w: '提前3-4h调胶',
    r: '续用 215 上胶剂(康美 AKD)不切天成！提前3h加一半AKD、4h加松香。'
  },
  { f: '康美包', t: 'FSC利乐液包', w: '隔绝损纸', r: 'FSC 利乐只用利乐回流或当天损纸，严禁混康美损纸。' },
  { f: '本色纸杯', t: '白卡/白杯', w: '冲底隔浆', r: '本色浆塔彻底冲底隔浆，提前与抄纸核对过渡时间。' },
  {
    f: '低耐折(颜店)',
    t: '高耐折/来料',
    w: '芯1h/面底0.5h',
    r: '芯提前1h、面底提前半h加化针；来料及220g万国联邦禁用颜店！'
  },
  {
    f: '常规',
    t: '紫丹/吉宏/庞度/普乐',
    w: '切单关停',
    r: '严禁加芯层干强剂；紫丹不淋膜减松香胶至 100/300/100。'
  }
]

// 与原版 index.html 的 trF / trT 下拉选项一致（value 为空表示“全部”）
export const TR_FROM_OPTIONS = ['重包', '康美', '低耐折', '本色', '常规']
export const TR_TO_OPTIONS = ['液包', '烟包', '咖啡', '高耐折', '白卡', '紫丹']

// 原版 rTr()：上一品种 / 下一品种均为“包含匹配”，任一为空即不参与过滤
export function filterTransitionRules(from, to, rules = TRANSITION_RULES) {
  return rules.filter((x) => (!from || x.f.includes(from)) && (!to || x.t.includes(to)))
}
