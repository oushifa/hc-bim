<template>
  <Teleport to="body">
    <Transition name="fade">
      <div
        v-if="open"
        class="fixed inset-0 z-[1100] bg-black/45 backdrop-blur-sm p-2 sm:p-4 flex items-center justify-center"
        role="dialog"
        aria-modal="true"
        aria-label="模型导入基础校验报告"
      >
        <div
          class="w-full h-full bg-[#f5f7fa] rounded-2xl shadow-2xl border border-gray-200 flex flex-col overflow-hidden"
        >
          <!-- Top Bar -->
          <div
            class="px-5 py-3.5 bg-white border-b border-gray-200 flex flex-wrap items-center justify-between gap-3 shrink-0"
          >
            <div class="flex items-center gap-3 min-w-0">
              <div
                class="w-9 h-9 rounded-xl bg-[#e6f7f8] text-[#00b4b6] flex items-center justify-center shrink-0"
              >
                <DocumentChartBarIcon class="w-5 h-5" />
              </div>
              <div class="min-w-0">
                <div class="flex items-center gap-2 flex-wrap">
                  <h2 class="text-base font-bold text-gray-900 truncate">
                    模型导入基础校验报告
                  </h2>
                  <span
                    class="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-gray-100 text-gray-700 max-w-[320px] truncate"
                    :title="modelName"
                  >
                    {{ modelName }}
                  </span>
                  <span
                    v-if="activeReport"
                    :class="[
                      'inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium',
                      statusBadgeClass(activeReport.status, summary)
                    ]"
                  >
                    {{ statusBadgeText(activeReport.status, summary) }}
                  </span>
                </div>
                <div
                  v-if="activeReport"
                  class="text-xs text-gray-400 mt-0.5 flex items-center gap-3 flex-wrap"
                >
                  <span>报告编号：{{ activeReport.reportNo }}</span>
                  <span v-if="summary">
                    校验时间：{{ summary.metadata.validationTimeDisplay }}
                  </span>
                  <span v-if="summary">耗时：{{ summary.metadata.durationDisplay }}</span>
                </div>
              </div>
            </div>

            <div class="flex items-center gap-2 flex-wrap">
              <!-- History Report Switcher -->
              <select
                v-if="reports.length > 1"
                v-model="selectedReportId"
                aria-label="选择历史校验报告"
                class="h-9 px-2.5 text-xs border border-gray-200 rounded-lg bg-gray-50 text-gray-700 focus:outline-none focus:border-[#00b4b6]"
                @change="onSelectReportChanged"
              >
                <option v-for="item in reports" :key="item.id" :value="item.id">
                  {{ item.reportNo }} ({{ formatShortTime(item.createdAt) }})
                </option>
              </select>

              <!-- Discipline selector for re-run -->
              <select
                v-model="selectedDiscipline"
                aria-label="声明专业"
                class="h-9 px-2.5 text-xs border border-gray-200 rounded-lg bg-white text-gray-700 focus:outline-none focus:border-[#00b4b6]"
              >
                <option
                  v-for="opt in disciplineOptions"
                  :key="opt.value"
                  :value="opt.value"
                >
                  专业：{{ opt.label }}
                </option>
              </select>

              <!-- Re-run Validation -->
              <button
                type="button"
                :disabled="generating || loading"
                class="h-9 px-3 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 text-xs font-medium inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                @click="runNewValidation"
              >
                <ArrowPathIcon
                  :class="['w-4 h-4', generating ? 'animate-spin text-[#00b4b6]' : '']"
                />
                <span>{{ generating ? '校验中...' : '重新校验' }}</span>
              </button>

              <!-- Download Report (Word .docx) -->
              <button
                type="button"
                :disabled="!canDownload || downloadingArtifact !== null"
                class="h-9 px-3.5 rounded-lg bg-[#00b4b6] hover:bg-[#009fa1] text-white text-xs font-medium inline-flex items-center gap-1.5 shadow-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                @click="handleDownload('docx')"
              >
                <ArrowDownTrayIcon class="w-4 h-4" />
                <span>
                  {{ downloadingArtifact === 'docx' ? '下载中...' : '下载报告' }}
                </span>
              </button>

              <!-- Download Full Bundle (.zip = docx + 2 csvs) -->
              <button
                type="button"
                :disabled="!canDownload || downloadingArtifact !== null"
                class="h-9 px-3 rounded-lg border border-[#00b4b6] bg-[#e6f7f8] hover:bg-[#d2f1f2] text-[#008e90] text-xs font-medium inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                title="打包下载 Word 主报告 + 附件 1 + 附件 2 (ZIP)"
                @click="handleDownload('bundle')"
              >
                <ArchiveBoxArrowDownIcon class="w-4 h-4" />
                <span>
                  {{ downloadingArtifact === 'bundle' ? '打包中...' : '完整包 (.zip)' }}
                </span>
              </button>

              <!-- Close -->
              <button
                type="button"
                class="h-9 w-9 rounded-lg hover:bg-gray-100 text-gray-500 hover:text-gray-800 inline-flex items-center justify-center transition-colors"
                title="关闭 (ESC)"
                @click="closeModal"
              >
                <XMarkIcon class="w-5 h-5" />
              </button>
            </div>
          </div>

          <!-- Anchor Navigation (when report succeeded) -->
          <div
            v-if="summary"
            class="px-5 py-2 bg-white/90 border-b border-gray-100 flex items-center justify-between gap-4 shrink-0 overflow-x-auto"
          >
            <div class="flex items-center gap-2 text-xs">
              <button
                v-for="tab in sectionNavs"
                :key="tab.id"
                type="button"
                :class="[
                  'px-3 py-1 rounded-full font-medium transition-colors whitespace-nowrap',
                  activeSection === tab.id
                    ? 'bg-[#00b4b6] text-white'
                    : 'text-gray-600 hover:bg-gray-100'
                ]"
                @click="scrollToSection(tab.id)"
              >
                {{ tab.label }}
              </button>
            </div>
            <div class="flex items-center gap-2 text-xs shrink-0">
              <button
                type="button"
                :disabled="downloadingArtifact !== null"
                class="px-2.5 py-1 rounded border border-gray-200 hover:border-[#00b4b6] hover:text-[#00b4b6] text-gray-600 transition-colors"
                @click="handleDownload('data-csv')"
              >
                附件 1 明细 ({{ summary.attachments.dataIssueCount }})
              </button>
              <button
                type="button"
                :disabled="downloadingArtifact !== null"
                class="px-2.5 py-1 rounded border border-gray-200 hover:border-[#00b4b6] hover:text-[#00b4b6] text-gray-600 transition-colors"
                @click="handleDownload('spatial-csv')"
              >
                附件 2 明细 ({{ summary.attachments.spatialIssueCount }})
              </button>
            </div>
          </div>

          <!-- Main Scrollable Body -->
          <div ref="scrollBodyRef" class="flex-1 overflow-y-auto p-4 sm:p-6">
            <!-- Initial Loading -->
            <div
              v-if="loading"
              class="h-full min-h-[360px] flex flex-col items-center justify-center text-gray-500 gap-3"
            >
              <ArrowPathIcon class="w-8 h-8 animate-spin text-[#00b4b6]" />
              <p class="text-sm">正在加载模型校验报告...</p>
            </div>

            <!-- Error Loading -->
            <div
              v-else-if="loadError"
              class="h-full min-h-[360px] flex flex-col items-center justify-center text-center gap-4"
            >
              <ExclamationTriangleIcon class="w-12 h-12 text-amber-500" />
              <div class="space-y-1">
                <p class="text-base font-semibold text-gray-800">加载校验报告失败</p>
                <p class="text-sm text-gray-500 max-w-md">{{ loadError }}</p>
              </div>
              <button
                type="button"
                class="px-4 py-2 rounded-lg bg-[#00b4b6] hover:bg-[#009fa1] text-white text-sm font-medium"
                @click="loadReports"
              >
                重试加载
              </button>
            </div>

            <!-- Running / Queued State -->
            <div
              v-else-if="
                activeReport &&
                (activeReport.status === 'queued' || activeReport.status === 'running')
              "
              class="h-full min-h-[360px] flex flex-col items-center justify-center text-center gap-3"
            >
              <ArrowPathIcon class="w-10 h-10 animate-spin text-[#00b4b6]" />
              <p class="text-base font-semibold text-gray-800">
                模型基础校验正在执行中...
              </p>
              <p class="text-xs text-gray-500">
                报告编号 {{ activeReport.reportNo }}，完成后将自动刷新结果
              </p>
            </div>

            <!-- Failed Report State -->
            <div
              v-else-if="activeReport && activeReport.status === 'failed'"
              class="h-full min-h-[360px] flex flex-col items-center justify-center text-center gap-4"
            >
              <ExclamationTriangleIcon class="w-12 h-12 text-red-500" />
              <div class="space-y-1">
                <p class="text-base font-semibold text-gray-800">本次校验执行失败</p>
                <p class="text-sm text-red-600 max-w-lg">
                  {{ activeReport.errorMessage || '未知错误' }}
                </p>
              </div>
              <button
                type="button"
                :disabled="generating"
                class="px-4 py-2 rounded-lg bg-[#00b4b6] hover:bg-[#009fa1] text-white text-sm font-medium"
                @click="runNewValidation"
              >
                重新生成校验报告
              </button>
            </div>

            <!-- Empty State (no report generated yet) -->
            <div
              v-else-if="!activeReport || !summary"
              class="h-full min-h-[360px] flex flex-col items-center justify-center text-center gap-4"
            >
              <div
                class="w-16 h-16 rounded-2xl bg-white border border-gray-200 flex items-center justify-center text-gray-300 shadow-sm"
              >
                <DocumentChartBarIcon class="w-9 h-9" />
              </div>
              <div class="space-y-1">
                <p class="text-base font-semibold text-gray-800">
                  该模型暂未生成基础校验报告
                </p>
                <p class="text-sm text-gray-500 max-w-md">
                  点击下方按钮将基于平台已入库模型对象自动执行 8 项基础校验，生成 9
                  表汇总报告（Word）与 2 份全量问题明细（CSV）。
                </p>
              </div>
              <button
                type="button"
                :disabled="generating"
                class="px-5 py-2.5 rounded-xl bg-[#00b4b6] hover:bg-[#009fa1] text-white text-sm font-medium inline-flex items-center gap-2 shadow-sm disabled:opacity-50"
                @click="runNewValidation"
              >
                <ArrowPathIcon v-if="generating" class="w-4 h-4 animate-spin" />
                <span>{{ generating ? '正在生成报告...' : '立即生成校验报告' }}</span>
              </button>
            </div>

            <!-- Full Structured 9-Table Report View -->
            <div v-else class="max-w-[1320px] mx-auto space-y-6 pb-8">
              <!-- KPI Summary Cards -->
              <div class="grid grid-cols-2 lg:grid-cols-5 gap-3">
                <div class="bg-white rounded-xl border border-gray-200 p-4">
                  <div class="text-xs text-gray-500">三维实体构件总数</div>
                  <div class="text-2xl font-bold text-gray-900 mt-1">
                    {{ summary.metadata.totalElements.toLocaleString() }}
                  </div>
                  <div class="text-[11px] text-gray-400 mt-0.5">
                    已过滤非实体辅助图元 {{ summary.metadata.excludedAuxiliaryCount }} 个
                  </div>
                </div>
                <div class="bg-white rounded-xl border border-gray-200 p-4">
                  <div class="text-xs text-gray-500">固定 8 项校验通过</div>
                  <div class="text-2xl font-bold text-[#00b4b6] mt-1">
                    {{ summary.overview.passedCount }} / 8
                  </div>
                  <div class="text-[11px] text-gray-400 mt-0.5">
                    {{ summary.overview.summaryStatusDisplay }}
                  </div>
                </div>
                <div class="bg-white rounded-xl border border-gray-200 p-4">
                  <div class="text-xs text-gray-500">数据一致性问题（附件 1）</div>
                  <div
                    :class="[
                      'text-2xl font-bold mt-1',
                      summary.attachments.dataIssueCount > 0
                        ? 'text-red-600'
                        : 'text-emerald-600'
                    ]"
                  >
                    {{ summary.attachments.dataIssueCount.toLocaleString() }}
                  </div>
                  <div class="text-[11px] text-gray-400 mt-0.5">
                    2.1～2.4 全量明细
                  </div>
                </div>
                <div class="bg-white rounded-xl border border-gray-200 p-4">
                  <div class="text-xs text-gray-500">空间关系问题（附件 2）</div>
                  <div
                    :class="[
                      'text-2xl font-bold mt-1',
                      summary.attachments.spatialIssueCount > 0
                        ? 'text-amber-600'
                        : 'text-emerald-600'
                    ]"
                  >
                    {{ summary.attachments.spatialIssueCount.toLocaleString() }}
                  </div>
                  <div class="text-[11px] text-gray-400 mt-0.5">
                    3.1～3.3 全量明细
                  </div>
                </div>
                <div class="bg-white rounded-xl border border-gray-200 p-4">
                  <div class="text-xs text-gray-500">识别领域 / 系统 / 楼层</div>
                  <div class="text-base font-bold text-gray-900 mt-2">
                    {{ summary.metadata.domainSystemLevelDisplay }}
                  </div>
                  <div class="text-[11px] text-gray-400 mt-0.5">
                    格式：{{ summary.metadata.fileFormatDisplay }}
                  </div>
                </div>
              </div>

              <!-- Section 1: Overview & Reconciliation -->
              <section id="mv-sec-overview" class="space-y-4">
                <!-- 1.1 Environment Metadata -->
                <div class="bg-white rounded-xl border border-gray-200 overflow-hidden">
                  <div
                    class="px-5 py-3 bg-[#f8f9fa] border-b border-gray-200 font-semibold text-sm text-gray-800"
                  >
                    1.1 模型与校验环境信息
                  </div>
                  <div class="overflow-x-auto">
                    <table class="w-full text-xs border-collapse">
                      <tbody class="divide-y divide-gray-100">
                        <tr>
                          <td class="px-4 py-2.5 bg-gray-50 text-gray-500 font-medium w-44">
                            模型名称
                          </td>
                          <td class="px-4 py-2.5 text-gray-800">
                            {{ summary.metadata.modelName }}
                          </td>
                          <td class="px-4 py-2.5 bg-gray-50 text-gray-500 font-medium w-44">
                            文件格式 / 大小
                          </td>
                          <td class="px-4 py-2.5 text-gray-800">
                            {{ summary.metadata.fileFormatDisplay }}
                          </td>
                        </tr>
                        <tr>
                          <td class="px-4 py-2.5 bg-gray-50 text-gray-500 font-medium">
                            上传时间
                          </td>
                          <td class="px-4 py-2.5 text-gray-800">
                            {{ summary.metadata.uploadTimeDisplay }}
                          </td>
                          <td class="px-4 py-2.5 bg-gray-50 text-gray-500 font-medium">
                            校验执行时间
                          </td>
                          <td class="px-4 py-2.5 text-gray-800">
                            {{ summary.metadata.validationTimeDisplay }}
                          </td>
                        </tr>
                        <tr>
                          <td class="px-4 py-2.5 bg-gray-50 text-gray-500 font-medium">
                            转换任务编号
                          </td>
                          <td class="px-4 py-2.5 text-gray-800">
                            {{ summary.metadata.conversionTaskIdDisplay }}
                          </td>
                          <td class="px-4 py-2.5 bg-gray-50 text-gray-500 font-medium">
                            校验耗时
                          </td>
                          <td class="px-4 py-2.5 text-gray-800">
                            {{ summary.metadata.durationDisplay }}
                          </td>
                        </tr>
                        <tr>
                          <td class="px-4 py-2.5 bg-gray-50 text-gray-500 font-medium">
                            上传声明专业
                          </td>
                          <td class="px-4 py-2.5 text-gray-800">
                            {{ summary.metadata.declaredDisciplineDisplay }}
                          </td>
                          <td class="px-4 py-2.5 bg-gray-50 text-gray-500 font-medium">
                            三维实体构件总数
                          </td>
                          <td class="px-4 py-2.5 text-gray-800">
                            {{ summary.metadata.totalElements }}（已过滤非实体辅助图元
                            {{ summary.metadata.excludedAuxiliaryCount }} 个）
                          </td>
                        </tr>
                        <tr>
                          <td class="px-4 py-2.5 bg-gray-50 text-gray-500 font-medium">
                            识别领域 / 系统 / 活跃楼层
                          </td>
                          <td class="px-4 py-2.5 text-gray-800">
                            {{ summary.metadata.domainSystemLevelDisplay }}
                          </td>
                          <td class="px-4 py-2.5 bg-gray-50 text-gray-500 font-medium">
                            连接关系提取
                          </td>
                          <td class="px-4 py-2.5 text-gray-800">
                            {{ summary.metadata.connectorModeDisplay }}
                          </td>
                        </tr>
                        <tr>
                          <td class="px-4 py-2.5 bg-gray-50 text-gray-500 font-medium">
                            平台与转换引擎信息
                          </td>
                          <td class="px-4 py-2.5 text-gray-800">
                            {{ summary.metadata.platformInfoDisplay }}
                          </td>
                          <td class="px-4 py-2.5 bg-gray-50 text-gray-500 font-medium">
                            校验规则类型
                          </td>
                          <td class="px-4 py-2.5 text-gray-800">
                            {{ summary.metadata.ruleTypeDisplay }}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>

                <!-- 1.2 Overview Table -->
                <div class="bg-white rounded-xl border border-gray-200 overflow-hidden">
                  <div
                    class="px-5 py-3 bg-[#f8f9fa] border-b border-gray-200 font-semibold text-sm text-gray-800"
                  >
                    1.2 校验项通过总览表（固定 8 项，零省略）
                  </div>
                  <div class="overflow-x-auto">
                    <table class="w-full text-xs text-left border-collapse">
                      <thead>
                        <tr class="bg-gray-50 text-gray-500 border-b border-gray-200">
                          <th class="px-3 py-2.5 font-medium">序号</th>
                          <th class="px-3 py-2.5 font-medium">校验模块</th>
                          <th class="px-3 py-2.5 font-medium">校验项</th>
                          <th class="px-3 py-2.5 font-medium">属性</th>
                          <th class="px-3 py-2.5 font-medium text-right">检查对象数</th>
                          <th class="px-3 py-2.5 font-medium text-right">发现问题数</th>
                          <th class="px-3 py-2.5 font-medium text-center">状态</th>
                          <th class="px-3 py-2.5 font-medium text-center">全量明细</th>
                        </tr>
                      </thead>
                      <tbody class="divide-y divide-gray-100 text-gray-700">
                        <tr
                          v-for="row in summary.overview.rows"
                          :key="row.seq"
                          class="hover:bg-gray-50/70"
                        >
                          <td class="px-3 py-2.5">{{ row.seq }}</td>
                          <td class="px-3 py-2.5">{{ row.module }}</td>
                          <td class="px-3 py-2.5 font-medium text-gray-900">
                            {{ row.checkName }}
                          </td>
                          <td class="px-3 py-2.5">{{ row.attribute }}</td>
                          <td class="px-3 py-2.5 text-right font-mono">
                            {{ row.checkedCount }}
                          </td>
                          <td class="px-3 py-2.5 text-right font-mono">
                            {{ row.issueCount }}
                          </td>
                          <td class="px-3 py-2.5 text-center">
                            <span
                              :class="[
                                'inline-flex px-2 py-0.5 rounded-full text-[11px] font-medium',
                                pillClassByText(row.status)
                              ]"
                            >
                              {{ row.status }}
                            </span>
                          </td>
                          <td class="px-3 py-2.5 text-center text-gray-500">
                            {{ row.detailRef }}
                          </td>
                        </tr>
                        <tr class="bg-gray-50 font-semibold text-gray-900">
                          <td class="px-3 py-2.5">合计</td>
                          <td class="px-3 py-2.5">—</td>
                          <td class="px-3 py-2.5">全部 8 项固定校验</td>
                          <td class="px-3 py-2.5">—</td>
                          <td class="px-3 py-2.5 text-right font-mono">
                            {{ summary.overview.totalCheckedDisplay }}
                          </td>
                          <td class="px-3 py-2.5 text-right font-mono">
                            {{ summary.overview.totalIssues }}
                          </td>
                          <td class="px-3 py-2.5 text-center">
                            {{ summary.overview.summaryStatusDisplay }}
                          </td>
                          <td class="px-3 py-2.5 text-center">附件 1～2</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>

                <!-- 1.3 Reconciliation Table -->
                <div class="bg-white rounded-xl border border-gray-200 overflow-hidden">
                  <div
                    class="px-5 py-3 bg-[#f8f9fa] border-b border-gray-200 font-semibold text-sm text-gray-800"
                  >
                    1.3 导入前（源文件解析）与转换后（平台入库）数量对账
                  </div>
                  <div class="overflow-x-auto">
                    <table class="w-full text-xs text-left border-collapse">
                      <thead>
                        <tr class="bg-gray-50 text-gray-500 border-b border-gray-200">
                          <th class="px-3 py-2.5 font-medium">序号</th>
                          <th class="px-3 py-2.5 font-medium">原生基础专业领域</th>
                          <th class="px-3 py-2.5 font-medium text-right">
                            源文件解析构件数
                          </th>
                          <th class="px-3 py-2.5 font-medium text-right">
                            平台入库构件数
                          </th>
                          <th class="px-3 py-2.5 font-medium text-right">
                            差值（入库-源）
                          </th>
                          <th class="px-3 py-2.5 font-medium text-right">差值率</th>
                          <th class="px-3 py-2.5 font-medium text-center">对账结果</th>
                        </tr>
                      </thead>
                      <tbody class="divide-y divide-gray-100 text-gray-700">
                        <tr
                          v-for="(row, idx) in summary.reconciliation.rows"
                          :key="row.discipline"
                          class="hover:bg-gray-50/70"
                        >
                          <td class="px-3 py-2.5">{{ idx + 1 }}</td>
                          <td class="px-3 py-2.5 font-medium text-gray-900">
                            {{ reconDisciplineLabel[row.discipline] }}
                          </td>
                          <td class="px-3 py-2.5 text-right font-mono">
                            {{ row.sourceCount !== null ? row.sourceCount : '未提供' }}
                          </td>
                          <td class="px-3 py-2.5 text-right font-mono">
                            {{ row.platformCount }}
                          </td>
                          <td class="px-3 py-2.5 text-right font-mono">
                            {{ row.diff !== null ? row.diff : '—' }}
                          </td>
                          <td class="px-3 py-2.5 text-right font-mono">
                            {{ row.diffRate }}
                          </td>
                          <td class="px-3 py-2.5 text-center">
                            <span
                              :class="[
                                'inline-flex px-2 py-0.5 rounded-full text-[11px] font-medium',
                                pillClassByText(row.result)
                              ]"
                            >
                              {{ row.result }}
                            </span>
                          </td>
                        </tr>
                        <tr class="bg-gray-50 font-semibold text-gray-900">
                          <td class="px-3 py-2.5">合计</td>
                          <td class="px-3 py-2.5">
                            全部三维实体构件（排除中心线/图例等非实体）
                          </td>
                          <td class="px-3 py-2.5 text-right font-mono">
                            {{
                              summary.reconciliation.totalSourceCount !== null
                                ? summary.reconciliation.totalSourceCount
                                : '未提供'
                            }}
                          </td>
                          <td class="px-3 py-2.5 text-right font-mono">
                            {{ summary.reconciliation.totalPlatformCount }}
                          </td>
                          <td class="px-3 py-2.5 text-right font-mono">
                            {{
                              summary.reconciliation.totalDiff !== null
                                ? summary.reconciliation.totalDiff
                                : '—'
                            }}
                          </td>
                          <td class="px-3 py-2.5 text-right font-mono">
                            {{ summary.reconciliation.totalDiffRate }}
                          </td>
                          <td class="px-3 py-2.5 text-center">
                            {{ summary.reconciliation.totalResult }}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              </section>

              <!-- Section 2: Data Consistency -->
              <section id="mv-sec-data" class="space-y-4">
                <!-- 2.1 Data Summary Table -->
                <div class="bg-white rounded-xl border border-gray-200 overflow-hidden">
                  <div
                    class="px-5 py-3 bg-[#f8f9fa] border-b border-gray-200 font-semibold text-sm text-gray-800"
                  >
                    2.1 属性、系统与技术命名综合汇总
                  </div>
                  <div class="overflow-x-auto">
                    <table class="w-full text-xs text-left border-collapse">
                      <thead>
                        <tr class="bg-gray-50 text-gray-500 border-b border-gray-200">
                          <th class="px-3 py-2.5 font-medium">校验项</th>
                          <th class="px-3 py-2.5 font-medium">具体检查子项</th>
                          <th class="px-3 py-2.5 font-medium text-center">判定级别</th>
                          <th class="px-3 py-2.5 font-medium">基础判定口径</th>
                          <th class="px-3 py-2.5 font-medium text-right">检查数</th>
                          <th class="px-3 py-2.5 font-medium text-right">异常数</th>
                          <th class="px-3 py-2.5 font-medium text-right">异常率</th>
                        </tr>
                      </thead>
                      <tbody class="divide-y divide-gray-100 text-gray-700">
                        <tr
                          v-for="meta in dataCheckMetaRows"
                          :key="meta.key"
                          class="hover:bg-gray-50/70"
                        >
                          <td class="px-3 py-2.5 whitespace-nowrap">{{ meta.group }}</td>
                          <td class="px-3 py-2.5 font-medium text-gray-900">
                            {{ meta.name }}
                          </td>
                          <td class="px-3 py-2.5 text-center whitespace-nowrap">
                            <span
                              :class="[
                                'inline-flex px-2 py-0.5 rounded-full text-[11px] font-medium',
                                meta.level === '必检报错'
                                  ? 'bg-red-50 text-red-700'
                                  : meta.level === '提示项'
                                    ? 'bg-amber-50 text-amber-700'
                                    : 'bg-gray-100 text-gray-600'
                              ]"
                            >
                              {{ meta.level }}
                            </span>
                          </td>
                          <td class="px-3 py-2.5 text-gray-500">{{ meta.rule }}</td>
                          <td class="px-3 py-2.5 text-right font-mono">
                            {{ summary.dataSummary.rows[meta.key]?.checkedCount ?? 0 }}
                          </td>
                          <td
                            :class="[
                              'px-3 py-2.5 text-right font-mono font-medium',
                              (summary.dataSummary.rows[meta.key]?.issueCount ?? 0) > 0 &&
                              meta.level === '必检报错'
                                ? 'text-red-600'
                                : 'text-gray-700'
                            ]"
                          >
                            {{ summary.dataSummary.rows[meta.key]?.issueCount ?? 0 }}
                          </td>
                          <td class="px-3 py-2.5 text-right font-mono">
                            {{ summary.dataSummary.rows[meta.key]?.issueRate ?? '0.00%' }}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>

                <!-- 2.2 Discipline Distribution -->
                <div class="bg-white rounded-xl border border-gray-200 overflow-hidden">
                  <div
                    class="px-5 py-3 bg-[#f8f9fa] border-b border-gray-200 font-semibold text-sm text-gray-800"
                  >
                    2.2 专业归类分布与一致性汇总（对应 2.3）
                  </div>
                  <div class="overflow-x-auto">
                    <table class="w-full text-xs text-left border-collapse">
                      <thead>
                        <tr class="bg-gray-50 text-gray-500 border-b border-gray-200">
                          <th class="px-3 py-2.5 font-medium">序号</th>
                          <th class="px-3 py-2.5 font-medium">原生基础专业领域</th>
                          <th class="px-3 py-2.5 font-medium text-right">检出构件数</th>
                          <th class="px-3 py-2.5 font-medium text-right">占比</th>
                          <th class="px-3 py-2.5 font-medium text-center">
                            与上传声明专业关系
                          </th>
                          <th class="px-3 py-2.5 font-medium">备注 / 异常提示</th>
                        </tr>
                      </thead>
                      <tbody class="divide-y divide-gray-100 text-gray-700">
                        <tr
                          v-for="(row, idx) in summary.disciplineDistribution.rows"
                          :key="row.discipline"
                          class="hover:bg-gray-50/70"
                        >
                          <td class="px-3 py-2.5">{{ idx + 1 }}</td>
                          <td class="px-3 py-2.5 font-medium text-gray-900">
                            {{ shortDisciplineLabel[row.discipline] }}
                          </td>
                          <td class="px-3 py-2.5 text-right font-mono">
                            {{ row.count }}
                          </td>
                          <td class="px-3 py-2.5 text-right font-mono">
                            {{ row.ratio }}
                          </td>
                          <td class="px-3 py-2.5 text-center">
                            <span
                              :class="[
                                'inline-flex px-2 py-0.5 rounded-full text-[11px] font-medium',
                                pillClassByText(row.relation)
                              ]"
                            >
                              {{ row.relation }}
                            </span>
                          </td>
                          <td class="px-3 py-2.5 text-gray-500">{{ row.remark }}</td>
                        </tr>
                        <tr class="bg-gray-50 font-semibold text-gray-900">
                          <td class="px-3 py-2.5">合计</td>
                          <td class="px-3 py-2.5">全量三维实体构件</td>
                          <td class="px-3 py-2.5 text-right font-mono">
                            {{ summary.disciplineDistribution.totalCount }}
                          </td>
                          <td class="px-3 py-2.5 text-right font-mono">100%</td>
                          <td class="px-3 py-2.5 text-center">—</td>
                          <td class="px-3 py-2.5">—</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              </section>

              <!-- Section 3: Spatial Relations -->
              <section id="mv-sec-spatial" class="space-y-4">
                <!-- 3.1 Storey Distribution Matrix -->
                <div class="bg-white rounded-xl border border-gray-200 overflow-hidden">
                  <div
                    class="px-5 py-3 bg-[#f8f9fa] border-b border-gray-200 font-semibold text-sm text-gray-800"
                  >
                    3.1 专业与系统空间分布矩阵（对应 3.2 缺失告警）
                  </div>
                  <div class="overflow-x-auto">
                    <table class="w-full text-xs text-left border-collapse">
                      <thead>
                        <tr class="bg-gray-50 text-gray-500 border-b border-gray-200">
                          <th class="px-3 py-2.5 font-medium">楼层</th>
                          <th class="px-3 py-2.5 font-medium text-right">建筑</th>
                          <th class="px-3 py-2.5 font-medium text-right">结构</th>
                          <th class="px-3 py-2.5 font-medium text-right">
                            水系统（含消防）
                          </th>
                          <th class="px-3 py-2.5 font-medium text-right">暖通</th>
                          <th class="px-3 py-2.5 font-medium text-right">电气</th>
                          <th class="px-3 py-2.5 font-medium text-right">未归类</th>
                          <th class="px-3 py-2.5 font-medium text-right">合计</th>
                          <th class="px-3 py-2.5 font-medium">空间分布状态</th>
                        </tr>
                      </thead>
                      <tbody class="divide-y divide-gray-100 text-gray-700">
                        <tr
                          v-for="row in summary.storeyMatrix.rows"
                          :key="row.level"
                          class="hover:bg-gray-50/70"
                        >
                          <td class="px-3 py-2.5 font-medium text-gray-900">
                            {{ row.level }}
                          </td>
                          <td
                            v-for="dk in orderedDisciplineKeys"
                            :key="dk"
                            :class="[
                              'px-3 py-2.5 text-right font-mono',
                              row.faultDisciplines.includes(dk)
                                ? 'bg-[#FDECEC] text-[#B42318] font-bold'
                                : ''
                            ]"
                          >
                            {{
                              row.faultDisciplines.includes(dk)
                                ? '0（断层）'
                                : row.counts[dk]
                            }}
                          </td>
                          <td class="px-3 py-2.5 text-right font-mono font-medium">
                            {{ row.total }}
                          </td>
                          <td
                            :class="[
                              'px-3 py-2.5',
                              row.faultDisciplines.length > 0
                                ? 'text-red-600 font-medium'
                                : 'text-emerald-700'
                            ]"
                          >
                            {{ row.status }}
                          </td>
                        </tr>
                        <tr class="bg-amber-50/40">
                          <td class="px-3 py-2.5 font-medium text-gray-900">
                            未归属楼层
                          </td>
                          <td
                            v-for="dk in orderedDisciplineKeys"
                            :key="dk"
                            class="px-3 py-2.5 text-right font-mono"
                          >
                            {{ summary.storeyMatrix.unassignedRow.counts[dk] }}
                          </td>
                          <td class="px-3 py-2.5 text-right font-mono font-medium">
                            {{ summary.storeyMatrix.unassignedRow.total }}
                          </td>
                          <td
                            :class="[
                              'px-3 py-2.5',
                              summary.storeyMatrix.unassignedRow.total > 0
                                ? 'text-amber-700 font-medium'
                                : 'text-emerald-700'
                            ]"
                          >
                            {{ summary.storeyMatrix.unassignedRow.status }}
                          </td>
                        </tr>
                        <tr class="bg-gray-50 font-semibold text-gray-900">
                          <td class="px-3 py-2.5">合计</td>
                          <td
                            v-for="dk in orderedDisciplineKeys"
                            :key="dk"
                            class="px-3 py-2.5 text-right font-mono"
                          >
                            {{ summary.storeyMatrix.totals[dk] }}
                          </td>
                          <td class="px-3 py-2.5 text-right font-mono">
                            {{ summary.storeyMatrix.grandTotal }}
                          </td>
                          <td class="px-3 py-2.5">—</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>

                <!-- 3.2 Duplicate & Geometry Summary -->
                <div class="bg-white rounded-xl border border-gray-200 overflow-hidden">
                  <div
                    class="px-5 py-3 bg-[#f8f9fa] border-b border-gray-200 font-semibold text-sm text-gray-800"
                  >
                    3.2 重复构件与空间几何异常汇总（对应 3.1 与 3.3）
                  </div>
                  <div class="overflow-x-auto">
                    <table class="w-full text-xs text-left border-collapse">
                      <thead>
                        <tr class="bg-gray-50 text-gray-500 border-b border-gray-200">
                          <th class="px-3 py-2.5 font-medium">校验项</th>
                          <th class="px-3 py-2.5 font-medium">异常类别 / 构件范围</th>
                          <th class="px-3 py-2.5 font-medium text-center">判定级别</th>
                          <th class="px-3 py-2.5 font-medium">空间与几何判定口径</th>
                          <th class="px-3 py-2.5 font-medium text-right">
                            异常数 / 组数
                          </th>
                          <th class="px-3 py-2.5 font-medium text-right">涉及构件数</th>
                        </tr>
                      </thead>
                      <tbody class="divide-y divide-gray-100 text-gray-700">
                        <tr
                          v-for="meta in spatialCheckMetaRows"
                          :key="meta.key"
                          class="hover:bg-gray-50/70"
                        >
                          <td class="px-3 py-2.5 whitespace-nowrap">{{ meta.group }}</td>
                          <td class="px-3 py-2.5 font-medium text-gray-900">
                            {{ meta.name }}
                          </td>
                          <td class="px-3 py-2.5 text-center whitespace-nowrap">
                            <span
                              :class="[
                                'inline-flex px-2 py-0.5 rounded-full text-[11px] font-medium',
                                meta.level.includes('报错')
                                  ? 'bg-red-50 text-red-700'
                                  : 'bg-amber-50 text-amber-700'
                              ]"
                            >
                              {{ meta.level }}
                            </span>
                          </td>
                          <td class="px-3 py-2.5 text-gray-500">{{ meta.rule }}</td>
                          <td class="px-3 py-2.5 text-right font-mono">
                            {{
                              summary.spatialSummary.rows[meta.key]?.groupOrIssueCount ??
                              '0'
                            }}
                          </td>
                          <td class="px-3 py-2.5 text-right font-mono">
                            {{
                              summary.spatialSummary.rows[meta.key]
                                ?.affectedElementCount ?? '0'
                            }}
                          </td>
                        </tr>
                        <tr class="bg-gray-50 font-semibold text-gray-900">
                          <td class="px-3 py-2.5">合计</td>
                          <td class="px-3 py-2.5">全量坐标与定位路径见附件 2</td>
                          <td class="px-3 py-2.5 text-center">—</td>
                          <td class="px-3 py-2.5">—</td>
                          <td class="px-3 py-2.5 text-right font-mono">
                            {{ summary.spatialSummary.totalGroupsOrIssues }}
                          </td>
                          <td class="px-3 py-2.5 text-right font-mono">
                            {{ summary.spatialSummary.totalAffectedElements }}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              </section>

              <!-- Section 4: Attachments -->
              <section id="mv-sec-attachments">
                <div class="bg-white rounded-xl border border-gray-200 overflow-hidden">
                  <div
                    class="px-5 py-3 bg-[#f8f9fa] border-b border-gray-200 font-semibold text-sm text-gray-800"
                  >
                    4.1 随附全量明细文件清单（UTF-8 BOM）
                  </div>
                  <div class="overflow-x-auto">
                    <table class="w-full text-xs text-left border-collapse">
                      <thead>
                        <tr class="bg-gray-50 text-gray-500 border-b border-gray-200">
                          <th class="px-3 py-2.5 font-medium">附件</th>
                          <th class="px-3 py-2.5 font-medium">标准文件名</th>
                          <th class="px-3 py-2.5 font-medium text-right">记录条数</th>
                          <th class="px-3 py-2.5 font-medium">覆盖范围</th>
                          <th class="px-3 py-2.5 font-medium">标准定位路径格式</th>
                          <th class="px-3 py-2.5 font-medium text-right">操作</th>
                        </tr>
                      </thead>
                      <tbody class="divide-y divide-gray-100 text-gray-700">
                        <tr>
                          <td class="px-3 py-2.5 font-medium">附件 1</td>
                          <td class="px-3 py-2.5 font-mono">
                            附件1_构件数据一致性问题明细.csv
                          </td>
                          <td class="px-3 py-2.5 text-right font-mono">
                            {{ summary.attachments.dataIssueCount }} 条
                          </td>
                          <td class="px-3 py-2.5">2.1～2.4 全量问题</td>
                          <td class="px-3 py-2.5 text-gray-500">
                            专业 / 系统 / 楼层 / 类别 / 类型 / ElementId
                          </td>
                          <td class="px-3 py-2.5 text-right">
                            <button
                              type="button"
                              :disabled="downloadingArtifact !== null"
                              class="text-[#00b4b6] hover:underline font-medium"
                              @click="handleDownload('data-csv')"
                            >
                              下载 CSV
                            </button>
                          </td>
                        </tr>
                        <tr>
                          <td class="px-3 py-2.5 font-medium">附件 2</td>
                          <td class="px-3 py-2.5 font-mono">
                            附件2_构件空间关系问题明细.csv
                          </td>
                          <td class="px-3 py-2.5 text-right font-mono">
                            {{ summary.attachments.spatialIssueCount }} 条
                          </td>
                          <td class="px-3 py-2.5">3.1～3.3 全量问题</td>
                          <td class="px-3 py-2.5 text-gray-500">
                            专业 / 系统 / 楼层 / 类别 / 类型 / ElementId
                          </td>
                          <td class="px-3 py-2.5 text-right">
                            <button
                              type="button"
                              :disabled="downloadingArtifact !== null"
                              class="text-[#00b4b6] hover:underline font-medium"
                              @click="handleDownload('spatial-csv')"
                            >
                              下载 CSV
                            </button>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              </section>
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import {
  ArchiveBoxArrowDownIcon,
  ArrowDownTrayIcon,
  ArrowPathIcon,
  DocumentChartBarIcon,
  ExclamationTriangleIcon,
  XMarkIcon
} from '@heroicons/vue/24/outline'
import dayjs from 'dayjs'
import { ensureError } from '@speckle/shared'
import { ToastNotificationType, useGlobalToast } from '~~/lib/common/composables/toast'
import {
  useModelValidationApi,
  type ModelValidationReportItem,
  type ValidationArtifactType,
  type ValidationDeclaredDiscipline,
  type ValidationDisciplineKey,
  type ValidationReportStatus,
  type ValidationReportSummary
} from '~/lib/projects/composables/modelValidation'

