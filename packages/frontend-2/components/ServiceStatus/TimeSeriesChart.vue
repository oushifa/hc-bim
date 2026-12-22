<template>
  <div class="flex flex-col w-full h-full min-h-[210px] select-none">
    <!-- eslint-disable-next-line vuejs-accessibility/no-static-element-interactions -->
    <div
      ref="chartContainer"
      role="img"
      aria-label="时序趋势图表"
      class="relative flex-1 min-h-[160px] w-full"
      @mousemove="onMouseMove"
      @mouseleave="hoveredIndex = null"
      @blur="hoveredIndex = null"
    >
      <div
        v-if="!hasAnyData"
        class="absolute inset-0 flex items-center justify-center text-xs text-[#6e737b]"
      >
        {{ emptyText }}
      </div>

      <svg
        v-else
        :viewBox="`0 0 ${svgWidth} ${svgHeight}`"
        class="w-full h-full block"
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient
            v-for="s in visibleSeries"
            :id="`${gradPrefix}-${safeId(s.key)}`"
            :key="s.key"
            x1="0"
            y1="0"
            x2="0"
            y2="1"
          >
            <stop offset="0%" :stop-color="s.color" stop-opacity="0.28" />
            <stop offset="100%" :stop-color="s.color" stop-opacity="0.02" />
          </linearGradient>
        </defs>

        <!-- Horizontal grid lines + Y-axis labels -->
        <g v-for="tick in yTicks" :key="tick.val">
          <line
            :x1="padding.left"
            :x2="svgWidth - padding.right"
            :y1="tick.y"
            :y2="tick.y"
            stroke="#2a2f36"
            stroke-width="1"
          />
          <text
            :x="padding.left - 8"
            :y="tick.y + 3.5"
            text-anchor="end"
            fill="#8e959e"
            font-size="10.5"
            class="tabular-nums"
          >
            {{ formatY(tick.val) }}
          </text>
        </g>

        <!-- Vertical grid lines + X-axis labels -->
        <g v-for="tick in xTicks" :key="tick.idx">
          <line
            :x1="tick.x"
            :x2="tick.x"
            :y1="padding.top"
            :y2="svgHeight - padding.bottom"
            stroke="#23272d"
            stroke-width="1"
          />
          <text
            :x="tick.x"
            :y="svgHeight - padding.bottom + 15"
            text-anchor="middle"
            fill="#8e959e"
            font-size="10.5"
            class="tabular-nums"
          >
            {{ tick.label }}
          </text>
        </g>

        <!-- Area fills -->
        <path
          v-for="s in areaSeriesPaths"
          :key="`area-${s.key}`"
          :d="s.areaPath"
          :fill="`url(#${gradPrefix}-${safeId(s.key)})`"
        />

        <!-- Series lines -->
        <g v-for="s in seriesPaths" :key="`line-${s.key}`">
          <path
            v-if="s.linePath"
            :d="s.linePath"
            fill="none"
            :stroke="s.color"
            :stroke-width="s.dashed ? 1.4 : 1.5"
            :stroke-dasharray="s.dashed ? '5 4' : undefined"
            stroke-linejoin="round"
            stroke-linecap="round"
          />
          <circle
            v-for="pt in s.singlePoints"
            :key="`${s.key}-${pt.idx}`"
            :cx="pt.x"
            :cy="pt.y"
            r="3"
            :fill="s.color"
            stroke="#181b1f"
            stroke-width="1.2"
          />
        </g>

        <!-- Hover crosshair & dots -->
        <g v-if="hoveredIndex !== null && timestamps.length > 0">
          <line
            :x1="getX(hoveredIndex)"
            :x2="getX(hoveredIndex)"
            :y1="padding.top"
            :y2="svgHeight - padding.bottom"
            stroke="#5c636e"
            stroke-width="1"
            stroke-dasharray="3 3"
          />
          <circle
            v-for="dot in hoveredDots"
            :key="dot.key"
            :cx="dot.x"
            :cy="dot.y"
            r="3.8"
            :fill="dot.color"
            stroke="#111217"
            stroke-width="1.5"
          />
        </g>
      </svg>

      <!-- Floating Tooltip -->
      <div
        v-if="hoveredIndex !== null && hasAnyData"
        class="pointer-events-none absolute top-2 z-20 min-w-[160px] max-w-[260px] rounded border border-[#383e47] bg-[#181b1f]/95 px-2.5 py-2 shadow-xl backdrop-blur-sm text-[11px]"
        :style="tooltipStyle"
      >
        <div class="mb-1.5 font-medium text-[#d8d9da] border-b border-[#2c3235] pb-1 tabular-nums">
          {{ hoveredTimestampLabel }}
        </div>
        <div class="space-y-1 max-h-[180px] overflow-hidden">
          <div
            v-for="item in hoveredItems"
            :key="item.key"
            class="flex items-center justify-between gap-3"
          >
            <span class="flex items-center gap-1.5 min-w-0 text-[#b8bcc4]">
              <span
                class="inline-block h-1 w-2.5 shrink-0 rounded-full"
                :style="{ backgroundColor: item.color }"
              />
              <span class="truncate">{{ item.label }}</span>
            </span>
            <span class="font-medium text-[#e6e7ea] tabular-nums shrink-0">
              {{ item.formatted }}
            </span>
          </div>
        </div>
      </div>
    </div>

    <!-- Grafana Legend -->
    <div
      v-if="series.length > 0"
      class="mt-2 pt-1.5 flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[11px] max-h-[54px] overflow-y-auto px-1"
    >
      <button
        v-for="s in series"
        :key="s.key"
        type="button"
        class="flex items-center gap-1.5 transition-opacity hover:text-white"
        :class="hiddenKeys.has(s.key) ? 'opacity-35 line-through text-[#6e737b]' : 'text-[#c7d0d9]'"
        @click="toggleSeries(s.key)"
      >
        <span
          class="inline-block h-[3px] w-2.5 rounded-full shrink-0"
          :style="{ backgroundColor: s.color }"
        />
        <span class="whitespace-nowrap">{{ s.label }}</span>
        <span
          v-if="showLatestInLegend && latestValueOf(s) !== null"
          class="text-[#8e959e] tabular-nums"
        >
          {{ formatY(latestValueOf(s) as number) }}
        </span>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { TimeSeriesItem } from './types'
