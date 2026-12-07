<template>
  <div>
    <!-- 服务状态 Badge 按钮 -->
    <button
      type="button"
      class="flex items-center space-x-2 bg-white/80 backdrop-blur-md border px-3 py-1.5 rounded-[8px] text-sm font-medium transition-colors"
      :class="badgeClass"
      :title="badgeTooltip"
      @click="openModal"
    >
      <span class="relative flex h-2 w-2 shrink-0">
        <span
          v-if="!isLoading && !loadError && summary?.overallStatus === 'healthy'"
          class="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"
        />
        <span class="relative inline-flex rounded-full h-2 w-2" :class="dotClass" />
      </span>
      <span>{{ badgeLabel }}</span>
    </button>

    <!-- 居中弹窗 -->
    <Teleport to="body">
      <div
        v-if="isModalOpen"
        class="fixed inset-0 z-50 flex items-center justify-center p-4"
      >
        <button
          type="button"
          aria-label="关闭服务状态弹窗"
          class="fixed inset-0 bg-black/40 backdrop-blur-[1px] cursor-default"
          @click="closeModal"
        />
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="service-status-modal-title"
          class="relative z-10 bg-white rounded-xl shadow-xl border border-gray-100 w-full max-w-2xl max-h-[80vh] flex flex-col overflow-hidden"
        >
          <!-- Modal Header -->
          <div
            class="px-5 py-4 border-b border-gray-100 flex items-center justify-between gap-3 shrink-0"
          >
            <div class="flex items-center gap-2.5 flex-wrap">
              <h3
                id="service-status-modal-title"
                class="text-base font-semibold text-[#333]"
              >
                后端服务状态
              </h3>
              <span
                v-if="summary"
                class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border"
                :class="overallPillClass"
              >
                <span class="w-1.5 h-1.5 rounded-full" :class="dotClass" />
                {{ overallStatusText }}
              </span>
              <span v-if="summary" class="text-xs text-gray-400">
                检测于 {{ formatTime(summary.checkedAt) }}
              </span>
            </div>

            <div class="flex items-center gap-2 shrink-0">
              <button
                type="button"
                :disabled="isLoading"
                class="flex items-center space-x-1 bg-white border border-gray-200 text-gray-600 hover:text-[#00b4b6] hover:border-[#00b4b6] px-2.5 py-1 rounded-[8px] text-xs font-medium transition-colors disabled:opacity-50"
                @click="fetchStatus(true)"
              >
                <ArrowPathIcon
                  class="w-3.5 h-3.5"
                  :class="{ 'animate-spin': isLoading }"
                />
                <span>{{ isLoading ? '检测中...' : '重新检测' }}</span>
              </button>
              <button
                type="button"
                class="p-1 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
                aria-label="关闭弹窗"
                @click="closeModal"
              >
                <XMarkIcon class="w-5 h-5" />
              </button>
            </div>
          </div>

          <!-- Summary Bar -->
          <div
            v-if="summary"
            class="px-5 py-2.5 bg-slate-50/70 border-b border-gray-100 flex items-center flex-wrap gap-3 text-xs shrink-0"
          >
            <span class="text-gray-500">共 {{ summary.counts.total }} 项服务：</span>
            <span class="inline-flex items-center gap-1 text-emerald-700 font-medium">
              <span class="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              正常 {{ summary.counts.healthy }}
            </span>
            <span
              v-if="summary.counts.degraded > 0"
              class="inline-flex items-center gap-1 text-amber-700 font-medium"
            >
              <span class="w-1.5 h-1.5 rounded-full bg-amber-500" />
              告警 {{ summary.counts.degraded }}
            </span>
            <span
              v-if="summary.counts.unhealthy > 0"
              class="inline-flex items-center gap-1 text-red-600 font-medium"
            >
              <span class="w-1.5 h-1.5 rounded-full bg-red-500" />
              异常 {{ summary.counts.unhealthy }}
            </span>
            <span
              v-if="summary.counts.disabled > 0"
              class="inline-flex items-center gap-1 text-gray-500 font-medium"
            >
              <span class="w-1.5 h-1.5 rounded-full bg-gray-400" />
              未启用 {{ summary.counts.disabled }}
            </span>
          </div>

          <!-- Modal Body -->
          <div class="flex-1 overflow-y-auto p-5 space-y-5">
            <div
              v-if="loadError"
              class="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-600"
            >
              {{ loadError }}
            </div>

            <div
              v-if="isLoading && !summary"
              class="py-12 text-center text-sm text-gray-400"
            >
              正在检测各后端服务状态...
            </div>

            <template v-else-if="summary">
              <div v-for="group in groupedServices" :key="group.key" class="space-y-2">
                <div class="text-xs font-semibold text-gray-500 tracking-wide">
                  {{ group.label }}
                </div>
                <div class="divide-y divide-gray-100 rounded-lg border border-gray-100">
                  <div
                    v-for="service in group.items"
                    :key="service.id"
                    class="px-3.5 py-2.5 flex items-start justify-between gap-3 hover:bg-slate-50/50 transition-colors"
                  >
                    <div class="min-w-0 flex-1">
                      <div class="flex items-center gap-2">
                        <span
                          class="w-2 h-2 rounded-full shrink-0"
                          :class="getStatusDotClass(service.status)"
                        />
                        <span class="text-sm font-medium text-[#333] truncate">
                          {{ service.name }}
                        </span>
                      </div>
                      <p class="mt-0.5 pl-4 text-xs text-gray-500 break-all">
                        {{ service.message }}
                      </p>
                      <div
                        v-if="
                          service.id === 'rvt-worker' &&
                          Array.isArray(service.details?.capabilities) &&
                          service.details.capabilities.length > 0
                        "
                        class="mt-1.5 pl-4 flex flex-wrap gap-1"
                      >
                        <span
                          v-for="cap in service.details.capabilities as string[]"
                          :key="cap"
                          class="px-1.5 py-0.5 rounded bg-cyan-50 text-[#00b4b6] border border-[#00b4b6]/20 text-[11px] font-medium uppercase"
                        >
                          {{ cap }}
                        </span>
                      </div>
                    </div>

                    <div class="flex items-center gap-2 shrink-0 pt-0.5">
                      <span
                        v-if="service.latencyMs !== null"
                        class="text-[11px] text-gray-400 tabular-nums"
                      >
                        {{ service.latencyMs }}ms
                      </span>
                      <span
                        class="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border"
                        :class="getStatusBadgeClass(service.status)"
                      >
                        {{ getStatusText(service.status) }}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </template>
          </div>

          <!-- Modal Footer -->
          <div
            class="px-5 py-3 border-t border-gray-100 bg-gray-50/60 flex items-center justify-between gap-3 shrink-0"
          >
            <span class="text-xs text-gray-400">
              注：IFC / SKP / DXF 默认通过后台任务队列连通性与超时积压判断状态
            </span>
            <button
              type="button"
              class="px-3.5 py-1.5 rounded-[8px] border border-gray-200 bg-white text-xs font-medium text-gray-600 hover:text-[#333] hover:border-gray-300 transition-colors shrink-0"
              @click="closeModal"
            >
              关闭
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { ArrowPathIcon, XMarkIcon } from '@heroicons/vue/24/outline'
import { useAuthCookie } from '~~/lib/auth/composables/auth'

