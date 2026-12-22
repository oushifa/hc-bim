<template>
  <div class="flex flex-col items-center justify-center w-full h-full select-none">
    <svg
      :viewBox="`0 0 ${size} ${Math.round(size * 0.72)}`"
      class="w-full max-w-[300px] overflow-visible"
      role="img"
      :aria-label="`${label} ${formattedValue}`"
    >
      <defs>
        <filter :id="glowId" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="2.5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <!-- Outer threshold indicator ring (Grafana style) -->
      <path
        v-for="(seg, idx) in thresholdSegments"
        :key="idx"
        :d="describeArc(cx, cy, outerRadius, seg.startAngle, seg.endAngle)"
        fill="none"
        :stroke="seg.color"
        stroke-width="3.5"
        stroke-linecap="butt"
      />

      <!-- Inner background track -->
      <path
        :d="describeArc(cx, cy, mainRadius, startAngle, endAngle)"
        fill="none"
        stroke="#2b3036"
        :stroke-width="strokeWidth"
        stroke-linecap="butt"
      />

      <!-- Active value arc -->
      <path
        v-if="clampedRatio > 0.002"
        :d="describeArc(cx, cy, mainRadius, startAngle, valueAngle)"
        fill="none"
        :stroke="activeColor"
        :stroke-width="strokeWidth"
        stroke-linecap="butt"
        :filter="`url(#${glowId})`"
        class="transition-all duration-500 ease-out"
      />

      <!-- Centered value readout -->
      <text
        :x="cx"
        :y="cy - 2"
        text-anchor="middle"
        dominant-baseline="central"
        :fill="activeColor"
        class="font-semibold tabular-nums"
        :style="{ fontSize: `${valueFontSize}px` }"
      >
        {{ formattedValue }}
      </text>

      <!-- Optional subtitle inside lower arc -->
      <text
        v-if="subtitle"
        :x="cx"
        :y="cy + valueFontSize * 0.72"
        text-anchor="middle"
        fill="#8e959e"
        style="font-size: 11px"
      >
        {{ subtitle }}
      </text>
    </svg>

    <div
      v-if="label"
      class="mt-1 text-xs font-medium text-[#b8bcc4] tracking-wide text-center"
    >
      {{ label }}
    </div>
  </div>
</template>

<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    value: number | null
    min?: number
    max?: number
    unit?: string
    decimals?: number
    label?: string
    subtitle?: string
    /** 'high-is-bad': green -> amber -> red (CPU/Mem/Disk); 'high-is-good': red -> amber -> green (Health/Free Pool) */
    mode?: 'high-is-bad' | 'high-is-good'
    warnThreshold?: number
    dangerThreshold?: number
  }>(),
  {
    min: 0,
    max: 100,
    unit: '%',
    decimals: 1,
    label: '',
    subtitle: '',
    mode: 'high-is-bad',
    warnThreshold: 70,
    dangerThreshold: 85
  }
)

const instanceId = useId()
const glowId = computed(() => `grafana-gauge-glow-${instanceId}`)

const size = 240
const cx = 120
const cy = 124
const mainRadius = 86
const outerRadius = 102
const strokeWidth = 18
// Match Grafana 210° arc sweep (-105° to +105° around top)
const startAngle = -105
const endAngle = 105
const valueFontSize = 36

const polarToCartesian = (centerX: number, centerY: number, radius: number, angleDeg: number) => {
  const rad = ((angleDeg - 90) * Math.PI) / 180
  return {
    x: centerX + radius * Math.cos(rad),
    y: centerY + radius * Math.sin(rad)
  }
}

const describeArc = (
  x: number,
  y: number,
  radius: number,
  aStart: number,
  aEnd: number
): string => {
  const safeEnd = Math.abs(aEnd - aStart) >= 359.99 ? aStart + 359.99 : aEnd
  const start = polarToCartesian(x, y, radius, safeEnd)
  const end = polarToCartesian(x, y, radius, aStart)
  const largeArcFlag = safeEnd - aStart <= 180 ? '0' : '1'
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${radius} ${radius} 0 ${largeArcFlag} 0 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`
}

const normalizedValue = computed(() => {
  if (props.value === null || !Number.isFinite(props.value)) return null
  return Math.min(props.max, Math.max(props.min, props.value))
})

const clampedRatio = computed(() => {
  if (normalizedValue.value === null) return 0
  const span = props.max - props.min
  if (span <= 0) return 0
  return Math.min(1, Math.max(0, (normalizedValue.value - props.min) / span))
})

const valueAngle = computed(() => startAngle + (endAngle - startAngle) * clampedRatio.value)

const toAngle = (val: number) => {
  const span = props.max - props.min
  const r = span > 0 ? Math.min(1, Math.max(0, (val - props.min) / span)) : 0
  return startAngle + (endAngle - startAngle) * r
}

const thresholdSegments = computed(() => {
  if (props.mode === 'high-is-good') {
    const dangerA = toAngle(props.dangerThreshold)
    const warnA = toAngle(props.warnThreshold)
    return [
      { startAngle, endAngle: dangerA, color: '#f2495c' },
      { startAngle: dangerA, endAngle: warnA, color: '#ff9830' },
      { startAngle: warnA, endAngle, color: '#73bf69' }
    ].filter((s) => s.endAngle - s.startAngle > 0.5)
  }
  const warnA = toAngle(props.warnThreshold)
  const dangerA = toAngle(props.dangerThreshold)
  return [
    { startAngle, endAngle: warnA, color: '#73bf69' },
    { startAngle: warnA, endAngle: dangerA, color: '#ff9830' },
    { startAngle: dangerA, endAngle, color: '#f2495c' }
  ].filter((s) => s.endAngle - s.startAngle > 0.5)
})

const activeColor = computed(() => {
  if (normalizedValue.value === null) return '#6e737b'
  const v = normalizedValue.value
  if (props.mode === 'high-is-good') {
    if (v <= props.dangerThreshold) return '#f2495c'
    if (v < props.warnThreshold) return '#ff9830'
    return '#73bf69'
  }
  if (v >= props.dangerThreshold) return '#f2495c'
  if (v >= props.warnThreshold) return '#ff9830'
  return '#73bf69'
})

const formattedValue = computed(() => {
  if (normalizedValue.value === null) return '--'
  return `${normalizedValue.value.toFixed(props.decimals)}${props.unit}`
})
</script>
