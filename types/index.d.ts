export type Prefs = {
  isCompact: boolean
  size: 'caption' | 'footnote' | 'body'
  theme: string
  resets: 'countdown' | 'exact'
  path: 'full' | 'short'
  units: 'bytes' | 'bits'
  layout: 'rows' | 'classic' | 'original' | 'lines' | 'bars' | 'card'
  icons: boolean
  iconSet: 'emoji' | 'glyphs'
  where: { above: boolean; panel: boolean; status: boolean }
  barStyle: 'line' | 'heavyline' | 'block' | 'dots' | 'pipes' | 'solid' | 'cells' | 'bold' | 'dotted'
  barWidth: number
  barEmpty: string
  place: 'above' | 'below'
  barBold: boolean
  barThick: 'normal' | 'thick' | 'heavy'
  surface: string
  alerts: Record<string, { on: boolean; popup: boolean; beep: boolean; steps: Array<{ at: number; beeps: number }> }>
  btnBold: boolean
  btnBox: boolean
  pcLayout: { left: string[]; right: string[] }
  barSmooth: 'off' | 'slim' | 'medium' | 'thick'
  colorPc: boolean
  colorClaude: boolean
  chipColor: string
  colors: { ok: string; warn: string; high: string }
  names: Record<string, string>
  modelNames: 'auto' | 'short' | 'full'
  budget: number
  cacheDrop: number
  ctxWarn: number
  maxAgents: number
  volume: number
  voice: string
  prompts: string[]
  speedMs: number
  warn: number
  high: number
  tempWarn: number
  tempHigh: number
  beepFrom: number
  beepStep: number
  overheatAction: 'off' | 'sleep' | 'hibernate' | 'shutdown'
  overheatTemp: number
  logSec: number
  version: number
  apps: number
  hidden: string[]
  order: string[]
  features: Record<string, boolean>
}

export type GpuInfo = {
  index: number
  name: string
  load: number
  tempC?: number
  memUsedMb?: number
  memTotalMb?: number
  watts?: number
  mhz?: number
}

export type DiskInfo = {
  name: string
  freeGb: number
  totalGb: number
  busy?: number
  readBps?: number
  writeBps?: number
}

export type NetInfo = { name: string; downBps: number; upBps: number }

export type AppInfo = { name: string; value: number }

export type Pc = {
  at: number
  cpuLoad?: number
  cores: number[]
  cpuMhz?: number
  cpuHistory: number[]
  gpuHistory: number[]
  gpus: GpuInfo[]
  windowsGpuLoad?: number
  ramUsedGb?: number
  ramTotalGb?: number
  disks: DiskInfo[]
  nets: NetInfo[]
  downBps?: number
  upBps?: number
  usedToday?: number
  usedWeek?: number
  usedMonth?: number
  batteryPct?: number
  isCharging?: boolean
  topCpu: AppInfo[]
  topMemory: AppInfo[]
  topDisk: AppInfo[]
  topGpu: AppInfo[]
  npuLoad?: number
  wifi?: { ssid: string; signal: number }
}

export type GitInfo = { branch: string; changed: number; unpublished: number; added: number; removed: number }

export type TurnInfo = {
  prompts: number
  startedAt: number | null
  tool: string
  toolCount: number
  lastSeconds: number | null
  lastModel: string
  lastCost: number | null
  lastCache: number | null
  endedAt: number | null
  costAtStart: number | null
}

export type Today = { turns: number; tokens: number; usd: number }

declare module 'claude-code' {
  interface PluginState {
    'husnexa-claude-pc-gauge': {
      prefs: Prefs
      pc: Pc | null
      git: GitInfo | null
      turn: TurnInfo
      today: Today
      tick: number
    }
  }
}
