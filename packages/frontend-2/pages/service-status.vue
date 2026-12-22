<template>
  <div class="min-h-screen bg-[#111217] text-[#d8d9da] flex flex-col font-sans">
    <!-- Main workspace (embedded iframe friendly: no sidebar, no top header) -->
    <div class="flex-1 min-w-0 flex flex-col">
      <!-- Content panels -->
      <main class="flex-1 p-3 space-y-3">
        <!-- Compact inline filter & refresh strip -->
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap items-center gap-2">
            <span
              v-if="summary"
              class="inline-flex items-center gap-1.5 px-2 py-1 rounded text-[11px] font-medium border"
              :style="overallPillStyle"
            >
              <span class="relative flex h-2 w-2">
                <span
                  v-if="summary.overallStatus === 'healthy'"
                  class="animate-ping absolute inline-flex h-full w-full rounded-full opacity-60"
                  :style="{ backgroundColor: overallColor }"
                />
                <span
                  class="relative inline-flex rounded-full h-2 w-2"
                  :style="{ backgroundColor: overallColor }"
                />
              </span>
              {{ overallStatusText }}
            </span>

            <div
              class="inline-flex items-stretch rounded overflow-hidden border border-[#2c3235] text-xs"
            >
              <label
                for="status-category-filter"
                class="px-2 py-1 bg-[#1e222a] text-[#5794f2] font-medium flex items-center"
              >
                分类
              </label>
              <select
                id="status-category-filter"
                v-model="selectedCategory"
                class="bg-[#181b1f] text-[#d8d9da] pl-2 pr-6 py-1 text-xs focus:outline-none cursor-pointer"
              >
                <option value="all" class="bg-[#181b1f]">
                  全部 ({{ summary?.counts.total ?? 0 }})
                </option>
                <option
                  v-for="cat in CATEGORY_META"
                  :key="cat.key"
                  :value="cat.key"
                  class="bg-[#181b1f]"
                >
                  {{ cat.label }}
                </option>
              </select>
            </div>

            <div
              class="inline-flex items-stretch rounded overflow-hidden border border-[#2c3235] text-xs"
            >
              <label
                for="status-state-filter"
                class="px-2 py-1 bg-[#1e222a] text-[#5794f2] font-medium flex items-center"
              >
                状态
              </label>
              <select
                id="status-state-filter"
                v-model="selectedStatusFilter"
                class="bg-[#181b1f] text-[#d8d9da] pl-2 pr-6 py-1 text-xs focus:outline-none cursor-pointer"
              >
                <option value="all" class="bg-[#181b1f]">全部</option>
                <option value="healthy" class="bg-[#181b1f]">正常</option>
                <option value="degraded" class="bg-[#181b1f]">告警</option>
                <option value="unhealthy" class="bg-[#181b1f]">异常</option>
                <option value="disabled" class="bg-[#181b1f]">未启用</option>
              </select>
            </div>

            <template v-if="isFilterActive && summary">
              <span class="text-[11px] text-[#5794f2] tabular-nums">
                匹配 {{ filteredServicesCount }} / {{ summary.counts.total }} 项
              </span>
              <button
                type="button"
                class="text-[11px] text-[#8e959e] hover:text-[#eceef2] underline underline-offset-2 transition-colors"
                @click="resetFilters"
              >
                重置
              </button>
            </template>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <div
              v-if="summary"
              class="hidden md:flex items-center gap-x-3 text-[11px] text-[#8e959e] tabular-nums mr-1"
            >
              <span>
                最近检测:
                <strong class="text-[#c7d0d9] font-medium">
                  {{ formatClock(summary.checkedAt, true) }}
                </strong>
              </span>
              <span>
                采样点:
                <strong class="text-[#c7d0d9] font-medium">
                  {{ mergedHistory.length }}
                </strong>
              </span>
              <span v-if="summary.system">
                进程运行:
                <strong class="text-[#c7d0d9] font-medium">
                  {{ formatUptime(summary.system.uptimeSeconds) }}
                </strong>
              </span>
            </div>

            <div
              class="flex items-center bg-[#181b1f] border border-[#2c3235] rounded text-xs"
            >
              <ClockIcon class="w-3.5 h-3.5 text-[#8e959e] ml-2 shrink-0" />
              <label for="status-range-select" class="sr-only">时间范围</label>
              <select
                id="status-range-select"
                v-model.number="selectedRangeMinutes"
                class="bg-transparent text-[#d8d9da] py-1 pl-1.5 pr-6 text-xs focus:outline-none cursor-pointer"
              >
                <option
                  v-for="opt in RANGE_OPTIONS"
                  :key="opt.value"
                  :value="opt.value"
                  class="bg-[#181b1f] text-[#d8d9da]"
                >
                  {{ opt.label }}
                </option>
              </select>
            </div>

            <div
              class="flex items-center bg-[#181b1f] border border-[#2c3235] rounded text-xs overflow-hidden"
            >
              <button
                type="button"
                :disabled="isLoading"
                class="flex items-center gap-1 px-2.5 py-1 text-[#d8d9da] hover:bg-[#22252b] transition-colors disabled:opacity-50 border-r border-[#2c3235]"
                title="立即重新探测"
                @click="fetchStatus(true)"
              >
                <ArrowPathIcon
                  class="w-3.5 h-3.5"
                  :class="{ 'animate-spin text-[#5794f2]': isLoading }"
                />
                <span class="hidden sm:inline">刷新</span>
              </button>
              <label for="status-refresh-select" class="sr-only">自动刷新间隔</label>
              <select
                id="status-refresh-select"
                v-model.number="refreshIntervalSec"
                class="bg-transparent text-[#d8d9da] py-1 pl-2 pr-6 text-xs focus:outline-none cursor-pointer"
              >
                <option
                  v-for="opt in REFRESH_OPTIONS"
                  :key="opt.value"
                  :value="opt.value"
                  class="bg-[#181b1f] text-[#d8d9da]"
                >
                  {{ opt.label }}
                </option>
              </select>
            </div>
          </div>
        </div>
        <!-- Error banner -->
        <div
          v-if="loadError"
          class="rounded border border-[#f2495c]/40 bg-[#f2495c]/10 px-4 py-2.5 text-xs text-[#ff7383] flex items-center justify-between gap-3"
        >
          <span>{{ loadError }}</span>
          <button
            type="button"
            class="px-2.5 py-1 rounded border border-[#f2495c]/40 hover:bg-[#f2495c]/20 text-[#ff9aa6] transition-colors shrink-0"
            @click="fetchStatus(true)"
          >
            重试
          </button>
        </div>

        <!-- Initial loading skeleton -->
        <div
          v-if="isLoading && !summary"
          class="grid grid-cols-1 lg:grid-cols-12 gap-3"
        >
          <div class="lg:col-span-8 h-[270px] rounded border border-[#2c3235] bg-[#181b1f] animate-pulse" />
          <div class="lg:col-span-4 h-[270px] rounded border border-[#2c3235] bg-[#181b1f] animate-pulse" />
          <div class="lg:col-span-6 h-[240px] rounded border border-[#2c3235] bg-[#181b1f] animate-pulse" />
          <div class="lg:col-span-6 h-[240px] rounded border border-[#2c3235] bg-[#181b1f] animate-pulse" />
        </div>

        <template v-else-if="summary">
          <!-- Section 1: Overview (Service Latency Time Series + Health Gauge) -->
          <section id="section-overview" class="space-y-2 scroll-mt-16">
            <button
              type="button"
              class="flex items-center gap-1.5 text-xs font-semibold text-[#d8d9da] hover:text-white tracking-wide"
              @click="toggleSection('overview')"
            >
              <ChevronDownIcon
                class="w-3.5 h-3.5 text-[#8e959e] transition-transform"
                :class="{ '-rotate-90': collapsed.overview }"
              />
              <span>服务健康总览 (Overview)</span>
            </button>

            <div
              v-show="!collapsed.overview"
              class="grid grid-cols-1 lg:grid-cols-12 gap-3"
            >
              <!-- Service Probe Latency Trend -->
              <div
                class="lg:col-span-8 rounded-[3px] border border-[#2c3235] bg-[#181b1f] p-3 flex flex-col min-h-[276px]"
              >
                <div class="flex items-center justify-between mb-2">
                  <h2 class="text-[13px] font-medium text-[#d8d9da]">
                    服务探测延迟趋势 (ms)
                  </h2>
                  <span class="text-[10.5px] text-[#7c8490] tabular-nums">
                    当前均值 {{ averageLatencyMs }} ms
                  </span>
                </div>
                <ServiceStatusTimeSeriesChart
                  :timestamps="historyTimestamps"
                  :series="serviceLatencySeries"
                  :y-min="0"
                  :value-formatter="(v: number) => `${Math.round(v)} ms`"
                  :empty-text="
                    isFilterActive
                      ? '当前筛选条件下无匹配服务'
                      : '等待更多采样点以绘制延迟趋势'
                  "
                />
              </div>

              <!-- Health Rate Gauge + KPI counters -->
              <div
                class="lg:col-span-4 rounded-[3px] border border-[#2c3235] bg-[#181b1f] p-3 flex flex-col min-h-[276px]"
              >
                <div class="flex items-center justify-between mb-1">
                  <h2 class="text-[13px] font-medium text-[#d8d9da]">
                    服务健康率
                  </h2>
                  <span class="text-[10.5px] text-[#7c8490] tabular-nums">
                    {{ filteredCounts.healthy }} / {{ enabledTotal }} 启用项
                  </span>
                </div>

                <div class="flex-1 flex items-center justify-center">
                  <ServiceStatusArcGauge
                    :value="healthRatePct"
                    mode="high-is-good"
                    :warn-threshold="90"
                    :danger-threshold="60"
                    :decimals="1"
                    :subtitle="overallStatusText"
                  />
                </div>

                <div class="grid grid-cols-4 gap-1.5 pt-2 border-t border-[#262a30] text-center">
                  <div class="rounded bg-[#111217] py-1.5 px-1">
                    <div class="text-sm font-semibold text-[#73bf69] tabular-nums">
                      {{ filteredCounts.healthy }}
                    </div>
                    <div class="text-[10px] text-[#8e959e]">正常</div>
                  </div>
                  <div class="rounded bg-[#111217] py-1.5 px-1">
                    <div class="text-sm font-semibold text-[#f2cc0c] tabular-nums">
                      {{ filteredCounts.degraded }}
                    </div>
                    <div class="text-[10px] text-[#8e959e]">告警</div>
                  </div>
                  <div class="rounded bg-[#111217] py-1.5 px-1">
                    <div class="text-sm font-semibold text-[#f2495c] tabular-nums">
                      {{ filteredCounts.unhealthy }}
                    </div>
                    <div class="text-[10px] text-[#8e959e]">异常</div>
                  </div>
                  <div class="rounded bg-[#111217] py-1.5 px-1">
                    <div class="text-sm font-semibold text-[#8e959e] tabular-nums">
                      {{ filteredCounts.disabled }}
                    </div>
                    <div class="text-[10px] text-[#8e959e]">未启用</div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <!-- Section 2: CPU & Load (matches screenshot top row) -->
          <section
            v-if="hasSystemMetrics"
            id="section-cpu"
            class="space-y-2 scroll-mt-16"
          >
            <button
              type="button"
              class="flex items-center gap-1.5 text-xs font-semibold text-[#d8d9da] hover:text-white tracking-wide"
              @click="toggleSection('cpu')"
            >
              <ChevronDownIcon
                class="w-3.5 h-3.5 text-[#8e959e] transition-transform"
                :class="{ '-rotate-90': collapsed.cpu }"
              />
              <span>CPU</span>
              <span class="text-[10.5px] font-normal text-[#7c8490] ml-1 tabular-nums">
                主机全局 · {{ summary.system?.cpu.coreCount }} cores · 当前总使用率
                {{ summary.system?.cpu.usagePct.toFixed(1) }}%
              </span>
            </button>

            <div
              v-show="!collapsed.cpu"
              class="grid grid-cols-1 lg:grid-cols-12 gap-3"
            >
              <div
                class="lg:col-span-6 rounded-[3px] border border-[#2c3235] bg-[#181b1f] p-3 flex flex-col min-h-[250px]"
              >
                <h2 class="text-[13px] font-medium text-[#d8d9da] text-center mb-1">
                  CPU Usage
                </h2>
                <ServiceStatusTimeSeriesChart
                  :timestamps="systemTimestamps"
                  :series="cpuSeries"
                  :y-min="0"
                  :y-max="100"
                  :value-formatter="(v: number) => `${v.toFixed(0)}%`"
                  empty-text="等待 CPU 采样数据"
                />
              </div>

              <div
                class="lg:col-span-6 rounded-[3px] border border-[#2c3235] bg-[#181b1f] p-3 flex flex-col min-h-[250px]"
              >
                <h2 class="text-[13px] font-medium text-[#d8d9da] text-center mb-1">
                  Load Average
                </h2>
                <ServiceStatusTimeSeriesChart
                  :timestamps="systemTimestamps"
                  :series="loadSeries"
                  :y-min="0"
                  :value-formatter="(v: number) => v.toFixed(2)"
                  empty-text="等待系统负载采样数据"
                />
              </div>
            </div>
          </section>

          <!-- Section 3: Memory (matches screenshot middle row: Area chart + green arc gauge) -->
          <section
            v-if="hasSystemMetrics"
            id="section-memory"
            class="space-y-2 scroll-mt-16"
          >
            <button
              type="button"
              class="flex items-center gap-1.5 text-xs font-semibold text-[#d8d9da] hover:text-white tracking-wide"
              @click="toggleSection('memory')"
            >
              <ChevronDownIcon
                class="w-3.5 h-3.5 text-[#8e959e] transition-transform"
                :class="{ '-rotate-90': collapsed.memory }"
              />
              <span>Memory</span>
              <span class="text-[10.5px] font-normal text-[#7c8490] ml-1 tabular-nums">
                主机全局 · {{ formatBytes(summary.system?.memory.usedBytes) }} /
                {{ formatBytes(summary.system?.memory.totalBytes) }}
              </span>
            </button>

            <div
              v-show="!collapsed.memory"
              class="grid grid-cols-1 lg:grid-cols-12 gap-3"
            >
              <div
                class="lg:col-span-8 rounded-[3px] border border-[#2c3235] bg-[#181b1f] p-3 flex flex-col min-h-[260px]"
              >
                <h2 class="text-[13px] font-medium text-[#d8d9da] text-center mb-1">
                  Memory Usage
                </h2>
                <ServiceStatusTimeSeriesChart
                  :timestamps="systemTimestamps"
                  :series="memorySeries"
                  :y-min="0"
                  :y-max="summary.system?.memory.totalBytes"
                  :value-formatter="(v: number) => formatBytes(v, 1)"
                  empty-text="等待内存采样数据"
                />
              </div>

              <div
                class="lg:col-span-4 rounded-[3px] border border-[#2c3235] bg-[#181b1f] p-3 flex flex-col min-h-[260px]"
              >
                <h2 class="text-[13px] font-medium text-[#d8d9da] text-center mb-1">
                  Memory Usage
                </h2>
                <div class="flex-1 flex items-center justify-center">
                  <ServiceStatusArcGauge
                    :value="summary.system?.memory.usagePct ?? null"
                    mode="high-is-bad"
                    :warn-threshold="70"
                    :danger-threshold="85"
                    :decimals="1"
                    :subtitle="`RSS ${formatBytes(summary.system?.memory.processRssBytes)}`"
                  />
                </div>
              </div>
            </div>
          </section>

          <!-- Section 4: Disk & Queues -->
          <section id="section-disk" class="space-y-2 scroll-mt-16">
            <button
              type="button"
              class="flex items-center gap-1.5 text-xs font-semibold text-[#d8d9da] hover:text-white tracking-wide"
              @click="toggleSection('disk')"
            >
              <ChevronDownIcon
                class="w-3.5 h-3.5 text-[#8e959e] transition-transform"
                :class="{ '-rotate-90': collapsed.disk }"
              />
              <span>Disk &amp; Queues</span>
            </button>

            <div
              v-show="!collapsed.disk"
              class="grid grid-cols-1 lg:grid-cols-12 gap-3"
            >
              <!-- Disk Space Usage (when available) or Queue Trend -->
              <div
                v-if="summary.system?.disk"
                class="lg:col-span-6 rounded-[3px] border border-[#2c3235] bg-[#181b1f] p-3 flex flex-col min-h-[240px]"
              >
                <div class="flex items-center justify-between mb-1">
                  <h2 class="text-[13px] font-medium text-[#d8d9da]">
                    Disk Space Usage
                    <span class="text-[10.5px] font-normal text-[#7c8490] ml-1">
                      主机全局
                    </span>
                  </h2>
                  <span class="text-[10.5px] text-[#7c8490] tabular-nums">
                    {{ formatBytes(summary.system.disk.usedBytes) }} /
                    {{ formatBytes(summary.system.disk.totalBytes) }}
                    ({{ summary.system.disk.usagePct.toFixed(1) }}%)
                  </span>
                </div>
                <ServiceStatusTimeSeriesChart
                  :timestamps="diskTimestamps"
                  :series="diskSeries"
                  :y-min="0"
                  :y-max="summary.system.disk.totalBytes"
                  :value-formatter="(v: number) => formatBytes(v, 1)"
                  empty-text="等待磁盘空间采样数据"
                />
              </div>

              <!-- Conversion & Preview Queue Load -->
              <div
                :class="summary.system?.disk ? 'lg:col-span-6' : 'lg:col-span-12'"
                class="rounded-[3px] border border-[#2c3235] bg-[#181b1f] p-3 flex flex-col min-h-[240px]"
              >
                <div class="flex items-center justify-between mb-2">
                  <h2 class="text-[13px] font-medium text-[#d8d9da]">
                    转换与预览队列负载
                  </h2>
                  <span class="text-[10.5px] text-[#7c8490]">
                    基于后台任务队列实时统计
                  </span>
                </div>
                <ServiceStatusBarChart
                  :data="queueChartData"
                  :empty-text="
                    isFilterActive
                      ? '当前筛选条件下无队列指标数据'
                      : '当前无队列指标数据（可能已切换为 HTTP 健康探针模式）'
                  "
                />
              </div>
            </div>
          </section>

          <!-- Section 5: Latency Bar Chart + DB Pool & RVT Workers -->
          <section id="section-latency" class="space-y-2 scroll-mt-16">
            <button
              type="button"
              class="flex items-center gap-1.5 text-xs font-semibold text-[#d8d9da] hover:text-white tracking-wide"
              @click="toggleSection('latency')"
            >
              <ChevronDownIcon
                class="w-3.5 h-3.5 text-[#8e959e] transition-transform"
                :class="{ '-rotate-90': collapsed.latency }"
              />
              <span>响应延迟与关键资源 (Latency &amp; Pool)</span>
            </button>

            <div
              v-show="!collapsed.latency"
              class="grid grid-cols-1 lg:grid-cols-12 gap-3"
            >
              <!-- Service Latency Bar Chart -->
              <div
                :class="showInfraResourceCards ? 'lg:col-span-7' : 'lg:col-span-12'"
                class="rounded-[3px] border border-[#2c3235] bg-[#181b1f] p-3 flex flex-col min-h-[270px]"
              >
                <div class="flex items-center justify-between mb-2">
                  <h2 class="text-[13px] font-medium text-[#d8d9da]">
                    各服务当前响应延迟 (ms)
                  </h2>
                  <span class="text-[10.5px] text-[#7c8490] tabular-nums">
                    按耗时降序排列
                  </span>
                </div>
                <ServiceStatusBarChart
                  :data="latencyBarData"
                  unit=" ms"
                  :show-legend="false"
                  empty-text="当前筛选条件下暂无延迟数据"
                />
              </div>

              <!-- DB Pool Free % & RVT Workers -->
              <div
                v-if="showInfraResourceCards"
                class="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3"
              >
                <div
                  v-if="postgresService"
                  class="rounded-[3px] border border-[#2c3235] bg-[#181b1f] p-3 flex items-center gap-4 min-h-[132px]"
                >
                  <div class="w-[140px] shrink-0">
                    <ServiceStatusArcGauge
                      :value="dbFreePoolPct"
                      mode="high-is-good"
                      :warn-threshold="25"
                      :danger-threshold="10"
                      :decimals="0"
                    />
                  </div>
                  <div class="min-w-0 flex-1 space-y-1">
                    <div class="text-[13px] font-medium text-[#d8d9da]">
                      PostgreSQL 连接池空闲率
                    </div>
                    <p class="text-[11px] text-[#8e959e] leading-relaxed">
                      {{ postgresService?.message || '未获取数据库连接池信息' }}
                    </p>
                    <div
                      v-if="postgresRegionCount !== null"
                      class="inline-flex px-1.5 py-0.5 rounded bg-[#111217] border border-[#2c3235] text-[10.5px] text-[#b8bcc4] tabular-nums"
                    >
                      区域库数量: {{ postgresRegionCount }}
                    </div>
                  </div>
                </div>

                <div
                  v-if="rvtWorkerService"
                  class="rounded-[3px] border border-[#2c3235] bg-[#181b1f] p-3 flex flex-col justify-between min-h-[126px]"
                >
                  <div class="flex items-center justify-between mb-2">
                    <span class="text-[13px] font-medium text-[#d8d9da]">
                      RVT / NWD / NWC Worker 节点
                    </span>
                    <span
                      class="text-[11px] font-semibold tabular-nums"
                      :style="{
                        color: rvtWorkerOnlineCount > 0 ? '#73bf69' : '#f2cc0c'
                      }"
                    >
                      {{ rvtWorkerOnlineCount }} 在线
                    </span>
                  </div>

                  <div
                    v-if="rvtWorkers.length === 0"
                    class="rounded bg-[#111217] border border-[#262a30] px-3 py-2.5 text-[11px] text-[#8e959e]"
                  >
                    暂无在线 Worker 节点
                  </div>

                  <div v-else class="space-y-1.5 max-h-[120px] overflow-y-auto pr-1">
                    <div
                      v-for="w in rvtWorkers"
                      :key="w.workerId"
                      class="rounded bg-[#111217] border border-[#262a30] px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11px]"
                    >
                      <div class="min-w-0">
                        <div class="flex items-center gap-1.5">
                          <span class="w-1.5 h-1.5 rounded-full bg-[#73bf69] shrink-0" />
                          <span class="text-[#d8d9da] truncate font-mono">
                            {{ w.workerId }}
                          </span>
                          <span
                            v-if="w.version"
                            class="text-[10px] text-[#7c8490] shrink-0"
                          >
                            v{{ w.version }}
                          </span>
                        </div>
                        <div
                          v-if="w.capabilities.length > 0"
                          class="mt-1 flex flex-wrap gap-1"
                        >
                          <span
                            v-for="cap in w.capabilities"
                            :key="cap"
                            class="px-1.5 py-0 rounded bg-[#00b4b6]/15 text-[#00d4d6] border border-[#00b4b6]/30 text-[10px] uppercase"
                          >
                            {{ cap }}
                          </span>
                        </div>
                      </div>
                      <span class="text-[10px] text-[#7c8490] shrink-0 tabular-nums">
                        {{ formatClock(w.lastSeenAt, true) }}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <!-- Section 6: Service Status Details Table -->
          <section id="section-services" class="space-y-2 scroll-mt-16">
            <button
              type="button"
              class="flex items-center gap-1.5 text-xs font-semibold text-[#d8d9da] hover:text-white tracking-wide"
              @click="toggleSection('services')"
            >
              <ChevronDownIcon
                class="w-3.5 h-3.5 text-[#8e959e] transition-transform"
                :class="{ '-rotate-90': collapsed.services }"
              />
              <span>服务状态明细 (Services)</span>
              <span class="text-[10.5px] font-normal text-[#7c8490] ml-1 tabular-nums">
                显示 {{ filteredServicesCount }} / {{ summary.counts.total }} 项
              </span>
            </button>

            <div v-show="!collapsed.services" class="space-y-3">
              <div
                v-if="groupedFilteredServices.length === 0"
                class="rounded-[3px] border border-[#2c3235] bg-[#181b1f] py-10 text-center text-xs text-[#7c8490]"
              >
                当前筛选条件下无匹配服务
              </div>

              <div
                v-for="group in groupedFilteredServices"
                :key="group.key"
                class="rounded-[3px] border border-[#2c3235] bg-[#181b1f] overflow-hidden"
              >
                <div
                  class="px-3.5 py-2 border-b border-[#262a30] bg-[#1c2026] flex items-center justify-between text-xs"
                >
                  <span class="font-medium text-[#d8d9da]">{{ group.label }}</span>
                  <span class="text-[11px] text-[#7c8490] tabular-nums">
                    {{ group.items.length }} 项服务
                  </span>
                </div>

                <div class="overflow-x-auto">
                  <table class="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr class="border-b border-[#262a30] text-[11px] text-[#5794f2]">
                        <th class="py-2 pl-3.5 pr-3 font-medium w-[230px]">服务名称</th>
                        <th class="py-2 px-3 font-medium w-[86px]">状态</th>
                        <th class="py-2 px-3 font-medium w-[150px]">响应延迟</th>
                        <th class="py-2 px-3 font-medium">检测信息</th>
                        <th class="py-2 pl-3 pr-3.5 font-medium text-right w-[96px]">
                          检测时间
                        </th>
                      </tr>
                    </thead>
                    <tbody class="divide-y divide-[#22252b]">
                      <tr
                        v-for="svc in group.items"
                        :key="svc.id"
                        class="hover:bg-[#1f2329] transition-colors"
                      >
                        <td class="py-2.5 pl-3.5 pr-3">
                          <div class="flex items-center gap-2">
                            <span
                              class="w-2 h-2 rounded-full shrink-0"
                              :style="{ backgroundColor: STATUS_COLOR[svc.status] }"
                            />
                            <span class="font-medium text-[#e6e7ea]">
                              {{ svc.name }}
                            </span>
                          </div>
                        </td>

                        <td class="py-2.5 px-3">
                          <span
                            class="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium border"
                            :style="statusPillStyle(svc.status)"
                          >
                            {{ STATUS_LABEL[svc.status] }}
                          </span>
                        </td>

                        <td class="py-2.5 px-3">
                          <div
                            v-if="svc.latencyMs !== null"
                            class="flex items-center gap-2"
                          >
                            <div class="w-16 h-1.5 rounded-full bg-[#262a30] overflow-hidden">
                              <div
                                class="h-full rounded-full transition-all duration-300"
                                :style="{
                                  width: `${Math.min(100, (svc.latencyMs / maxLatencyMs) * 100)}%`,
                                  backgroundColor: latencyColor(svc.latencyMs, svc.status)
                                }"
                              />
                            </div>
                            <span class="tabular-nums text-[#c7d0d9]">
                              {{ svc.latencyMs }}ms
                            </span>
                          </div>
                          <span v-else class="text-[#5e646e]">-</span>
                        </td>

                        <td class="py-2.5 px-3 text-[#b8bcc4] break-all">
                          <div>{{ svc.message }}</div>
                          <div
                            v-if="detailChips(svc).length > 0"
                            class="mt-1 flex flex-wrap gap-1"
                          >
                            <span
                              v-for="chip in detailChips(svc)"
                              :key="chip"
                              class="px-1.5 py-0 rounded bg-[#111217] border border-[#2c3235] text-[10.5px] text-[#8e959e] tabular-nums"
                            >
                              {{ chip }}
                            </span>
                          </div>
                        </td>

                        <td class="py-2.5 pl-3 pr-3.5 text-right text-[#7c8490] tabular-nums whitespace-nowrap">
                          {{ formatClock(svc.checkedAt, true) }}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </section>
        </template>
      </main>

      <!-- Footer -->
      <footer
        class="px-4 py-2.5 border-t border-[#20232a] bg-[#14161c] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#6e737b]"
      >
        <span>
          注：IFC / SKP / DXF 默认通过后台任务队列连通性与超时积压判断状态；主机资源为后端节点实时采集数据。
        </span>
        <span v-if="summary" class="tabular-nums">
          更新于 {{ formatDateTime(summary.checkedAt) }}
          <template v-if="refreshIntervalSec > 0">
            · 每 {{ refreshIntervalSec }}s 自动刷新
          </template>
        </span>
      </footer>
    </div>
  </div>
