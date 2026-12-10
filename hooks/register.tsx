import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, RenderChildren } from 'claude-code'

import type {
  AppInfo,
  DiskInfo,
  GitInfo,
  GpuInfo,
  NetInfo,
  Pc,
  Prefs,
  TurnInfo,
} from '../types'

// ---------------------------------------------------------------- tables

const ROWS = ['head', 'context', 'limits', 'work', 'last', 'today', 'pc'] as const

const ROW_NOTES: Record<string, string> = {
  head: 'folder, git, session time, prompts, cost',
  context: 'context window',
  limits: '5-hour and weekly limits',
  work: 'what Claude is doing now',
  last: 'last turn: length, model, cost, cache, idle',
  today: "today's turns, tokens and cost",
  pc: 'live PC gauges (set below)',
}

// [key, section, label, on by default]
const FEATURES = [
  ['hdr_folder', 'Header', 'Folder name', true],
  ['hdr_git', 'Header', 'Git branch name', true],
  ['btn_details', 'Header', 'Details button', true],
  ['btn_compact', 'Buttons', 'Compact / Expand button', true],
  ['btn_move', 'Buttons', 'Move down / Move up button', true],
  ['btn_undo', 'Buttons', 'Undo and Redo buttons', true],
  ['work_tool', 'Work', 'Working: name of the tool in use', true],
  ['work_count', 'Work', 'Working: how many tools used this turn', true],
  ['hdr_changed', 'Header', 'Git: files changed', true],
  ['hdr_unpublished', 'Header', 'Git: commits not on GitHub yet', true],
  ['hdr_cost', 'Header', 'Session cost (estimate)', false],
  ['cpu_load', 'CPU', 'Load bar', true],
  ['cpu_clock', 'CPU', 'Clock speed', false],
  ['cpu_cores', 'CPU', 'Every core as a small graph', false],
  ['cpu_spark', 'CPU', 'Load history graph', false],
  ['ram_bar', 'Memory', 'RAM as a gauge', true],
  ['ram_text', 'Memory', 'RAM used / total', true],
  ['gpu_load', 'GPU', 'Load bar', true],
  ['gpu_temp', 'GPU', 'Temperature', true],
  ['gpu_mem', 'GPU', 'Memory', false],
  ['gpu_power', 'GPU', 'Power (watts)', false],
  ['gpu_clock', 'GPU', 'Clock speed', false],
  ['gpu_spark', 'GPU', 'Load history graph', false],
  ['gpu_windows', 'GPU', 'Windows GPU load (any brand)', false],
  ['disk_space', 'Disks', 'Free space', false],
  ['disk_busy', 'Disks', 'Activity %', false],
  ['disk_speed', 'Disks', 'Read and write speed', false],
  ['net_speed', 'Network', 'Speed, all adapters', false],
  ['net_adapters', 'Network', 'Each adapter on its own', false],
  ['net_today', 'Network', 'Data used today', false],
  ['net_history', 'Network', 'Data used this week and month', false],
  ['battery', 'Battery', 'Charge and plug', false],
  ['session_time', 'Header', 'Session time', false],
  ['prompts_count', 'Header', 'Prompts sent', false],
  ['hdr_lines', 'Header', 'Git: changed lines (+added -removed)', false],
  ['ctx_tokens', 'Usage', 'Context: token count', true],
  ['ctx_break', 'Usage', 'Context breakdown: Messages, MCP tools, System prompt, Skills (Card look)', false],
  ['reset_times', 'Usage', 'Limits: reset times', true],
  ['last_len', 'Last turn', 'Last turn: length', true],
  ['last_model', 'Last turn', 'Last turn: model', true],
  ['last_cost', 'Last turn', 'Last turn: cost (est.)', true],
  ['last_cache', 'Last turn', 'Last turn: cache', true],
  ['last_idle', 'Last turn', 'Last turn: idle time', true],
  ['agents', 'Agents', 'Agents: show running agents', true],
  ['ag_type', 'Agents', 'Agent: type', true],
  ['ag_time', 'Agents', 'Agent: running time', true],
  ['ag_tokens', 'Agents', 'Agent: tokens', true],
  ['ag_model', 'Agents', 'Agent: model', true],
  ['ag_cost', 'Agents', 'Agent: cost (est.)', false],
  ['ag_progress', 'Agents', 'Agent: latest progress', false],
  ['ag_graph', 'Agents', 'Agent: token graph', false],
  ['ag_parent', 'Agents', 'Agent: started by', false],
  ['ag_finished', 'Agents', 'Agents: keep finished ones for 30s', false],
  ['work_failed', 'Work', 'Failed tools this turn', false],
  ['work_toptools', 'Work', 'Most-used tools', false],
  ['work_recent', 'Work', 'Recent turns', false],
  ['ctx_warn', 'Alerts', 'Context warning on the strip', true],
  ['alert_five', 'Alerts', 'Alert: 5-hour limit', true],
  ['alert_week', 'Alerts', 'Alert: weekly limit', true],
  ['alert_agent', 'Alerts', 'Alert: an agent finished', false],
  ['alert_cache', 'Alerts', 'Alert: cache hit drops', false],
  ['alert_budget', 'Alerts', 'Alert: session budget (est.)', false],
  ['notify_turn', 'Notify', 'Pop-up when Claude finishes', false],
  ['notify_agent', 'Notify', 'Pop-up when an agent finishes', false],
  ['notify_limit', 'Notify', 'Pop-up near a limit', false],
  ['sound_turn', 'Sounds', 'Sound when Claude finishes', false],
  ['sound_agent', 'Sounds', 'Sound when an agent finishes', false],
  ['sound_limit', 'Sounds', 'Sound near a limit', false],
  ['speak_turn', 'Sounds', 'Speak when Claude finishes', false],
  ['speak_agent', 'Sounds', 'Speak when an agent finishes', false],
  ['speak_limit', 'Sounds', 'Speak near a limit', false],
  ['btn_copy', 'Buttons', 'Copy folder path', false],
  ['btn_stop', 'Buttons', 'Stop the current turn', false],
  ['btn_prompts', 'Buttons', 'Saved prompt buttons', false],
  ['compact_context', 'Compact', 'Compact: context', true],
  ['compact_five', 'Compact', 'Compact: 5-hour limit', true],
  ['compact_week', 'Compact', 'Compact: weekly limit', true],
  ['compact_work', 'Compact', 'Compact: current work', true],
  ['compact_agents', 'Compact', 'Compact: agents', true],
  ['compact_cost', 'Compact', 'Compact: session cost', false],
  ['compact_git', 'Compact', 'Compact: git branch', false],
  ['compact_pc', 'Compact', 'Compact: CPU and GPU', true],
  ['npu_load', 'GPU', 'NPU use', false],
  ['wifi', 'Network', 'Wi-Fi name and signal', false],
  ['clock', 'Header', 'Clock', false],
  ['top_disk', 'Apps', 'Top apps by I/O (disk and network)', false],
  ['top_gpu', 'Apps', 'Top apps by GPU use', false],
  ['top_hover', 'Apps', 'Top apps: hover chip (click on terminal)', true],
  ['top_cpu', 'Apps', 'Top apps by CPU', false],
  ['top_memory', 'Apps', 'Top apps by memory', false],
  ['forecast', 'Usage', 'Limit forecast: when a limit will fill', true],
  ['cache', 'Usage', 'Prompt cache timer', false],
  ['peaks', 'Alerts', 'Highest GPU temperature and CPU load so far', false],
  ['temp_alert', 'Alerts', 'Hot pop-up', true],
  ['temp_beep', 'Alerts', 'Beeps as it gets hotter', true],
  ['temp_log', 'Alerts', 'Save a sensor log (CSV)', false],
] as const

const FEATURE_KEYS: string[] = FEATURES.map(one => one[0])

const NEEDS_ADMIN =
  'CPU temperature, per-core temperature, disk temperature, VID, package power and per-app data use need a driver and Administrator rights, so this mod does not show them.'

// Backgrounds for the strip. "system" leaves the app's own colors alone; the others
// paint a box with text colors that read well on it, whatever the app's theme is.
const SURFACES: Record<string, { label: string; bg: string; fg: string; dim: string; border: string; btn: string }> = {
  light: { label: 'Light', bg: '#f3f4f6', fg: '#111827', dim: '#6b7280', border: '#d1d5db', btn: '#e5e7eb' },
  paper: { label: 'Paper', bg: '#faf5e9', fg: '#3b2f1e', dim: '#8a7a5c', border: '#e0d4b8', btn: '#efe6cf' },
  dark: { label: 'Dark', bg: '#1b1c1f', fg: '#e5e7eb', dim: '#9ca3af', border: '#3a3d44', btn: '#2e3036' },
  midnight: { label: 'Midnight', bg: '#0f172a', fg: '#e2e8f0', dim: '#94a3b8', border: '#1e3a8a', btn: '#1e293b' },
  forest: { label: 'Forest', bg: '#0f1f17', fg: '#dcfce7', dim: '#86b79a', border: '#166534', btn: '#183326' },
  sunset: { label: 'Sunset', bg: '#2a1a14', fg: '#fde68a', dim: '#d6a77a', border: '#9a3412', btn: '#3d2519' },
  plum: { label: 'Plum', bg: '#2a1020', fg: '#fce7f3', dim: '#d9a3c0', border: '#9d174d', btn: '#3d1a30' },
}
const SURFACE_ORDER = ['system', ...Object.keys(SURFACES)]

type SurfaceColors = { bg: string; fg: string; dim: string; border: string; btn: string }

// Gives every piece of text without a color of its own the surface's text color
// (and its dim one for dim text), so nothing is dark on dark or light on light.
const restyle = (node: unknown, scheme: SurfaceColors, bold: boolean, boxed: boolean): unknown => {
  if (Array.isArray(node)) return node.map(one => restyle(one, scheme, bold, boxed))
  if (node === null || typeof node !== 'object') return node
  const el = node as { type?: string; props?: Record<string, string | number | boolean>; children?: unknown[] }
  if (el.type === 'Svg' || el.type === 'Image') return node
  if (el.type === 'Button') {
    const label = el.props?.label
    if (typeof label !== 'string' || (el.children?.length ?? 0) > 0) return node
    return {
      ...el,
      props: { ...el.props, plain: true },
      children: [
        {
          type: 'Box',
          props: { paddingX: 1, backgroundColor: scheme.btn, ...(boxed ? { borderStyle: 'round', borderColor: scheme.border } : {}) },
          children: [{ type: 'Text', props: { color: scheme.fg, ...(bold ? { weight: 'bold' } : {}), ...(label.trim() === '⚙' ? { size: 'body' } : {}) }, children: [label] }],
        },
      ],
    }
  }
  const next: { type?: string; props?: Record<string, string | number | boolean>; children?: unknown[] } = { ...el }
  if (el.type === 'Text') {
    const props = { ...(el.props ?? {}) }
    if (props.color === undefined) {
      props.color = props.dimColor === true ? scheme.dim : scheme.fg
      delete props.dimColor
    }
    next.props = props
  }
  if (Array.isArray(el.children)) next.children = el.children.map(one => restyle(one, scheme, bold, boxed))
  return next
}

// Alerts: for each item (CPU, GPU, GPU temperature, GPU memory, RAM, disk) a list of steps,
// "when it reaches this value, beep this many times". Each item can also be switched off,
// and its pop-up and its beeps can be switched off one by one.
const ALERT_METRICS: Array<{ id: string; label: string; unit: string }> = [
  { id: 'gpu_temp', label: 'GPU TEMP', unit: '°C' },
  { id: 'cpu', label: 'CPU', unit: '%' },
  { id: 'gpu', label: 'GPU', unit: '%' },
  { id: 'gpu_mem', label: 'GPU MEM', unit: '%' },
  { id: 'ram', label: 'RAM', unit: '%' },
  { id: 'disk', label: 'DISK', unit: '%' },
]
type AlertStep = { at: number; beeps: number }
type AlertRule = { on: boolean; popup: boolean; beep: boolean; steps: AlertStep[] }
const MAX_ALERT_STEPS = 12
const MAX_BEEPS = 5

// The old "first beep at / beep every" pair as steps: one beep first, then two at each further step.
function legacySteps(from: number, step: number): AlertStep[] {
  const out: AlertStep[] = []
  for (let i = 0; i < MAX_ALERT_STEPS; i += 1) {
    const at = from + i * step
    if (at > 120) break
    out.push({ at, beeps: i === 0 ? 1 : 2 })
  }
  return out
}

function cleanSteps(value: unknown): AlertStep[] {
  const seen = new Set<number>()
  const out: AlertStep[] = []
  for (const one of Array.isArray(value) ? value : []) {
    const item = one !== null && typeof one === 'object' ? (one as Record<string, unknown>) : {}
    const at = typeof item.at === 'number' && Number.isFinite(item.at) ? Math.round(item.at) : NaN
    const beeps = typeof item.beeps === 'number' && Number.isFinite(item.beeps) ? Math.round(item.beeps) : NaN
    if (!(at >= 1 && at <= 120) || !(beeps >= 0 && beeps <= MAX_BEEPS) || seen.has(at)) continue
    seen.add(at)
    out.push({ at, beeps })
  }
  return out.sort((a, b) => a.at - b.at).slice(0, MAX_ALERT_STEPS)
}

function defaultAlerts(from = 50, step = 5): Record<string, AlertRule> {
  const rules: Record<string, AlertRule> = {}
  for (const metric of ALERT_METRICS) {
    rules[metric.id] = {
      on: metric.id === 'gpu_temp',
      popup: true,
      beep: true,
      steps: metric.id === 'gpu_temp' ? legacySteps(from, step) : [{ at: 70, beeps: 1 }, { at: 85, beeps: 2 }, { at: 95, beeps: 3 }],
    }
  }
  return rules
}

function cleanAlerts(value: unknown, from: number, step: number): Record<string, AlertRule> {
  const given = value !== null && typeof value === 'object' ? (value as Record<string, unknown>) : {}
  const rules = defaultAlerts(from, step)
  for (const metric of ALERT_METRICS) {
    const one = given[metric.id] !== null && typeof given[metric.id] === 'object' ? (given[metric.id] as Record<string, unknown>) : undefined
    if (one === undefined) continue
    const steps = cleanSteps(one.steps)
    const base = rules[metric.id]!
    rules[metric.id] = {
      on: typeof one.on === 'boolean' ? one.on : base.on,
      popup: one.popup !== false,
      beep: one.beep !== false,
      steps: steps.length > 0 ? steps : base.steps,
    }
  }
  return rules
}

// The settings gear, drawn as a vector so it is sharp at any size: a thin rounded outline with
// eight teeth and a ring in the middle, dark on a light badge (it reads on every background).
function gearSvg(px: number): string {
  const point = (deg: number, radius: number) => {
    const angle = ((deg - 90) * Math.PI) / 180
    return `${(12 + radius * Math.cos(angle)).toFixed(2)} ${(12 + radius * Math.sin(angle)).toFixed(2)}`
  }
  let path = ''
  for (let tooth = 0; tooth < 8; tooth += 1) {
    const mid = tooth * 45
    const corners: Array<[number, number]> = [[mid - 14, 7.4], [mid - 9, 10], [mid + 9, 10], [mid + 14, 7.4]]
    corners.forEach(([deg, radius], index) => {
      path += `${tooth === 0 && index === 0 ? 'M' : 'L'}${point(deg, radius)}`
    })
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 24 24"><rect width="24" height="24" rx="6" fill="#f5f5f5"/><path d="${path}Z" fill="none" stroke="#111" stroke-width="1.9" stroke-linejoin="round"/><circle cx="12" cy="12" r="3.2" fill="none" stroke="#111" stroke-width="1.9"/></svg>`
}

const ALERT_ALIASES: Record<string, string> = {
  temp: 'gpu_temp', gputemp: 'gpu_temp', 'gpu-temp': 'gpu_temp',
  mem: 'gpu_mem', gpumem: 'gpu_mem', 'gpu-mem': 'gpu_mem', vram: 'gpu_mem',
  memory: 'ram',
}

function alertId(word: string): string | undefined {
  const key = word.toLowerCase()
  const id = ALERT_ALIASES[key] ?? key.replace('-', '_')
  return ALERT_METRICS.some(one => one.id === id) ? id : undefined
}

function describeAlert(prefs: Prefs, id: string): string {
  const metric = ALERT_METRICS.find(one => one.id === id)
  const rule = prefs.alerts[id]
  if (metric === undefined || rule === undefined) return ''
  const steps = rule.steps.map(one => `${one.at}${metric.unit} = ${one.beeps} beep${one.beeps === 1 ? '' : 's'}`).join(', ')
  return `${metric.label}: ${rule.on ? 'watched' : 'off'} · pop-up ${rule.popup ? 'on' : 'off'} · beep ${rule.beep ? 'on' : 'off'} · ${steps}`
}

// Changes one item's rule; the steps stay sorted, unique and within the limits.
async function editAlert($: EngineInterface, id: string, change: (rule: AlertRule) => AlertRule) {
  const prefs = await read($, prefsAtom)
  const rule = prefs.alerts[id]
  if (rule === undefined) return
  const next = change({ ...rule, steps: rule.steps.map(one => ({ ...one })) })
  const steps = cleanSteps(next.steps)
  await save($, { ...prefs, alerts: { ...prefs.alerts, [id]: { ...next, steps: steps.length > 0 ? steps : rule.steps } } })
}

// Bold button text on the app's own look: each button becomes a plain one that holds its label
// in bold, in a thin rounded box above the prompt (no box in the one-line hint under it).
const boldButtons = (node: unknown, isBoxed: boolean): unknown => {
  if (Array.isArray(node)) return node.map(one => boldButtons(one, isBoxed))
  if (node === null || typeof node !== 'object') return node
  const el = node as { type?: string; props?: Record<string, string | number | boolean>; children?: unknown[] }
  if (el.type === 'Svg' || el.type === 'Image') return node
  if (el.type === 'Button') {
    const label = el.props?.label
    if (typeof label !== 'string' || (el.children?.length ?? 0) > 0 || el.props?.plain === true) return node
    const isGear = label.trim() === '⚙'
    const text = { type: 'Text', props: isGear ? { weight: 'bold', size: 'body' } : { weight: 'bold' }, children: [label] }
    return {
      ...el,
      props: { ...el.props, plain: true },
      children: [isBoxed ? { type: 'Box', props: { paddingX: 1, borderStyle: 'round', borderDimColor: true }, children: [text] } : { type: 'Box', props: { paddingX: 1 }, children: [text] }],
    }
  }
  return Array.isArray(el.children) ? { ...el, children: el.children.map(one => boldButtons(one, isBoxed)) } : node
}

const THEMES: Record<string, { ok: string; warn: string; high: string }> = {
  blue: { ok: '#3b82f6', warn: '#f59e0b', high: '#ef4444' },
  ocean: { ok: '#14b8a6', warn: '#f59e0b', high: '#ef4444' },
  forest: { ok: '#22c55e', warn: '#eab308', high: '#ef4444' },
  sunset: { ok: '#ec4899', warn: '#f59e0b', high: '#dc2626' },
  violet: { ok: '#8b5cf6', warn: '#f59e0b', high: '#ef4444' },
  gray: { ok: '#9ca3af', warn: '#f59e0b', high: '#ef4444' },
}

const SIZES: Record<string, Prefs['size']> = {
  small: 'caption',
  normal: 'footnote',
  large: 'body',
}

const PRESETS: Record<string, { hidden: string[]; features: 'default' | 'all' }> = {
  minimal: { hidden: ['head', 'work', 'last', 'today', 'pc'], features: 'default' },
  balanced: { hidden: [], features: 'default' },
  everything: { hidden: [], features: 'all' },
}

const defaultFeatures = (): Record<string, boolean> =>
  Object.fromEntries(FEATURES.map(one => [one[0], one[3]]))

// The first look, as built: the Card dashboard with every row on.
const CARD_FEATURES: Record<string, boolean> = {
  hdr_folder: true,
  hdr_git: true,
  btn_details: true,
  btn_copy: true,
  btn_stop: true,
  session_time: true,
  prompts_count: true,
  hdr_cost: true,
  cpu_load: true,
  ram_bar: true,
  ram_text: true,
  gpu_load: true,
  gpu_temp: true,
  gpu_mem: true,
  disk_space: true,
  work_toptools: true,
  work_failed: true,
  work_recent: true,
  ctx_break: true,
}
const firstLookFeatures = (): Record<string, boolean> => ({ ...defaultFeatures(), ...CARD_FEATURES })

const DEFAULT_PREFS: Prefs = {
  isCompact: false,
  size: 'footnote',
  theme: 'blue',
  resets: 'countdown',
  path: 'short',
  units: 'bits',
  layout: 'card',
  icons: true,
  iconSet: 'emoji',
  where: { above: true, panel: false, status: false },
  barStyle: 'line',
  barWidth: 10,
  barEmpty: '',
  place: 'above',
  barBold: false,
  barThick: 'normal',
  surface: 'system',
  btnBold: true,
  btnBox: false,
  pcLayout: { left: ['cpu', 'ram', 'disk'], right: ['gpu', 'gpu_temp', 'gpu_mem'] },
  alerts: defaultAlerts(),
  barSmooth: 'medium',
  colorPc: true,
  colorClaude: true,
  chipColor: 'ok',
  colors: { ok: '#3b82f6', warn: '#f59e0b', high: '#ef4444' },
  names: {},
  modelNames: 'auto',
  budget: 10,
  cacheDrop: 30,
  ctxWarn: 75,
  maxAgents: 5,
  volume: 80,
  voice: '',
  prompts: [],
  speedMs: 500,
  warn: 75,
  high: 90,
  tempWarn: 50,
  tempHigh: 85,
  beepFrom: 50,
  beepStep: 5,
  overheatAction: 'off',
  overheatTemp: 95,
  logSec: 10,
  version: 8,
  apps: 3,
  hidden: [],
  order: [...ROWS],
  features: firstLookFeatures(),
}

const EMPTY_TURN: TurnInfo = {
  prompts: 0,
  startedAt: null,
  tool: '',
  toolCount: 0,
  lastSeconds: null,
  lastModel: '',
  lastCost: null,
  lastCache: null,
  endedAt: null,
  costAtStart: null,
}

const prefsAtom = atom(
  { plugin: 'husnexa-claude-pc-gauge', key: 'prefs' } as const,
  DEFAULT_PREFS,
  { shape: 'prefs-10' },
)
const pcAtom = atom({ plugin: 'husnexa-claude-pc-gauge', key: 'pc' } as const, null, {
  shape: 'pc-3',
})
const gitAtom = atom({ plugin: 'husnexa-claude-pc-gauge', key: 'git' } as const, null, {
  shape: 'git-1',
})
const turnAtom = atom(
  { plugin: 'husnexa-claude-pc-gauge', key: 'turn' } as const,
  EMPTY_TURN,
  { shape: 'turn-2' },
)
const todayAtom = atom(
  { plugin: 'husnexa-claude-pc-gauge', key: 'today' } as const,
  { turns: 0, tokens: 0, usd: 0 },
  { shape: 'today-1' },
)
const tickAtom = atom({ plugin: 'husnexa-claude-pc-gauge', key: 'tick' } as const, 0)

const SETTINGS_PANE = 'gauge-settings'
const LIVE_PANE = 'gauge-live'
const DETAILS_PANE = 'gauge-details'
const FULL_PANE = 'gauge-full'
const STALE_MS = 6_000
const GIT_TICK_MS = 30_000
const TICK_MS = 5_000
const HISTORY = 30
const SPARK = '▁▂▃▄▅▆▇█'

// ------------------------------------------------------------- sampler scripts

// One PowerShell for the session: it prints one JSON line every second.
const MAIN_SCRIPT = `
$ErrorActionPreference='SilentlyContinue'
$p=Get-CimInstance Win32_Processor|Select-Object -First 1
$maxMhz=[double]$p.MaxClockSpeed
$totalMb=[math]::Round([double](Get-CimInstance Win32_OperatingSystem).TotalVisibleMemorySize/1024)
$cs=@('\\Processor Information(*)\\% Processor Utility','\\Processor Information(_Total)\\% Processor Performance','\\Memory\\Available MBytes','\\Network Interface(*)\\Bytes Received/sec','\\Network Interface(*)\\Bytes Sent/sec','\\LogicalDisk(*)\\Free Megabytes','\\LogicalDisk(*)\\% Free Space','\\LogicalDisk(*)\\% Disk Time','\\LogicalDisk(*)\\Disk Read Bytes/sec','\\LogicalDisk(*)\\Disk Write Bytes/sec')
$n=0;$bat=$null
Get-Counter -Counter $cs -SampleInterval 1 -Continuous|ForEach-Object{
$s=$_.CounterSamples
$cpu=($s|Where-Object{$_.Path -like '*(_total)\\% processor utility'}|Select-Object -First 1).CookedValue
$perf=($s|Where-Object{$_.Path -like '*(_total)\\% processor performance'}|Select-Object -First 1).CookedValue
$avail=($s|Where-Object{$_.Path -like '*\\memory\\available mbytes'}|Select-Object -First 1).CookedValue
$cores=@($s|Where-Object{$_.Path -like '*% processor utility' -and $_.InstanceName -match '^\\d+,\\d+$'}|Sort-Object{[int]$_.InstanceName.Split(',')[0]*1000+[int]$_.InstanceName.Split(',')[1]}|ForEach-Object{[math]::Min(100,[math]::Round($_.CookedValue))})
$nets=@($s|Where-Object{$_.Path -like '*bytes received/sec'}|ForEach-Object{$i=$_.InstanceName;$d=$_.CookedValue;$u=($s|Where-Object{$_.Path -like '*bytes sent/sec' -and $_.InstanceName -eq $i}|Select-Object -First 1).CookedValue;@{name=$i;down=[math]::Round($d);up=[math]::Round($u)}})
$disks=@($s|Where-Object{$_.Path -like '*free megabytes' -and $_.InstanceName -match '^[a-z]:$'}|ForEach-Object{$i=$_.InstanceName;$f=$_.CookedValue
$pf=($s|Where-Object{$_.Path -like '*% free space' -and $_.InstanceName -eq $i}|Select-Object -First 1).CookedValue
$bt=($s|Where-Object{$_.Path -like '*% disk time' -and $_.InstanceName -eq $i}|Select-Object -First 1).CookedValue
$rd=($s|Where-Object{$_.Path -like '*disk read bytes/sec' -and $_.InstanceName -eq $i}|Select-Object -First 1).CookedValue
$wr=($s|Where-Object{$_.Path -like '*disk write bytes/sec' -and $_.InstanceName -eq $i}|Select-Object -First 1).CookedValue
$tot=0;if($pf -gt 0){$tot=[math]::Round($f*100/$pf)}
@{name=$i.ToUpper();freeMb=[math]::Round($f);totalMb=$tot;busy=[math]::Min(100,[math]::Round($bt));read=[math]::Round($rd);write=[math]::Round($wr)}})
$n++
if($n%10 -eq 1){$b=Get-CimInstance Win32_Battery|Select-Object -First 1;if($b){$bat=@{pct=$b.EstimatedChargeRemaining;ac=($b.BatteryStatus -eq 2)}}else{$bat=$null}}
$o=[ordered]@{cpu=[math]::Min(100,[math]::Round($cpu,1));mhz=[math]::Round($maxMhz*$perf/100);cores=$cores;ramTotalMb=$totalMb;ramAvailMb=[math]::Round($avail);nets=$nets;disks=$disks;bat=$bat}
[Console]::Out.WriteLine(($o|ConvertTo-Json -Compress -Depth 5));[Console]::Out.Flush()
}`

// Started only while an app list or the Windows GPU load is on: they read
// hundreds of counters, so they run every two seconds.
const EXTRA_SCRIPT = `
$ErrorActionPreference='SilentlyContinue'
$cores=[int](Get-CimInstance Win32_ComputerSystem).NumberOfLogicalProcessors
if($cores -lt 1){$cores=1}
$cs=@('\\Process(*)\\% Processor Time','\\Process(*)\\Working Set - Private','\\Process(*)\\IO Data Bytes/sec','\\GPU Engine(*)\\Utilization Percentage')
Get-Counter -Counter $cs -SampleInterval 2 -Continuous|ForEach-Object{
$s=$_.CounterSamples
$cpu=@($s|Where-Object{$_.Path -like '*% processor time' -and $_.InstanceName -ne '_total' -and $_.InstanceName -ne 'idle'}|Group-Object{$_.InstanceName -replace '#\\d+$',''}|ForEach-Object{@{n=$_.Name;v=[math]::Round(($_.Group|Measure-Object CookedValue -Sum).Sum/$cores,1)}}|Sort-Object{$_.v} -Descending|Select-Object -First 5)
$mem=@($s|Where-Object{$_.Path -like '*working set - private' -and $_.InstanceName -ne '_total' -and $_.InstanceName -ne 'idle'}|Group-Object{$_.InstanceName -replace '#\\d+$',''}|ForEach-Object{@{n=$_.Name;v=[math]::Round(($_.Group|Measure-Object CookedValue -Sum).Sum/1MB)}}|Sort-Object{$_.v} -Descending|Select-Object -First 5)
$g=0
$by=@{}
foreach($x in ($s|Where-Object{$_.Path -like '*gpu engine*' -and $_.InstanceName -notmatch 'engtype_neural'})){$m=[regex]::Match($x.InstanceName,'luid_(0x[0-9a-f]+_0x[0-9a-f]+).*engtype_(\\w+)');if($m.Success){$k=$m.Groups[1].Value+'|'+$m.Groups[2].Value;$by[$k]+=$x.CookedValue}}
foreach($v in $by.Values){if($v -gt $g){$g=$v}}
$dk=@($s|Where-Object{$_.Path -like '*io data bytes/sec' -and $_.InstanceName -ne '_total' -and $_.InstanceName -ne 'idle'}|Group-Object{$_.InstanceName -replace '#\\d+$',''}|ForEach-Object{@{n=$_.Name;v=[math]::Round(($_.Group|Measure-Object CookedValue -Sum).Sum/1KB)}}|Sort-Object{$_.v} -Descending|Select-Object -First 5)
$npu=0;$gp=@{}
foreach($x in ($s|Where-Object{$_.Path -like '*gpu engine*'})){if($x.InstanceName -match 'engtype_neural'){$npu+=$x.CookedValue}elseif($x.CookedValue -gt 0.1){$m=[regex]::Match($x.InstanceName,'pid_(\\d+)');if($m.Success){$gp[$m.Groups[1].Value]+=$x.CookedValue}}}
$ga=@($gp.GetEnumerator()|Sort-Object Value -Descending|Select-Object -First 4|ForEach-Object{$n=(Get-Process -Id ([int]$_.Key)).ProcessName;if($n){@{n=$n;v=[math]::Round([math]::Min(100,$_.Value),1)}}})
$o=[ordered]@{gpu=[math]::Min(100,[math]::Round($g,1));cpu=$cpu;mem=$mem;disk=$dk;npu=[math]::Min(100,[math]::Round($npu,1));gapps=$ga}
[Console]::Out.WriteLine(($o|ConvertTo-Json -Compress -Depth 5));[Console]::Out.Flush()
}`

const nvidiaArgv = (ms: number) => [
  'nvidia-smi',
  '--query-gpu=index,name,utilization.gpu,temperature.gpu,memory.used,memory.total,power.draw,clocks.sm',
  '--format=csv,noheader,nounits',
  '-lms',
  String(ms),
]

// CPU load straight from the kernel's own clock counters: no Get-Counter
// wait, so it can run several times a second at almost no cost.
const fastScript = (ms: number) => `
$ErrorActionPreference='SilentlyContinue'
Add-Type -MemberDefinition '[DllImport("kernel32.dll")] public static extern bool GetSystemTimes(out long idle,out long kernel,out long user);' -Name K -Namespace W
$i=0L;$k=0L;$u=0L
[void][W.K]::GetSystemTimes([ref]$i,[ref]$k,[ref]$u)
$pi=$i;$pk=$k;$pu=$u
while($true){
Start-Sleep -Milliseconds ${ms}
[void][W.K]::GetSystemTimes([ref]$i,[ref]$k,[ref]$u)
$di=$i-$pi;$dt=($k-$pk)+($u-$pu);$pi=$i;$pk=$k;$pu=$u
$c=0;if($dt -gt 0){$c=[math]::Round(100*($dt-$di)/$dt,1)}
[Console]::Out.WriteLine('{"cpu":'+$c+'}');[Console]::Out.Flush()
}`

type TipKind = 'CPU' | 'RAM' | 'GPU' | 'IO'
type Seg = { key: string; text: string; color?: string; tip?: TipKind }

// ------------------------------------------------------------------- helpers

const has = (table: object, key: unknown): key is string =>
  typeof key === 'string' && Object.prototype.hasOwnProperty.call(table, key)

const num = (value: unknown): number | undefined =>
  typeof value === 'number' && Number.isFinite(value) ? value : undefined

const list = (value: unknown): unknown[] =>
  Array.isArray(value) ? value : value === null || value === undefined ? [] : [value]

const obj = (value: unknown): Record<string, unknown> =>
  typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>)
    : {}