const props = defineProps<{
  open: boolean
  projectId: string
  modelId: string
  modelName: string
}>()

const emit = defineEmits<{
  (e: 'update:open', value: boolean): void
}>()

const { triggerNotification } = useGlobalToast()
const {
  listModelValidationReports,
  getModelValidationReport,
  createModelValidationReport,
  downloadValidationArtifact
} = useModelValidationApi()

const loading = ref(false)
const generating = ref(false)
const loadError = ref<string | null>(null)
const reports = ref<ModelValidationReportItem[]>([])
const selectedReportId = ref<string>('')
const activeReport = ref<ModelValidationReportItem | null>(null)
const selectedDiscipline = ref<ValidationDeclaredDiscipline>('auto')
const downloadingArtifact = ref<ValidationArtifactType | null>(null)
const activeSection = ref('mv-sec-overview')
const scrollBodyRef = ref<HTMLElement | null>(null)

let pollTimer: ReturnType<typeof setInterval> | null = null

const orderedDisciplineKeys: ValidationDisciplineKey[] = [
  'architecture',
  'structure',
  'water',
  'hvac',
  'electrical',
  'generic'
]

const disciplineOptions: Array<{
  value: ValidationDeclaredDiscipline
  label: string
}> = [
  { value: 'auto', label: '自动识别' },
  { value: 'integrated', label: '综合合模' },
  { value: 'architecture', label: '建筑' },
  { value: 'structure', label: '结构' },
  { value: 'water', label: '水系统' },
  { value: 'hvac', label: '暖通' },
  { value: 'electrical', label: '电气' }
]