</template>

<script setup lang="ts">
import {
  ArrowPathIcon,
  ChevronDownIcon,
  ClockIcon
} from '@heroicons/vue/24/outline'
import {
  CATEGORY_META,
  GRAFANA_PALETTE,
  STATUS_COLOR,
  STATUS_LABEL,
  formatBytes,
  formatClock,
  formatDateTime,
  formatUptime,
  type BarChartDatum,
  type ServiceCategory,
  type ServiceHealthStatus,
  type ServiceStatusHistoryPoint,
  type ServiceStatusItem,
  type ServiceStatusSummary,
  type TimeSeriesItem
} from '~/components/ServiceStatus/types'

definePageMeta({
  layout: 'empty'
})

useHead({
  title: '后端服务状态',
  htmlAttrs: {
    class: 'bg-[#111217]'
  },
  bodyAttrs: {
    class: 'bg-[#111217] text-[#d8d9da]'
  }
})

const RANGE_OPTIONS = [
  { label: '最近 15 分钟', value: 15 },
  { label: '最近 30 分钟', value: 30 },
  { label: '最近 1 小时', value: 60 },
  { label: '最近 3 小时', value: 180 },
  { label: '最近 6 小时', value: 360 },
  { label: '最近 24 小时', value: 1440 }
]

const REFRESH_OPTIONS = [
  { label: '关闭', value: 0 },
  { label: '15s', value: 15 },
  { label: '30s', value: 30 },
  { label: '1m', value: 60 },
  { label: '5m', value: 300 }
]