import { formatClock } from './types'

const props = withDefaults(
  defineProps<{
    timestamps: string[]
    series: TimeSeriesItem[]
    yMin?: number
    yMax?: number
    valueFormatter?: (val: number) => string
    emptyText?: string
    showLatestInLegend?: boolean
  }>(),
  {
    yMin: 0,
    yMax: undefined,
    valueFormatter: undefined,
    emptyText: '暂无时序采样数据',
    showLatestInLegend: false
  }
)

const instanceId = useId()
const gradPrefix = computed(() => `ts-grad-${instanceId}`)

const chartContainer = ref<HTMLElement | null>(null)
const containerWidth = ref(640)
const containerHeight = ref(190)
const hoveredIndex = ref<number | null>(null)
const hiddenKeys = ref<Set<string>>(new Set())

let resizeObserver: ResizeObserver | null = null

onMounted(() => {
  const el = chartContainer.value
  if (!el) return
  const update = () => {
    const rect = el.getBoundingClientRect()
    if (rect.width > 80) containerWidth.value = Math.round(rect.width)
    if (rect.height > 80) containerHeight.value = Math.round(rect.height)
  }
  update()
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(update)
    resizeObserver.observe(el)
  }
})

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  resizeObserver = null
})

const svgWidth = computed(() => Math.max(260, containerWidth.value))
const svgHeight = computed(() => Math.max(150, containerHeight.value))
const padding = { top: 10, right: 14, bottom: 24, left: 58 }