const pct = (value: number) => `${Math.round(value)}%`

const tokens = (count: number) =>
  count >= 1_000_000
    ? `${(count / 1_000_000).toFixed(1)}M`
    : count >= 1_000
      ? `${Math.round(count / 1_000)}k`
      : String(count)

const span = (ms: number) => {
  const minutes = Math.max(0, Math.round(ms / 60_000))
  const days = Math.floor(minutes / 1_440)
  const hours = Math.floor((minutes % 1_440) / 60)
  const rest = minutes % 60
  if (days > 0) return `${days}d ${hours}h`
  if (hours > 0) return `${hours}h ${rest}m`
  return `${rest}m`
}

const seconds = (ms: number) => {
  const total = Math.max(0, Math.round(ms / 1000))
  return total >= 60 ? `${Math.floor(total / 60)}m ${total % 60}s` : `${total}s`
}

const gb = (value: number) =>
  value >= 100 ? String(Math.round(value)) : value.toFixed(1)

const size = (bytes: number) =>
  bytes >= 1e9
    ? `${(bytes / 1e9).toFixed(1)} GB`
    : bytes >= 1e6
      ? `${Math.round(bytes / 1e6)} MB`
      : `${Math.round(bytes / 1e3)} KB`

const rate = (bytesPerSecond: number, units: Prefs['units']) => {
  if (units === 'bits') {
    const bits = bytesPerSecond * 8
    return bits >= 1e6 ? `${(bits / 1e6).toFixed(1)} Mbps` : `${Math.round(bits / 1e3)} Kbps`
  }
  return bytesPerSecond >= 1_048_576
    ? `${(bytesPerSecond / 1_048_576).toFixed(1)} MB/s`
    : `${Math.round(bytesPerSecond / 1024)} KB/s`
}

const spark = (values: number[]) =>
  values
    .map(value => SPARK[Math.max(0, Math.min(7, Math.floor((value / 100) * 7.99)))] ?? '▁')
    .join('')

const level = (prefs: Prefs, percent: number) =>
  percent >= prefs.high ? 'high' : percent >= prefs.warn ? 'warn' : 'ok'

const tint = (prefs: Prefs, kind: 'ok' | 'warn' | 'high') => palette(prefs)[kind]

const tempKind = (prefs: Prefs, celsius: number) =>
  !prefs.colorPc ? 'ok' : celsius >= prefs.tempHigh ? 'high' : celsius >= prefs.tempWarn ? 'warn' : 'ok'