const isLoading = ref(false)
const loadError = ref('')
const summary = ref<ServiceStatusSummary | null>(null)
const localHistory = ref<ServiceStatusHistoryPoint[]>([])

const selectedRangeMinutes = ref(60)
const refreshIntervalSec = ref(30)
const selectedCategory = ref<'all' | ServiceCategory>('all')
const selectedStatusFilter = ref<'all' | ServiceHealthStatus>('all')

const collapsed = reactive({
  overview: false,
  cpu: false,
  memory: false,
  disk: false,
  latency: false,
  services: false
})

const toggleSection = (key: keyof typeof collapsed) => {
  collapsed[key] = !collapsed[key]
}

const mergeHistoryPoints = (
  incoming: ServiceStatusHistoryPoint[] | undefined,
  snapshot: ServiceStatusSummary
) => {
  const byTs = new Map<string, ServiceStatusHistoryPoint>()
  for (const pt of localHistory.value) {
    byTs.set(pt.timestamp, pt)
  }
  if (Array.isArray(incoming)) {
    for (const pt of incoming) {
      if (pt && pt.timestamp) byTs.set(pt.timestamp, pt)
    }
  }
  if (!byTs.has(snapshot.checkedAt)) {
    const servicesMap: ServiceStatusHistoryPoint['services'] = {}
    for (const svc of snapshot.services) {
      servicesMap[svc.id] = { status: svc.status, latencyMs: svc.latencyMs }
    }
    byTs.set(snapshot.checkedAt, {
      timestamp: snapshot.checkedAt,
      overallStatus: snapshot.overallStatus,
      counts: { ...snapshot.counts },
      services: servicesMap,
      ...(snapshot.system
        ? {
            system: {
              cpuUsagePct: snapshot.system.cpu.usagePct,
              cpuCores: snapshot.system.cpu.cores.map((c) => c.usagePct),
              coreCount: snapshot.system.cpu.coreCount,
              loadAvg1m: snapshot.system.cpu.loadAvg1m,
              loadAvg5m: snapshot.system.cpu.loadAvg5m,
              loadAvg15m: snapshot.system.cpu.loadAvg15m,
              memTotalBytes: snapshot.system.memory.totalBytes,
              memUsedBytes: snapshot.system.memory.usedBytes,
              memFreeBytes: snapshot.system.memory.freeBytes,
              memUsagePct: snapshot.system.memory.usagePct,
              processRssBytes: snapshot.system.memory.processRssBytes,
              processHeapUsedBytes: snapshot.system.memory.processHeapUsedBytes,
              diskTotalBytes: snapshot.system.disk?.totalBytes ?? null,
              diskUsedBytes: snapshot.system.disk?.usedBytes ?? null,
              diskFreeBytes: snapshot.system.disk?.freeBytes ?? null,
              diskUsagePct: snapshot.system.disk?.usagePct ?? null
            }
          }
        : {})
    })
  }

  const sorted = Array.from(byTs.values()).sort(
    (a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp)
  )
  localHistory.value = sorted.slice(-720)
}