const plotWidth = computed(() => Math.max(40, svgWidth.value - padding.left - padding.right))
const plotHeight = computed(() => Math.max(40, svgHeight.value - padding.top - padding.bottom))

const safeId = (key: string) => key.replace(/[^a-zA-Z0-9_-]/g, '_')

const toggleSeries = (key: string) => {
  const next = new Set(hiddenKeys.value)
  if (next.has(key)) next.delete(key)
  else next.add(key)
  hiddenKeys.value = next
}

const visibleSeries = computed(() =>
  props.series.filter((s) => !hiddenKeys.value.has(s.key))
)

const hasAnyData = computed(
  () =>
    props.timestamps.length > 0 &&
    props.series.some((s) => s.values.some((v) => v !== null && Number.isFinite(v)))
)

const formatY = (val: number): string => {
  if (props.valueFormatter) return props.valueFormatter(val)
  if (Math.abs(val) >= 100) return String(Math.round(val))
  if (Number.isInteger(val)) return String(val)
  return val.toFixed(1)
}

const computeNiceMax = (rawMax: number): number => {
  if (!Number.isFinite(rawMax) || rawMax <= 0) return 1
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawMax)))
  const norm = rawMax / magnitude
  let nice = 10
  if (norm <= 1) nice = 1
  else if (norm <= 2) nice = 2
  else if (norm <= 2.5) nice = 2.5
  else if (norm <= 5) nice = 5
  else if (norm <= 7.5) nice = 7.5
  return nice * magnitude
}

const yBounds = computed(() => {
  let maxVal = props.yMax ?? 0
  if (props.yMax === undefined) {
    let found = 0
    for (const s of visibleSeries.value) {
      for (const v of s.values) {
        if (v !== null && Number.isFinite(v) && v > found) found = v
      }
    }
    maxVal = computeNiceMax(found * 1.12 || 1)
  }
  const minVal = props.yMin ?? 0
  return {
    min: minVal,
    max: maxVal > minVal ? maxVal : minVal + 1
  }
})

const yTicks = computed(() => {
  const steps = 4
  const { min, max } = yBounds.value
  const list: Array<{ val: number; y: number }> = []
  for (let i = 0; i <= steps; i++) {
    const ratio = i / steps
    const val = min + (max - min) * ratio
    const y = padding.top + plotHeight.value * (1 - ratio)
    list.push({ val, y })
  }
  return list
})

const getX = (idx: number): number => {
  const count = props.timestamps.length
  if (count <= 1) return padding.left + plotWidth.value / 2
  return padding.left + (idx / (count - 1)) * plotWidth.value
}

const getY = (val: number): number => {
  const { min, max } = yBounds.value
  const ratio = Math.min(1, Math.max(0, (val - min) / (max - min)))
  return padding.top + plotHeight.value * (1 - ratio)
}

const xTicks = computed(() => {
  const count = props.timestamps.length
  if (count === 0) return []
  if (count === 1) {
    return [{ idx: 0, x: getX(0), label: formatClock(props.timestamps[0], true) }]
  }
  const maxTicks = Math.max(3, Math.min(8, Math.floor(plotWidth.value / 78)))
  const step = Math.max(1, Math.ceil((count - 1) / (maxTicks - 1)))
  const indices: number[] = []
  for (let i = 0; i < count; i += step) indices.push(i)
  if (indices[indices.length - 1] !== count - 1) indices.push(count - 1)
  const useSeconds =
    Date.parse(props.timestamps[count - 1]) - Date.parse(props.timestamps[0]) <
    10 * 60_000
  return indices.map((idx) => ({
    idx,
    x: getX(idx),
    label: formatClock(props.timestamps[idx], useSeconds)
  }))
})