const dayKey = (ms: number) => {
  const d = new Date(ms)
  const two = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`
}

const hex = (value: unknown, fallback: string) =>
  typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value.toLowerCase() : fallback

const BAR_STYLES: Record<string, [string, string]> = {
  line: ['━', '─'],
  heavyline: ['━', '━'],
  block: ['█', '░'],
  dots: ['●', '○'],
  pipes: ['▮', '▯'],
  solid: ['█', '▒'],
  cells: ['▰', '▱'],
  bold: ['■', '□'],
  dotted: ['━', '·'],
}

// Our own icon sets. Every one can be replaced one by one: /gauge icon <key> <symbol>
const ICONS: Record<string, Record<string, string>> = {
  emoji: {
    folder: '🗂️', branch: '🔀', Context: '💭', '5-hour': '⏱️', Weekly: '🗓️',
    work: '🚀', last: '✅', today: '📊', agent: '⏳', pc: '💻', apps: '🔝', CPU: '🧠', GPU: '🎮', RAM: '🧩', Disk: '💽', recent: '🕘', tools: '🔧', cost: '💲',
  },
  glyphs: {
    folder: '▣', branch: '⎇', Context: '◍', '5-hour': '◔', Weekly: '◫',
    work: '⚡', last: '✓', today: '≡', agent: '◷', pc: '▭', apps: '↗', CPU: '▦', GPU: '◈', RAM: '▤', Disk: '◉', recent: '↺', tools: '⚒', cost: '$',
  },
}

const iconFor = (prefs: Prefs, key: string) =>
  prefs.icons ? (prefs.names[`icon:${key}`] ?? ICONS[prefs.iconSet]?.[key] ?? '') : ''

const palette = (prefs: Prefs) =>
  prefs.theme === 'custom' ? prefs.colors : (THEMES[prefs.theme] ?? THEMES.blue!)

// How much of a bar is filled and how much is not, in the chosen style.
const barParts = (prefs: Prefs, percent: number, cells: number) => {
  const [full, empty] = BAR_STYLES[prefs.barStyle] ?? BAR_STYLES.line!
  const total = Math.max(3, Math.round((cells * prefs.barWidth) / 10))
  const filled = Math.max(0, Math.min(total, Math.round((percent / 100) * total)))
  return { on: full.repeat(filled), off: empty.repeat(total - filled) }
}

// The empty part of a bar: dim by default, or a color the person picks. The
// filled part can be bold. Both make a bar easy to read at a glance.
type BarSize = 'caption' | 'footnote' | 'body' | 'heading' | 'title'
const SIZE_STEPS: BarSize[] = ['caption', 'footnote', 'body', 'heading', 'title']

// Thick bars: the bar is drawn one or two text sizes larger than the line it sits in.
const thickSize = (prefs: Prefs): { size?: BarSize } => {
  if (prefs.barThick === 'normal') return {}
  const at = Math.max(0, SIZE_STEPS.indexOf(prefs.size))
  return { size: SIZE_STEPS[Math.min(SIZE_STEPS.length - 1, at + (prefs.barThick === 'heavy' ? 2 : 1))] }
}

const emptyProps = (prefs: Prefs): { color?: string; dimColor?: boolean; size?: BarSize } => ({
  ...(prefs.barEmpty === '' ? { dimColor: true } : { color: prefs.barEmpty }),
  ...thickSize(prefs),
})

const fillProps = (prefs: Prefs): { weight?: 'bold'; size?: BarSize } => ({
  ...(prefs.barBold || prefs.barThick === 'heavy' ? { weight: 'bold' as const } : {}),
  ...thickSize(prefs),
})

// Colors that follow use: green-to-red style by limit, load or temperature. Each group
// (the PC, and Claude's limits and context) can be switched off on its own; off, a bar
// keeps the theme's first color.
const pcLevel = (prefs: Prefs, percent: number): 'ok' | 'warn' | 'high' =>
  prefs.colorPc ? level(prefs, percent) : 'ok'
const claudeLevel = (prefs: Prefs, percent: number): 'ok' | 'warn' | 'high' =>
  prefs.colorClaude ? level(prefs, percent) : 'ok'

// The PC bars of the Card: which column each is in, and in what order. Every bar is in exactly one column.
const PC_BARS = ['cpu', 'ram', 'disk', 'gpu', 'gpu_temp', 'gpu_mem']
const PC_BAR_NAMES: Record<string, string> = { cpu: 'CPU', ram: 'RAM', disk: 'DISK', gpu: 'GPU', gpu_temp: 'GPU TEMP', gpu_mem: 'GPU MEM' }
const DEFAULT_PC_LAYOUT = { left: ['cpu', 'ram', 'disk'], right: ['gpu', 'gpu_temp', 'gpu_mem'] }

const cleanPcLayout = (value: unknown): { left: string[]; right: string[] } => {
  const given = value !== null && typeof value === 'object' ? (value as Record<string, unknown>) : {}
  const seen = new Set<string>()
  const take = (list: unknown): string[] => {
    const out: string[] = []
    for (const id of Array.isArray(list) ? list : []) {
      if (typeof id === 'string' && PC_BARS.includes(id) && !seen.has(id)) {
        seen.add(id)
        out.push(id)
      }
    }
    return out
  }
  const left = take(given.left)
  const right = take(given.right)
  for (const id of PC_BARS) {
    if (!seen.has(id)) (DEFAULT_PC_LAYOUT.left.includes(id) ? left : right).push(id)
  }
  return { left, right }
}

const movePcBar = (layout: { left: string[]; right: string[] }, id: string, how: 'up' | 'down' | 'left' | 'right') => {
  const inLeft = layout.left.includes(id)
  const column = inLeft ? layout.left : layout.right
  if (how === 'up' || how === 'down') {
    const to = column.indexOf(id) + (how === 'up' ? -1 : 1)
    if (to < 0 || to >= column.length) return layout
    const next = column.filter(one => one !== id)
    next.splice(to, 0, id)
    return inLeft ? { left: next, right: layout.right } : { left: layout.left, right: next }
  }
  if ((how === 'left') === inLeft) return layout
  const left = layout.left.filter(one => one !== id)
  const right = layout.right.filter(one => one !== id)
  return how === 'left' ? { left: [...left, id], right } : { left, right: [...right, id] }
}

const cleanPrefs = (value: unknown): Prefs => {
  const given = obj(value)
  const strings = (one: unknown): string[] =>
    Array.isArray(one) ? one.filter((x): x is string => typeof x === 'string') : []
  const inRange = (one: unknown, low: number, high: number, fallback: number) => {
    const n = num(one)
    return n !== undefined && n >= low && n <= high ? Math.round(n) : fallback
  }
  const order = strings(given.order).filter(id => ROWS.some(row => row === id))
  const isBefore8 = (num(given.version) ?? 0) < 8
  // Nothing saved yet (a new install): the first look, the Card dashboard. A saved look is never changed.
  const isFresh = given.layout === undefined
  const features = isFresh ? firstLookFeatures() : defaultFeatures()
  const stored = obj(given.features)
  for (const key of FEATURE_KEYS) {
    if (typeof stored[key] === 'boolean') features[key] = stored[key] as boolean
  }
  // The temperature alert is on by default in the gauge this follows: turn both on once.
  if (isBefore8) {
    features.temp_beep = true
    features.temp_alert = true
  }
  const warn = inRange(given.warn, 1, 100, 75)
  const wasWarn = inRange(given.tempWarn, 20, 120, 50)
  const wasBeep = inRange(given.beepFrom, 20, 120, 50)
  const isOldDefault = isBefore8 && wasWarn === 75 && wasBeep === 70
  const tempWarn = isOldDefault ? 50 : wasWarn
  return {
    isCompact: given.isCompact === true,
    size:
      given.size === 'caption' || given.size === 'footnote' || given.size === 'body'
        ? given.size
        : 'footnote',
    theme:
      typeof given.theme === 'string' && (has(THEMES, given.theme) || given.theme === 'custom')
        ? given.theme
        : 'blue',
    resets: given.resets === 'exact' ? 'exact' : 'countdown',
    path: given.path === 'full' ? 'full' : 'short',
    units: isBefore8 ? 'bits' : given.units === 'bytes' ? 'bytes' : 'bits',
    layout:
      given.layout === 'bars' || given.layout === 'lines' || given.layout === 'classic' || given.layout === 'original' || given.layout === 'card'
        ? given.layout
        : isFresh ? 'card' : 'rows',
    icons: given.icons !== false,
    iconSet: given.iconSet === 'glyphs' ? 'glyphs' : 'emoji',
    where: {
      above: obj(given.where).above !== false,
      panel: obj(given.where).panel === true,
      status: obj(given.where).status === true,
    },
    barStyle: has(BAR_STYLES, given.barStyle) ? (given.barStyle as Prefs['barStyle']) : 'line',
    barEmpty: hex(given.barEmpty, ''),
    place: given.place === 'below' ? 'below' : 'above',
    barBold: given.barBold === true,
    barThick: given.barThick === 'thick' || given.barThick === 'heavy' ? given.barThick : 'normal',
    surface: given.surface === 'system' || has(SURFACES, given.surface) ? (given.surface as string) : 'system',
    btnBold: given.btnBold !== false,
    btnBox: given.btnBox === true,
    pcLayout: cleanPcLayout(given.pcLayout),
    alerts: cleanAlerts(given.alerts, inRange(given.beepFrom, 30, 95, 50), inRange(given.beepStep, 1, 20, 5)),
    barSmooth: given.barSmooth === 'slim' || given.barSmooth === 'medium' || given.barSmooth === 'thick' ? given.barSmooth : isFresh ? 'medium' : 'off',
    colorPc: given.colorPc !== false,
    colorClaude: given.colorClaude !== false,
    chipColor: given.chipColor === 'ok' ? 'ok' : hex(given.chipColor, 'ok'),
    barWidth: inRange(given.barWidth, 4, 20, 10),
    colors: {
      ok: hex(obj(given.colors).ok, '#3b82f6'),
      warn: hex(obj(given.colors).warn, '#f59e0b'),
      high: hex(obj(given.colors).high, '#ef4444'),
    },
    names: Object.fromEntries(
      Object.entries(obj(given.names)).flatMap(([key, value]) =>
        typeof value === 'string' && value.trim() !== '' && key.length <= 40
          ? [[key, [...value.trim()].slice(0, 24).join('')]]
          : [],
      ),
    ),
    modelNames:
      given.modelNames === 'short' || given.modelNames === 'full' ? given.modelNames : 'auto',
    budget: inRange(given.budget, 1, 500, 10),
    cacheDrop: inRange(given.cacheDrop, 5, 90, 30),
    ctxWarn: inRange(given.ctxWarn, 10, 100, 75),
    maxAgents: inRange(given.maxAgents, 1, 10, 5),
    volume: inRange(given.volume, 0, 100, 80),
    voice: typeof given.voice === 'string' ? given.voice.slice(0, 60) : '',
    prompts: strings(given.prompts)
      .map(one => one.trim().slice(0, 300))
      .filter(one => one !== '')
      .slice(0, 8),
    speedMs: [250, 500, 1000].includes(num(given.speedMs) ?? 0)
      ? (num(given.speedMs) as number)
      : 500,
    warn,
    high: Math.max(warn, inRange(given.high, 1, 100, 90)),
    tempWarn,
    tempHigh: Math.max(tempWarn, inRange(given.tempHigh, 20, 120, 85)),
    beepFrom: isOldDefault ? 50 : inRange(given.beepFrom, 30, 95, 50),
    overheatAction:
      given.overheatAction === 'sleep' || given.overheatAction === 'hibernate' || given.overheatAction === 'shutdown'
        ? given.overheatAction
        : 'off',
    overheatTemp: inRange(given.overheatTemp, 60, 120, 95),
    logSec: inRange(given.logSec, 2, 3600, 10),
    version: 8,
    beepStep: inRange(given.beepStep, 1, 20, 5),
    apps: inRange(given.apps, 1, 5, 3),
    hidden: strings(given.hidden).filter(id => ROWS.some(row => row === id)),
    order: [...new Set([...order, ...ROWS])],
    features,
  }
}

// ------------------------------------------------------------ live state
// What the samplers have read, kept here between redraws.

let generation = 0
let core: Record<string, unknown> | null = null
let extra: Record<string, unknown> | null = null
let extraAt = 0
const nvidia = new Map<number, GpuInfo & { at: number }>()
let cpuHistory: number[] = []
let gpuHistory: number[] = []
let usage: Record<string, number> = {}
let usageDirty = false
let lastSaved = 0
let lastSample = 0
let fastCpu: number | undefined
let fastAt = 0
let speedMs = 500
let lastTempLevel = 0
let lastBeepStep = 0
let isExtraRunning = false
let logLines: string[] = []
let lastLogFlush = 0
let lastLogAt = 0
const busy = new Set<string>()
const warned = new Set<string>()
const timers: Array<{ cancel: () => void }> = []

// ------------------------------------------------------------------ git

async function readGit($: EngineInterface): Promise<GitInfo | null> {
  const git = (args: string[]) =>
    $.process.run(['git', ...args], { timeoutMs: 5_000 })
  const branch = await git(['rev-parse', '--abbrev-ref', 'HEAD'])
  if (branch.exitCode !== 0) return null
  const status = await git(['status', '--porcelain'])
  const ahead = await git(['rev-list', '--count', '@{u}..HEAD']).catch(() => null)
  const numbers = await git(['diff', '--numstat', 'HEAD']).catch(() => null)
  let added = 0
  let removed = 0
  if (numbers !== null && numbers.exitCode === 0) {
    for (const line of numbers.stdout.split('\n')) {
      const [plus = '', minus = ''] = line.split('\t')
      added += Number(plus) || 0
      removed += Number(minus) || 0
    }
  }
  return {
    added,
    removed,
    branch: branch.stdout.trim(),
    changed:
      status.exitCode === 0
        ? status.stdout.split('\n').filter(line => line.trim() !== '').length
        : 0,
    unpublished:
      ahead !== null && ahead.exitCode === 0 ? Number(ahead.stdout.trim()) || 0 : 0,
  }
}

async function refreshGit($: EngineInterface) {
  if (busy.has('git')) return
  busy.add('git')
  try {
    const found = await readGit($).catch(() => null)
    await update($, gitAtom, () => found)
  } finally {
    busy.delete('git')
  }
}

// ------------------------------------------------- today's totals (kept 60 days)

let days: Record<string, { turns: number; tokens: number; usd: number }> = {}

async function loadDays($: EngineInterface, now: number) {
  const stored = obj(await $.store.get('days'))
  days = Object.fromEntries(
    Object.entries(stored).flatMap(([key, value]) => {
      const one = obj(value)
      const turns = num(one.turns)
      const tokensUsed = num(one.tokens)
      const usd = num(one.usd)
      return turns !== undefined && tokensUsed !== undefined && usd !== undefined
        ? [[key, { turns, tokens: tokensUsed, usd }]]
        : []
    }),
  )
  const today = days[dayKey(now)] ?? { turns: 0, tokens: 0, usd: 0 }
  await update($, todayAtom, () => today)
}

async function addToday($: EngineInterface, now: number, tokensUsed: number, usd: number) {
  const key = dayKey(now)
  const was = days[key] ?? { turns: 0, tokens: 0, usd: 0 }
  const next = { turns: was.turns + 1, tokens: was.tokens + tokensUsed, usd: was.usd + usd }
  days = Object.fromEntries(
    Object.entries({ ...days, [key]: next }).filter(
      ([one]) => now - Date.parse(`${one}T00:00:00`) < 60 * 86_400_000,
    ),
  )
  await update($, todayAtom, () => next)
  await $.store.set('days', days)
}

// --------------------------------------------------------------- settings

// Every change to the settings is kept, so it can be undone and redone (the
// last 50, until the session is reloaded).
const undoStack: Prefs[] = []
const redoStack: Prefs[] = []
// The look as it was before the first change this session, and the look the person saved.
let startLook: Prefs | null = null
let savedLook: Prefs | null = null
async function save($: EngineInterface, prefs: Prefs, isHistory = false) {
  if (!isHistory) {
    const before = await read($, prefsAtom)
    if (JSON.stringify(before) !== JSON.stringify(prefs)) {
      if (startLook === null) startLook = before
      undoStack.push(before)
      if (undoStack.length > 50) undoStack.shift()
      redoStack.length = 0
    }
  }
  await update($, prefsAtom, () => prefs)
  await $.store.set('prefs', prefs)
}

async function saveLook($: EngineInterface): Promise<string> {
  savedLook = await read($, prefsAtom)
  await $.store.set('saved', savedLook)
  return 'Saved. "Back to my saved look" brings this look back any time.'
}

async function restoreLook($: EngineInterface, which: 'saved' | 'start'): Promise<string> {
  let target: Prefs | null = which === 'start' ? startLook : savedLook
  if (target === null && which === 'saved') {
    const stored = await $.store.get('saved')
    if (stored !== undefined && stored !== null) target = cleanPrefs(stored)
  }
  if (target === null) {
    return which === 'start'
      ? 'Nothing was changed yet, so there is nothing to go back to.'
      : 'No saved look yet. Press "Save this look" first.'
  }
  const current = await read($, prefsAtom)
  if (target.speedMs !== current.speedMs) {
    speedMs = target.speedMs
    void startSamplers($)
  }
  await save($, target)
  return which === 'start' ? 'Back to how it was before you changed things. Undo brings the changes back.' : 'Back to your saved look. Undo brings the changes back.'
}

async function stepHistory($: EngineInterface, direction: 'undo' | 'redo'): Promise<string> {
  const from = direction === 'undo' ? undoStack : redoStack
  const to = direction === 'undo' ? redoStack : undoStack
  const target = from.pop()
  if (target === undefined) return direction === 'undo' ? 'Nothing to undo.' : 'Nothing to redo.'
  const current = await read($, prefsAtom)
  to.push(current)
  if (target.speedMs !== current.speedMs) {
    speedMs = target.speedMs
    void startSamplers($)
  }
  await save($, target, true)
  return `${direction === 'undo' ? 'Undone' : 'Redone'}. ${undoStack.length} left to undo, ${redoStack.length} to redo.`
}

async function flip($: EngineInterface, key: string) {
  const prefs = await read($, prefsAtom)
  await save($, {
    ...prefs,
    features: { ...prefs.features, [key]: prefs.features[key] !== true },
  })
}

async function flipRow($: EngineInterface, id: string) {
  const prefs = await read($, prefsAtom)
  await save($, {
    ...prefs,
    hidden: prefs.hidden.includes(id)
      ? prefs.hidden.filter(one => one !== id)
      : [...prefs.hidden, id],
  })
}

async function setPref($: EngineInterface, change: Partial<Prefs>) {
  await save($, { ...(await read($, prefsAtom)), ...change })
}

// ---------------------------------------------------------- sampling

function compose(now: number): Pc | null {
  if (core === null) return null
  const ramTotal = num(core.ramTotalMb)
  const ramAvail = num(core.ramAvailMb)
  const nets: NetInfo[] = list(core.nets).flatMap(one => {
    const net = obj(one)
    const down = num(net.down)
    const up = num(net.up)
    return typeof net.name === 'string' && down !== undefined && up !== undefined
      ? [{ name: net.name, downBps: down, upBps: up }]
      : []
  })
  const real = nets.filter(
    one => !/virtual|vmware|hyper-v|loopback|pseudo|isatap|teredo|bluetooth|vethernet/i.test(one.name),
  )
  const disks: DiskInfo[] = list(core.disks).flatMap(one => {
    const disk = obj(one)
    const free = num(disk.freeMb)
    const total = num(disk.totalMb)
    return typeof disk.name === 'string' && free !== undefined && total !== undefined
      ? [
          {
            name: disk.name,
            freeGb: free / 1024,
            totalGb: total / 1024,
            busy: num(disk.busy),
            readBps: num(disk.read),
            writeBps: num(disk.write),
          },
        ]
      : []
  })
  const apps = (value: unknown): AppInfo[] =>
    list(value).flatMap(one => {
      const app = obj(one)
      const v = num(app.v)
      return typeof app.n === 'string' && v !== undefined ? [{ name: app.n, value: v }] : []
    })
  const isExtraFresh = extra !== null && now - extraAt < 8_000
  const bat = obj(core.bat)
  const batteryPct = num(bat.pct)
  const day = dayKey(now)
  let week = 0
  let month = 0
  for (const [key, bytes] of Object.entries(usage)) {
    const age = (now - Date.parse(`${key}T00:00:00`)) / 86_400_000
    if (age < 7) week += bytes
    if (key.slice(0, 7) === day.slice(0, 7)) month += bytes
  }
  return {
    at: now,
    cpuLoad: fastCpu !== undefined && now - fastAt < 3_000 ? fastCpu : num(core.cpu),
    cores: list(core.cores).flatMap(one => (num(one) === undefined ? [] : [num(one) as number])),
    cpuMhz: num(core.mhz),
    cpuHistory,
    gpuHistory,
    gpus: [...nvidia.values()]
      .filter(one => now - one.at < STALE_MS)
      .sort((a, b) => a.index - b.index),
    windowsGpuLoad: isExtraFresh ? num(extra?.gpu) : undefined,
    ramUsedGb:
      ramTotal !== undefined && ramAvail !== undefined ? (ramTotal - ramAvail) / 1024 : undefined,
    ramTotalGb: ramTotal !== undefined ? ramTotal / 1024 : undefined,
    disks,
    nets,
    downBps: real.reduce((sum, one) => sum + one.downBps, 0),
    upBps: real.reduce((sum, one) => sum + one.upBps, 0),
    usedToday: usage[day] ?? 0,
    usedWeek: week,
    usedMonth: month,
    batteryPct,
    isCharging: batteryPct === undefined ? undefined : bat.ac === true,
    topCpu: isExtraFresh ? apps(extra?.cpu) : [],
    topMemory: isExtraFresh ? apps(extra?.mem) : [],
    topDisk: isExtraFresh ? apps(extra?.disk) : [],
    topGpu: isExtraFresh ? apps(extra?.gapps) : [],
    npuLoad: isExtraFresh ? num(extra?.npu) : undefined,
    wifi: wifiNow ?? undefined,
  }
}

// One redraw per sample, never faster than the chosen speed.
async function publish($: EngineInterface) {
  const now = await $.clock.now()
  if (now - lastSample < speedMs * 0.7) return
  lastSample = now
  await update($, pcAtom, () => compose(now))
}

async function onFastLine($: EngineInterface, line: string) {
  try {
    const cpu = num(obj(JSON.parse(line)).cpu)
    if (cpu === undefined) return
    fastCpu = cpu
    fastAt = await $.clock.now()
    cpuHistory = [...cpuHistory, cpu].slice(-HISTORY)
    await publish($)
  } catch {
    // A cut line: the next one replaces it.
  }
}

async function onMainLine($: EngineInterface, line: string) {
  let parsed: unknown
  try {
    parsed = JSON.parse(line)
  } catch {
    return
  }
  core = obj(parsed)
  const now = await $.clock.now()
  const cpu = num(core.cpu)
  const isFastOn = fastCpu !== undefined && now - fastAt < 3_000
  if (cpu !== undefined && !isFastOn) cpuHistory = [...cpuHistory, cpu].slice(-HISTORY)
  const gpu = [...nvidia.values()][0]
  gpuHistory = [...gpuHistory, gpu?.load ?? 0].slice(-HISTORY)

  // Data used: all real adapters, added up per day.
  const pc = compose(now)
  if (pc !== null) {
    const key = dayKey(now)
    usage[key] = (usage[key] ?? 0) + (pc.downBps ?? 0) + (pc.upBps ?? 0)
    usageDirty = true
  }
  await publish($)
}

async function onNvidiaLine($: EngineInterface, line: string) {
  const parts = line.split(',').map(one => one.trim())
  if (parts.length < 8) return
  const [index, name, load, temp, used, total, watts, mhz] = parts
  const at = Number(index)
  if (!Number.isFinite(at) || name === undefined) return
  const n = (one: string | undefined) => {
    const value = Number(one)
    return one !== undefined && one !== '' && Number.isFinite(value) ? value : undefined
  }
  nvidia.set(at, {
    at: await $.clock.now(),
    index: at,
    name,
    load: n(load) ?? 0,
    tempC: n(temp),
    memUsedMb: n(used),
    memTotalMb: n(total),
    watts: n(watts),
    mhz: n(mhz),
  })
}

async function onExtraLine(line: string, $: EngineInterface) {
  try {
    extra = obj(JSON.parse(line))
    extraAt = await $.clock.now()
  } catch {
    // A cut line: the next one replaces it.
  }
}

// A child that prints lines for the session's life, restarted if it ends.
async function runLines(
  $: EngineInterface,
  mine: number,
  argv: readonly string[],
  onLine: (line: string) => Promise<void>,
  isWanted: () => boolean,
  retries: number,
  every = false,
) {
  let wait = 2_000
  let tries = 0
  while (mine === generation && isWanted() && tries <= retries) {
    let buffer = ''
    try {
      for await (const piece of $.process.spawn({ argv })) {
        if (mine !== generation || !isWanted()) break
        if (!('text' in piece) || piece.stream !== 'stdout') continue
        buffer += piece.text
        const lines = buffer.split('\n')
        buffer = lines.pop() ?? ''
        const full = lines.filter(one => one.trim() !== '')
        for (const one of every ? full : full.slice(-1)) await onLine(one.trim())
        wait = 2_000
        tries = 0
      }
    } catch {
      // It could not start, or it ended: try again below.
    }
    tries += 1
    await $.clock.sleep(wait).catch(() => undefined)
    wait = Math.min(wait * 2, 30_000)
  }
}

async function runMain($: EngineInterface, mine: number) {
  const argv = [
    'powershell.exe',
    '-NoProfile',
    '-NonInteractive',
    '-ExecutionPolicy',
    'Bypass',
    '-Command',
    MAIN_SCRIPT,
  ]
  await runLines($, mine, argv, line => onMainLine($, line), () => true, 20)
}

async function runNvidia($: EngineInterface, mine: number) {
  await runLines($, mine, nvidiaArgv(speedMs), line => onNvidiaLine($, line), () => true, 2, true)
}

async function runFast($: EngineInterface, mine: number) {
  if (speedMs >= 1_000) return
  const argv = [
    'powershell.exe',
    '-NoProfile',
    '-NonInteractive',
    '-ExecutionPolicy',
    'Bypass',
    '-Command',
    fastScript(speedMs),
  ]
  await runLines($, mine, argv, line => onFastLine($, line), () => true, 5)
}

// New speed: stop the readers and start them again.
async function startSamplers($: EngineInterface) {
  generation += 1
  const mine = generation
  fastCpu = undefined
  void runMain($, mine)
  void runNvidia($, mine)
  void runFast($, mine)
}

async function runExtra($: EngineInterface, mine: number) {
  const argv = [
    'powershell.exe',
    '-NoProfile',
    '-NonInteractive',
    '-ExecutionPolicy',
    'Bypass',
    '-Command',
    EXTRA_SCRIPT,
  ]
  isExtraRunning = true
  try {
    await runLines(
      $,
      mine,
      argv,
      line => onExtraLine(line, $),
      () => wantsExtra,
      5,
    )
  } finally {
    isExtraRunning = false
    extra = null
  }
}

let wantsExtra = false

// ------------------------------------------------------- alerts and logs

// A soft tone: 880 Hz with a quiet overtone, a quick fade-in and a smooth
// fade-out, at low volume. One or two short beeps, never continuous.
const beepScript = (times: number) => `
$ErrorActionPreference='SilentlyContinue'
$r=22050;$tone=[int]($r*0.16);$gap=[int]($r*0.14);$times=${times}
$total=$times*$tone+($times-1)*$gap+[int]($r/20)
$pcm=New-Object 'int16[]' $total
for($b=0;$b -lt $times;$b++){$off=$b*($tone+$gap);for($i=0;$i -lt $tone;$i++){$t=$i/$r;$a=[math]::Min(1.0,$i/($r*0.012));$d=[math]::Pow(1.0-$i/$tone,1.6);$v=[math]::Sin(2*[math]::PI*880*$t)+0.25*[math]::Sin(2*[math]::PI*1760*$t);$pcm[$off+$i]=[int16]($v/1.25*$a*$d*0.22*32767)}}
$ms=New-Object IO.MemoryStream;$w=New-Object IO.BinaryWriter $ms
$len=$total*2
$w.Write([Text.Encoding]::ASCII.GetBytes('RIFF'));$w.Write([int](36+$len));$w.Write([Text.Encoding]::ASCII.GetBytes('WAVE'));$w.Write([Text.Encoding]::ASCII.GetBytes('fmt '));$w.Write([int]16);$w.Write([int16]1);$w.Write([int16]1);$w.Write([int]$r);$w.Write([int]($r*2));$w.Write([int16]2);$w.Write([int16]16);$w.Write([Text.Encoding]::ASCII.GetBytes('data'));$w.Write([int]$len)
foreach($s in $pcm){$w.Write([int16]$s)}
$w.Flush();$ms.Position=0
$p=New-Object Media.SoundPlayer $ms;$p.PlaySync()`

async function beep($: EngineInterface, times: number) {
  await $.process
    .run(['powershell.exe', '-NoProfile', '-NonInteractive', '-Command', beepScript(Math.min(MAX_BEEPS, Math.max(1, times)))], {
      timeoutMs: 8_000,
    })
    .catch(() => undefined)
}

// One alert at the first temperature, then again at each further step (50,
// 55, 60 ...), per sensor: never more than two beeps, never closer than 10
// seconds apart, and no repeat while a sensor hovers just under a level.
const alertLevel = new Map<string, number>()
let lastAlertAt = 0
let overheatSince = 0
let overheatDeadline = 0
let lastWarnLeft = -1
let overheatHold = false

// Stops a running overheat countdown and keeps the action off until the PC
// has cooled down, so the person can always say no.
function cancelOverheat(): boolean {
  const wasActive = overheatDeadline !== 0 || overheatSince !== 0
  overheatHold = true
  overheatSince = 0
  overheatDeadline = 0
  return wasActive
}

// What the alerts watch right now: CPU, GPU, GPU temperature, GPU memory, RAM and each disk.
function alertReadings(now: number): Array<{ metric: string; name: string; value: number; unit: string }> {
  const out: Array<{ metric: string; name: string; value: number; unit: string }> = []
  const pc = compose(now)
  if (pc === null) return out
  if (pc.cpuLoad !== undefined) out.push({ metric: 'cpu', name: 'CPU', value: pc.cpuLoad, unit: '%' })
  if (pc.ramUsedGb !== undefined && pc.ramTotalGb !== undefined && pc.ramTotalGb > 0) {
    out.push({ metric: 'ram', name: 'RAM', value: (pc.ramUsedGb / pc.ramTotalGb) * 100, unit: '%' })
  }
  for (const disk of pc.disks) {
    if (disk.totalGb > 0) {
      out.push({ metric: 'disk', name: `DISK ${disk.name}`, value: ((disk.totalGb - disk.freeGb) / disk.totalGb) * 100, unit: '%' })
    }
  }
  for (const gpu of pc.gpus) {
    const tag = pc.gpus.length > 1 ? `GPU ${gpu.index}` : 'GPU'
    out.push({ metric: 'gpu', name: tag, value: gpu.load, unit: '%' })
    if (gpu.tempC !== undefined) out.push({ metric: 'gpu_temp', name: tag, value: gpu.tempC, unit: '°C' })
    if (gpu.memUsedMb !== undefined && gpu.memTotalMb !== undefined && gpu.memTotalMb > 0) {
      out.push({ metric: 'gpu_mem', name: `${tag} MEM`, value: (gpu.memUsedMb / gpu.memTotalMb) * 100, unit: '%' })
    }
  }
  return out
}

// What a step does right now: the beeps and the pop-up, each only if switched on for the item and overall.
function alertPlan(prefs: Prefs, rule: AlertRule, step: AlertStep | undefined): { isBeep: boolean; isPopup: boolean } {
  return {
    isBeep: step !== undefined && prefs.features.temp_beep === true && rule.beep && step.beeps > 0,
    isPopup: prefs.features.temp_alert === true && rule.popup,
  }
}

function announceAlert(
  $: EngineInterface,
  name: string,
  value: number,
  unit: string,
  step: AlertStep | undefined,
  plan: { isBeep: boolean; isPopup: boolean },
) {
  if (plan.isBeep && step !== undefined) void beep($, step.beeps)
  if (plan.isPopup) {
    const shown = Math.round(value)
    $.ui.toast(unit === '°C' ? `${name} is ${shown}°C` : `${name} is at ${shown}%`)
  }
}

// One alert when an item reaches a step, with that step's number of beeps, per item: never closer
// than 10 seconds apart, and no repeat while an item hovers just under a step.
async function checkAlerts($: EngineInterface, prefs: Prefs, now: number) {
  if (prefs.features.temp_alert !== true && prefs.features.temp_beep !== true) {
    alertLevel.clear()
    return
  }
  const seen = new Set<string>()
  for (const reading of alertReadings(now)) {
    const rule = prefs.alerts[reading.metric]
    if (rule === undefined || !rule.on || rule.steps.length === 0) continue
    const key = `${reading.metric}:${reading.name}`
    seen.add(key)
    const level = rule.steps.filter(step => reading.value >= step.at).length
    const last = alertLevel.get(key) ?? 0
    if (level > last) {
      const step = rule.steps[level - 1]
      const plan = alertPlan(prefs, rule, step)
      if (!plan.isBeep && !plan.isPopup) {
        alertLevel.set(key, level)
        continue
      }
      if (now - lastAlertAt < 10_000) continue
      alertLevel.set(key, level)
      lastAlertAt = now
      announceAlert($, reading.name, reading.value, reading.unit, step, plan)
    } else if (level < last) {
      const edge = rule.steps[last - 1]?.at
      if (edge === undefined || reading.value < edge - 3) alertLevel.set(key, level)
    }
  }
  for (const key of [...alertLevel.keys()]) if (!seen.has(key)) alertLevel.delete(key)
}

async function checkTemps($: EngineInterface, prefs: Prefs, now: number) {
  const sensors: Array<[string, number]> = [...nvidia.values()]
    .filter(one => one.tempC !== undefined && now - one.at < STALE_MS)
    .map(one => [nvidia.size > 1 ? `GPU ${one.index}` : 'GPU', one.tempC as number])
  const hottest = sensors.reduce((top, one) => Math.max(top, one[1]), 0)

  await checkAlerts($, prefs, now)
  // Overheat protection: at the set temperature for 10 seconds, a 30 second
  // warning, then sleep, hibernate or shut down; it cancels if the PC cools.
  if (prefs.overheatAction === 'off' || hottest === 0) {
    overheatSince = 0
    overheatDeadline = 0
    overheatHold = false
    return
  }
  if (overheatHold) {
    if (hottest < prefs.overheatTemp - 3) overheatHold = false
    overheatSince = 0
    overheatDeadline = 0
    return
  }
  if (hottest >= prefs.overheatTemp) {
    if (overheatSince === 0) overheatSince = now
    if (overheatDeadline === 0 && now - overheatSince >= 10_000) {
      overheatDeadline = now + 30_000
      lastWarnLeft = -1
    }
    if (overheatDeadline !== 0) {
      const left = Math.max(0, Math.ceil((overheatDeadline - now) / 1000))
      if (left === 0) {
        overheatSince = 0
        overheatDeadline = 0
        const argv =
          prefs.overheatAction === 'sleep'
            ? ['rundll32.exe', 'powrprof.dll,SetSuspendState', '0,1,0']
            : prefs.overheatAction === 'hibernate'
              ? ['shutdown.exe', '/h']
              : ['shutdown.exe', '/s', '/t', '0']
        await $.process.run(argv, { timeoutMs: 10_000 }).catch(() => undefined)
      } else if (lastWarnLeft === -1 || lastWarnLeft - left >= 10) {
        lastWarnLeft = left
        $.ui.toast(`Overheat at ${Math.round(hottest)}°C: ${prefs.overheatAction} in ${left}s. Stop it: /gauge overheat cancel`)
      }
    }
  } else if (hottest < prefs.overheatTemp - 3) {
    if (overheatDeadline !== 0) $.ui.toast('The PC cooled down: overheat action cancelled')
    overheatSince = 0
    overheatDeadline = 0
  }
}

// Wi-Fi name and signal, asked of Windows every few seconds, only when shown.
async function pollWifi($: EngineInterface, prefs: Prefs, now: number) {
  if (prefs.features.wifi !== true) {
    wifiNow = null
    return
  }
  if (now - wifiAt < 5_000) return
  wifiAt = now
  const out = await $.process.run(['netsh', 'wlan', 'show', 'interfaces'], { timeoutMs: 4_000 })
  const ssid = /^\s*SSID\s*:\s*(.+)$/m.exec(out.stdout)?.[1]?.trim()
  const signal = Number(/^\s*Signal\s*:\s*(\d+)/m.exec(out.stdout)?.[1])
  wifiNow = ssid !== undefined && Number.isFinite(signal) ? { ssid, signal } : null
}
async function checkLimits($: EngineInterface, prefs: Prefs) {
  const { rateLimits } = await $.session.usage()
  for (const limit of rateLimits) {
    const lvl =
      limit.percentUsed >= prefs.high ? 'high' : limit.percentUsed >= prefs.warn ? 'warn' : ''
    const key = `${limit.kind}:${limit.resetsAt ?? ''}:${lvl}`
    if (lvl === '' || warned.has(key)) continue
    warned.add(key)
    const name =
      limit.kind === 'five_hour' ? '5-hour' : limit.kind === 'seven_day' ? 'Weekly' : limit.kind
    const isOn =
      limit.kind === 'five_hour'
        ? prefs.features.alert_five === true
        : limit.kind === 'seven_day'
          ? prefs.features.alert_week === true
          : true
    const text = `${name} limit is ${pct(limit.percentUsed)} used`
    if (isOn) $.ui.toast(text)
    await signal($, prefs, 'limit', text)
  }
}

async function writeLog($: EngineInterface, prefs: Prefs, pc: Pc | null, now: number) {
  if (prefs.features.temp_log !== true || pc === null || now - lastLogAt < prefs.logSec * 1000) return
  lastLogAt = now
  const gpu = pc.gpus[0]
  logLines.push(
    [
      new Date(now).toISOString(),
      pc.cpuLoad ?? '',
      pc.cpuMhz ?? '',
      gpu?.load ?? '',
      gpu?.tempC ?? '',
      gpu?.watts ?? '',
      pc.ramUsedGb !== undefined ? pc.ramUsedGb.toFixed(2) : '',
      pc.downBps ?? '',
      pc.upBps ?? '',
    ].join(','),
  )
  if (logLines.length > 2_000) logLines = logLines.slice(-2_000)
  if (now - lastLogFlush < 30_000) return
  lastLogFlush = now
  const dir = (await $.process.hookEnv()).CLAUDE_PLUGIN_DATA
  if (dir === undefined) return
  const file = `${dir}\\sensors-${dayKey(now)}.csv`
  const head =
    'time,cpu_percent,cpu_mhz,gpu_percent,gpu_temp_c,gpu_watts,ram_used_gb,net_down_bps,net_up_bps'
  let old: string[] = []
  try {
    const text = await $.fs.read(file)
    old = typeof text === 'string' ? text.split('\n').slice(1) : []
  } catch {
    old = []
  }
  const lines = [...old.filter(one => one.trim() !== ''), ...logLines].slice(-30_000)
  try {
    await $.fs.write(file, `${[head, ...lines].join('\n')}\n`)
    logLines = []
  } catch {
    // Keep the rows and try again at the next flush.
  }
}

// ------------------------------------------- agents, alerts, turn extras

type AgentRow = {
  id: string
  type: string
  status: string
  label: string
  startTime: number
  model?: string
  tokens: number
  samples: number[]
  usd?: number
  parentId?: string
  spawnedBy?: string
  endedAt?: number
}

let agentRows: AgentRow[] = []
const agentEnded = new Map<string, AgentRow>()
const agentSeen = new Map<string, string>()
let toolTotals: Record<string, number> = {}
let failedTools = 0
let failedName = ''
let recentTurns: Array<{ secs: number; usd: number | null; tokens: number; model?: string; cache?: number | null }> = []

// The tool counts and recent turns live in this module's variables, which start over when the
// mod reloads. So they are also kept in the store and read back for the same session (12 hours at most).
const WORK_KEEP_MS = 12 * 60 * 60 * 1000
const sessionStart = async ($: EngineInterface): Promise<number | undefined> => {
  const started = (await $.session.usage().catch(() => null))?.startedAt
  return typeof started === 'number' ? started : undefined
}
const saveWork = async ($: EngineInterface): Promise<void> => {
  const at = await $.clock.now()
  const session = await sessionStart($)
  await $.store.set('work', { at, session, toolTotals, recentTurns }).catch(() => undefined)
}
const loadWork = async ($: EngineInterface): Promise<void> => {
  const saved = obj(await $.store.get('work')) as { at?: number; session?: number; toolTotals?: Record<string, number>; recentTurns?: typeof recentTurns }
  const now = await $.clock.now()
  if (typeof saved.at !== 'number' || now - saved.at > WORK_KEEP_MS) return
  // Only the same session gets its counts back (a mod reload); a new session starts clean.
  const session = await sessionStart($)
  if (session === undefined || saved.session !== session) return
  if (saved.toolTotals !== undefined && typeof saved.toolTotals === 'object') toolTotals = saved.toolTotals
  if (Array.isArray(saved.recentTurns)) recentTurns = saved.recentTurns.slice(0, 5)
}
let currentTurnId = ''
let isContextWarned = false
let isBudgetWarned = false
let previousCache: number | null = null
let peakGpu = 0
let wifiNow: { ssid: string; signal: number } | null = null
let wifiAt = 0
// A tooltip's text is kept for 30 seconds, so its frame is not reloaded (and the tooltip closed) every second.
const tipKept = new Map<string, { slot: number; text: string }>()
let peakCpu = 0

const modelLabel = (prefs: Prefs, id: string) => {
  if (id === '' || prefs.modelNames !== 'short') return id
  const match = /^claude-([a-z]+)-(\d+)(?:-(\d{1,2}))?(?:-|$)/.exec(id)
  if (match === null) return id
  const family = `${match[1]!.charAt(0).toUpperCase()}${match[1]!.slice(1)}`
  return `${family} ${match[3] !== undefined ? `${match[2]}.${match[3]}` : match[2]}`
}

// A notice in the three ways the person may ask for: a pop-up, a tone, a voice.
async function signal(
  $: EngineInterface,
  prefs: Prefs,
  kind: 'turn' | 'agent' | 'limit',
  text: string,
) {
  const isOn = (key: string) => prefs.features[`${key}_${kind}`] === true
  if (isOn('notify')) $.ui.toast(text)
  if (isOn('sound')) void beep($, kind === 'limit' ? 3 : kind === 'agent' ? 2 : 1)
  if (isOn('speak')) {
    void $.audio
      .speak(text, prefs.voice !== '' ? { voice: prefs.voice } : undefined)
      .catch(() => undefined)
  }
}

async function pollAgents($: EngineInterface, prefs: Prefs, now: number) {
  if (
    prefs.features.agents !== true &&
    prefs.features.alert_agent !== true &&
    prefs.features.notify_agent !== true &&
    prefs.features.sound_agent !== true &&
    prefs.features.speak_agent !== true
  ) {
    agentRows = []
    return
  }
  const list = await $.agent.list()
  const next: AgentRow[] = []
  for (const one of list) {
    const row: AgentRow = {
      id: one.id,
      type: one.type,
      status: one.status,
      label: one.label,
      startTime: one.startTime,
      model: one.model,
      tokens: one.tokenCount,
      samples: one.tokenSamples,
      usd: one.cost?.usd,
      parentId: one.parentId,
      spawnedBy: one.spawnedBy,
    }
    const was = agentSeen.get(one.id)
    const isEnd = one.status === 'completed' || one.status === 'failed' || one.status === 'killed'
    if (isEnd) {
      if (was !== undefined && was !== one.status && !agentEnded.has(one.id)) {
        row.endedAt = now
        agentEnded.set(one.id, row)
        const text = `Agent ${one.type} ${one.status === 'completed' ? 'finished' : one.status}`
        if (prefs.features.alert_agent === true) $.ui.toast(text)
        await signal($, prefs, 'agent', text)
      }
    } else {
      next.push(row)
    }
    agentSeen.set(one.id, one.status)
  }
  for (const [id, row] of agentEnded) {
    if (now - (row.endedAt ?? now) > 30_000) agentEnded.delete(id)
  }
  agentRows = next
}

async function checkContext($: EngineInterface, prefs: Prefs) {
  const info = await $.session.usage()
  const percent = info.context.percent
  if (percent !== undefined) {
    if (percent >= prefs.ctxWarn && !isContextWarned) {
      isContextWarned = true
      if (prefs.features.ctx_warn === true) {
        $.ui.toast(`Context is ${pct(percent)} full`)
      }
    } else if (percent < prefs.ctxWarn - 10) {
      isContextWarned = false
    }
  }
  if (
    prefs.features.alert_budget === true &&
    info.cost !== undefined &&
    info.cost.usd >= prefs.budget &&
    !isBudgetWarned
  ) {
    isBudgetWarned = true
    $.ui.toast(`Session cost passed $${prefs.budget} (estimate)`)
  }
}
// Once a second: the temperature alerts, the overheat check, the peaks and
// the sensor log, so a beep or an action is never more than a second late.
async function fastTick($: EngineInterface) {
  if (busy.has('fast')) return
  busy.add('fast')
  try {
    const prefs = await read($, prefsAtom)
    const now = await $.clock.now()
    const sampled = compose(now)
    if (sampled !== null) {
      peakCpu = Math.max(peakCpu, sampled.cpuLoad ?? 0)
      peakGpu = Math.max(peakGpu, ...sampled.gpus.map(one => one.tempC ?? 0))
    }
    await checkTemps($, prefs, now).catch(() => undefined)
    await writeLog($, prefs, sampled, now).catch(() => undefined)
  } finally {
    busy.delete('fast')
  }
}

async function tick($: EngineInterface, mine: number) {
  const prefs = await read($, prefsAtom)
  const now = await $.clock.now()
  wantsExtra =
    prefs.features.top_hover === true ||
    prefs.features.npu_load === true ||
    prefs.features.top_disk === true ||
    prefs.features.top_gpu === true ||
    prefs.features.top_cpu === true ||
    prefs.features.top_memory === true ||
    prefs.features.gpu_windows === true
  if (wantsExtra && !isExtraRunning && mine === generation) void runExtra($, mine)

  await checkLimits($, prefs).catch(() => undefined)
  await pollAgents($, prefs, now).catch(() => undefined)
  await checkContext($, prefs).catch(() => undefined)
  await pollWifi($, prefs, now).catch(() => undefined)

  if (usageDirty && now - lastSaved > 30_000) {
    lastSaved = now
    usageDirty = false
    const cutoff = now - 400 * 86_400_000
    usage = Object.fromEntries(
      Object.entries(usage).filter(([key]) => Date.parse(`${key}T00:00:00`) > cutoff),
    )
    await $.store.set('usage', usage).catch(() => undefined)
  }
  await update($, tickAtom, n => n + 1)
}

// --------------------------------------------------------------- commands

const HELP = [
  '/gauge settings                 open the settings panel (every on/off)',
  '/gauge features                 list every gauge, on or off',
  '/gauge on <name|all> | off <name|all>',
  '/gauge show <row> | hide <row>  rows: ' + ROWS.join(', '),
  '/gauge move <row> up|down',
  '/gauge compact | expand',
  '/gauge size small|normal|large',
  '/gauge theme ' + Object.keys(THEMES).join('|'),
  '/gauge layout rows|classic|original|lines|bars   rows = icons and bars (default)',
  '/gauge save | restore [start]  save this look, or go back to it (start = before you changed anything)',
  '/gauge undo | redo              take back or bring back the last settings change',
  '/gauge place above|below        put the strip above or below the message box',
  '/gauge barstyle line|block|dots|pipes|solid|cells|bold|dotted   /gauge barwidth <4-20>',
  '/gauge barempty dim|#rrggbb     /gauge barbold on|off     /gauge chipcolor ok|#rrggbb',
  '/gauge preset clear             bold bars, visible empty part, colored Top apps',
  '/gauge icons on|off             /gauge iconset emoji|glyphs',
  '/gauge icon <key> <symbol>      change one icon: folder branch Context 5-hour Weekly work last today CPU GPU RAM cost',
  '/gauge name <label> <text>      rename a label, e.g. name Weekly Week',
  '/gauge color ok|warn|high #rrggbb   your own colors (theme becomes custom)',
  '/gauge panel                    open the side panel with live PC figures',
  '/gauge details                  open the usage details (context parts, limits, cost)',
  '/gauge speed 250|500|1000       ms between updates (faster = more CPU)',
  '/gauge units bytes|bits         network speed units',
  '/gauge resets countdown|exact   /gauge path full|short',
  '/gauge warn <n> | high <n>      bar colors for limits and loads',
  '/gauge temps <warn> <high>      hot levels in °C',
  '/gauge beepfrom <°C>            first beep temperature   /gauge beepstep <°C>   beep every N degrees',
  '/gauge overheat off|sleep|hibernate|shutdown|cancel   /gauge overheattemp <°C>   (GPU temperature only)',
  '/gauge logsec <seconds>         /gauge testbeep',
  '/gauge on temp_beep | off temp_beep   beeps on or off;  temp_alert = the hot pop-up',
  '/gauge alert                    pop-up, beeps and steps for CPU, GPU, GPU TEMP, GPU MEM, RAM, DISK',
  '/gauge apps <1-5>               how many top apps to list',
  '/gauge usage                    data used today, week, month',
  '/gauge log                      where the sensor log is saved',
  '/gauge preset minimal|balanced|everything',
  '/gauge preset original          the familiar layout: folder, bars, last turn, today, PC line',
  '/gauge modelnames auto|short|full   /gauge maxagents <1-10>',
  '/gauge budget <usd>             /gauge cachedrop <points>   /gauge ctxwarn <percent>',
  '/gauge voice <name>             voice for the speak_* switches',
  '/gauge prompt add <text>|list|clear   saved prompt buttons (btn_prompts)',
  '/gauge project <name>           show this name instead of the folder',
  '/gauge reset',
].join('\n')

async function runCommand($: EngineInterface, args: string): Promise<string> {
  const prefs = await read($, prefsAtom)
  const [word = '', first = '', second = ''] = args.trim().split(/\s+/)
  const isRow = (id: string) => ROWS.some(row => row === id)
  const done = async (next: Prefs, text: string) => {
    await save($, next)
    return text
  }
  const key = word.toLowerCase()
  const ranges: Record<string, [number, number]> = {
    barwidth: [4, 20],
    beepfrom: [30, 95],
    overheattemp: [60, 120],
    logsec: [2, 3600],
    beepstep: [1, 20],
    apps: [1, 5],
    budget: [1, 500],
    cachedrop: [5, 90],
    ctxwarn: [10, 100],
    maxagents: [1, 10],
  }
  const range = has(ranges, key) ? ranges[key] : undefined
  if (range !== undefined) {
    const n = Number(first)
    if (first === '' || !Number.isFinite(n) || n < range[0] || n > range[1]) {
      return `Use: /gauge ${key} <${range[0]}-${range[1]}>`
    }
  }
  if (key === 'temps') {
    const a = Number(first)
    const b = Number(second)
    if (first === '' || second === '' || !Number.isFinite(a) || !Number.isFinite(b) || a < 20 || b < 20 || a > 120 || b > 120) {
      return 'Use: /gauge temps <warm 20-120> <very hot 20-120>'
    }
  }
  switch (key) {
    case 'settings':
      await $.ui.open({ id: SETTINGS_PANE, title: 'Gauge settings' })
      return 'Settings panel opened.'
    case 'features':
      return [
        ...FEATURES.map(
          one => `${prefs.features[one[0]] === true ? '  on ' : '  off'}  ${one[0].padEnd(14)} ${one[1]}: ${one[2]}`,
        ),
        '',
        NEEDS_ADMIN,
      ].join('\n')
    case 'on':
    case 'off': {
      const value = word === 'on'
      if (first === 'all') {
        return done(
          { ...prefs, features: Object.fromEntries(FEATURE_KEYS.map(key => [key, value])) },
          `Every gauge is ${word}.`,
        )
      }
      if (!FEATURE_KEYS.includes(first)) {
        return 'Names: ' + FEATURE_KEYS.join(', ')
      }
      return done({ ...prefs, features: { ...prefs.features, [first]: value } }, `${first} is ${word}.`)
    }
    case 'compact':
      return done({ ...prefs, isCompact: true }, 'Strip is compact.')
    case 'expand':
      return done({ ...prefs, isCompact: false }, 'Strip is full.')
    case 'size': {
      const sizeKey = first.toLowerCase()
      const next = has(SIZES, sizeKey) ? SIZES[sizeKey] : undefined
      return next === undefined ? 'Use: /gauge size small|normal|large' : done({ ...prefs, size: next }, `Text size: ${first}.`)
    }
    case 'theme':
      return has(THEMES, first) || first === 'custom'
        ? done({ ...prefs, theme: first }, `Theme: ${first}.`)
        : `Themes: ${Object.keys(THEMES).join(', ')}`
    case 'layout':
      return first === 'rows' || first === 'lines' || first === 'bars' || first === 'classic' || first === 'original' || first === 'card'
        ? done({ ...prefs, layout: first }, `Layout: ${first}.`)
        : 'Use: /gauge layout original|rows|classic|lines|bars   (rows: packed; classic: one line per item; lines: thin text)'
    case 'barstyle':
      return has(BAR_STYLES, first)
        ? done({ ...prefs, barStyle: first as Prefs['barStyle'] }, `Bar style: ${first}.`)
        : `Use: /gauge barstyle ${Object.keys(BAR_STYLES).join('|')}`
    case 'place':
      return first === 'above' || first === 'below'
        ? done(
            { ...prefs, place: first },
            first === 'above'
              ? 'The strip sits above the message box.'
              : 'The strip sits below the message box. If it does not show there, run /gauge place above.',
          )
        : 'Use: /gauge place above|below   (above or below the message box)'
    case 'barempty':
      return first === 'dim' || /^#[0-9a-f]{6}$/i.test(first)
        ? done(
            { ...prefs, barEmpty: first === 'dim' ? '' : first.toLowerCase() },
            `Empty part of the bars: ${first}.`,
          )
        : 'Use: /gauge barempty dim|#rrggbb   (the unfilled part of every bar)'
    case 'barbold':
      return first === 'on' || first === 'off'
        ? done({ ...prefs, barBold: first === 'on' }, `Bold filled bars: ${first}.`)
        : 'Use: /gauge barbold on|off'
    case 'surface':
    case 'background':
      return SURFACE_ORDER.includes(first)
        ? done({ ...prefs, surface: first }, `Background: ${first}.`)
        : `Use: /gauge surface ${SURFACE_ORDER.join('|')}`
    case 'btnbox':
      return first === 'on' || first === 'off'
        ? done({ ...prefs, btnBox: first === 'on' }, `Boxes around the buttons: ${first}. (Off keeps the strip short, so it fits.)`)
        : 'Use: /gauge btnbox on|off'
    case 'btnbold':
      return first === 'on' || first === 'off'
        ? done({ ...prefs, btnBold: first === 'on' }, `Bold button text: ${first}.`)
        : 'Use: /gauge btnbold on|off'
    case 'barsmooth':
      return first === 'off' || first === 'slim' || first === 'medium' || first === 'thick'
        ? done({ ...prefs, barSmooth: first }, `Smooth bars: ${first}.`)
        : 'Use: /gauge barsmooth off|slim|medium|thick   (a drawn, rounded bar instead of text characters)'
    case 'barthick':
      return first === 'normal' || first === 'thick' || first === 'heavy'
        ? done({ ...prefs, barThick: first }, `Bar thickness: ${first}.`)
        : 'Use: /gauge barthick normal|thick|heavy'
    case 'colors': {
      const group = first
      const state = second.toLowerCase()
      if ((group === 'pc' || group === 'claude') && (state === 'on' || state === 'off')) {
        return done(
          { ...prefs, [group === 'pc' ? 'colorPc' : 'colorClaude']: state === 'on' },
          `Colors that follow ${group === 'pc' ? 'CPU/GPU/RAM load and temperature' : "Claude's limits and context"}: ${state}.`,
        )
      }
      return 'Use: /gauge colors pc|claude on|off   (colors that change with use, temperature or limits)'
    }
    case 'chipcolor':
      return first === 'ok' || /^#[0-9a-f]{6}$/i.test(first)
        ? done(
            { ...prefs, chipColor: first === 'ok' ? 'ok' : first.toLowerCase() },
            `Top apps color: ${first === 'ok' ? 'the theme color' : first}.`,
          )
        : 'Use: /gauge chipcolor ok|#rrggbb'
    case 'barwidth': {
      const next = cleanPrefs({ ...prefs, barWidth: Number(first) })
      return done(next, `Bar width: ${next.barWidth}.`)
    }
    case 'iconset':
      return first === 'emoji' || first === 'glyphs'
        ? done({ ...prefs, iconSet: first, names: Object.fromEntries(Object.entries(prefs.names).filter(([key]) => !key.startsWith('icon:'))) }, `Icon set: ${first}.`)
        : 'Use: /gauge iconset emoji|glyphs'
    case 'icon': {
      const symbol = args.trim().split(/\s+/).slice(2).join(' ')
      if (first === '' || symbol === '') return 'Use: /gauge icon <key> <symbol>   (symbol "none" hides it)'
      const names = { ...prefs.names, [`icon:${first}`]: symbol === 'none' ? ' ' : symbol }
      return done(cleanPrefs({ ...prefs, names }), `Icon for ${first}: ${symbol}`)
    }
    case 'name': {
      const text = args.trim().split(/\s+/).slice(2).join(' ')
      if (first === '' || text === '') return 'Use: /gauge name <label> <text>   e.g. /gauge name Weekly Week'
      return done(cleanPrefs({ ...prefs, names: { ...prefs.names, [`label:${first}`]: text } }), `${first} is now called ${text}.`)
    }
    case 'color': {
      if (!['ok', 'warn', 'high'].includes(first) || !/^#[0-9a-f]{6}$/i.test(second)) {
        return 'Use: /gauge color ok|warn|high #rrggbb'
      }
      const colors = { ...prefs.colors, [first]: second.toLowerCase() }
      return done({ ...prefs, colors, theme: 'custom' }, `Color ${first}: ${second}. Theme is custom now.`)
    }
    case 'details':
      await $.ui.open({ id: DETAILS_PANE, title: 'Usage details' })
      return 'Details opened.'
    case 'panel':
      await $.ui.open({ id: LIVE_PANE, title: 'Live PC readings' })
      return 'Side panel opened.'
    case 'icons':
      return first === 'on' || first === 'off'
        ? done({ ...prefs, icons: first === 'on' }, `Icons are ${first}.`)
        : 'Use: /gauge icons on|off'
    case 'speed': {
      const ms = Number(first)
      if (![250, 500, 1000].includes(ms)) {
        return 'Use: /gauge speed 250|500|1000   (milliseconds between updates)'
      }
      speedMs = ms
      void startSamplers($)
      return done({ ...prefs, speedMs: ms }, `Updates every ${ms} ms.`)
    }
    case 'units':
      return first === 'bytes' || first === 'bits'
        ? done({ ...prefs, units: first }, `Network units: ${first}.`)
        : 'Use: /gauge units bytes|bits'
    case 'resets':
      return first === 'exact' || first === 'countdown'
        ? done({ ...prefs, resets: first }, `Reset times: ${first}.`)
        : 'Use: /gauge resets countdown|exact'
    case 'path':
      return first === 'full' || first === 'short'
        ? done({ ...prefs, path: first }, `Folder path: ${first}.`)
        : 'Use: /gauge path full|short'
    case 'warn':
    case 'high': {
      const value = Number(first)
      if (!Number.isFinite(value) || value < 1 || value > 100) return `Use: /gauge ${word} <1-100>`
      const next = cleanPrefs({ ...prefs, [word]: Math.round(value) })
      return done(next, `Levels: warn ${next.warn}%, high ${next.high}%.`)
    }
    case 'temps': {
      const next = cleanPrefs({ ...prefs, tempWarn: Number(first), tempHigh: Number(second) })
      return done(next, `Hot levels: ${next.tempWarn}°C and ${next.tempHigh}°C.`)
    }
    case 'beepfrom': {
      const next = cleanPrefs({ ...prefs, beepFrom: Number(first) })
      next.alerts = { ...next.alerts, gpu_temp: { ...next.alerts.gpu_temp!, steps: legacySteps(next.beepFrom, next.beepStep) } }
      return done(next, `Beeps start at ${next.beepFrom}°C, then every ${next.beepStep}°C.`)
    }
    case 'overheat':
      if (first === 'cancel') {
        const wasActive = cancelOverheat()
        return wasActive
          ? 'Overheat action cancelled. It stays off until the PC has cooled down.'
          : 'Nothing was counting down. The action stays off until the PC has cooled down.'
      }
      return first === 'off' || first === 'sleep' || first === 'hibernate' || first === 'shutdown'
        ? done(
            { ...prefs, overheatAction: first },
            first === 'off'
              ? 'Overheat protection is off.'
              : `At ${prefs.overheatTemp}°C for 10 s you get a 30 s warning, then ${first}. It cancels if the PC cools.`,
          )
        : 'Use: /gauge overheat off|sleep|hibernate|shutdown'
    case 'overheattemp': {
      const next = cleanPrefs({ ...prefs, overheatTemp: Number(first) })
      return done(next, `Overheat action at ${next.overheatTemp}°C.`)
    }
    case 'logsec': {
      const next = cleanPrefs({ ...prefs, logSec: Number(first) })
      return done(next, `The sensor log is written every ${next.logSec} s (turn on temp_log).`)
    }
    case 'save':
      return saveLook($)
    case 'restore':
      return restoreLook($, first === 'start' ? 'start' : 'saved')
    case 'undo':
      return stepHistory($, 'undo')
    case 'redo':
      return stepHistory($, 'redo')
    case 'alert': {
      const parts = args.trim().split(/\s+/).slice(1)
      const usage = [
        'Use: /gauge alert                         list every item',
        '     /gauge alert <item> on|off           watch it or not',
        '     /gauge alert <item> popup on|off     the pop-up',
        '     /gauge alert <item> beep on|off      the beeps',
        '     /gauge alert <item> steps 50:1 55:2 60:3   at 50 = 1 beep, at 55 = 2 beeps, at 60 = 3 beeps',
        '     /gauge alert popup|beep on|off       the pop-up or beeps for every item',
        '     /gauge alert <item> try 57           plays what happens at that value (to hear your steps)',
        `Items: ${ALERT_METRICS.map(one => one.id).join(', ')} (also temp, mem)`,
      ].join('\n')
      if (parts.length === 0) return [...ALERT_METRICS.map(one => describeAlert(prefs, one.id)), '', usage].join('\n')
      const head = (parts[0] ?? '').toLowerCase()
      if ((head === 'popup' || head === 'beep') && (parts[1] === 'on' || parts[1] === 'off')) {
        const isOn = parts[1] === 'on'
        const alerts = Object.fromEntries(
          Object.entries(prefs.alerts).map(([id, rule]) => [id, { ...rule, [head]: isOn }]),
        ) as Record<string, AlertRule>
        return done({ ...prefs, alerts }, `${head === 'popup' ? 'Pop-ups' : 'Beeps'} ${parts[1]} for every item.`)
      }
      const id = alertId(head)
      if (id === undefined) return usage
      const rule = prefs.alerts[id]!
      const setRule = (next: AlertRule) => done({ ...prefs, alerts: { ...prefs.alerts, [id]: next } }, describeAlert({ ...prefs, alerts: { ...prefs.alerts, [id]: next } }, id))
      const verb = (parts[1] ?? '').toLowerCase()
      if (verb === 'on' || verb === 'off') return setRule({ ...rule, on: verb === 'on' })
      if ((verb === 'popup' || verb === 'beep') && (parts[2] === 'on' || parts[2] === 'off')) {
        return setRule({ ...rule, [verb]: parts[2] === 'on' })
      }
      if (verb === 'try') {
        const value = Number(parts[2])
        if (!Number.isFinite(value)) return `Use: /gauge alert ${id} try <value>   (plays what happens when it reaches that value)`
        const metric = ALERT_METRICS.find(one => one.id === id)!
        const level = rule.steps.filter(one => value >= one.at).length
        const step = rule.steps[level - 1]
        if (step === undefined) return `${metric.label} at ${value}${metric.unit}: below the first step (${rule.steps[0]?.at}${metric.unit}), nothing happens.`
        const plan = alertPlan(prefs, rule, step)
        announceAlert($, metric.label, value, metric.unit, step, plan)
        return `${metric.label} at ${value}${metric.unit}: step ${step.at}${metric.unit}, ${plan.isBeep ? `${step.beeps} beep${step.beeps === 1 ? '' : 's'}` : 'no beep'}, ${plan.isPopup ? 'pop-up shown' : 'no pop-up'}.`
      }
      if (verb === 'steps') {
        const words = parts.slice(2).join(' ').split(/[\s,;]+/).filter(one => one !== '')
        const parsed = words.map(one => /^(\d+)[:=x](\d+)$/.exec(one))
        if (words.length === 0 || parsed.some(one => one === null)) return usage
        const steps = cleanSteps(parsed.map(one => ({ at: Number(one![1]), beeps: Number(one![2]) })))
        if (steps.length !== words.length) return `Each step is <value 1-120>:<beeps 0-${MAX_BEEPS}>, at most ${MAX_ALERT_STEPS} steps, each value once.`
        return setRule({ ...rule, steps })
      }
      return describeAlert(prefs, id) + '\n' + usage
    }
    case 'testbeep':
      await beep($, 1)
      await beep($, 2)
      return 'One beep, then two.'
    case 'beepstep': {
      const next = cleanPrefs({ ...prefs, beepStep: Number(first) })
      next.alerts = { ...next.alerts, gpu_temp: { ...next.alerts.gpu_temp!, steps: legacySteps(next.beepFrom, next.beepStep) } }
      return done(next, `Beeps every ${next.beepStep}°C after ${next.beepFrom}°C.`)
    }
    case 'apps': {
      const next = cleanPrefs({ ...prefs, apps: Number(first) })
      return done(next, `Top apps listed: ${next.apps}.`)
    }
    case 'show':
    case 'hide': {
      if (!isRow(first)) return `Rows: ${ROWS.join(', ')}`
      const rest = prefs.hidden.filter(id => id !== first)
      return done(
        { ...prefs, hidden: word === 'hide' ? [...rest, first] : rest },
        `${first} is ${word === 'hide' ? 'hidden' : 'shown'}.`,
      )
    }
    case 'pcbar': {
      const how = second === 'up' || second === 'down' || second === 'left' || second === 'right' ? second : undefined
      if (!PC_BARS.includes(first) || how === undefined) {
        return `Use: /gauge pcbar <${PC_BARS.join('|')}> up|down|left|right   (the Card's PC bars)`
      }
      return done({ ...prefs, pcLayout: movePcBar(prefs.pcLayout, first, how) }, `${PC_BAR_NAMES[first] ?? first}: ${how}.`)
    }
    case 'move': {
      const from = prefs.order.indexOf(first)
      const to = from + (second === 'up' ? -1 : second === 'down' ? 1 : 0)
      if (from < 0 || to < 0 || to >= prefs.order.length || to === from) {
        return 'Use: /gauge move <row> up|down'
      }
      const order = prefs.order.filter(id => id !== first)
      order.splice(to, 0, first)
      return done({ ...prefs, order }, `Moved ${first} ${second}.`)
    }
    case 'preset': {
      if (first === 'original') {
        // Folder and branch at the top, real bars, then plain text lines.
        const features = {
          ...defaultFeatures(),
          hdr_folder: true,
          hdr_git: true,
          hdr_changed: true,
          hdr_unpublished: true,
          btn_details: true,
          cpu_load: false,
          gpu_load: true,
          gpu_temp: true,
          gpu_mem: true,
          ram_text: true,
          ram_bar: false,
          disk_space: true,
        }
        return done(
          { ...prefs, layout: 'original', path: 'full', icons: true, isCompact: false, hidden: [], features },
          'Preset original: folder, bars, last turn, today and the PC line, in that order. Every part is still a switch.',
        )
      }
      if (first === 'card') {
        // The card: every row on, drawn bars, one rounded box.
        const features = { ...prefs.features, ...CARD_FEATURES }
        return done(
          { ...prefs, layout: 'card', barSmooth: prefs.barSmooth === 'off' ? 'medium' : prefs.barSmooth, isCompact: false, hidden: [], features },
          'Preset card: the whole dashboard in one rounded box. Every row is still a switch; Undo brings your old look back.',
        )
      }
      if (first === 'default') {
        return done(
          {
            ...prefs,
            layout: 'card',
            isCompact: false,
            icons: true,
            iconSet: 'emoji',
            barStyle: 'line',
            barWidth: 10,
            barEmpty: '',
            barBold: false,
            barThick: 'normal',
            surface: 'system',
            barSmooth: 'medium',
            colorPc: true,
            colorClaude: true,
            chipColor: 'ok',
            theme: 'blue',
            size: 'footnote',
            path: 'short',
            hidden: [],
            order: [...ROWS],
            pcLayout: DEFAULT_PREFS.pcLayout,
            features: firstLookFeatures(),
          },
          'Preset default: the first look, as it was built (the Card dashboard). Undo brings your settings back.',
        )
      }
      if (first === 'clear') {
        return done(
          {
            ...prefs,
            layout: 'rows',
            isCompact: false,
            barStyle: 'cells',
            barWidth: 12,
            barBold: true,
            barEmpty: '#9ca3af',
            chipColor: 'ok',
          },
          'Preset clear: bold filled bars, a visible empty part, a colored Top apps link.',
        )
      }
      const preset = has(PRESETS, first) ? PRESETS[first] : undefined
      if (preset === undefined) return 'Use: /gauge preset default|clear|original|minimal|balanced|everything'
      const features =
        preset.features === 'all'
          ? Object.fromEntries(FEATURE_KEYS.map(key => [key, true]))
          : defaultFeatures()
      return done({ ...prefs, hidden: preset.hidden, features }, `Preset: ${first}.`)
    }
    case 'modelnames':
      return first === 'auto' || first === 'short' || first === 'full'
        ? done({ ...prefs, modelNames: first }, `Model names: ${first}.`)
        : 'Use: /gauge modelnames auto|short|full   (short: Opus 5.5)'
    case 'budget': {
      const next = cleanPrefs({ ...prefs, budget: Number(first) })
      return done(next, `Session budget alert at $${next.budget} (turn on alert_budget).`)
    }
    case 'cachedrop': {
      const next = cleanPrefs({ ...prefs, cacheDrop: Number(first) })
      return done(next, `Cache alert when it falls ${next.cacheDrop} points (turn on alert_cache).`)
    }
    case 'ctxwarn': {
      const next = cleanPrefs({ ...prefs, ctxWarn: Number(first) })
      return done(next, `Context warning from ${next.ctxWarn}%.`)
    }
    case 'maxagents': {
      const next = cleanPrefs({ ...prefs, maxAgents: Number(first) })
      return done(next, `Agent rows: up to ${next.maxAgents}.`)
    }
    case 'voice':
      return done(
        { ...prefs, voice: args.trim().split(/\s+/).slice(1).join(' ') },
        first === '' ? 'Speech uses the default voice.' : `Speech voice: ${args.trim().split(/\s+/).slice(1).join(' ')}`,
      )
    case 'prompt': {
      const text = args.trim().split(/\s+/).slice(2).join(' ')
      if (first === 'add' && text !== '') {
        return done(cleanPrefs({ ...prefs, prompts: [...prefs.prompts, text] }), 'Saved. Turn on btn_prompts to see its button.')
      }
      if (first === 'clear') return done({ ...prefs, prompts: [] }, 'Saved prompts cleared.')
      if (first === 'list') return prefs.prompts.length === 0 ? 'No saved prompts.' : prefs.prompts.map((one, i) => `${i + 1}. ${one}`).join('\n')
      return 'Use: /gauge prompt add <text> | list | clear'
    }
    case 'project':
      return args.trim().split(/\s+/).slice(1).join(' ') === ''
        ? done(cleanPrefs({ ...prefs, names: Object.fromEntries(Object.entries(prefs.names).filter(([key]) => key !== 'label:project')) }), 'Folder name is shown as it is.')
        : done(cleanPrefs({ ...prefs, names: { ...prefs.names, 'label:project': args.trim().split(/\s+/).slice(1).join(' ') } }), 'Project name set.')
    case 'usage': {
      const pc = await read($, pcAtom)
      return pc === null
        ? 'No readings yet.'
        : `Data used (all adapters): today ${size(pc.usedToday ?? 0)}, 7 days ${size(pc.usedWeek ?? 0)}, this month ${size(pc.usedMonth ?? 0)}. Per-app use needs Administrator rights.`
    }
    case 'log': {
      const dir = (await $.process.hookEnv()).CLAUDE_PLUGIN_DATA
      return `Turn it on with /gauge on temp_log. Files: ${dir ?? '(unavailable)'}\\sensors-YYYY-MM-DD.csv, one a day (newest 30,000 rows), every ${prefs.logSec} s (/gauge logsec <n>).`
    }
    case 'reset':
      if (speedMs !== DEFAULT_PREFS.speedMs) {
        speedMs = DEFAULT_PREFS.speedMs
        void startSamplers($)
      }
      return done(DEFAULT_PREFS, 'Back to the defaults.')
    default:
      return HELP
  }
}