const fetchStatus = async (forceRefresh = false) => {
  isLoading.value = true
  loadError.value = ''
  try {
    const params = new URLSearchParams()
    if (forceRefresh) params.set('refresh', 'true')
    params.set('range', String(selectedRangeMinutes.value))
    const query = params.toString() ? `?${params.toString()}` : ''
    const response = await fetch(`${useApiOrigin()}/api/v1/logs/service-status${query}`, {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' }
    })
    if (!response.ok) {
      throw new Error(`服务状态获取失败（HTTP ${response.status}）`)
    }
    const data = (await response.json()) as ServiceStatusSummary
    summary.value = data
    mergeHistoryPoints(data.history, data)
  } catch (error) {
    loadError.value =
      error instanceof Error ? error.message : '服务状态获取失败，请稍后重试。'
  } finally {
    isLoading.value = false
  }
}

let refreshTimer: ReturnType<typeof setInterval> | null = null

const setupAutoRefresh = () => {
  if (refreshTimer) {
    clearInterval(refreshTimer)
    refreshTimer = null
  }
  if (refreshIntervalSec.value > 0) {
    refreshTimer = setInterval(() => {
      if (!isLoading.value) {
        void fetchStatus(false)
      }
    }, refreshIntervalSec.value * 1000)
  }
}

