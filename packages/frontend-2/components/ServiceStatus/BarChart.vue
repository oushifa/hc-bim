<template>
  <div class="flex flex-col w-full h-full justify-between select-none">
    <div
      v-if="data.length === 0"
      class="flex-1 flex items-center justify-center text-xs text-[#6e737b] min-h-[140px]"
    >
      {{ emptyText }}
    </div>

    <div v-else class="flex-1 space-y-2.5 overflow-y-auto pr-1">
      <div v-for="row in data" :key="row.key" class="group">
        <div class="flex items-center justify-between gap-2 text-[11.5px] mb-1">
          <div class="flex items-center gap-1.5 min-w-0">
            <span class="text-[#d8d9da] truncate" :title="row.label">
              {{ row.label }}
            </span>
            <span v-if="row.subtitle" class="text-[10.5px] text-[#7c8490] truncate">
              {{ row.subtitle }}
            </span>
          </div>
          <span class="text-[#c7d0d9] font-medium tabular-nums shrink-0">
            {{ formatTotal(rowTotal(row)) }}
          </span>
        </div>

        <div
          class="relative h-3.5 w-full rounded-[2px] bg-[#22252b] overflow-hidden flex"
        >
          <div
            v-for="seg in row.segments"
            :key="seg.key"
            class="h-full transition-all duration-300"
            :style="{
              width: `${segmentWidth(seg.value)}%`,
              backgroundColor: seg.color
            }"
            :title="`${seg.label}: ${formatTotal(seg.value)}`"
          />
          <div
            v-if="rowTotal(row) === 0"
            class="h-full w-full flex items-center px-2 text-[10px] text-[#5e646e]"
          >
            0
          </div>
        </div>
      </div>
    </div>

    <!-- Legend -->
    <div
      v-if="legendItems.length > 0"
      class="mt-3 pt-2 border-t border-[#262a30] flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[11px] text-[#b8bcc4]"
    >
      <div
        v-for="item in legendItems"
        :key="item.key"
        class="flex items-center gap-1.5"
      >
        <span
          class="inline-block w-2.5 h-2.5 rounded-[2px]"
          :style="{ backgroundColor: item.color }"
        />
        <span>{{ item.label }}</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { BarChartDatum } from './types'

const props = withDefaults(
  defineProps<{
    data: BarChartDatum[]
    maxValue?: number
    unit?: string
    emptyText?: string
    showLegend?: boolean
  }>(),
  {
    maxValue: undefined,
    unit: '',
    emptyText: '暂无数据',
    showLegend: true
  }
)

const rowTotal = (row: BarChartDatum) =>
  row.segments.reduce((acc, s) => acc + Math.max(0, s.value), 0)

const computedMax = computed(() => {
  if (props.maxValue && props.maxValue > 0) return props.maxValue
  const peak = Math.max(0, ...props.data.map(rowTotal))
  return peak > 0 ? peak : 1
})

const segmentWidth = (val: number) => {
  if (!Number.isFinite(val) || val <= 0) return 0
  return Math.min(100, (val / computedMax.value) * 100)
}

const formatTotal = (val: number) => `${Math.round(val * 10) / 10}${props.unit}`

const legendItems = computed(() => {
  if (!props.showLegend) return []
  const map = new Map<string, { key: string; label: string; color: string }>()
  for (const row of props.data) {
    for (const seg of row.segments) {
      if (!map.has(seg.key)) {
        map.set(seg.key, { key: seg.key, label: seg.label, color: seg.color })
      }
    }
  }
  return Array.from(map.values())
})
</script>