type ServiceHealthStatus = 'healthy' | 'degraded' | 'unhealthy' | 'disabled'
type ServiceCategory = 'core' | 'conversion' | 'integration'

type ServiceStatusItem = {
  id: string
  name: string
  category: ServiceCategory
  status: ServiceHealthStatus
  latencyMs: number | null
  message: string
  details?: Record<string, unknown>
  checkedAt: string
}

type ServiceStatusSummary = {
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
}

const authToken = useAuthCookie()
const isModalOpen = ref(false)
const isLoading = ref(false)
const loadError = ref('')
const summary = ref<ServiceStatusSummary | null>(null)

const CATEGORY_ORDER: Array<{ key: ServiceCategory; label: string }> = [
  { key: 'core', label: '核心基础设施' },
  { key: 'conversion', label: '模型与图纸转换' },
  { key: 'integration', label: '平台配套与外部集成' }
]

const groupedServices = computed(() => {
  const services = summary.value?.services || []
  return CATEGORY_ORDER.map((cat) => ({
    key: cat.key,
    label: cat.label,
    items: services.filter((s) => s.category === cat.key)
  })).filter((group) => group.items.length > 0)
})

const enabledTotal = computed(() => {
  if (!summary.value) return 0
  return Math.max(0, summary.value.counts.total - summary.value.counts.disabled)
})

const badgeLabel = computed(() => {
  if (isLoading.value && !summary.value) return '检测服务中...'
  if (loadError.value && !summary.value) return '服务状态未知'
  if (!summary.value) return '服务状态'

  if (summary.value.overallStatus === 'unhealthy') {
    return `服务异常 (${summary.value.counts.unhealthy})`
  }
  if (summary.value.overallStatus === 'degraded') {
    return `服务告警 (${summary.value.counts.degraded})`
  }
  return `服务正常 (${summary.value.counts.healthy}/${enabledTotal.value})`
})