watch(refreshIntervalSec, () => {
  setupAutoRefresh()
})

watch(selectedRangeMinutes, () => {
  void fetchStatus(false)
})

onMounted(() => {
  void fetchStatus(false)
  setupAutoRefresh()
})

onBeforeUnmount(() => {
  if (refreshTimer) {
    clearInterval(refreshTimer)
    refreshTimer = null
  }
})

// Filtered history by selected time range
const mergedHistory = computed(() => {
  const list = localHistory.value
  if (list.length === 0) return []
  const cutoff = Date.now() - selectedRangeMinutes.value * 60_000
  const filtered = list.filter((p) => {
    const ts = Date.parse(p.timestamp)
    return Number.isFinite(ts) && ts >= cutoff
  })
  return filtered.length > 0 ? filtered : list.slice(-1)
})

const historyTimestamps = computed(() => mergedHistory.value.map((p) => p.timestamp))

const hasSystemMetrics = computed(() => Boolean(summary.value?.system))

const systemPoints = computed(() =>
  mergedHistory.value.filter((p) => Boolean(p.system))
)

const systemTimestamps = computed(() => systemPoints.value.map((p) => p.timestamp))

const cpuSeries = computed<TimeSeriesItem[]>(() => {
  const pts = systemPoints.value
  if (pts.length === 0) return []
  const maxCores = Math.max(0, ...pts.map((p) => p.system?.cpuCores.length ?? 0))
  if (maxCores === 0) {
    return [
      {
        key: 'cpu-total',
        label: 'CPU Total',
        color: GRAFANA_PALETTE[0],
        values: pts.map((p) => p.system?.cpuUsagePct ?? null),
        area: true
      }
    ]
  }
  const coreLimit = Math.min(maxCores, 12)
  const items: TimeSeriesItem[] = []
  for (let i = 0; i < coreLimit; i++) {
    items.push({
      key: `core-${i}`,
      label: String(i),
      color: GRAFANA_PALETTE[i % GRAFANA_PALETTE.length],
      values: pts.map((p) => {
        const arr = p.system?.cpuCores
        return arr && arr[i] !== undefined ? arr[i] : null
      })
    })
  }
  return items
})