const sectionNavs = [
  { id: 'mv-sec-overview', label: '1. 总览与对账' },
  { id: 'mv-sec-data', label: '2. 数据一致性' },
  { id: 'mv-sec-spatial', label: '3. 空间关系' },
  { id: 'mv-sec-attachments', label: '4. 附件清单' }
]

const reconDisciplineLabel: Record<ValidationDisciplineKey, string> = {
  architecture: '建筑（墙/门/窗/板/幕墙/楼梯等）',
  structure: '结构（结构柱/梁/基础/结构板等）',
  water: '水系统（给排水 / 消防管道、管件、附件、喷头、卫浴）',
  hvac: '暖通（风管、风管管件/附件、风口、机械设备）',
  electrical: '电气（桥架、线管、电气设备、照明/电气装置）',
  generic: '未归类 / 常规模型（Generic Model）'
}

const shortDisciplineLabel: Record<ValidationDisciplineKey, string> = {
  architecture: '建筑',
  structure: '结构',
  water: '水系统（给排水 / 消防）',
  hvac: '暖通',
  electrical: '电气',
  generic: '未归类 / 常规模型（Generic Model）'
}

const dataCheckMetaRows = [
  {
    key: '2.1.id',
    group: '2.1 属性',
    name: '唯一标识（ElementId / GUID）',
    level: '必检报错',
    rule: '唯一标识为空或在单模型内重复'
  },
  {
    key: '2.1.level',
    group: '2.1 属性',
    name: '所属楼层 / 标高（Level）',
    level: '必检报错',
    rule: '实体构件未关联楼层或为占位符'
  },
  {
    key: '2.1.categoryFamilyType',
    group: '2.1 属性',
    name: '类别 / 族与类型名称',
    level: '必检报错',
    rule: '构件类别、族名或类型名为空/无效占位符'
  },
  {
    key: '2.1.material',
    group: '2.1 属性',
    name: '材质（Material）填充情况',
    level: '仅统计',
    rule: '统计实体构件材质填充率，机电模型常为空，不计入错误'
  },
  {
    key: '2.1.dimension',
    group: '2.1 属性',
    name: '核心尺寸（管径/宽高等）',
    level: '仅统计',
    rule: '统计管道/风管/桥架尺寸填充率，仅展示参考，不计入错误'
  },
  {
    key: '2.2.missingSystem',
    group: '2.2 系统',
    name: '机电管网构件无系统归属',
    level: '必检报错',
    rule: '管道/管件/风管/风管管件/喷头的系统名称为空'
  },
  {
    key: '2.2.emptySystem',
    group: '2.2 系统',
    name: '空系统（0 成员系统）',
    level: '必检报错',
    rule: '系统图元存在，且按构件侧归集统计成员数为 0'
  },
  {
    key: '2.2.classConflict',
    group: '2.2 系统',
    name: '构件与系统大类硬冲突',
    level: '必检报错',
    rule: '原生大类冲突（如管道入风管系统、风管入管道系统）'
  },
  {
    key: '2.4.empty',
    group: '2.4 命名',
    name: '名称为空',
    level: '必检报错',
    rule: '实际引用的族、类型、系统、材质名称为空字符串'
  },
  {
    key: '2.4.illegal',
    group: '2.4 命名',
    name: '含硬性非法字符 / 乱码 / 首尾空格',
    level: '必检报错',
    rule: '含 \\ : * ? " < > |、换行、控制字符、乱码或首尾空格'
  },
  {
    key: '2.4.tooLong',
    group: '2.4 命名',
    name: '名称超长（> 128 字符）',
    level: '必检报错',
    rule: '超过 128 字符，存在数据库截断或前端溢出风险'
  },
  {
    key: '2.4.warning',
    group: '2.4 命名',
    name: '路径斜杠「/」与大小写近似重名',
    level: '提示项',
    rule: '实际引用材质/系统名含「/」或仅大小写不同的系统名'
  }
]

