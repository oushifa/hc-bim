export type ServiceHealthStatus = 'healthy' | 'degraded' | 'unhealthy' | 'disabled'
export type ServiceCategory = 'core' | 'conversion' | 'integration'

export type ServiceStatusItem = {
  id: string
  name: string
  category: ServiceCategory
  status: ServiceHealthStatus
  latencyMs: number | null
  message: string
  details?: Record<string, unknown>
  checkedAt: string
}

export type SystemCpuCoreMetric = {
  core: number
  usagePct: number
}

export type SystemMetricsSnapshot = {
  timestamp: string
  uptimeSeconds: number
  hostUptimeSeconds: number
  cpu: {
    usagePct: number
    coreCount: number
    cores: SystemCpuCoreMetric[]
    loadAvg1m: number
    loadAvg5m: number
    loadAvg15m: number
  }
  memory: {
    totalBytes: number
    usedBytes: number
    freeBytes: number
    usagePct: number
    processRssBytes: number
    processHeapUsedBytes: number
    processHeapTotalBytes: number
  }
  disk: {
    totalBytes: number
    usedBytes: number
    freeBytes: number
    usagePct: number
  } | null
}

export type ServiceStatusHistoryPoint = {
  timestamp: string
  overallStatus: 'healthy' | 'degraded' | 'unhealthy'
  counts: {
    total: number
    healthy: number
    degraded: number
    unhealthy: number
    disabled: number
  }
  services: Record<
    string,
    {
      status: ServiceHealthStatus
      latencyMs: number | null
    }
  >
  system?: {
    cpuUsagePct: number
    cpuCores: number[]
    coreCount: number
    loadAvg1m: number
    loadAvg5m: number
    loadAvg15m: number
    memTotalBytes: number
    memUsedBytes: number
    memFreeBytes: number
    memUsagePct: number
    processRssBytes: number
    processHeapUsedBytes: number
    diskTotalBytes: number | null
    diskUsedBytes: number | null
    diskFreeBytes: number | null
    diskUsagePct: number | null
  }
}

export type ServiceStatusSummary = {
  overallStatus: 'healthy' | 'degraded' | 'unhealthy'
  checkedAt: string
  cached: boolean
  counts: {
    total: number
    healthy: number
    degraded: number
    unhealthy: number
    disabled: number
  }
  services: ServiceStatusItem[]
  system?: SystemMetricsSnapshot
  history?: ServiceStatusHistoryPoint[]
}

export type TimeSeriesItem = {
  key: string
  label: string
  color: string
  values: Array<number | null>
  area?: boolean
  dashed?: boolean
}

export type BarChartDatum = {
  key: string
  label: string
  segments: Array<{
    key: string
    label: string
    value: number
    color: string
  }>
  subtitle?: string
}

export const GRAFANA_PALETTE = [
  '#73bf69',
  '#f2cc0c',
  '#5794f2',
  '#ff9830',
  '#f2495c',
  '#b877d9',
  '#00b4b6',
  '#8ab8ff',
  '#fade2a',
  '#ff7383',
  '#96d982',
  '#3274d9'
]

export const CATEGORY_META: Array<{ key: ServiceCategory; label: string }> = [
  { key: 'core', label: '核心基础设施' },
  { key: 'conversion', label: '模型与图纸转换' },
  { key: 'integration', label: '平台配套与外部集成' }
]

export const STATUS_LABEL: Record<ServiceHealthStatus, string> = {
  healthy: '正常',
  degraded: '告警',
  unhealthy: '异常',
  disabled: '未启用'
}

export const STATUS_COLOR: Record<ServiceHealthStatus, string> = {
  healthy: '#73bf69',
  degraded: '#f2cc0c',
  unhealthy: '#f2495c',
  disabled: '#6e737b'
}

export const formatBytes = (bytes: number | null | undefined, decimals = 1): string => {
  if (bytes === null || bytes === undefined || !Number.isFinite(bytes)) return '-'
  if (bytes <= 0) return '0 B'
  const units = ['B', 'KiB', 'MiB', 'GiB', 'TiB']
  const idx = Math.min(
    units.length - 1,
    Math.floor(Math.log(bytes) / Math.log(1024))
  )
  const val = bytes / Math.pow(1024, idx)
  return `${val >= 100 ? val.toFixed(0) : val.toFixed(decimals)} ${units[idx]}`
}

export const formatUptime = (seconds: number | null | undefined): string => {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) return '-'
  const total = Math.max(0, Math.floor(seconds))
  const days = Math.floor(total / 86400)
  const hours = Math.floor((total % 86400) / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const secs = total % 60
  if (days > 0) return `${days}d ${hours}h ${minutes}m`
  if (hours > 0) return `${hours}h ${minutes}m`
  if (minutes > 0) return `${minutes}m ${secs}s`
  return `${secs}s`
}

export const formatClock = (value?: string, withSeconds = false): string => {
  if (!value) return '-'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return value
  return d.toLocaleTimeString('zh-CN', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    ...(withSeconds ? { second: '2-digit' } : {})
  })
}

export const formatDateTime = (value?: string): string => {
  if (!value) return '-'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return value
  return d.toLocaleString('zh-CN', { hour12: false })
}