// ---------------------------------------------------------------- hooks

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    for (const timer of timers.splice(0)) timer.cancel()
    core = null
    extra = null
    nvidia.clear()
    cpuHistory = []
    gpuHistory = []
    lastTempLevel = 0
    lastBeepStep = 0

    await $.command.register({
      name: 'gauge',
      description: 'Settings for the gauge strip above the message box',
    })
    await update($, prefsAtom, () => DEFAULT_PREFS)
    const stored = await $.store.get('prefs')
    const loaded = cleanPrefs(stored)
    await update($, prefsAtom, () => loaded)
    speedMs = loaded.speedMs
    usage = obj(await $.store.get('usage')) as Record<string, number>
    await loadDays($, await $.clock.now())
    await loadWork($)

    timers.push(
      $.clock.every(TICK_MS, () => tick($, generation)),
      $.clock.every(GIT_TICK_MS, () => refreshGit($)),
      $.clock.every(1_000, () => fastTick($)),
      $.clock.every(1_000, async () => {
        const turn = await read($, turnAtom)
        if (turn.startedAt !== null) await update($, tickAtom, n => n + 1)
      }),
    )
    void startSamplers($)
    void tick($, generation)
    void refreshGit($)

    return next(e)
  })

  on('command.run', { command: 'gauge' }, async ($, e) => ({
    text: await runCommand($, e.args),
  }))

  on('prompt.submit', async ($, e, next) => {
    const now = await $.clock.now()
    const spent = (await $.session.usage().catch(() => null))?.cost?.usd ?? null
    await update($, turnAtom, turn => ({
      ...turn,
      prompts: turn.prompts + 1,
      startedAt: now,
      tool: '',
      toolCount: 0,
      costAtStart: spent,
    })).catch(() => undefined)
    failedTools = 0
    failedName = ''
    return next(e)
  })

  on('turn.start', async ($, e, next) => {
    if (e.agentId === undefined) currentTurnId = e.turnId
    return next(e)
  })

  on('tool.call', async ($, e, next) => {
    const name = String(e.tool)
    toolTotals = { ...toolTotals, [name]: (toolTotals[name] ?? 0) + 1 }
    void saveWork($)
    await update($, turnAtom, turn => ({
      ...turn,
      tool: name,
      toolCount: turn.toolCount + 1,
    })).catch(() => undefined)
    const result = await next(e)
    if ('isError' in result && result.isError === true) {
      failedTools += 1
      failedName = name
    }
    return result
  })

  on('turn.complete', async ($, e, next) => {
    // A helper agent's turn is not the person's turn.
    if (e.agentId !== undefined) return next(e)
    const now = await $.clock.now()
    const spent = (await $.session.usage().catch(() => null))?.cost?.usd ?? null
    const used = e.usage
    const total = used
      ? used.input_tokens + used.output_tokens + used.cache_read_input_tokens + used.cache_creation_input_tokens
      : 0
    const input = used
      ? used.input_tokens + used.cache_read_input_tokens + used.cache_creation_input_tokens
      : 0
    const cache = used && input > 0 ? (used.cache_read_input_tokens / input) * 100 : null
    let cost: number | null = null
    await update($, turnAtom, turn => {
      cost =
        spent !== null && turn.costAtStart !== null ? Math.max(0, spent - turn.costAtStart) : null
      return {
        ...turn,
        startedAt: null,
        tool: '',
        lastSeconds: Math.round(e.durationMs / 1000),
        lastModel: used?.model ?? turn.lastModel,
        lastCost: cost,
        lastCache: cache,
        endedAt: now,
      }
    }).catch(() => undefined)
    await addToday($, now, total, cost ?? 0).catch(() => undefined)
    recentTurns = [{ secs: Math.round(e.durationMs / 1000), usd: cost, tokens: total, model: used?.model, cache }, ...recentTurns].slice(0, 5)
    await saveWork($)
    const settings = await read($, prefsAtom)
    if (
      settings.features.alert_cache === true &&
      previousCache !== null &&
      cache !== null &&
      previousCache - cache >= settings.cacheDrop
    ) {
      $.ui.toast(`Cache hit fell from ${pct(previousCache)} to ${pct(cache)}`)
    }
    if (cache !== null) previousCache = cache
    await signal($, settings, 'turn', `Claude finished in ${Math.round(e.durationMs / 1000)}s`)
    void refreshGit($)
    return next(e)
  })

  // The settings panel: every gauge, one button each.
  on('ui.render', { component: 'Pane', requestId: SETTINGS_PANE }, async ($, e) => {
    const { Box, Text, Button } = $.ui.resolve(e)
    const prefs = await read($, prefsAtom)
    const sections = [...new Set(FEATURES.map(one => one[1]))]
    const mark = (isOn: boolean) => (isOn ? '[x]' : '[ ]')
    // Undo and Redo again beside each group of buttons, so there is no need to scroll back up.
    const historyBtns = (tag: string) => (
      <Box key={`hist-${tag}`} gap={1}>
        <Button
          key={`undo-${tag}`}
          label={`↶ Undo (${undoStack.length})`}
          onPress={() => {
            void stepHistory($, 'undo')
          }}
        />
        <Button
          key={`redo-${tag}`}
          label={`↷ Redo (${redoStack.length})`}
          onPress={() => {
            void stepHistory($, 'redo')
          }}
        />
      </Box>
    )

    return (
      <Box flexDirection="column" gap={1}>
        <Text weight="bold">Gauge settings (click to turn on or off)</Text>
        <Box gap={1} flexWrap="wrap">
          <Button
            key="undo"
            label={`↶ Undo (${undoStack.length})`}
            hotkey="z"
            onPress={() => {
              void stepHistory($, 'undo')
            }}
          />
          <Button
            key="redo"
            label={`↷ Redo (${redoStack.length})`}
            hotkey="y"
            onPress={() => {
              void stepHistory($, 'redo')
            }}
          />
          <Text dimColor>Press z or y here for undo or redo.</Text>
        </Box>
        <Text weight="bold">Keep a look, or go back</Text>
        <Box gap={1} flexWrap="wrap">
          <Button
            key="save-look"
            label="Save this look"
            onPress={() => {
              void saveLook($)
            }}
          />
          <Button
            key="restore-saved"
            label="Back to my saved look"
            onPress={() => {
              void restoreLook($, 'saved')
            }}
          />
          <Button
            key="restore-start"
            label="Back to before I changed anything"
            onPress={() => {
              void restoreLook($, 'start')
            }}
          />
          <Button
            key="restore-first"
            label="Back to First look"
            onPress={() => {
              void runCommand($, 'preset default')
            }}
          />
        </Box>
        <Text dimColor>Try anything, nothing is lost: Save keeps a look, the other buttons bring one back, and Undo takes back the last step.</Text>
        <Text dimColor>{NEEDS_ADMIN}</Text>
        <Box gap={2} alignItems="center"><Text weight="bold">Rows (on or off, and their order)</Text>{historyBtns('rows')}</Box>
        <Box flexDirection="column">
          {prefs.order.map(id => (
            <Box key={`rowbox-${id}`} gap={1}>
              <Button
                key={`row-${id}`}
                label={`${mark(!prefs.hidden.includes(id))} ${id}`}
                onPress={() => flipRow($, id)}
              />
              <Button key={`rowup-${id}`} label="▲" onPress={() => { void runCommand($, `move ${id} up`) }} />
              <Button key={`rowdown-${id}`} label="▼" onPress={() => { void runCommand($, `move ${id} down`) }} />
            </Box>
          ))}
        </Box>
        <Box gap={2} alignItems="center"><Text weight="bold">PC bars on the Card (order and side)</Text>{historyBtns('pcbars')}</Box>
        <Box gap={4} flexWrap="wrap">
          {(['left', 'right'] as const).map(side => (
            <Box key={`pcside-${side}`} flexDirection="column">
              <Text dimColor>{side === 'left' ? 'Left column' : 'Right column'}</Text>
              {prefs.pcLayout[side].map(id => (
                <Box key={`pcbar-${id}`} gap={1} alignItems="center">
                  <Box width={10}>
                    <Text>{PC_BAR_NAMES[id] ?? id}</Text>
                  </Box>
                  <Button key={`pcup-${id}`} label="▲" onPress={() => setPref($, { pcLayout: movePcBar(prefs.pcLayout, id, 'up') })} />
                  <Button key={`pcdown-${id}`} label="▼" onPress={() => setPref($, { pcLayout: movePcBar(prefs.pcLayout, id, 'down') })} />
                  <Button
                    key={`pcflip-${id}`}
                    label={side === 'left' ? 'to right ▶' : '◀ to left'}
                    onPress={() => setPref($, { pcLayout: movePcBar(prefs.pcLayout, id, side === 'left' ? 'right' : 'left') })}
                  />
                </Box>
              ))}
            </Box>
          ))}
        </Box>
        {sections.map(section => (
          <Box key={section} flexDirection="column">
            <Box gap={2} alignItems="center"><Text weight="bold">{section}</Text>{historyBtns(`s-${section}`)}</Box>
            <Box gap={1} flexWrap="wrap">
              {FEATURES.filter(one => one[1] === section).map(one => (
                <Button
                  key={one[0]}
                  label={`${mark(prefs.features[one[0]] === true)} ${one[2]}`}
                  onPress={() => flip($, one[0])}
                />
              ))}
            </Box>
          </Box>
        ))}
        <Text weight="bold">Where the strip sits</Text>
        <Box gap={1} flexWrap="wrap">
          <Button
            key="place-above"
            label={`${prefs.place === 'above' ? '[x]' : '[ ]'} Above the message box`}
            onPress={() => setPref($, { place: 'above' })}
          />
          <Button
            key="place-below"
            label={`${prefs.place === 'below' ? '[x]' : '[ ]'} Below the message box`}
            onPress={() => setPref($, { place: 'below' })}
          />
        </Box>
        <Box gap={2} alignItems="center"><Text weight="bold">Quick looks (one click each)</Text>{historyBtns('looks')}</Box>
        <Box gap={1} flexWrap="wrap">
          <Button key="look-first" label="First look (as built)" onPress={() => { void runCommand($, 'preset default') }} />
          <Button key="look-card" label="Card (full dashboard)" onPress={() => { void runCommand($, 'preset card') }} />
          <Button key="look-original" label="Original" onPress={() => { void runCommand($, 'preset original') }} />
          <Button key="look-clear" label="Clear (bold bars)" onPress={() => { void runCommand($, 'preset clear') }} />
          <Button key="look-rows" label="Rows" onPress={() => { void runCommand($, 'layout rows') }} />
          <Button key="look-lines" label="Thin text" onPress={() => { void runCommand($, 'layout lines') }} />
          <Button key="look-bars" label="Wide bars" onPress={() => { void runCommand($, 'layout bars') }} />
          <Button key="look-min" label="Minimal" onPress={() => { void runCommand($, 'preset minimal') }} />
        </Box>
        <Box gap={2} alignItems="center"><Text weight="bold">Background (the whole strip)</Text>{historyBtns('bg')}</Box>
        <Box gap={1} flexWrap="wrap">
          <Button key="bg-light" label={`${prefs.surface === 'light' ? '● ' : ''}Light`} onPress={() => setPref($, { surface: 'light' })} />
          <Button key="bg-system" label={`${prefs.surface === 'system' ? '● ' : ''}System (follow the app)`} onPress={() => setPref($, { surface: 'system' })} />
          <Button key="bg-dark" label={`${prefs.surface === 'dark' ? '● ' : ''}Dark`} onPress={() => setPref($, { surface: 'dark' })} />
          <Button key="btn-bold" label={`${mark(prefs.btnBold)} Bold button text`} onPress={() => setPref($, { btnBold: !prefs.btnBold })} />
          <Button key="btn-box" label={`${mark(prefs.btnBox)} Boxes around buttons`} onPress={() => setPref($, { btnBox: !prefs.btnBox })} />
          <Button
            key="bg-more"
            label={`More colors: ${['paper', 'midnight', 'forest', 'sunset', 'plum'].includes(prefs.surface) ? `● ${SURFACES[prefs.surface]?.label ?? ''}` : 'Paper, Midnight, Forest, Sunset, Plum'}`}
            onPress={() => {
              const more = ['paper', 'midnight', 'forest', 'sunset', 'plum']
              setPref($, { surface: more[(more.indexOf(prefs.surface) + 1) % more.length] ?? 'paper' })
            }}
          />
        </Box>
        <Text weight="bold">Look</Text>
        <Box gap={1} flexWrap="wrap">
          <Button
            key="layout"
            label={`Layout: ${prefs.layout}`}
            onPress={() =>
              setPref($, {
                layout: prefs.layout === 'rows' ? 'classic' : prefs.layout === 'classic' ? 'original' : prefs.layout === 'original' ? 'lines' : prefs.layout === 'lines' ? 'bars' : prefs.layout === 'bars' ? 'card' : 'rows',
              })
            }
          />
          <Button
            key="icons"
            label={`Icons: ${prefs.icons ? 'on' : 'off'}`}
            onPress={() => setPref($, { icons: !prefs.icons })}
          />
          <Button
            key="speed"
            label={`Updates: ${prefs.speedMs} ms`}
            onPress={() => runCommand($, `speed ${prefs.speedMs === 1000 ? 250 : prefs.speedMs === 500 ? 1000 : 500}`).then(() => undefined)}
          />
          <Button
            key="barstyle"
            label={`Bars: ${prefs.barStyle}`}
            onPress={() => {
              const names = Object.keys(BAR_STYLES) as Array<Prefs['barStyle']>
              setPref($, { barStyle: names[(names.indexOf(prefs.barStyle) + 1) % names.length] ?? 'line' })
            }}
          />
          <Button
            key="barwidth"
            label={`Bar width: ${prefs.barWidth}`}
            onPress={() => setPref($, { barWidth: prefs.barWidth >= 16 ? 6 : prefs.barWidth + 2 })}
          />
          <Button
            key="barempty"
            label={`Empty part: ${prefs.barEmpty === '' ? 'dim' : prefs.barEmpty}`}
            onPress={() => {
              const choices = ['', '#9ca3af', '#d1d5db', '#4b5563']
              setPref($, { barEmpty: choices[(choices.indexOf(prefs.barEmpty) + 1) % choices.length] ?? '' })
            }}
          />
          <Button
            key="barbold"
            label={`Bold filled part: ${prefs.barBold ? 'on' : 'off'}`}
            onPress={() => setPref($, { barBold: !prefs.barBold })}
          />
          <Button
            key="barsmooth"
            label={`Smooth bar (drawn, rounded): ${prefs.barSmooth}`}
            onPress={() =>
              setPref($, {
                barSmooth: prefs.barSmooth === 'off' ? 'slim' : prefs.barSmooth === 'slim' ? 'medium' : prefs.barSmooth === 'medium' ? 'thick' : 'off',
              })
            }
          />
          <Button
            key="barthick"
            label={`Bar thickness: ${prefs.barThick}`}
            onPress={() =>
              setPref($, { barThick: prefs.barThick === 'normal' ? 'thick' : prefs.barThick === 'thick' ? 'heavy' : 'normal' })
            }
          />
          <Button
            key="colorpc"
            label={`Colors by PC load and temperature: ${prefs.colorPc ? 'on' : 'off'}`}
            onPress={() => setPref($, { colorPc: !prefs.colorPc })}
          />
          <Button
            key="colorclaude"
            label={`Colors by Claude limits and context: ${prefs.colorClaude ? 'on' : 'off'}`}
            onPress={() => setPref($, { colorClaude: !prefs.colorClaude })}
          />
          <Button
            key="chipcolor"
            label={`Top apps color: ${prefs.chipColor === 'ok' ? 'theme' : prefs.chipColor}`}
            onPress={() => {
              const choices = ['ok', '#ffffff', '#111827', '#9ca3af']
              setPref($, { chipColor: choices[(choices.indexOf(prefs.chipColor) + 1) % choices.length] ?? 'ok' })
            }}
          />
          <Button
            key="iconset"
            label={`Icon set: ${prefs.iconSet}`}
            onPress={() => setPref($, { iconSet: prefs.iconSet === 'emoji' ? 'glyphs' : 'emoji' })}
          />
          <Button
            key="theme"
            label={`Colors: ${prefs.theme}`}
            onPress={() => {
              const names = Object.keys(THEMES)
              const at = names.indexOf(prefs.theme)
              setPref($, { theme: names[(at + 1) % names.length] ?? 'blue' })
            }}
          />
          <Button
            key="original"
            label="Apply the original look"
            onPress={() => {
              void runCommand($, 'preset original')
            }}
          />
          <Button
            key="modelnames"
            label={`Model names: ${prefs.modelNames}`}
            onPress={() => setPref($, { modelNames: prefs.modelNames === 'auto' ? 'short' : prefs.modelNames === 'short' ? 'full' : 'auto' })}
          />
          <Button
            key="panel"
            label="Open side panel"
            onPress={() => {
              void $.ui.open({ id: LIVE_PANE, title: 'Live PC readings' })
            }}
          />
          <Button
            key="units"
            label={`Network units: ${prefs.units}`}
            onPress={() => setPref($, { units: prefs.units === 'bytes' ? 'bits' : 'bytes' })}
          />
          <Button
            key="size"
            label={`Text size: ${prefs.size === 'caption' ? 'small' : prefs.size === 'body' ? 'large' : 'normal'}`}
            onPress={() =>
              setPref($, {
                size: prefs.size === 'caption' ? 'footnote' : prefs.size === 'footnote' ? 'body' : 'caption',
              })
            }
          />
          <Button
            key="resets"
            label={`Reset times: ${prefs.resets}`}
            onPress={() => setPref($, { resets: prefs.resets === 'countdown' ? 'exact' : 'countdown' })}
          />
        </Box>
        <Text weight="bold">Temperature (GPU)</Text>
        <Box flexDirection="column">
          {([
            ['tempWarn', 'Warm from', 20, 120, 5],
            ['tempHigh', 'Very hot from', 20, 120, 5],

            ['overheatTemp', 'Overheat action at', 60, 120, 5],

          ] as const).map(([key, label, low, high, amount]) => (
            <Box key={key} gap={1}>
              <Text>{label}: {prefs[key]}°C</Text>
              <Button
                key={`${key}-minus`}
                label={`−${amount}`}
                onPress={() => setPref($, { [key]: Math.max(low, prefs[key] - amount) })}
              />
              <Button
                key={`${key}-plus`}
                label={`+${amount}`}
                onPress={() => setPref($, { [key]: Math.min(high, prefs[key] + amount) })}
              />
            </Box>
          ))}
          <Box gap={1}>
            <Button
              key="beep-switch"
              label={`${mark(prefs.features.temp_beep === true)} Beeps (all items)`}
              onPress={() => flip($, 'temp_beep')}
            />
            <Button
              key="testbeep"
              label="Test the beep"
              onPress={() => {
                void beep($, 1)
              }}
            />
            <Button
              key="overheat"
              label={`Overheat: ${prefs.overheatAction}`}
              onPress={() => setPref($, { overheatAction: prefs.overheatAction === 'off' ? 'sleep' : prefs.overheatAction === 'sleep' ? 'hibernate' : prefs.overheatAction === 'hibernate' ? 'shutdown' : 'off' })}
            />
            <Button
              key="overheat-cancel"
              label="Cancel the overheat action"
              onPress={() => {
                cancelOverheat()
                $.ui.toast('Overheat action cancelled until the PC cools down')
              }}
            />
            <Button
              key="logsec"
              label={`Log every ${prefs.logSec}s`}
              onPress={() => setPref($, { logSec: prefs.logSec >= 60 ? 2 : prefs.logSec < 10 ? 10 : prefs.logSec * 2 })}
            />
            <Button
              key="popup-switch"
              label={`${mark(prefs.features.temp_alert === true)} Pop-ups (all items)`}
              onPress={() => flip($, 'temp_alert')}
            />
          </Box>
        </Box>
        <Text weight="bold">Alerts: each item has its own pop-up, beeps and steps</Text>
        <Text dimColor>At each step the item beeps that many times (0 = pop-up only).</Text>
        <Box flexDirection="column">
          {ALERT_METRICS.map(metric => {
            const rule = prefs.alerts[metric.id]
            if (rule === undefined) return null
            const id = metric.id
            return (
              <Box key={`al-${id}`} flexDirection="column">
                <Box gap={1}>
                  <Text weight="bold">{metric.label}</Text>
                  <Button key={`al-on-${id}`} label={`${mark(rule.on)} Watch`} onPress={() => editAlert($, id, r => ({ ...r, on: !r.on }))} />
                  <Button key={`al-pop-${id}`} label={`${mark(rule.popup)} Pop-up`} onPress={() => editAlert($, id, r => ({ ...r, popup: !r.popup }))} />
                  <Button key={`al-beep-${id}`} label={`${mark(rule.beep)} Beep`} onPress={() => editAlert($, id, r => ({ ...r, beep: !r.beep }))} />
                  {rule.steps.length < MAX_ALERT_STEPS && (
                    <Button
                      key={`al-add-${id}`}
                      label="Add a step"
                      onPress={() =>
                        editAlert($, id, r => {
                          const top = r.steps[r.steps.length - 1]
                          const at = Math.min(120, (top?.at ?? 45) + 5)
                          return { ...r, steps: [...r.steps, { at, beeps: Math.min(MAX_BEEPS, (top?.beeps ?? 0) + 1) }] }
                        })
                      }
                    />
                  )}
                </Box>
                {rule.steps.map((step, index) => (
                  <Box key={`al-step-${id}-${index}`} gap={1}>
                    <Text>{`  at ${step.at}${metric.unit} → ${step.beeps} beep${step.beeps === 1 ? '' : 's'}`}</Text>
                    <Button
                      key={`al-at-minus-${id}-${index}`}
                      label="−5"
                      onPress={() => editAlert($, id, r => ({ ...r, steps: r.steps.map((one, at) => (at === index ? { ...one, at: Math.max(1, one.at - 5) } : one)) }))}
                    />
                    <Button
                      key={`al-at-plus-${id}-${index}`}
                      label="+5"
                      onPress={() => editAlert($, id, r => ({ ...r, steps: r.steps.map((one, at) => (at === index ? { ...one, at: Math.min(120, one.at + 5) } : one)) }))}
                    />
                    <Button
                      key={`al-b-minus-${id}-${index}`}
                      label="−beep"
                      onPress={() => editAlert($, id, r => ({ ...r, steps: r.steps.map((one, at) => (at === index ? { ...one, beeps: Math.max(0, one.beeps - 1) } : one)) }))}
                    />
                    <Button
                      key={`al-b-plus-${id}-${index}`}
                      label="+beep"
                      onPress={() => editAlert($, id, r => ({ ...r, steps: r.steps.map((one, at) => (at === index ? { ...one, beeps: Math.min(MAX_BEEPS, one.beeps + 1) } : one)) }))}
                    />
                    {rule.steps.length > 1 && (
                      <Button
                        key={`al-del-${id}-${index}`}
                        label="Remove"
                        onPress={() => editAlert($, id, r => ({ ...r, steps: r.steps.filter((_, at) => at !== index) }))}
                      />
                    )}
                  </Box>
                ))}
              </Box>
            )
          })}
        </Box>
        <Text dimColor>{'More: /gauge alert · /gauge color ok|warn|high #rrggbb · /gauge icon <key> <symbol> · /gauge name <label> <text>'}</Text>
      </Box>
    )
  })

  // The side panel: every figure at once, whatever the strip shows.
  on('ui.render', { component: 'Pane', requestId: LIVE_PANE }, async ($, e) => {
    const { Box, Text } = $.ui.resolve(e)
    const prefs = await read($, prefsAtom)
    const pc = await read($, pcAtom)
    await read($, tickAtom)
    if (pc === null) return <Text dimColor>Waiting for the first reading…</Text>
    const kindOf = (value: number, warn = prefs.warn, high = prefs.high): 'ok' | 'warn' | 'high' =>
      !prefs.colorPc ? 'ok' : value >= high ? 'high' : value >= warn ? 'warn' : 'ok'
    const line = (label: string, percent: number, text: string, warn?: number, high?: number) => {
      const parts = barParts(prefs, percent, 12)
      return (
        <Text key={label}>
          {iconFor(prefs, label)} {label.padEnd(5)} <Text color={tint(prefs, kindOf(percent, warn, high))} {...fillProps(prefs)}>{parts.on}</Text><Text {...emptyProps(prefs)}>{parts.off}</Text> {text}
        </Text>
      )
    }
    const rows: RenderChildren[] = []
    if (pc.cpuLoad !== undefined) {
      rows.push(line('CPU', pc.cpuLoad, `${pct(pc.cpuLoad)}${pc.cpuMhz !== undefined ? `  ${(pc.cpuMhz / 1000).toFixed(2)} GHz` : ''}`))
    }
    for (const gpu of pc.gpus) {
      const heat = gpu.tempC !== undefined ? `  ${Math.round(gpu.tempC)}°C` : ''
      const mem = gpu.memUsedMb !== undefined && gpu.memTotalMb !== undefined ? `  ${gb(gpu.memUsedMb / 1024)}/${gb(gpu.memTotalMb / 1024)} VRAM` : ''
      const power = gpu.watts !== undefined ? `  ${Math.round(gpu.watts)} W` : ''
      rows.push(line('GPU', gpu.load, `${pct(gpu.load)}${heat}${mem}${power}`))
      if (gpu.tempC !== undefined) {
        rows.push(line('Temp', Math.min(100, gpu.tempC), `${Math.round(gpu.tempC)}°C`, prefs.tempWarn, prefs.tempHigh))
      }
    }
    if (pc.ramUsedGb !== undefined && pc.ramTotalGb !== undefined) {
      rows.push(line('RAM', (pc.ramUsedGb / pc.ramTotalGb) * 100, `${gb(pc.ramUsedGb)}/${gb(pc.ramTotalGb)}`))
    }
    for (const disk of pc.disks) {
      const used = disk.totalGb - disk.freeGb
      rows.push(
        <Text key={`d-${disk.name}`} dimColor>
          {disk.name} {gb(used)}/{gb(disk.totalGb)} used{disk.busy !== undefined ? ` · busy ${pct(disk.busy)}` : ''}
          {disk.readBps !== undefined ? ` · read ${rate(disk.readBps, prefs.units)}` : ''}
          {disk.writeBps !== undefined ? ` · write ${rate(disk.writeBps, prefs.units)}` : ''}
        </Text>,
      )
    }
    if (pc.downBps !== undefined && pc.upBps !== undefined) {
      rows.push(<Text key="net">Net ↓ {rate(pc.downBps, prefs.units)}  ↑ {rate(pc.upBps, prefs.units)}</Text>)
    }
    if (pc.usedToday !== undefined) {
      rows.push(
        <Text key="data" dimColor>
          Data today {gb(pc.usedToday / 1e9)}{pc.usedWeek !== undefined ? ` · week ${gb(pc.usedWeek / 1e9)}` : ''}{pc.usedMonth !== undefined ? ` · month ${gb(pc.usedMonth / 1e9)}` : ''}
        </Text>,
      )
    }
    if (pc.batteryPct !== undefined) {
      rows.push(<Text key="bat">Battery {pct(pc.batteryPct)}{pc.isCharging === true ? ' charging' : ''}</Text>)
    }
    const apps = (title: string, list: AppInfo[], unit: (value: number) => string) =>
      list.length === 0 ? null : (
        <Box key={title} flexDirection="column">
          <Text weight="bold">{title}</Text>
          {list.slice(0, prefs.apps).map(one => (
            <Text key={one.name}>
              {one.name} {unit(one.value)}
            </Text>
          ))}
        </Box>
      )
    return (
      <Box flexDirection="column" gap={1}>
        <Box flexDirection="column">{rows}</Box>
        {apps('Top apps (CPU)', pc.topCpu, value => pct(value))}
        {apps('Top apps (memory)', pc.topMemory, value => gb(value / 1024))}
        <Text dimColor>
          CPU temperature needs Administrator, so it is not shown. Top apps need the top_hover, top_cpu or top_memory gauge on.
        </Text>
      </Box>
    )
  })

  // Usage details: the context in parts, both limits, cost and cache.
  on('ui.render', { component: 'Pane', requestId: DETAILS_PANE }, async ($, e) => {
    const { Box, Text } = $.ui.resolve(e)
    const prefs = await read($, prefsAtom)
    const turn = await read($, turnAtom)
    const today = await read($, todayAtom)
    await read($, tickAtom)
    const info = await $.session.usage({ breakdown: 'summary' })
    const now = await $.clock.now()
    const cells = (percent: number) => {
      const parts = barParts(prefs, percent, 14)
      return [
        <Text key="on" color={tint(prefs, claudeLevel(prefs, percent))} {...fillProps(prefs)}>{parts.on}</Text>,
        <Text key="off" {...emptyProps(prefs)}>{parts.off}</Text>,
      ]
    }
    const limits = info.rateLimits.map(one => (
      <Text key={one.kind}>
        {one.kind === 'five_hour' ? '5-hour' : one.kind === 'seven_day' ? 'Weekly' : one.kind} {cells(one.percentUsed)} {pct(one.percentUsed)}
        {one.resetsAt !== undefined && Number.isFinite(Date.parse(one.resetsAt)) ? `  resets in ${span(Date.parse(one.resetsAt) - now)}` : ''}
      </Text>
    ))
    const parts = info.context.breakdown?.categories ?? []
    const total = info.context.breakdown?.rawMaxTokens ?? info.context.window
    return (
      <Box flexDirection="column" gap={1}>
        <Box flexDirection="column">
          <Text weight="bold">Limits</Text>
          {limits.length > 0 ? limits : <Text dimColor>No reading yet</Text>}
        </Box>
        <Box flexDirection="column">
          <Text weight="bold">
            Context {info.context.percent !== undefined ? pct(info.context.percent) : ''}
            {info.context.tokens !== undefined ? `  ${tokens(info.context.tokens)} / ${tokens(info.context.window)}` : ''}
          </Text>
          {parts.map(one => (
            <Text key={one.name} dimColor={one.tokens === 0}>
              {one.name.padEnd(24)} {cells(total > 0 ? (one.tokens / total) * 100 : 0)} {tokens(one.tokens)}
            </Text>
          ))}
        </Box>
        <Box flexDirection="column">
          <Text weight="bold">Spend (estimates, not a bill)</Text>
          {info.cost !== undefined && <Text>This session ${info.cost.usd.toFixed(2)}</Text>}
          {turn.lastCost !== null && <Text>Last turn ${turn.lastCost.toFixed(2)}{turn.lastModel !== '' ? ` on ${turn.lastModel}` : ''}</Text>}
          <Text>Today {today.turns} turns · {tokens(today.tokens)} tokens · ${today.usd.toFixed(2)}</Text>
        </Box>
        <Box flexDirection="column">
          <Text weight="bold">Prompt cache</Text>
          <Text>
            {info.promptCache?.isWarm === true && info.promptCache.expiresAt !== undefined
              ? `Warm, ${span(info.promptCache.expiresAt - now)} left (${info.promptCache.ttl})`
              : 'Cold: the next message re-reads the whole conversation'}
            {turn.lastCache !== null ? `  · last turn read ${pct(turn.lastCache)} from cache` : ''}
          </Text>
        </Box>
      </Box>
    )
  })

  // The same strip is drawn above the message box (AbovePrompt) or below it,
  // in the hint line (PromptHint): the person's `place` setting picks one.
  for (const component of ['AbovePrompt', 'PromptHint', 'Pane'] as const) {
  // The hint line and the panel take the same tree; their props differ, which this hook never reads.
  const matcher = component === 'Pane' ? { component, requestId: FULL_PANE } : { component }
  on('ui.render', matcher as { component: 'AbovePrompt' }, async ($, e, next) => {
    const prefs = await read($, prefsAtom)
    if (component !== 'Pane' && (component === 'PromptHint') !== (prefs.place === 'below')) {
      // Strip moved below: keep one small button above, so the way back never disappears.
      if (component === 'AbovePrompt' && prefs.place === 'below' && !('hasSurvey' in e.props && e.props.hasSurvey === true)) {
        const { Box: Row, Button: Back } = $.ui.resolve(e)
        return (
          <Row key="gauge-return">
            <Back key="return" label="↑ Strip is below: move it back up" onPress={() => setPref($, { place: 'above' })} />
          </Row>
        )
      }
      return next(e)
    }
    if ('hasSurvey' in e.props && e.props.hasSurvey === true) return next(e)
    // The line below the message box holds ONE row, so there the strip is one short line
    // with its buttons, and Expand opens the whole strip in a panel. The panel (and the
    // box above the message box) show the full strip.
    const isBelow = component === 'PromptHint'
    const isPane = component === 'Pane'
    const drawStrip = async () => {
    const turn = await read($, turnAtom)
    const today = await read($, todayAtom)
    const git = await read($, gitAtom)
    const pc = await read($, pcAtom)
    await read($, tickAtom)
    const usageNow = await $.session.usage()
    // What fills the context window (Messages, MCP tools, System prompt, Skills), only when asked for.
    const ctxBreak: Array<{ name: string; tokens: number }> =
      prefs.features.ctx_break === true
        ? ((await $.session.usage({ breakdown: 'summary' }).catch(() => null))?.context.breakdown?.categories ?? []).filter(one => !/free space|autocompact|\(deferred\)/i.test(one.name))
        : []
    const now = await $.clock.now()
    const cwd = await $.session.cwd()
    const ui = $.ui.resolve(e)
    const { Box, Text, Button, Progress } = ui
    const Svg = 'Svg' in ui ? ui.Svg : undefined
    const sz = prefs.size
    const f = prefs.features
    const color = (kind: 'ok' | 'warn' | 'high') => tint(prefs, kind)

    const limit = (kind: string) => usageNow.rateLimits.find(one => one.kind === kind)
    const resetText = (iso?: string) => {
      if (iso === undefined) return ''
      const at = Date.parse(iso)
      if (!Number.isFinite(at)) return ''
      return prefs.resets === 'exact'
        ? `resets ${new Date(at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`
        : `resets in ${span(at - now)}`
    }
    const five = limit('five_hour')
    const week = limit('seven_day')
    const context = usageNow.context

    // The Compact button can be switched off, but it stays while the strip is compact, so there is always a way back.
    const viewBtn0 =
      f.btn_compact === false && !prefs.isCompact ? null : (
        <Button
          key="view"
          label={prefs.isCompact ? 'Expand' : 'Compact'}
          onPress={() => setPref($, { isCompact: !prefs.isCompact })}
        />
      )
    const detailsBtn0 =
      f.btn_details === true ? (
        <Button
          key="details"
          label="Details"
          onPress={() => {
            void $.ui.open({ id: DETAILS_PANE, title: 'Usage details' })
          }}
        />
      ) : null
    // One click moves the strip above or below the message box; the gear opens every setting.
    const gear0 = (
      <Box key="gear-group" gap={1}>
        {f.btn_undo !== false && undoStack.length > 0 && (
          <Button
            key="undo"
            label="↶ Undo"
            onPress={() => {
              void stepHistory($, 'undo')
            }}
          />
        )}
        {f.btn_undo !== false && redoStack.length > 0 && (
          <Button
            key="redo"
            label="↷ Redo"
            onPress={() => {
              void stepHistory($, 'redo')
            }}
          />
        )}
        {(f.btn_move !== false || prefs.place === 'below') && (
          <Button
            key="move"
            label={prefs.place === 'above' ? '↓ Move down' : '↑ Move up'}
            onPress={() => setPref($, { place: prefs.place === 'above' ? 'below' : 'above' })}
          />
        )}
        {Svg !== undefined && e.surface === 'desktop' ? (
          <Button
            key="gear"
            label="Settings"
            plain
            onPress={() => {
              void $.ui.open({ id: SETTINGS_PANE, title: 'Gauge settings' })
            }}
          >
            <Box key="gear-box" paddingX={1} alignItems="center" {...(prefs.btnBox ? { borderStyle: 'round', borderDimColor: true } : {})}>
              <Svg key="gear-icon" source={gearSvg(18)} alt="Settings" width={18} height={18} />
            </Box>
          </Button>
        ) : (
          <Button
            key="gear"
            label="⚙"
            onPress={() => {
              void $.ui.open({ id: SETTINGS_PANE, title: 'Gauge settings' })
            }}
          />
        )}
      </Box>
    )

    const extraBtns: RenderChildren[] = []
    if (f.btn_prompts === true) {
      prefs.prompts.forEach((text, index) => {
        extraBtns.push(
          <Button
            key={`prompt-${index}`}
            label={[...text].slice(0, 22).join('')}
            onPress={() => {
              void $.prompt.fill({ text, mode: 'replace' })
            }}
          />,
        )
      })
    }
    if (f.btn_copy === true) {
      extraBtns.push(
        <Button
          key="copy"
          label="Copy path"
          onPress={press => {
            void $.ui.copy({ text: cwd, surface: press.surface })
          }}
        />,
      )
    }
    const stopBtn =
      f.btn_stop === true && turn.startedAt !== null && currentTurnId !== '' ? (
        <Button
          key="stop"
          label="Stop"
          plain
          onPress={() => {
            void $.turn.abort({ turnId: currentTurnId })
          }}
        >
          <Text weight="bold" color={color('high')}>■ STOP</Text>
        </Button>
      ) : null
    // On the card, Stop sits in the Working row, but only while that row is drawn (not hidden, not compact).
    const stopInWork = prefs.layout === 'card' && !prefs.isCompact && prefs.order.includes('work') && !prefs.hidden.includes('work')
    if (!stopInWork && stopBtn !== null) extraBtns.push(stopBtn)

    const view = isBelow ? (
      <Button
        key="view"
        label="Expand ▸"
        onPress={() => {
          void $.ui.open({ id: FULL_PANE, title: 'Gauge' })
        }}
      />
    ) : isPane ? null : (
      viewBtn0
    )
    const detailsBtn = detailsBtn0
    const gear = gear0

    if (isBelow || (prefs.isCompact && !isPane)) {
      const live = pc !== null && now - pc.at < STALE_MS ? pc : null
      const gpu = live?.gpus[0]
      const bits = [
        f.compact_context !== false && context.percent !== undefined ? `Context ${pct(context.percent)}` : '',
        f.compact_five !== false && five ? `5h ${pct(five.percentUsed)}` : '',
        f.compact_week !== false && week ? `Week ${pct(week.percentUsed)}` : '',
        f.compact_pc !== false && live?.cpuLoad !== undefined ? `CPU ${pct(live.cpuLoad)}` : '',
        f.compact_pc !== false && gpu !== undefined
          ? `GPU ${pct(gpu.load)}${gpu.tempC !== undefined ? ` ${Math.round(gpu.tempC)}°C` : ''}`
          : '',
        f.compact_work !== false && turn.startedAt !== null ? `Working ${seconds(now - turn.startedAt)}` : '',
        f.compact_agents !== false && agentRows.length > 0 ? `${agentRows.length} agent${agentRows.length > 1 ? 's' : ''}` : '',
        f.compact_cost === true && usageNow.cost !== undefined ? `$${usageNow.cost.usd.toFixed(2)}` : '',
        f.compact_git === true && git !== null ? git.branch : '',
      ].filter(one => one !== '')
      return (
        <Box key="gauge-compact" gap={2}>
          <Text size={sz}>{bits.join('  ·  ')}</Text>
          {view}
          {detailsBtn}
          {gear}
        </Box>
      )
    }

    const bar = (label: string, percent: number, text: string, kind: 'ok' | 'warn' | 'high') => (
      <Progress key={label} label={`${iconFor(prefs, label) === '' ? '' : `${iconFor(prefs, label)} `}${prefs.names[`label:${label}`] ?? label}`} value={percent} max={100} valueText={text} color={color(kind)} />
    )

    const isThin = prefs.layout === 'lines'
    const isCard = prefs.layout === 'card'
    const isRows = prefs.layout === 'rows' || prefs.layout === 'classic' || isCard
    const smoothMode: typeof prefs.barSmooth = prefs.barSmooth !== 'off' ? prefs.barSmooth : isCard ? 'medium' : 'off'
    const isOriginal = prefs.layout === 'original'
    // Every disk ("Disk C:", "Disk D:") shares the Disk icon unless one has its own.
    const ico = (key: string) => {
      const icon = iconFor(prefs, key) || (/^disk /i.test(key) ? iconFor(prefs, 'Disk') : '')
      return icon === '' ? '' : `${icon} `
    }
    const nameOf = (label: string) => prefs.names[`label:${label}`] ?? label

    // A bar made of text, like  Context ━━━━──────  22%: one line tall, as
    // wide as its words. Style, width, icon and name are all the person's.
    const meter = (
      label: string,
      percent: number,
      text: string,
      kind: 'ok' | 'warn' | 'high',
      cells = 10,
      tip?: TipKind,
    ) => {
      const parts = barParts(prefs, percent, cells)
      if (smoothMode !== 'off' && Svg !== undefined && e.surface === 'desktop') {
        // A drawn bar with rounded ends: a track and a fill, in the theme's colors.
        const height = smoothMode === 'slim' ? 6 : smoothMode === 'medium' ? 9 : 13
        const width = Math.max(3, Math.round((cells * prefs.barWidth) / 10)) * 14
        const filled = Math.round((Math.max(0, Math.min(100, percent)) / 100) * width)
        const track = prefs.barEmpty === '' ? '#4b5563' : prefs.barEmpty
        const fill = color(kind)
        const source = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="${width}" height="${height}" rx="${height / 2}" fill="${track}" fill-opacity="0.55"/>${filled > 0 ? `<rect width="${Math.max(filled, height)}" height="${height}" rx="${height / 2}" fill="${fill}"/>` : ''}</svg>`
        const smooth = (
          <Box key={label} gap={1} alignItems="center">
            <Box width={11}>
              <Text size={sz} wrap="truncate-end">{ico(label)}{nameOf(label)}</Text>
            </Box>
            <Svg key={`bar-${label}`} source={source} alt={`${label} ${Math.round(percent)}%`} width={width} height={height} />
            <Box minWidth={14}>
              <Text size={sz}>{text}</Text>
            </Box>
          </Box>
        )
        return tip === undefined ? smooth : hoverWrap(tip, label, smooth)
      }
      const body = (
        <Text key={label} size={sz}>
          {ico(label)}{nameOf(label)} <Text color={color(kind)} {...fillProps(prefs)}>{parts.on}</Text><Text {...emptyProps(prefs)}>{parts.off}</Text> {text}
        </Text>
      )
      return tip === undefined ? body : hoverWrap(tip, label, body)
    }
    const pcParts = (): { bars: Array<ReturnType<typeof bar>>; right: Array<ReturnType<typeof bar>>; lead: Seg[]; segs: Seg[] } => {
      const bars: Array<ReturnType<typeof bar>> = []
      // The card draws two columns: CPU, RAM, Disk on the left; GPU, GPU TEMP, GPU MEM on the right.
      const right: Array<ReturnType<typeof bar>> = []
      const slots: Record<string, Array<ReturnType<typeof bar>>> = {}
      const lead: Seg[] = []
      if (pc === null || now - pc.at > STALE_MS) {
        return { bars, right, lead, segs: [{ key: 'start', text: 'PC gauges starting...' }] }
      }
      const gpu = pc.gpus[0]
      // A thin strip draws each gauge as a colored word; the wide one as a bar.
      const load = (label: string, percent: number, text: string, kind: 'ok' | 'warn' | 'high') => {
        const tip: TipKind | undefined = label === 'CPU' || label === 'RAM' || label === 'GPU' ? label : undefined
        if (isThin || isOriginal) lead.push({ key: label, text: `${label} ${text}`, color: color(kind), tip })
        else if (isRows && isCard) {
          const id = label === 'CPU' ? 'cpu' : label === 'RAM' ? 'ram' : label === 'GPU' ? 'gpu' : /TEMP$/.test(label) ? 'gpu_temp' : /MEM$/.test(label) ? 'gpu_mem' : 'disk'
          ;(slots[id] ??= []).push(meter(label, percent, text, kind, 8, tip))
        } else if (isRows) bars.push(meter(label, percent, text, kind, 8, tip))
        else {
          const one = bar(label, percent, text, kind)
          bars.push(tip === undefined ? one : hoverWrap(tip, label, one))
        }
      }
      if (f.cpu_load === true && pc.cpuLoad !== undefined) {
        load('CPU', pc.cpuLoad, `${pct(pc.cpuLoad)}${f.cpu_clock === true && pc.cpuMhz !== undefined ? ` ${(pc.cpuMhz / 1000).toFixed(1)}GHz` : ''}`, pcLevel(prefs, pc.cpuLoad))
      }
      if (f.gpu_load === true && gpu !== undefined) {
        const isHot = !isCard && f.gpu_temp === true && gpu.tempC !== undefined && tempKind(prefs, gpu.tempC) !== 'ok'
        load('GPU', gpu.load, `${pct(gpu.load)}${f.gpu_temp === true && !isCard && gpu.tempC !== undefined ? ` ${Math.round(gpu.tempC)}°C` : ''}`, isHot && gpu.tempC !== undefined ? tempKind(prefs, gpu.tempC) : pcLevel(prefs, gpu.load))
      }
      if (f.ram_bar === true && pc.ramUsedGb !== undefined && pc.ramTotalGb !== undefined) {
        const share = (pc.ramUsedGb / pc.ramTotalGb) * 100
        load('RAM', share, f.ram_text === true ? `${gb(pc.ramUsedGb)}/${gb(pc.ramTotalGb)}G` : pct(share), pcLevel(prefs, share))
      }

      if (isCard) {
        pc.gpus.forEach((one, index) => {
          const tag = pc.gpus.length > 1 ? `GPU ${index} ` : 'GPU '
          if (f.gpu_temp === true && one.tempC !== undefined) {
            load(`${tag}TEMP`.trim(), Math.min(100, (one.tempC / Math.max(1, prefs.tempHigh)) * 100), `${Math.round(one.tempC)}°C`, tempKind(prefs, one.tempC))
          }
          if (f.gpu_mem === true && one.memUsedMb !== undefined && one.memTotalMb !== undefined && one.memTotalMb > 0) {
            const share = (one.memUsedMb / one.memTotalMb) * 100
            load(`${tag}MEM`.trim(), share, `${pct(share)} ${gb(one.memUsedMb / 1024)} / ${gb(one.memTotalMb / 1024)} GB`, pcLevel(prefs, share))
          }
        })
        if (f.disk_space === true) {
          for (const disk of pc.disks) {
            if (disk.totalGb <= 0) continue
            const used = ((disk.totalGb - disk.freeGb) / disk.totalGb) * 100
            load(`DISK ${disk.name}`, used, `${pct(used)} ${gb(disk.freeGb)} GB free`, pcLevel(prefs, used))
          }
        }
      }

      if (isCard) {
        for (const id of prefs.pcLayout.left) bars.push(...(slots[id] ?? []))
        for (const id of prefs.pcLayout.right) right.push(...(slots[id] ?? []))
      }

      const segs: Seg[] = []
      if (f.cpu_clock === true && f.cpu_load !== true && pc.cpuMhz !== undefined) {
        segs.push({ key: 'clock', text: `CPU ${(pc.cpuMhz / 1000).toFixed(1)} GHz` })
      }
      if (f.cpu_spark === true) segs.push({ key: 'cpuspark', text: `CPU ${spark(pc.cpuHistory)}` })
      if (f.cpu_cores === true && pc.cores.length > 0) {
        segs.push({ key: 'cores', text: `Cores ${spark(pc.cores)}` })
      }
      if (f.ram_text === true && f.ram_bar !== true && pc.ramUsedGb !== undefined && pc.ramTotalGb !== undefined) {
        segs.push({ key: 'ram', text: `RAM ${gb(pc.ramUsedGb)}/${gb(pc.ramTotalGb)} GB`, tip: 'RAM' })
      }
      pc.gpus.forEach((one, index) => {
        const tag = pc.gpus.length > 1 ? `GPU ${index}` : 'GPU'
        if (f.gpu_load !== true && f.gpu_temp !== true) return
        const isMerged = f.gpu_load === true && index === 0
        if (f.gpu_temp === true && one.tempC !== undefined && !isMerged && !isCard) {
          segs.push({ key: `gt${index}`, text: `${tag} ${Math.round(one.tempC)}°C`, color: color(tempKind(prefs, one.tempC)) })
        }
        if (f.gpu_mem === true && !isCard && one.memUsedMb !== undefined && one.memTotalMb !== undefined) {
          segs.push({ key: `gm${index}`, text: `${tag} memory ${gb(one.memUsedMb / 1024)}/${gb(one.memTotalMb / 1024)} GB` })
        }
        if (f.gpu_power === true && one.watts !== undefined) {
          segs.push({ key: `gp${index}`, text: `${tag} ${one.watts.toFixed(1)} W` })
        }
        if (f.gpu_clock === true && one.mhz !== undefined) {
          segs.push({ key: `gc${index}`, text: `${tag} ${Math.round(one.mhz)} MHz` })
        }
      })
      if (f.gpu_spark === true) segs.push({ key: 'gpuspark', text: `GPU ${spark(pc.gpuHistory)}` })
      if (f.gpu_windows === true && pc.windowsGpuLoad !== undefined) {
        segs.push({ key: 'wgpu', text: `Windows GPU ${pct(pc.windowsGpuLoad)}`, tip: 'GPU' })
      }
      for (const disk of pc.disks) {
        const parts: string[] = []
        if (f.disk_space === true && !isCard) parts.push(`${gb(disk.freeGb)} of ${gb(disk.totalGb)} GB free`)
        if (f.disk_busy === true && disk.busy !== undefined) parts.push(`${pct(disk.busy)} busy`)
        if (f.disk_speed === true && disk.readBps !== undefined && disk.writeBps !== undefined) {
          parts.push(`R ${rate(disk.readBps, 'bytes')} W ${rate(disk.writeBps, 'bytes')}`)
        }
        if (parts.length > 0) segs.push({ key: `d${disk.name}`, text: `${disk.name} ${parts.join(' · ')}`, tip: 'IO' })
      }
      if (f.net_speed === true && pc.downBps !== undefined && pc.upBps !== undefined) {
        segs.push({ key: 'net', text: `Net ↓${rate(pc.downBps, prefs.units)} ↑${rate(pc.upBps, prefs.units)}`, tip: 'IO' })
      }
      if (f.net_adapters === true) {
        for (const net of pc.nets.filter(one => one.downBps + one.upBps > 0)) {
          segs.push({ key: `n${net.name}`, text: `${net.name.slice(0, 22)} ↓${rate(net.downBps, prefs.units)} ↑${rate(net.upBps, prefs.units)}` })
        }
      }
      if (f.net_today === true && pc.usedToday !== undefined) {
        segs.push({ key: 'today', text: `Data today ${size(pc.usedToday)}` })
      }
      if (f.net_history === true && pc.usedWeek !== undefined && pc.usedMonth !== undefined) {
        segs.push({ key: 'weekmonth', text: `Data 7 days ${size(pc.usedWeek)} · month ${size(pc.usedMonth)}` })
      }
      if (f.battery === true && pc.batteryPct !== undefined) {
        segs.push({
          key: 'bat',
          text: `Battery ${pc.batteryPct}%${pc.isCharging === true ? ' (plugged in)' : ''}`,
          color: pc.batteryPct <= 20 && pc.isCharging !== true ? color('high') : undefined,
        })
      }
      if (f.npu_load === true && pc.npuLoad !== undefined) {
        segs.push({ key: 'npu', text: `NPU ${pct(pc.npuLoad)}`, color: color(pcLevel(prefs, pc.npuLoad)) })
      }
      if (f.wifi === true && pc.wifi !== undefined) {
        segs.push({ key: 'wifi', text: `Wi-Fi ${pc.wifi.ssid} ${pc.wifi.signal}%` })
      }
      if (f.clock === true) {
        segs.push({ key: 'clock', text: new Date(now).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) })
      }
      if (f.top_disk === true && (pc.topDisk ?? []).length > 0) {
        segs.push({ key: 'topdisk', text: `Top I/O: ${(pc.topDisk ?? []).slice(0, prefs.apps).map(one => `${one.name} ${rate(one.value * 1024, prefs.units)}`).join(', ')}` })
      }
      if (f.top_gpu === true && (pc.topGpu ?? []).length > 0) {
        segs.push({ key: 'topgpu', text: `Top GPU: ${(pc.topGpu ?? []).slice(0, prefs.apps).map(one => `${one.name} ${one.value.toFixed(0)}%`).join(', ')}` })
      }
      if (f.peaks === true && (peakGpu > 0 || peakCpu > 0)) {
        segs.push({
          key: 'peaks',
          text: `Peak ${peakGpu > 0 ? `GPU ${Math.round(peakGpu)}°C ` : ''}${peakCpu > 0 ? `CPU ${Math.round(peakCpu)}%` : ''}`.trim(),
        })
      }
      if (f.top_cpu === true && pc.topCpu.length > 0) {
        segs.push({ key: 'topcpu', text: `Top CPU: ${pc.topCpu.slice(0, prefs.apps).map(one => `${one.name} ${one.value.toFixed(0)}%`).join(', ')}` })
      }
      if (f.top_memory === true && pc.topMemory.length > 0) {
        segs.push({ key: 'topmem', text: `Top memory: ${pc.topMemory.slice(0, prefs.apps).map(one => `${one.name} ${gb(one.value / 1024)} GB`).join(', ')}` })
      }

      return { bars, right, lead, segs }
    }

    const words = (list: Seg[]) =>
      list.map(one => {
        const body = (
          <Text key={one.key} size={sz} color={one.color}>
            {one.text}
          </Text>
        )
        return one.tip === undefined ? body : hoverWrap(one.tip, one.key, body)
      })

    // Hover a small arrow beside CPU, GPU, RAM or the disk: a short list of the
    // apps using that one most. Each tooltip is kept for 30 seconds, because
    // its frame reloads (and the tooltip closes) whenever its text changes.
    const xml = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    const buildTip = (kind: TipKind): string => {
      if (pc === null) return ''
      const lines = (title: string, rows: string[]) =>
        rows.length === 0
          ? ''
          : [title, ...rows.slice(0, prefs.apps).map((row, index) => `${index + 1}. ${row}`)].join('\n')
      if (kind === 'CPU') {
        return lines(
          'Using the most CPU:',
          pc.topCpu.map(one => `${one.name} — ${one.value < 1 ? '<1' : one.value.toFixed(0)}%`),
        )
      }
      if (kind === 'RAM') {
        const total = pc.ramTotalGb
        return lines(
          'Using the most RAM:',
          pc.topMemory.map(
            one =>
              `${one.name} — ${gb(one.value / 1024)} GB${total !== undefined && total > 0 ? ` (${Math.round(one.value / 1024 / total * 100)}%)` : ''}`,
          ),
        )
      }
      if (kind === 'GPU') {
        return lines(
          'Using the most GPU:',
          (pc.topGpu ?? []).map(one => `${one.name} — ${one.value.toFixed(0)}%`),
        )
      }
      return lines(
        'Busiest on disk and network:',
        (pc.topDisk ?? []).map(one => `${one.name} — ${rate(one.value * 1024, prefs.units)}`),
      )
    }
    const hoverTip = (kind: TipKind): string => {
      const slot = Math.floor(now / 30_000)
      const kept = tipKept.get(kind)
      if (kept !== undefined && kept.slot === slot) return kept.text
      const text = buildTip(kind)
      if (text !== '') tipKept.set(kind, { slot, text })
      return text
    }
    // Wraps one item (CPU, GPU, RAM, disk) so the pointer anywhere over it, its
    // name, bar or figures, shows the tooltip: an invisible layer the size of
    // the item, so nothing moves when the numbers change width.
    const hoverWrap = (kind: TipKind, key: string, body: ReturnType<typeof bar>) => {
      if (f.top_hover !== true || Svg === undefined) return body
      const tip = hoverTip(kind)
      if (tip === '') return body
      const source = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="40" viewBox="0 0 480 40"><title>${xml(tip)}</title><rect width="480" height="40" fill="transparent"/></svg>`
      return (
        <Box key={key} position="relative">
          {body}
          <Box position="absolute" top={0} left={0} right={0} bottom={0} overflow="hidden">
            <Svg
              key={`tip-${kind}`}
              source={source}
              alt={`Apps using the most ${kind}, hover anywhere on it for the list`}
              width={480}
              height={40}
              isInteractive
            />
          </Box>
        </Box>
      )
    }    // Where an arrow cannot hover (the terminal): one button shows or hides
    // the two plain lines of top apps.
    const appsChip = () => {
      if (f.top_hover !== true || pc === null || Svg !== undefined) return null
      const isOpen = f.top_cpu === true || f.top_memory === true
      return (
        <Button
          key="apps-chip"
          label={`${ico('apps')}Top apps ${isOpen ? '▴' : '▾'}`}
          onPress={() => setPref($, { features: { ...f, top_cpu: !isOpen, top_memory: !isOpen } })}
        />
      )
    }
    const pcRow = () => {
      const { bars, right, lead, segs } = pcParts()
      const all = [...lead, ...segs]
      if (isCard && isRows) {
        return (
          <Box key="pc" flexDirection="column">
            <Box columnGap={4}>
              {bars.length > 0 && <Box key="pc-left" flexDirection="column" flexShrink={0}>{bars}</Box>}
              {right.length > 0 && <Box key="pc-right" flexDirection="column" flexShrink={0}>{right}</Box>}
            </Box>
            {all.length > 0 && (
              <Box columnGap={3} flexWrap="wrap">
                {words(all)}
                {appsChip()}
              </Box>
            )}
          </Box>
        )
      }
      if (isRows) {
        return (
          <Box key="pc" columnGap={3} rowGap={isCard ? 0 : 3} flexWrap="wrap">
            {bars}
            {words(all)}
            {appsChip()}
          </Box>
        )
      }
      return (
        <Box key="pc" flexDirection="column">
          {bars.length > 0 && (
            <Box gap={3} flexWrap="wrap">
              {bars}
            </Box>
          )}
          {all.length > 0 && (
            <Box gap={2} flexWrap="wrap">
              {words(all)}
            </Box>
          )}
        </Box>
      )
    }

    const gitText = () =>
      git === null
        ? ''
        : [
            git.branch,
            f.hdr_changed === true && git.changed > 0 ? `${git.changed} changed` : '',
            f.hdr_lines === true && (git.added > 0 || git.removed > 0) ? `+${git.added} −${git.removed}` : '',
            f.hdr_unpublished === true && git.unpublished > 0 ? `↑${git.unpublished} unpublished` : '',
          ]
            .filter(one => one !== '')
            .join(' · ')

    const headBitList = (): string[] =>
      [
        f.session_time === true ? `session ${span(now - usageNow.startedAt)}` : '',
        f.prompts_count === true ? `${turn.prompts} prompts` : '',
      ].filter(one => one !== '')
    const headBitsText = () => headBitList().join(' · ')

    const headBits = () => {
      const bits = headBitList()
      return bits.length === 0 ? null : (
        <Text key="head-bits" size={sz} dimColor>
          {bits.join(' · ')}
        </Text>
      )
    }

    const resetPart = (iso?: string) =>
      f.reset_times !== false && resetText(iso) !== '' ? `  ·  ${resetText(iso)}` : ''

    const idleText =
      turn.endedAt === null ? '' : now - turn.endedAt < 60_000 ? 'idle <1m' : `idle ${span(now - turn.endedAt)}`

    // "Last turn 12s on claude-opus-5-5 · est. $1.49 · cache 74% · idle <1m"
    const lastBits = (): string[] => {
      if (turn.lastSeconds === null) return []
      const head = [
        'Last turn',
        f.last_len !== false ? seconds(turn.lastSeconds * 1000) : '',
        f.last_model !== false && turn.lastModel !== '' ? `on ${modelLabel(prefs, turn.lastModel)}` : '',
      ]
        .filter(one => one !== '')
        .join(' ')
      return [
        head,
        f.last_cost !== false && turn.lastCost !== null ? `est. $${turn.lastCost.toFixed(2)}` : '',
        f.last_cache !== false && turn.lastCache !== null ? `cache ${pct(turn.lastCache)}` : '',
        f.last_idle !== false && turn.startedAt === null ? idleText : '',
      ].filter(one => one !== '')
    }

    const workLine = () =>
      turn.startedAt === null ? null : (
        <Box key="work" gap={2} alignItems="center">
          <Text size={sz} weight="bold">
            {ico('work')}Working {seconds(now - turn.startedAt)}{f.work_tool === true && turn.tool !== '' ? ` · ${turn.tool}` : ''}{f.work_count === true ? ` · ${turn.toolCount} tools used` : ''}
          </Text>
          {stopInWork && stopBtn}
        </Box>
      )

    const agentLines = (): RenderChildren[] => {
      if (f.agents !== true) return []
      const live = agentRows.slice(0, prefs.maxAgents)
      const done = f.ag_finished === true ? [...agentEnded.values()] : []
      return [...live, ...done].slice(0, prefs.maxAgents).map(one => {
        const ended = one.endedAt !== undefined
        const bits = [
          f.ag_type !== false ? one.type : '',
          f.ag_time !== false ? span((one.endedAt ?? now) - one.startTime) : '',
          f.ag_tokens !== false ? `${tokens(one.tokens)} tokens` : '',
          f.ag_model !== false && one.model !== undefined ? modelLabel(prefs, one.model) : '',
          f.ag_cost === true && one.usd !== undefined ? `est. $${one.usd.toFixed(2)}` : '',
          f.ag_graph === true ? spark(one.samples) : '',
          f.ag_parent === true ? `by ${one.spawnedBy ?? (one.parentId !== undefined ? 'an agent' : 'Claude')}` : '',
          f.ag_progress === true ? ((one.label.split('\n')[0] ?? '').slice(0, 60)) : '',
        ].filter(part => part !== '')
        return (
          <Text key={`agent-${one.id}`} size={sz} dimColor={ended}>
            {ico('agent')}{ended ? '✓ ' : ''}{bits.join(' · ')}
          </Text>
        )
      })
    }

    const workExtras = (): RenderChildren[] => {
      const out: RenderChildren[] = []
      if (f.work_failed === true && failedTools > 0) {
        out.push(
          <Text key="failed" size={sz} color={color('high')}>
            {failedTools} tool{failedTools > 1 ? 's' : ''} failed{failedName !== '' ? ` (last: ${failedName})` : ''}
          </Text>,
        )
      }
      if (f.work_toptools === true) {
        const top = Object.entries(toolTotals)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 3)
          .map(([name, count]) => `${name} ${count}`)
        if (top.length > 0) {
          out.push(
            <Text key="toptools" size={sz} dimColor>
              Tools: {top.join(' · ')}
            </Text>,
          )
        }
      }
      if (f.work_recent === true && recentTurns.length > 0) {
        out.push(
          <Text key="recent" size={sz} dimColor>
            Recent: {recentTurns.map(one => `${one.secs}s${one.usd !== null ? ` $${one.usd.toFixed(2)}` : ''}`).join(' · ')}
          </Text>,
        )
      }
      if (f.ctx_warn !== false && context.percent !== undefined && context.percent >= prefs.ctxWarn) {
        out.push(
          <Text key="ctxwarn" size={sz} color={color('high')}>
            ⚠ Context is {pct(context.percent)} full: consider /compact
          </Text>,
        )
      }
      return out
    }

    const todayLine = () =>
      today.turns > 0 ? (
        <Text key="today" size={sz} dimColor>
          {ico('today')}Today: {today.turns} turns · {tokens(today.tokens)} tokens · est. ${today.usd.toFixed(2)}
        </Text>
      ) : null

    // The same strip as a mirror of the familiar one: folder and branch with
    // the buttons at the right, real bars for context and both limits, then
    // plain text lines. Everything in it is still a switch.
    const originalLayout = () => {
      const out: RenderChildren[] = []
      for (const id of shown) {
        if (id === 'head') {
          const short = cwd.split(/[\\/]/).filter(Boolean).pop() ?? cwd
          out.push(
            <Box key="head" gap={2} flexWrap="wrap">
              {f.hdr_folder === true && (
                <Text size={sz}>{ico('folder')}{prefs.names['label:project'] ?? (prefs.path === 'full' ? cwd : short)}</Text>
              )}
              {f.hdr_git === true && git !== null && <Text size={sz} dimColor>{ico('branch')}{gitText()}</Text>}
              {headBits()}
              {f.hdr_cost === true && usageNow.cost !== undefined && (
                <Text size={sz} dimColor>{ico('cost')}est. ${usageNow.cost.usd.toFixed(2)}</Text>
              )}
              <Box flexGrow={1} />
              {extraBtns}{detailsBtn}{view}{gear}
            </Box>,
          )
        } else if (id === 'context' && context.percent !== undefined) {
          out.push(
            bar(
              'Context',
              context.percent,
              `${pct(context.percent)}${f.ctx_tokens !== false && context.tokens !== undefined ? `  ${tokens(context.tokens)} / ${tokens(context.window)}` : ''}`,
              claudeLevel(prefs, context.percent),
            ),
          )
        } else if (id === 'limits' && (five !== undefined || week !== undefined)) {
          out.push(
            <Box key="limits" gap={3} flexWrap="wrap">
              {five !== undefined && bar('5-hour', five.percentUsed, `${pct(five.percentUsed)}${resetPart(five.resetsAt)}`, claudeLevel(prefs, five.percentUsed))}
              {week !== undefined && bar('Weekly', week.percentUsed, `${pct(week.percentUsed)}${resetPart(week.resetsAt)}`, claudeLevel(prefs, week.percentUsed))}
            </Box>,
          )
        } else if (id === 'work') {
          const line = workLine()
          if (line !== null) out.push(line)
        } else if (id === 'last') {
          const bits = lastBits()
          if (bits.length > 0) {
            out.push(
              <Text key="last" size={sz} dimColor>
                {ico('last')}{bits.join(' · ')}
              </Text>,
            )
          }
        } else if (id === 'today') {
          const line = todayLine()
          if (line !== null) out.push(line)
        } else if (id === 'pc') {
          const { lead, segs } = pcParts()
          const all = [...lead, ...segs]
          if (all.length > 0) {
            out.push(
              <Box key="pc" gap={2} flexWrap="wrap">
                <Text size={sz}>{ico('pc')}{all.map(one => one.text).join(' · ')}</Text>
                {appsChip()}
              </Box>,
            )
          }
        }
      }
      out.push(...agentLines(), ...workExtras())
      return <Box key="gauge-original" flexDirection="column">{out}</Box>
    }

    const rowFor = (id: string) => {
      switch (id) {
        case 'head': {
          const name =
            prefs.path === 'short' ? (cwd.split(/[\\/]/).filter(Boolean).pop() ?? cwd) : cwd
          const cost =
            usageNow.cost !== undefined ? ` · est. $${usageNow.cost.usd.toFixed(2)}` : ''
          return (
            <Box key="head" gap={2} flexWrap="wrap">
              <Text size={sz} color={color('ok')}>{name}</Text>
              {git !== null && (
                <Text size={sz} dimColor>
                  {git.branch}{f.hdr_changed === true ? ` · ${git.changed} changed` : ''}
                  {f.hdr_unpublished === true && git.unpublished > 0 ? ` · ↑${git.unpublished} unpublished` : ''}
                </Text>
              )}
              <Text size={sz} dimColor>
                session {span(now - usageNow.startedAt)} · {turn.prompts} prompts{cost}
              </Text>
              {extraBtns}{detailsBtn}{view}{gear}
              {view}
            </Box>
          )
        }
        case 'context':
          return context.percent === undefined
            ? null
            : bar(
                'Context',
                context.percent,
                `${pct(context.percent)}${context.tokens !== undefined ? ` · ${tokens(context.tokens)} / ${tokens(context.window)}` : ''}`,
                claudeLevel(prefs, context.percent),
              )
        case 'limits':
          return five === undefined && week === undefined ? null : (
            <Box key="limits" gap={3} flexWrap="wrap">
              {five !== undefined &&
                bar('5-hour', five.percentUsed, `${pct(five.percentUsed)} · ${resetText(five.resetsAt)}`, claudeLevel(prefs, five.percentUsed))}
              {week !== undefined &&
                bar('Weekly', week.percentUsed, `${pct(week.percentUsed)} · ${resetText(week.resetsAt)}`, claudeLevel(prefs, week.percentUsed))}
            </Box>
          )
        case 'work':
          return turn.startedAt === null ? null : (
            <Text key="work" size={sz} weight="bold">
              Working {seconds(now - turn.startedAt)}
              {turn.tool !== '' ? ` · ${turn.tool}` : ''} · {turn.toolCount} tools
            </Text>
          )
        case 'last':
          return turn.lastSeconds === null || turn.startedAt !== null ? null : (
            <Text key="last" size={sz} dimColor>
              Last turn {seconds(turn.lastSeconds * 1000)}
            </Text>
          )
        case 'pc':
          return pcRow()
        default:
          return null
      }
    }

    const shown = prefs.order.filter(id => !prefs.hidden.includes(id))

    if (isOriginal) return originalLayout()

    // The card: the whole dashboard in one rounded box, a bar per figure in even
    // columns. Every row is still its own switch (Settings, or /gauge on <name>).
    const cardLayout = () => {
      const short = cwd.split(/[\\/]/).filter(Boolean).pop() ?? cwd
      const folder = prefs.path === 'full' ? cwd : short
      const rows: RenderChildren[] = []
      // Context est., Recent and Most used each have their own switch and are drawn
      // even when the Last turn row is hidden: after it, or before Today, or at the end.
      let extrasDone = false
      const pushExtras = () => {
        if (extrasDone) return
        extrasDone = true
        const split = ctxBreak.filter(one => one.tokens > 0).sort((a, b) => b.tokens - a.tokens).slice(0, 8)
        if (split.length > 0) {
          rows.push(
            <Text key="ctxbreak" size={sz} dimColor wrap="truncate-end">
              {ico('Context')}Context est. · {split.map(one => `${one.name} ${tokens(one.tokens)}`).join(' · ')}
            </Text>,
          )
        }
        if (f.work_recent === true && recentTurns.length > 0) {
          rows.push(
            <Text key="recent" size={sz} dimColor wrap="truncate-end">
              {ico('recent')}Recent: {recentTurns.slice(-4).map(one => `${one.secs}s${one.model !== undefined && one.model !== '' ? ` ${modelLabel(prefs, one.model).replace(/^claude-/, '')}` : ''}${one.cache !== undefined && one.cache !== null ? ` ${pct(one.cache)}` : ''}${one.usd !== null ? ` $${one.usd.toFixed(2)}` : ''}`).join(' · ')}
            </Text>,
          )
        }
        const top = Object.entries(toolTotals).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([name, count]) => `${name} ${count}`)
        if (f.work_toptools === true && top.length > 0) {
          rows.push(
            <Text key="toptools" size={sz} dimColor wrap="truncate-end">
              {ico('tools')}Most used: {top.join(', ')}{f.work_failed === true ? ` · ${failedTools} failed tools` : ''}
            </Text>,
          )
        }
      }
      for (const id of shown) {
        if (id === 'head') {
          rows.push(
            <Box key="head" gap={2} alignItems="center">
              <Box flexShrink={1} flexGrow={1} overflow="hidden">
                <Text size={sz} wrap="truncate-end">
                  {f.hdr_folder === true ? `${ico('folder')}${folder}` : ''}
                  {f.hdr_git === true && git !== null ? `  ${ico('branch')}${gitText()}` : ''}
                  {headBitsText() !== '' ? `  ${headBitsText()}` : ''}
                  {f.hdr_cost === true && usageNow.cost !== undefined ? `  ${ico('cost')}est. $${usageNow.cost.usd.toFixed(2)}` : ''}
                </Text>
              </Box>
              <Box gap={1} flexShrink={0}>
                {extraBtns}{detailsBtn}{view}{gear}
              </Box>
            </Box>,
          )
        } else if (id === 'context') {
          if (context.percent !== undefined) {
            rows.push(
              meter('Context', context.percent, `${pct(context.percent)}${f.ctx_tokens !== false && context.tokens !== undefined ? `  ${tokens(context.tokens)} / ${tokens(context.window)}` : ''}`, claudeLevel(prefs, context.percent), 8),
            )
          }
        } else if (id === 'limits') {
          if (five !== undefined || week !== undefined) {
            rows.push(
              <Box key="limits" columnGap={3} rowGap={0} flexWrap="wrap">
                {five !== undefined && meter('5-hour', five.percentUsed, `${pct(five.percentUsed)}${f.reset_times !== false && resetText(five.resetsAt) !== '' ? `  ${resetText(five.resetsAt)}` : ''}`, claudeLevel(prefs, five.percentUsed), 8)}
                {week !== undefined && meter('Weekly', week.percentUsed, `${pct(week.percentUsed)}${f.reset_times !== false && resetText(week.resetsAt) !== '' ? `  ${resetText(week.resetsAt)}` : ''}`, claudeLevel(prefs, week.percentUsed), 8)}
              </Box>,
            )
          }
        } else if (id === 'work') {
          const line = workLine()
          if (line !== null) rows.push(line)
        } else if (id === 'last') {
          const bits = lastBits()
          if (bits.length > 0) {
            rows.push(<Text key="last" size={sz} dimColor>{ico('last')}{bits.join(' · ')}</Text>)
          }
          pushExtras()
        } else if (id === 'today') {
          pushExtras()
          const line = todayLine()
          if (line !== null) rows.push(line)
        } else if (id === 'pc') {
          rows.push(pcRow())
        }
      }
      pushExtras()
      if (f.ctx_warn !== false && context.percent !== undefined && context.percent >= prefs.ctxWarn) {
        rows.push(<Text key="ctxwarn" size={sz} color={color('high')}>⚠ Context is {pct(context.percent)} full: consider /compact</Text>)
      }
      return (
        <Box key="gauge-card" flexDirection="column" paddingX={1} {...(prefs.surface === 'system' ? { borderStyle: 'round', borderDimColor: true } : {})}>
          {rows}
          {agentLines()}
        </Box>
      )
    }
    if (isCard) return cardLayout()

    // Rows: icons and text bars. "rows" packs the figures into few lines;
    // "classic" gives each its own line, like a full dashboard.
    if (isRows) {
      const isClassic = prefs.layout === 'classic'
      const blocks: RenderChildren[] = []
      const contextItems: RenderChildren[] = []
      const limitItems: RenderChildren[] = []
      const extras: RenderChildren[] = []
      let usagePlaced = false
      const idle =
        turn.endedAt === null ? '' : now - turn.endedAt < 60_000 ? 'idle <1m' : `idle ${span(now - turn.endedAt)}`
      // At the pace so far, would this limit fill before it resets?
      const fill = (kind: string, percent: number, resetsAt?: string) => {
        if (f.forecast !== true || resetsAt === undefined || percent < 5) return ''
        const resetMs = Date.parse(resetsAt)
        if (!Number.isFinite(resetMs)) return ''
        const windowMs = kind === 'five_hour' ? 5 * 3_600_000 : 7 * 86_400_000
        const elapsed = windowMs - (resetMs - now)
        if (elapsed < 60_000 || percent >= 100) return ''
        const toFull = ((100 - percent) / percent) * elapsed
        return now + toFull < resetMs ? `full in ~${span(toFull)}` : ''
      }
      for (const id of shown) {
        if (['context', 'limits', 'work', 'last', 'today'].includes(id) && !usagePlaced) {
          usagePlaced = true
          blocks.push('usage')
        }
        if (id === 'context' && context.percent !== undefined) {
          contextItems.push(meter('Context', context.percent, `${pct(context.percent)}${context.tokens !== undefined ? `  ${tokens(context.tokens)} / ${tokens(context.window)} tokens` : ''}`, claudeLevel(prefs, context.percent), 12))
        }
        if (id === 'limits') {
          if (five !== undefined) {
            limitItems.push(meter('5-hour', five.percentUsed, `${pct(five.percentUsed)}  ${resetText(five.resetsAt)}${fill('five_hour', five.percentUsed, five.resetsAt) !== '' ? `  ⚠ ${fill('five_hour', five.percentUsed, five.resetsAt)}` : ''}`, claudeLevel(prefs, five.percentUsed), 8))
          }
          if (week !== undefined) {
            limitItems.push(meter('Weekly', week.percentUsed, `${pct(week.percentUsed)}  ${resetText(week.resetsAt)}${fill('seven_day', week.percentUsed, week.resetsAt) !== '' ? `  ⚠ ${fill('seven_day', week.percentUsed, week.resetsAt)}` : ''}`, claudeLevel(prefs, week.percentUsed), 8))
          }
          const expires = usageNow.promptCache?.expiresAt
          if (f.cache === true && expires !== undefined && expires > now) {
            extras.push(
              <Text key="cache" size={sz} color={expires - now < 60_000 ? color('warn') : undefined}>
                Cache {span(expires - now)} left
              </Text>,
            )
          }
        }
        if (id === 'work' && turn.startedAt !== null) {
          extras.push(
            <Text key="work" size={sz} weight="bold">
              {ico('work')}Working {seconds(now - turn.startedAt)}{f.work_tool === true && turn.tool !== '' ? ` · ${turn.tool}` : ''}{f.work_count === true ? ` · ${turn.toolCount} tools` : ''}
            </Text>,
          )
        }
        if (id === 'last' && turn.lastSeconds !== null && turn.startedAt === null) {
          const bits = [
            `Last turn ${seconds(turn.lastSeconds * 1000)}`,
            turn.lastModel,
            turn.lastCost !== null ? `est. $${turn.lastCost.toFixed(2)}` : '',
            turn.lastCache !== null ? `cache ${pct(turn.lastCache)}` : '',
            idle,
          ].filter(one => one !== '')
          extras.push(
            <Text key="last" size={sz} dimColor>
              {ico('last')}{bits.join(' · ')}
            </Text>,
          )
        }
        if (id === 'today' && today.turns > 0) {
          extras.push(
            <Text key="today" size={sz} dimColor>
              {ico('today')}Today: {today.turns} turns · {tokens(today.tokens)} tokens · est. ${today.usd.toFixed(2)}
            </Text>,
          )
        }
        if (id === 'head') {
          const short = cwd.split(/[\\/]/).filter(Boolean).pop() ?? cwd
          blocks.push(
            <Box key="head" gap={2} flexWrap="wrap">
              {f.hdr_folder === true && <Text size={sz}>{ico('folder')}{prefs.path === 'full' ? cwd : short}</Text>}
              {f.hdr_git === true && git !== null && (
                <Text size={sz} dimColor>
                  {ico('branch')}{gitText()}
                </Text>
              )}
              {f.hdr_cost === true && usageNow.cost !== undefined && (
                <Text size={sz} dimColor>{ico('cost')}est. ${usageNow.cost.usd.toFixed(2)}</Text>
              )}
              <Box flexGrow={1} />
              {view}
              {extraBtns}{detailsBtn}{gear}
            </Box>,
          )
        }
        if (id === 'pc') blocks.push(pcRow())
      }
      const usageBox = isClassic ? (
        <Box key="usage" flexDirection="column">
          {contextItems}
          {limitItems.length > 0 && (
            <Box gap={3} flexWrap="wrap">
              {limitItems}
            </Box>
          )}
          {extras}
        </Box>
      ) : (
        <Box key="usage" gap={3} flexWrap="wrap">
          {contextItems}
          {limitItems}
          {extras}
        </Box>
      )
      return (
        <Box key="gauge-rows" flexDirection="column">
          {blocks.map(block => (block === 'usage' ? usageBox : block))}
        </Box>
      )
    }
    // The thin strip: everything as short colored words in one wrapping line.
    if (isThin) {
      const flow: Seg[] = []
      for (const id of shown) {
        if (id === 'head') {
          const short = cwd.split(/[\\/]/).filter(Boolean).pop() ?? cwd
          if (f.hdr_folder === true) {
            flow.push({ key: 'dir', text: prefs.path === 'full' ? cwd : short, color: color('ok') })
          }
          if (git !== null && f.hdr_git === true) {
            flow.push({
              key: 'git',
              text: `${git.branch}${f.hdr_changed === true && git.changed > 0 ? ` +${git.changed}` : ''}${f.hdr_unpublished === true && git.unpublished > 0 ? ` ↑${git.unpublished}` : ''}`,
            })
          }
          if (usageNow.cost !== undefined && f.hdr_cost === true) {
            flow.push({ key: 'cost', text: `$${usageNow.cost.usd.toFixed(2)}` })
          }
        } else if (id === 'context' && context.percent !== undefined) {
          flow.push({ key: 'ctx', text: `Ctx ${pct(context.percent)}`, color: color(claudeLevel(prefs, context.percent)) })
        } else if (id === 'limits') {
          if (five !== undefined) {
            flow.push({ key: 'five', text: `5h ${pct(five.percentUsed)} ${resetText(five.resetsAt).replace('resets in ', '')}`, color: color(claudeLevel(prefs, five.percentUsed)) })
          }
          if (week !== undefined) {
            flow.push({ key: 'week', text: `Wk ${pct(week.percentUsed)} ${resetText(week.resetsAt).replace('resets in ', '')}`, color: color(claudeLevel(prefs, week.percentUsed)) })
          }
        } else if (id === 'work' && turn.startedAt !== null) {
          flow.push({ key: 'work', text: `Working ${seconds(now - turn.startedAt)}${turn.tool !== '' ? ` ${turn.tool}` : ''}` })
        } else if (id === 'last' && turn.lastSeconds !== null && turn.startedAt === null) {
          flow.push({ key: 'last', text: `Last ${seconds(turn.lastSeconds * 1000)}` })
        } else if (id === 'pc') {
          const { lead, segs } = pcParts()
          flow.push(...lead, ...segs)
        }
      }
      return (
        <Box key="gauge-thin" gap={2} flexWrap="wrap">
          {words(flow)}
          {extraBtns}{detailsBtn}{view}{gear}
        </Box>
      )
    }

    return (
      <Box key="husnexa-claude-pc-gauge" flexDirection="column">
        {shown.map(id => rowFor(id))}
      </Box>
    )
    }
    const tree = await drawStrip()
    const scheme = prefs.surface === 'system' ? undefined : SURFACES[prefs.surface]
    // The strip's buttons in bold text (the Settings and Details panes have their own render hooks).
    if (scheme === undefined || isBelow) {
      return prefs.btnBold ? (boldButtons(tree, !isBelow && prefs.btnBox) as typeof tree) : tree
    }
    const { Box: Paint } = $.ui.resolve(e)
    return (
      <Paint key="gauge-surface" flexDirection="column" backgroundColor={scheme.bg} borderStyle="round" borderColor={scheme.border} paddingX={1}>
        {restyle(tree, scheme, prefs.btnBold, prefs.btnBox) as RenderChildren}
      </Paint>
    )
  })
  }
}