const spatialCheckMetaRows = [
  {
    key: '3.1.linear',
    group: '3.1 重复',
    name: '线性构件（管道 / 风管 / 桥架）',
    level: '必检报错',
    rule: '同类型且起终点坐标在容差内重合（默认 ≤ 5mm）'
  },
  {
    key: '3.1.point',
    group: '3.1 重复',
    name: '点状机电（设备 / 管件 / 附件 / 喷头）',
    level: '必检报错',
    rule: '同族同类型且基点与包围盒中心重合（默认 ≤ 5mm）'
  },
  {
    key: '3.1.archStruct',
    group: '3.1 重复',
    name: '建筑 / 结构实体构件',
    level: '必检报错',
    rule: '同族同类型且包围盒最小/最大角点均重合（≤ 5mm）'
  },
  {
    key: '3.3.degenerate',
    group: '3.3 几何',
    name: '空几何 / 零体积 / 零长度',
    level: '必检报错',
    rule: '有图元但网格面数=0、包围盒体积=0 或线型长度为 0'
  },
  {
    key: '3.3.outlier',
    group: '3.3 空间',
    name: '空间离群飞点',
    level: '必检报错',
    rule: '构件中心偏离模型主体包围盒 > 500m（兼容大坐标）'
  },
  {
    key: '3.3.topoIsolated',
    group: '3.3 拓扑',
    name: '空间真孤立 / 悬空管网构件',
    level: '选配报错',
    rule: '逻辑端口 0 连接 且 端口 10mm 内无任何相邻同类管网端点'
  },
  {
    key: '3.3.topoTouching',
    group: '3.3 拓扑',
    name: '空间已贴合但逻辑未连（立管分拆等）',
    level: '选配提示',
    rule: '逻辑端口 0 连接 但 端口 10mm 内与相邻同类管段端点贴合'
  }
]