const badgeTooltip = computed(() => {
  if (!summary.value) return '点击查看后端服务健康状态'
  return `点击查看全部 ${summary.value.counts.total} 项服务状态明细`
})

const dotClass = computed(() => {
  if (isLoading.value && !summary.value) return 'bg-gray-400 animate-pulse'
  if (loadError.value && !summary.value) return 'bg-gray-400'
  switch (summary.value?.overallStatus) {
    case 'healthy':
      return 'bg-emerald-500'
    case 'degraded':
      return 'bg-amber-500'
    case 'unhealthy':
      return 'bg-red-500'
    default:
      return 'bg-gray-400'
  }
})

const badgeClass = computed(() => {
  if (loadError.value && !summary.value) {
    return 'border-gray-200 text-gray-500 hover:border-gray-300'
  }
  switch (summary.value?.overallStatus) {
    case 'healthy':
      return 'border-emerald-200 text-emerald-700 hover:border-emerald-300 hover:bg-emerald-50/40'
    case 'degraded':
      return 'border-amber-200 text-amber-700 hover:border-amber-300 hover:bg-amber-50/40'
    case 'unhealthy':
      return 'border-red-200 text-red-600 hover:border-red-300 hover:bg-red-50/40'
    default:
      return 'border-gray-200 text-gray-600 hover:text-[#00b4b6] hover:border-[#00b4b6]'
  }
})

const overallPillClass = computed(() => {
  switch (summary.value?.overallStatus) {
    case 'healthy':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200'
    case 'degraded':
      return 'bg-amber-50 text-amber-700 border-amber-200'
    case 'unhealthy':
      return 'bg-red-50 text-red-600 border-red-200'
    default:
      return 'bg-gray-50 text-gray-600 border-gray-200'
  }
})

const overallStatusText = computed(() => {
  switch (summary.value?.overallStatus) {
    case 'healthy':
      return '全部正常'
    case 'degraded':
      return '部分告警'
    case 'unhealthy':
      return '存在异常'
    default:
      return '未知'
  }
})

const getStatusDotClass = (status: ServiceHealthStatus) => {
  switch (status) {
    case 'healthy':
      return 'bg-emerald-500'
    case 'degraded':
      return 'bg-amber-500'
    case 'unhealthy':
      return 'bg-red-500'
    case 'disabled':
      return 'bg-gray-400'
  }
}

const getStatusBadgeClass = (status: ServiceHealthStatus) => {
  switch (status) {
    case 'healthy':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200'
    case 'degraded':
      return 'bg-amber-50 text-amber-700 border-amber-200'
    case 'unhealthy':
      return 'bg-red-50 text-red-600 border-red-200'
    case 'disabled':
      return 'bg-gray-100 text-gray-500 border-gray-200'
  }
}

const getStatusText = (status: ServiceHealthStatus) => {
  switch (status) {
    case 'healthy':
      return '正常'
    case 'degraded':
      return '告警'
    case 'unhealthy':
      return '异常'
    case 'disabled':
      return '未启用'
  }
}

const formatTime = (value?: string) => {
  if (!value) return '-'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleTimeString('zh-CN', { hour12: false })
}

const buildHeaders = (): HeadersInit => {
  const headers: HeadersInit = { 'Content-Type': 'application/json' }
  const token = authToken.value
  if (token) headers.Authorization = `Bearer ${token}`
  return headers
}

const fetchStatus = async (forceRefresh = false) => {
  isLoading.value = true
  loadError.value = ''
  try {
    const query = forceRefresh ? '?refresh=true' : ''
    const response = await fetch(
      `${useApiOrigin()}/api/v1/logs/service-status${query}`,
      {
        method: 'GET',
        headers: buildHeaders()
      }
    )
    if (!response.ok) {
      throw new Error(`服务状态获取失败（${response.status}）`)
    }
    summary.value = (await response.json()) as ServiceStatusSummary
  } catch (error) {
    loadError.value =
      error instanceof Error ? error.message : '服务状态获取失败，请稍后重试。'
  } finally {
    isLoading.value = false
  }
}

const openModal = () => {
  isModalOpen.value = true
  if (!summary.value && !isLoading.value) {
    void fetchStatus(false)
  }
}

const closeModal = () => {
  isModalOpen.value = false
}

const handleKeydown = (e: KeyboardEvent) => {
  if (e.key === 'Escape' && isModalOpen.value) {
    closeModal()
  }
}

onMounted(() => {
  void fetchStatus(false)
  window.addEventListener('keydown', handleKeydown)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeydown)
})

defineExpose({
  refresh: () => fetchStatus(true)
})
</script>