const loadSeries = computed<TimeSeriesItem[]>(() => {
  const pts = systemPoints.value
  if (pts.length === 0) return []
  return [
    {
      key: 'load-1m',
      label: '1m load average',
      color: '#73bf69',
      values: pts.map((p) => p.system?.loadAvg1m ?? null)
    },
    {
      key: 'load-5m',
      label: '5m load average',
      color: '#f2cc0c',
      values: pts.map((p) => p.system?.loadAvg5m ?? null)
    },
    {
      key: 'load-15m',
      label: '15m load average',
      color: '#5794f2',
      values: pts.map((p) => p.system?.loadAvg15m ?? null)
    },
    {
      key: 'logical-cores',
      label: 'logical cores',
      color: '#ff9830',
      dashed: true,
      values: pts.map((p) => p.system?.coreCount ?? null)
    }
  ]
})

const memorySeries = computed<TimeSeriesItem[]>(() => {
  const pts = systemPoints.value
  if (pts.length === 0) return []
  return [
    {
      key: 'mem-used',
      label: 'memory used',
      color: '#73bf69',
      area: true,
      values: pts.map((p) => p.system?.memUsedBytes ?? null)
    },
    {
      key: 'mem-free',
      label: 'memory free',
      color: '#ff9830',
      values: pts.map((p) => p.system?.memFreeBytes ?? null)
    },
    {
      key: 'proc-rss',
      label: 'process RSS',
      color: '#5794f2',
      area: true,
      values: pts.map((p) => p.system?.processRssBytes ?? null)
    },
    {
      key: 'proc-heap',
      label: 'process heap',
      color: '#f2cc0c',
      values: pts.map((p) => p.system?.processHeapUsedBytes ?? null)
    }
  ]
})