const summary = computed<ValidationReportSummary | null>(
  () => activeReport.value?.summary || null
)

const canDownload = computed(
  () => activeReport.value?.status === 'succeeded' && !!activeReport.value.id
)

const stopPolling = () => {
  if (pollTimer) {
    clearInterval(pollTimer)
    pollTimer = null
  }
}

const startPollingIfNeeded = () => {
  stopPolling()
  if (
    !props.open ||
    !activeReport.value ||
    (activeReport.value.status !== 'queued' && activeReport.value.status !== 'running')
  ) {
    return
  }

  pollTimer = setInterval(async () => {
    if (!props.open || !activeReport.value) {
      stopPolling()
      return
    }
    try {
      const detail = await getModelValidationReport({
        projectId: props.projectId,
        reportId: activeReport.value.id
      })
      activeReport.value = detail
      if (detail.status === 'succeeded' || detail.status === 'failed') {
        stopPolling()
        await refreshReportsListOnly()
      }
    } catch {
      stopPolling()
    }
  }, 3000)
}

const refreshReportsListOnly = async () => {
  if (!props.projectId || !props.modelId) return
  try {
    reports.value = await listModelValidationReports({
      projectId: props.projectId,
      modelId: props.modelId,
      limit: 20
    })
  } catch {
    // ignore background list refresh error
  }
}