const buildSeriesPath = (values: Array<number | null>) => {
  const baselineY = padding.top + plotHeight.value
  let linePath = ''
  let areaPath = ''
  const singlePoints: Array<{ idx: number; x: number; y: number }> = []

  let segment: Array<{ idx: number; x: number; y: number }> = []

  const flushSegment = () => {
    if (segment.length === 0) return
    if (segment.length === 1) {
      singlePoints.push(segment[0])
    } else {
      const first = segment[0]
      const last = segment[segment.length - 1]
      const d = segment
        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(2)} ${p.y.toFixed(2)}`)
        .join(' ')
      linePath += (linePath ? ' ' : '') + d
      areaPath += `${areaPath ? ' ' : ''}${d} L ${last.x.toFixed(2)} ${baselineY.toFixed(2)} L ${first.x.toFixed(2)} ${baselineY.toFixed(2)} Z`
    }
    segment = []
  }

  for (let i = 0; i < props.timestamps.length; i++) {
    const v = values[i]
    if (v === null || v === undefined || !Number.isFinite(v)) {
      flushSegment()
    } else {
      segment.push({ idx: i, x: getX(i), y: getY(v) })
    }
  }
  flushSegment()

  return { linePath, areaPath, singlePoints }
}

const seriesPaths = computed(() =>
  visibleSeries.value.map((s) => ({
    key: s.key,
    color: s.color,
    dashed: Boolean(s.dashed),
    area: Boolean(s.area),
    ...buildSeriesPath(s.values)
  }))
)

const areaSeriesPaths = computed(() =>
  seriesPaths.value.filter((s) => s.area && s.areaPath)
)

const latestValueOf = (s: TimeSeriesItem): number | null => {
  for (let i = s.values.length - 1; i >= 0; i--) {
    const v = s.values[i]
    if (v !== null && v !== undefined && Number.isFinite(v)) return v
  }
  return null
}

const onMouseMove = (e: MouseEvent) => {
  const el = chartContainer.value
  if (!el || props.timestamps.length === 0) return
  const rect = el.getBoundingClientRect()
  const mouseX = e.clientX - rect.left
  if (props.timestamps.length === 1) {
    hoveredIndex.value = 0
    return
  }
  const relX = (mouseX / rect.width) * svgWidth.value
  const ratio = (relX - padding.left) / plotWidth.value
  const clamped = Math.min(1, Math.max(0, ratio))
  hoveredIndex.value = Math.round(clamped * (props.timestamps.length - 1))
}

const hoveredDots = computed(() => {
  if (hoveredIndex.value === null) return []
  const idx = hoveredIndex.value
  const x = getX(idx)
  return visibleSeries.value
    .map((s) => {
      const v = s.values[idx]
      if (v === null || v === undefined || !Number.isFinite(v)) return null
      return { key: s.key, color: s.color, x, y: getY(v) }
    })
    .filter((d): d is { key: string; color: string; x: number; y: number } => Boolean(d))
})

const hoveredTimestampLabel = computed(() => {
  if (hoveredIndex.value === null) return ''
  return formatClock(props.timestamps[hoveredIndex.value], true)
})

const hoveredItems = computed(() => {
  if (hoveredIndex.value === null) return []
  const idx = hoveredIndex.value
  return visibleSeries.value
    .map((s) => {
      const v = s.values[idx]
      return {
        key: s.key,
        label: s.label,
        color: s.color,
        val: v ?? null,
        formatted: v !== null && v !== undefined && Number.isFinite(v) ? formatY(v) : '-'
      }
    })
    .sort((a, b) => (b.val ?? -1) - (a.val ?? -1))
})

const tooltipStyle = computed(() => {
  if (hoveredIndex.value === null) return {}
  const xPx = (getX(hoveredIndex.value) / svgWidth.value) * containerWidth.value
  const showLeft = xPx > containerWidth.value * 0.58
  return showLeft
    ? { right: `${Math.max(8, containerWidth.value - xPx + 12)}px` }
    : { left: `${Math.max(8, xPx + 12)}px` }
})
</script>