const diskPoints = computed(() =>
  systemPoints.value.filter(
    (p) => p.system?.diskTotalBytes !== null && p.system?.diskTotalBytes !== undefined
  )
)

const diskTimestamps = computed(() => diskPoints.value.map((p) => p.timestamp))

const diskSeries = computed<TimeSeriesItem[]>(() => {
  const pts = diskPoints.value
  if (pts.length === 0) return []
  return [
    {
      key: 'disk-used',
      label: 'disk used',
      color: '#f2cc0c',
      area: true,
      values: pts.map((p) => p.system?.diskUsedBytes ?? null)
    },
    {
      key: 'disk-free',
      label: 'disk free',
      color: '#73bf69',
      values: pts.map((p) => p.system?.diskFreeBytes ?? null)
    },
    {
      key: 'disk-total',
      label: 'disk total',
      color: '#5794f2',
      dashed: true,
      values: pts.map((p) => p.system?.diskTotalBytes ?? null)
    }
  ]
})

const isFilterActive = computed(
  () => selectedCategory.value !== 'all' || selectedStatusFilter.value !== 'all'
)

const resetFilters = () => {
  selectedCategory.value = 'all'
  selectedStatusFilter.value = 'all'
}

const filteredServices = computed(() => {
  const services = summary.value?.services ?? []
  return services.filter((svc) => {
    if (selectedCategory.value !== 'all' && svc.category !== selectedCategory.value) {
      return false
    }
    if (
      selectedStatusFilter.value !== 'all' &&
      svc.status !== selectedStatusFilter.value
    ) {
      return false
    }
    return true
  })
})

const filteredCounts = computed(() => {
  const counts = { total: 0, healthy: 0, degraded: 0, unhealthy: 0, disabled: 0 }
  for (const svc of filteredServices.value) {
    counts.total += 1
    counts[svc.status] += 1
  }
  return counts
})

const filteredOverallStatus = computed<'healthy' | 'degraded' | 'unhealthy' | null>(() => {
  if (!summary.value || filteredCounts.value.total === 0) return null
  if (filteredCounts.value.unhealthy > 0) return 'unhealthy'
  if (filteredCounts.value.degraded > 0) return 'degraded'
  return 'healthy'
})

const serviceLatencySeries = computed<TimeSeriesItem[]>(() => {
  const services = filteredServices.value
  const pts = mergedHistory.value
  if (services.length === 0 || pts.length === 0) return []
  return services
    .filter((s) => s.status !== 'disabled')
    .map((svc, idx) => ({
      key: svc.id,
      label: svc.name.replace(/（.*?）/g, '').trim(),
      color: GRAFANA_PALETTE[idx % GRAFANA_PALETTE.length],
      values: pts.map((p) => p.services?.[svc.id]?.latencyMs ?? null)
    }))
})

const enabledTotal = computed(() =>
  Math.max(0, filteredCounts.value.total - filteredCounts.value.disabled)
)

const healthRatePct = computed(() => {
  if (!summary.value || enabledTotal.value === 0) return null
  return Math.round((filteredCounts.value.healthy / enabledTotal.value) * 1000) / 10
})

const averageLatencyMs = computed(() => {
  const latencies = filteredServices.value
    .map((s) => s.latencyMs)
    .filter((v): v is number => v !== null && Number.isFinite(v))
  if (latencies.length === 0) return 0
  return Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length)
})

const maxLatencyMs = computed(() => {
  const latencies = filteredServices.value
    .map((s) => s.latencyMs ?? 0)
    .filter((v) => Number.isFinite(v))
  return Math.max(50, ...latencies)
})

const overallColor = computed(() => {
  switch (filteredOverallStatus.value) {
    case 'healthy':
      return '#73bf69'
    case 'degraded':
      return '#f2cc0c'
    case 'unhealthy':
      return '#f2495c'
    default:
      return '#6e737b'
  }
})