const fetchDetailById = async (reportId: string) => {
  loading.value = true
  loadError.value = null
  try {
    activeReport.value = await getModelValidationReport({
      projectId: props.projectId,
      reportId
    })
    startPollingIfNeeded()
  } catch (err) {
    loadError.value = ensureError(err).message || '无法读取报告详情'
  } finally {
    loading.value = false
  }
}

const loadReports = async () => {
  if (!props.projectId || !props.modelId) return
  stopPolling()
  loading.value = true
  loadError.value = null
  activeReport.value = null
  reports.value = []
  selectedReportId.value = ''

  try {
    const list = await listModelValidationReports({
      projectId: props.projectId,
      modelId: props.modelId,
      limit: 20
    })
    reports.value = list
    if (list.length > 0) {
      selectedReportId.value = list[0].id
      activeReport.value = await getModelValidationReport({
        projectId: props.projectId,
        reportId: list[0].id
      })
      startPollingIfNeeded()
    }
  } catch (err) {
    loadError.value = ensureError(err).message || '查询报告列表失败'
  } finally {
    loading.value = false
  }
}

const onSelectReportChanged = async () => {
  if (!selectedReportId.value) return
  await fetchDetailById(selectedReportId.value)
}

const runNewValidation = async () => {
  if (!props.projectId || !props.modelId || generating.value) return
  generating.value = true
  loadError.value = null
  try {
    const created = await createModelValidationReport({
      projectId: props.projectId,
      modelId: props.modelId,
      declaredDiscipline: selectedDiscipline.value,
      async: false
    })
    activeReport.value = created
    selectedReportId.value = created.id
    await refreshReportsListOnly()
    startPollingIfNeeded()

    if (created.status === 'succeeded') {
      triggerNotification({
        type: ToastNotificationType.Success,
        title: '校验报告生成成功',
        description: `共检查 ${created.totalElements ?? 0} 个构件，报告编号 ${created.reportNo}`
      })
    } else if (created.status === 'failed') {
      triggerNotification({
        type: ToastNotificationType.Danger,
        title: '校验报告生成失败',
        description: created.errorMessage || '请稍后重试'
      })
    }
  } catch (err) {
    const msg = ensureError(err).message || '触发模型校验失败'
    triggerNotification({
      type: ToastNotificationType.Danger,
      title: '触发模型校验失败',
      description: msg
    })
  } finally {
    generating.value = false
  }
}