const overallStatusText = computed(() => {
  switch (filteredOverallStatus.value) {
    case 'healthy':
      return isFilterActive.value ? '匹配项正常' : '全部正常'
    case 'degraded':
      return '部分告警'
    case 'unhealthy':
      return '存在异常'
    default:
      return isFilterActive.value ? '无匹配项' : '未知'
  }
})

const overallPillStyle = computed(() => ({
  color: overallColor.value,
  borderColor: `${overallColor.value}55`,
  backgroundColor: `${overallColor.value}1a`
}))

const statusPillStyle = (status: ServiceHealthStatus) => {
  const c = STATUS_COLOR[status]
  return {
    color: c,
    borderColor: `${c}55`,
    backgroundColor: `${c}1a`
  }
}

const latencyColor = (ms: number, status: ServiceHealthStatus) => {
  if (status === 'unhealthy') return '#f2495c'
  if (ms >= 1500) return '#f2495c'
  if (ms >= 500 || status === 'degraded') return '#f2cc0c'
  return '#73bf69'
}

// Conversion & Preview queue bar chart data
const queueChartData = computed<BarChartDatum[]>(() => {
  const services = filteredServices.value
  const rows: BarChartDatum[] = []
  for (const svc of services) {
    const d = svc.details
    if (!d) continue
    if (svc.id === 'preview-service' && ('waiting' in d || 'active' in d)) {
      rows.push({
        key: svc.id,
        label: svc.name,
        subtitle: 'Preview Queue',
        segments: [
          {
            key: 'active',
            label: '处理中',
            value: Number(d.active || 0),
            color: '#5794f2'
          },
          {
            key: 'waiting',
            label: '排队等待',
            value: Number(d.waiting || 0),
            color: '#f2cc0c'
          },
          {
            key: 'failed',
            label: '失败',
            value: Number(d.failed || 0),
            color: '#f2495c'
          }
        ]
      })
    } else if (d.mode === 'queue') {
      rows.push({
        key: svc.id,
        label: svc.name,
        subtitle: 'FileImport Queue',
        segments: [
          {
            key: 'processing',
            label: '处理中',
            value: Number(d.processing || 0),
            color: '#5794f2'
          },
          {
            key: 'queued',
            label: '排队',
            value: Number(d.queued || 0),
            color: '#f2cc0c'
          },
          {
            key: 'staleQueued',
            label: '超时积压',
            value: Number(d.staleQueued || 0),
            color: '#ff9830'
          }
        ]
      })
    }
  }
  return rows
})

const latencyBarData = computed<BarChartDatum[]>(() => {
  const services = [...filteredServices.value]
    .filter((s) => s.latencyMs !== null)
    .sort((a, b) => (b.latencyMs ?? 0) - (a.latencyMs ?? 0))

  return services.map((svc) => ({
    key: svc.id,
    label: svc.name,
    subtitle: STATUS_LABEL[svc.status],
    segments: [
      {
        key: 'latency',
        label: '延迟',
        value: svc.latencyMs ?? 0,
        color: latencyColor(svc.latencyMs ?? 0, svc.status)
      }
    ]
  }))
})

const postgresService = computed(() =>
  filteredServices.value.find((s) => s.id === 'postgres')
)

const dbFreePoolPct = computed(() => {
  const val = postgresService.value?.details?.minFreeConnectionPct
  return typeof val === 'number' && Number.isFinite(val) ? val : null
})

const postgresRegionCount = computed(() => {
  const val = postgresService.value?.details?.regionCount
  return typeof val === 'number' && Number.isFinite(val) ? val : null
})

const rvtWorkerService = computed(() =>
  filteredServices.value.find((s) => s.id === 'rvt-worker')
)

const showInfraResourceCards = computed(() =>
  Boolean(postgresService.value || rvtWorkerService.value)
)

const rvtWorkerOnlineCount = computed(() => {
  const val = rvtWorkerService.value?.details?.onlineCount
  return typeof val === 'number' ? val : 0
})

type RvtWorkerNode = {
  workerId: string
  capabilities: string[]
  version: string | null
  lastSeenAt: string
}

const rvtWorkers = computed<RvtWorkerNode[]>(() => {
  const raw = rvtWorkerService.value?.details?.workers
  if (!Array.isArray(raw)) return []
  return raw.map((item) => {
    const rec = item as Record<string, unknown>
    return {
      workerId: String(rec.workerId || 'unknown'),
      capabilities: Array.isArray(rec.capabilities)
        ? rec.capabilities.map((c) => String(c))
        : [],
      version: typeof rec.version === 'string' ? rec.version : null,
      lastSeenAt: typeof rec.lastSeenAt === 'string' ? rec.lastSeenAt : ''
    }
  })
})

const detailChips = (svc: ServiceStatusItem): string[] => {
  const d = svc.details
  if (!d) return []
  const chips: string[] = []
  if (typeof d.bucket === 'string') chips.push(`Bucket: ${d.bucket}`)
  if (typeof d.regionCount === 'number') chips.push(`库数: ${d.regionCount}`)
  if (typeof d.minFreeConnectionPct === 'number') {
    chips.push(`连接池空闲: ${d.minFreeConnectionPct}%`)
  }
  if (typeof d.httpStatus === 'number') chips.push(`HTTP ${d.httpStatus}`)
  if (typeof d.onlineCount === 'number') chips.push(`在线节点: ${d.onlineCount}`)
  if (Array.isArray(d.capabilities) && d.capabilities.length > 0) {
    chips.push(`能力: ${d.capabilities.map((c) => String(c).toUpperCase()).join('/')}`)
  }
  if (typeof d.hasCachedToken === 'boolean') {
    chips.push(d.hasCachedToken ? '凭证已缓存' : '无缓存凭证')
  }
  return chips
}

const filteredServicesCount = computed(() => filteredServices.value.length)

const groupedFilteredServices = computed(() =>
  CATEGORY_META.map((cat) => ({
    key: cat.key,
    label: cat.label,
    items: filteredServices.value.filter((s) => s.category === cat.key)
  })).filter((g) => g.items.length > 0)
)
</script>