const handleDownload = async (artifact: ValidationArtifactType) => {
  if (!activeReport.value || activeReport.value.status !== 'succeeded') return
  downloadingArtifact.value = artifact
  try {
    await downloadValidationArtifact({
      projectId: props.projectId,
      reportId: activeReport.value.id,
      artifact,
      modelName: activeReport.value.modelName || props.modelName
    })
  } catch (err) {
    triggerNotification({
      type: ToastNotificationType.Danger,
      title: '下载失败',
      description: ensureError(err).message || '无法下载报告文件'
    })
  } finally {
    downloadingArtifact.value = null
  }
}

const scrollToSection = (sectionId: string) => {
  activeSection.value = sectionId
  const container = scrollBodyRef.value
  const el = document.getElementById(sectionId)
  if (container && el) {
    const top = el.offsetTop - container.offsetTop - 12
    container.scrollTo({ top: Math.max(0, top), behavior: 'smooth' })
  }
}

const closeModal = () => {
  stopPolling()
  emit('update:open', false)
}

const formatShortTime = (iso: string) => dayjs(iso).format('MM-DD HH:mm')

const statusBadgeText = (
  status: ValidationReportStatus,
  sum: ValidationReportSummary | null
) => {
  if (status === 'queued') return '排队中'
  if (status === 'running') return '校验中'
  if (status === 'failed') return '执行失败'
  if (sum) return sum.overview.summaryStatusDisplay
  return '已完成'
}

const statusBadgeClass = (
  status: ValidationReportStatus,
  sum: ValidationReportSummary | null
) => {
  if (status === 'failed') return 'bg-red-50 text-red-700'
  if (status === 'queued' || status === 'running') return 'bg-blue-50 text-blue-700'
  if (sum && sum.overview.pendingCount === 0) return 'bg-emerald-50 text-emerald-700'
  return 'bg-amber-50 text-amber-700'
}

const pillClassByText = (text: string) => {
  if (text === '通过' || text === '匹配' || text === '无') {
    return 'bg-emerald-50 text-emerald-700'
  }
  if (text.includes('有问题') || text.includes('有差异') || text.includes('混入')) {
    return 'bg-red-50 text-red-700'
  }
  if (
    text.includes('有提示') ||
    text.includes('待核查') ||
    text.includes('未提供') ||
    text.includes('仅平台')
  ) {
    return 'bg-amber-50 text-amber-700'
  }
  return 'bg-gray-100 text-gray-600'
}

const onKeyDown = (e: KeyboardEvent) => {
  if (e.key === 'Escape' && props.open) {
    closeModal()
  }
}

watch(
  () => [props.open, props.projectId, props.modelId] as const,
  ([isOpen]) => {
    if (isOpen) {
      void loadReports()
    } else {
      stopPolling()
    }
  },
  { immediate: true }
)

onMounted(() => {
  window.addEventListener('keydown', onKeyDown)
})

onUnmounted(() => {
  stopPolling()
  window.removeEventListener('keydown', onKeyDown)
})
</script>

<style scoped>
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.16s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
