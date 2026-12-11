<template>
  <div class="h-full flex flex-col relative">
    <WorkbenchUploadSyncProjectSubscriber
      :project-id="props.projectId"
      :on-version-update="refreshModels"
    />

    <!-- Header -->
    <div
      class="h-14 border-b border-gray-100 bg-gray-50 flex items-center justify-between shrink-0 px-4"
    >
      <div class="flex items-center space-x-4">
        <button
          class="flex items-center space-x-1 text-[#00b4b6] bg-[#e6f7f8] hover:bg-[#00b4b6] hover:text-white px-3 py-1.5 rounded-[8px] text-sm font-medium transition-colors"
          @click="goBack"
        >
          <ArrowLeftIcon class="w-4 h-4" />
          <span>返回</span>
        </button>
        <h2 class="text-base font-medium text-[#333]">{{ projectName }}</h2>
      </div>
      <div class="flex space-x-2">
        <template v-if="activeTab === 'models'">
          <button
            class="flex items-center space-x-1 bg-gradient-to-r from-[#00b4b6] to-[#009fa1] text-white px-3 py-1.5 rounded-[8px] text-sm font-medium transition-opacity shadow-sm"
            :disabled="!displayedModels.length"
            :class="
              !displayedModels.length
                ? 'opacity-50 cursor-not-allowed pointer-events-none'
                : 'hover:opacity-90'
            "
            @click="viewAllIn3D"
          >
            <EyeIcon class="w-4 h-4" />
            <span>在3D中查看全部</span>
          </button>
          <button
            class="flex items-center space-x-1 bg-white/80 backdrop-blur-md border border-gray-200 text-gray-600 hover:bg-[#e6f7f8] hover:text-[#00b4b6] px-3 py-1.5 rounded text-sm font-medium transition-colors"
            @click="showImportModal = true"
          >
            <InboxIcon class="w-4 h-4" />
            <span>从模型库导入</span>
          </button>
          <button
            v-if="canUploadModel"
            class="flex items-center space-x-1 bg-[#e6f7f8] text-[#00b4b6] hover:bg-[#00b4b6] hover:text-white px-3 py-1.5 rounded text-sm font-medium transition-colors"
            :disabled="!uploadProject"
            :class="{ 'opacity-60 cursor-not-allowed': !uploadProject }"
            @click="triggerUploadPicker"
          >
            <ArrowUpTrayIcon class="w-4 h-4" />
            <span>上传模型</span>
          </button>
        </template>
        <button
          v-else-if="canUploadModel"
          class="flex items-center space-x-1 bg-[#e6f7f8] text-[#00b4b6] hover:bg-[#00b4b6] hover:text-white px-3 py-1.5 rounded text-sm font-medium transition-colors"
          @click="triggerDrawingUpload"
        >
          <ArrowUpTrayIcon class="w-4 h-4" />
          <span>上传图纸</span>
        </button>
      </div>
    </div>

    <div
      v-if="isBatchModelUploading"
      class="shrink-0 px-4 py-2 bg-white/80 backdrop-blur-md border-b border-gray-100"
    >
      <div class="flex items-center justify-between text-xs text-gray-600">
        <span>{{ batchModelUploadStatusText }}</span>
        <span>{{ batchModelUploadProgress }}%</span>
      </div>
      <div class="mt-1 h-2 w-full rounded bg-gray-200 overflow-hidden">
        <div
          class="h-full bg-[#00b4b6] transition-all"
          :style="{ width: `${batchModelUploadProgress}%` }"
        />
      </div>
    </div>

    <div
      v-if="isImportingFromLibrary"
      class="shrink-0 px-4 py-2 bg-white/80 backdrop-blur-md border-b border-gray-100"
    >
      <div class="flex items-center justify-between gap-3 text-xs text-gray-600">
        <span class="truncate">{{ importStatusText }}</span>
        <span class="shrink-0">
          {{ importProgress }}%<template v-if="importElapsedSeconds">
            · {{ importElapsedSeconds }}s</template
          >
        </span>
      </div>
      <div class="mt-1 h-2 w-full rounded bg-gray-200 overflow-hidden">
        <div
          class="h-full bg-[#00b4b6] transition-all"
          :class="{ 'animate-pulse': isImportCopyingObjects }"
          :style="{ width: `${importProgress}%` }"
        />
      </div>
    </div>

    <div
      v-if="activeTab === 'drawings' && isDrawingUploading"
      class="shrink-0 px-4 py-2 bg-white/80 backdrop-blur-md border-b border-gray-100"
    >
      <div class="flex items-center justify-between text-xs text-gray-600">
        <span>图纸上传中</span>
        <span>{{ drawingUploadProgress }}%</span>
      </div>
      <div class="mt-1 h-2 w-full rounded bg-gray-200 overflow-hidden">
        <div
          class="h-full bg-[#00b4b6] transition-all"
          :style="{ width: `${drawingUploadProgress}%` }"
        />
      </div>
    </div>

    <!-- Content -->
    <div class="flex-1 flex overflow-hidden">
      <!-- Left: Directory Tree -->
      <div
        class="w-64 border-r border-gray-100 bg-[#fafbfc] overflow-y-auto flex flex-col"
      >
        <div class="px-2 pb-4 space-y-0.5 flex-1">
          <div
            v-for="row in visibleRows"
            :key="row.id"
            class="group w-full flex items-center justify-between px-2 py-1.5 rounded-[8px] text-sm transition-colors"
            :style="{ paddingLeft: `${row.level * 12 + 8}px` }"
            :class="
              isSelected(row.id)
                ? 'bg-[#e6f7f8] text-[#00b4b6] font-medium'
                : 'text-gray-600 hover:bg-gray-100'
            "
          >
            <div class="flex items-center space-x-2 overflow-hidden flex-1 min-w-0">
              <button
                class="p-0.5 hover:bg-gray-200 rounded text-gray-400 disabled:opacity-40"
                :disabled="!row.hasChildren"
                @click.stop="toggleDir(row.id)"
              >
                <ChevronDownIcon
                  v-if="row.hasChildren && isExpanded(row.id)"
                  class="w-3.5 h-3.5"
                />
                <ChevronRightIcon v-else-if="row.hasChildren" class="w-3.5 h-3.5" />
                <span v-else class="inline-block w-3.5 h-3.5" />
              </button>
              <FolderIcon
                :class="[
                  'w-4 h-4 shrink-0',
                  isSelected(row.id) ? 'text-[#00b4b6]' : 'text-gray-400'
                ]"
              />
              <button
                class="truncate text-left flex-1"
                :class="isSelected(row.id) ? 'text-[#00b4b6]' : 'text-gray-600'"
                @click="setActiveDir(row.id)"
              >
                {{ row.name }}
              </button>
            </div>
            <div class="flex items-center opacity-0 group-hover:opacity-100">
              <button
                class="p-1 text-gray-400 hover:text-[#00b4b6]"
                title="添加子目录"
                @click.stop="openAddDirModal(row.id)"
              >
                <PlusIcon class="w-3.5 h-3.5" />
              </button>
              <button
                v-if="row.id !== ROOT_ID"
                class="p-1 text-gray-400 hover:text-red-500"
                title="删除目录"
                @click.stop="openDeleteDirConfirm(row.id, row.name)"
              >
                <TrashIcon class="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- Right: Model List -->
      <div class="flex-1 flex flex-col overflow-hidden bg-white/80 backdrop-blur-md">
        <div
          class="py-4 border-b border-gray-100 flex justify-between items-center bg-white/80 backdrop-blur-md shrink-0"
        >
          <div class="flex items-center space-x-4 px-6 min-w-0">
            <!-- <h3 class="text-sm font-medium text-[#333] truncate">
              {{ activeDirBaseName }}
            </h3> -->
            <div
              class="flex items-center bg-[#f5f7fa] border border-gray-200 rounded-[10px] p-0.5"
              role="tablist"
              aria-label="列表切换"
            >
              <button
                role="tab"
                type="button"
                class="px-3 py-1.5 rounded-[8px] text-sm font-medium transition-colors"
                :class="
                  activeTab === 'models'
                    ? 'bg-white text-[#00b4b6] shadow-sm'
                    : 'text-gray-500 hover:text-gray-700'
                "
                :aria-selected="activeTab === 'models'"
                @click="activeTab = 'models'"
              >
                模型列表
              </button>
              <button
                role="tab"
                type="button"
                class="px-3 py-1.5 rounded-[8px] text-sm font-medium transition-colors"
                :class="
                  activeTab === 'drawings'
                    ? 'bg-white text-[#00b4b6] shadow-sm'
                    : 'text-gray-500 hover:text-gray-700'
                "
                :aria-selected="activeTab === 'drawings'"
                @click="activeTab = 'drawings'"
              >
                图纸列表
              </button>
            </div>
          </div>
          <div class="flex items-center space-x-4 pr-4">
            <div class="relative">
              <MagnifyingGlassIcon
                class="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400"
              />
              <label :for="searchInputId" class="sr-only">{{ searchLabel }}</label>
              <input
                :id="searchInputId"
                v-model="searchQuery"
                type="text"
                :placeholder="searchPlaceholder"
                class="search-input w-64 bg-[#f5f7fa] border border-transparent rounded-[8px] py-1.5 pl-9 pr-4 text-sm focus:outline-none focus:border-[#00b4b6] focus:bg-white/80 text-[#333] transition-all"
              />
            </div>
          </div>
        </div>

        <div class="flex-1 overflow-auto bg-[#f5f7fa] p-6">
          <template v-if="activeTab === 'models'">
            <div
              v-if="modelsLoading && !displayedModels.length"
              class="bg-white/80 backdrop-blur-md border border-gray-200 rounded-[8px] p-12 text-center text-gray-500"
            >
              模型加载中...
            </div>
            <div
              v-else-if="displayedModels.length === 0"
              class="bg-white/80 backdrop-blur-md border border-gray-200 rounded-[8px] p-12 text-center text-gray-500"
            >
              该目录下暂无模型，请从模型库导入或上传。
            </div>
            <div
              v-else-if="viewMode === 'grid'"
              class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6"
            >
              <div
                v-for="model in displayedModels"
                :key="model.id"
                class="bg-white/80 backdrop-blur-md border border-gray-200 rounded-lg shadow-sm hover:shadow-md transition-shadow flex flex-col h-[280px] cursor-pointer"
                role="button"
                tabindex="0"
                @click="openModel(model)"
                @keydown.enter.prevent="openModel(model)"
                @keydown.space.prevent="openModel(model)"
              >
                <div class="p-3 flex justify-between items-start shrink-0">
                  <div class="min-w-0 pr-2">
                    <h3
                      class="text-sm font-medium text-[#333] line-clamp-2 whitespace-pre-line leading-snug"
                    >
                      <span>{{ model.name }}</span>
                      <span
                        v-if="getModelRuntimeStatus(model)"
                        class="ml-2 inline-flex items-center gap-1 align-middle"
                      >
                        <span class="text-xs font-normal text-gray-400">
                          {{ getModelRuntimeStatusText(model) }}
                        </span>
                        <button
                          v-if="shouldShowRetryAction(model)"
                          type="button"
                          class="inline-flex cursor-pointer items-center rounded-full border border-[#bfecee] bg-[#e6f7f8] px-2 py-0.5 text-[11px] font-medium leading-none text-[#00b4b6] transition-colors hover:bg-[#00b4b6] hover:text-white"
                          @click.stop="onRetryModelClicked(model)"
                        >
                          重试
                        </button>
                      </span>
                    </h3>
                    <div
                      v-if="shouldShowProgressBar(getModelRuntimeStatus(model))"
                      class="mt-1 flex items-center gap-2 max-w-full flex-wrap"
                    >
                      <div class="w-56 shrink-0">
                        <CommonModelRuntimeProgressBar
                          :status="getModelRuntimeStatus(model)"
                          :progress="getModelRuntimeProgress(model)"
                          :progress-phase="getModelRuntimeProgressPhase(model)"
                        />
                      </div>
                      <span
                        v-if="getModelRuntimeStatusDescription(model)"
                        class="text-xs text-gray-400 truncate max-w-full"
                        :title="getModelRuntimeStatusDescription(model) || ''"
                      >
                        {{ getModelRuntimeStatusDescription(model) }}
                      </span>
                    </div>
                  </div>
                  <button class="text-gray-400 hover:text-gray-600 p-1 shrink-0">
                    <EllipsisHorizontalIcon class="h-4 w-4" />
                  </button>
                </div>
                <div
                  class="flex-1 flex flex-col items-center justify-center p-4 min-h-0 bg-gradient-to-br from-gray-50 to-gray-100"
                >
                  <div
                    v-if="model.previewUrl"
                    class="w-full h-full rounded-md overflow-hidden border border-gray-200"
                  >
                    <PreviewImage :preview-url="model.previewUrl" />
                  </div>
                  <CubeIcon v-else class="w-20 h-20 text-gray-300" />
                </div>
                <div
                  class="p-3 border-t border-gray-100 flex justify-between items-end shrink-0"
                >
                  <div class="flex flex-col">
                    <span class="text-xs text-gray-500">
                      {{ formatDate(model.updatedAt) }}
                    </span>
                  </div>
                  <div class="flex items-center space-x-3 text-gray-500">
                    <button
                      type="button"
                      title="查看校验报告"
                      class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium text-[#00b4b6] hover:bg-[#e6f7f8] transition-colors"
                      @click.stop="openValidationReport(model)"
                    >
                      <DocumentChartBarIcon class="h-3.5 w-3.5" />
                      <span>查看报告</span>
                    </button>
                    <div class="flex items-center space-x-1" title="评论">
                      <ChatBubbleLeftIcon class="h-3.5 w-3.5" />
                      <span class="text-xs">{{ model.commentCount }}</span>
                    </div>
                    <div class="flex items-center space-x-1" title="版本">
                      <ClockIcon class="h-3.5 w-3.5" />
                      <span class="text-xs">{{ model.versionsCount || 0 }}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div
              v-else
              class="bg-white/80 backdrop-blur-md border border-gray-200 rounded-lg overflow-hidden"
            >
              <table class="w-full text-left border-collapse">
                <thead>
                  <tr
                    class="bg-[#f8f9fa] text-gray-500 text-sm border-b border-gray-200"
                  >
                    <th class="px-4 py-3 font-medium text-left min-w-[200px]">
                      模型名称
                    </th>
                    <th class="px-4 py-3 font-medium text-left w-[200px]">更新时间</th>
                    <th class="px-4 py-3 font-medium text-left w-[150px]">版本数</th>
                    <th class="px-4 py-3 font-medium text-left w-[250px]">操作</th>
                  </tr>
                </thead>
                <tbody class="text-sm text-[#333] divide-y divide-gray-100">
                  <tr
                    v-for="model in displayedModels"
                    :key="model.id"
                    class="hover:bg-[#fcfcfc] transition-colors group cursor-pointer"
                    @click="openModel(model)"
                  >
                    <td class="px-4 py-3">
                      <div class="flex items-center space-x-3">
                        <div
                          v-if="model.previewUrl"
                          class="w-12 h-8 rounded overflow-hidden border border-gray-200 bg-gray-50 shrink-0"
                        >
                          <PreviewImage :preview-url="model.previewUrl" />
                        </div>
                        <CubeIcon v-else class="h-4 w-4 text-gray-400 shrink-0" />
                        <div class="min-w-0">
                          <span class="font-medium whitespace-pre-line">
                            {{ model.name }}
                            <span
                              v-if="getModelRuntimeStatus(model)"
                              class="ml-2 inline-flex items-center gap-1 align-middle"
                            >
                              <span class="text-xs font-normal text-gray-400">
                                {{ getModelRuntimeStatusText(model) }}
                              </span>
                              <button
                                v-if="shouldShowRetryAction(model)"
                                type="button"
                                class="inline-flex cursor-pointer items-center rounded-full border border-[#bfecee] bg-[#e6f7f8] px-2 py-0.5 text-[11px] font-medium leading-none text-[#00b4b6] transition-colors hover:bg-[#00b4b6] hover:text-white"
                                @click.stop="onRetryModelClicked(model)"
                              >
                                重试
                              </button>
                            </span>
                          </span>
                          <div
                            v-if="shouldShowProgressBar(getModelRuntimeStatus(model))"
                            class="mt-1 flex items-center gap-2 max-w-full flex-wrap"
                          >
                            <div class="w-56 shrink-0">
                              <CommonModelRuntimeProgressBar
                                :status="getModelRuntimeStatus(model)"
                                :progress="getModelRuntimeProgress(model)"
                                :progress-phase="getModelRuntimeProgressPhase(model)"
                              />
                            </div>
                            <span
                              v-if="getModelRuntimeStatusDescription(model)"
                              class="text-xs text-gray-400 truncate max-w-full"
                              :title="getModelRuntimeStatusDescription(model) || ''"
                            >
                              {{ getModelRuntimeStatusDescription(model) }}
                            </span>
                          </div>
                        </div>
                      </div>
                    </td>
                    <td class="px-4 py-3 text-left text-gray-500">
                      {{ formatDate(model.updatedAt) }}
                    </td>
                    <td class="px-4 py-3 text-left text-gray-500">
                      {{ model.versionsCount || 0 }}
                    </td>
                    <td class="px-4 py-3 text-left">
                      <div class="flex items-center justify-start space-x-2">
                        <button
                          title="查看"
                          class="p-1.5 text-[#00b4b6] hover:bg-[#e6f7f8] rounded"
                          @click.stop="openModel(model)"
                        >
                          <EyeIcon class="h-4 w-4" />
                        </button>
                        <button
                          v-if="
                            model.raw.permissions.canCreateVersion.authorized &&
                            hasModelOp('canEdit')
                          "
                          title="上传新版本"
                          class="p-1.5 text-[#00b4b6] hover:bg-[#e6f7f8] rounded"
                          @click.stop="triggerVersionUploadPicker(model)"
                        >
                          <ArrowUpTrayIcon class="h-4 w-4" />
                        </button>
                        <button
                          v-if="hasModelOp('canDownload')"
                          title="数据下载及导出"
                          class="p-1.5 text-[#00b4b6] hover:bg-[#e6f7f8] rounded"
                          @click.stop="downloadModelSource(model)"
                        >
                          <ArrowDownTrayIcon class="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          title="查看校验报告"
                          class="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-[#00b4b6] hover:bg-[#e6f7f8] rounded transition-colors whitespace-nowrap"
                          @click.stop="openValidationReport(model)"
                        >
                          <DocumentChartBarIcon class="h-4 w-4" />
                          <span>查看报告</span>
                        </button>
                        <button
                          v-if="canDeleteModel(model)"
                          title="删除"
                          class="p-1.5 text-red-500 hover:bg-red-50 rounded"
                          @click.stop="handleDeleteModel(model)"
                        >
                          <TrashIcon class="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <InfiniteLoading
              v-if="displayedModels.length && moreToLoad"
              :settings="{ identifier: infiniteLoaderId }"
              @infinite="infiniteLoad"
            />
          </template>

          <template v-else>
            <DrawingsTab
              :project-id="props.projectId"
              :active-dir="activeDir"
              :root-id="ROOT_ID"
              :view-mode="viewMode"
              :search-query="searchQuery"
              :refresh-key="drawingsRefreshKey"
            />
          </template>
        </div>
      </div>
    </div>

    <!-- Import Dialog -->
    <ImportDialog
      v-if="showImportModal"
      :active-dir-name="activeDirName"
      :project-id="props.projectId"
      :importing="isImportingFromLibrary"
      :progress="importProgress"
      :status-text="importStatusText"
      :elapsed-seconds="importElapsedSeconds"
      @close="showImportModal = false"
      @import="handleImport"
    />
    <label for="workbench-model-upload" class="sr-only">批量上传模型</label>
    <input
      id="workbench-model-upload"
      ref="batchModelFileInputRef"
      type="file"
      :accept="modelAccept"
      multiple
      class="hidden"
      @change="onBatchModelFilesPicked"
    />
    <CommonConfirmDialog
      v-model:open="showBatchUploadConfirm"
      title="批量上传模型"
      confirm-text="确认上传"
      cancel-text="取消"
      :loading="isBatchModelUploading"
      :confirm-disabled="isBatchModelUploading || !pendingUploadFiles.length"
      @confirm="startBatchModelUpload"
    >
      <div
        class="flex flex-col gap-3 text-sm text-gray-700 max-h-[360px] overflow-y-auto"
      >
        <p>
          已选择
          <span class="font-semibold text-[#00b4b6]">
            {{ pendingUploadFiles.length }}
          </span>
          个模型文件，将上传至目录
          <span class="font-medium text-[#333]">「{{ activeDirName }}」</span>
          并自动创建模型，确认开始上传吗？
        </p>
        <div
          class="border border-gray-100 rounded-lg divide-y divide-gray-100 bg-gray-50/50 p-2 text-xs"
        >
          <div
            v-for="(file, idx) in pendingUploadFiles"
            :key="idx"
            class="py-1.5 flex items-center justify-between gap-2"
          >
            <span class="truncate text-gray-800 font-medium" :title="file.name">
              {{ file.name }}
            </span>
            <span class="shrink-0 text-gray-400">
              {{ prettyFileSize(file.size) }}
            </span>
          </div>
        </div>
      </div>
    </CommonConfirmDialog>
    <!-- 同名模型确认弹窗 -->
    <CommonConfirmDialog
      v-model:open="showDuplicateModelConfirm"
      title="同名模型确认"
      confirm-text="更新"
      :loading="isBatchModelUploading"
      @confirm="confirmDuplicateModelUpdate"
      @cancel="cancelDuplicateModelUpload"
    >
      <p class="mb-2">
        当前上传模型与已有模型名称一致，请确认是否需要更新当前模型版本？若需新增模型请改名后上传
      </p>
      <div
        class="border border-gray-100 rounded-lg divide-y divide-gray-100 bg-gray-50/50 p-2 text-xs"
      >
        <div
          v-for="name in duplicateModelNames"
          :key="name"
          class="py-1.5 truncate text-gray-800 font-medium"
          :title="name"
        >
          {{ name }}
        </div>
      </div>
    </CommonConfirmDialog>
    <!-- 模型重试转换二次确认弹窗 -->
    <CommonConfirmDialog
      v-model:open="showRetryConfirm"
      title="重新转换模型确认"
      confirm-text="确认重试"
      cancel-text="取消"
      :loading="isRetryingModel"
      @confirm="confirmRetryModel"
    >
      <div class="flex flex-col gap-2 text-sm text-gray-700">
        <p>
          确定要重新发起模型
          <span class="font-semibold text-gray-900">
            「{{ targetRetryModel?.name }}」
          </span>
          的转换吗？
        </p>
        <p class="text-xs text-gray-500">系统将重置失败状态并重新加入队列开始转换。</p>
      </div>
    </CommonConfirmDialog>
    <ProjectCardImportFileArea
      v-if="uploadProject && selectedVersionUploadModel"
      ref="versionUploadAreaRef"
      :key="selectedVersionUploadModel.id"
      :project="uploadProject"
      :model="selectedVersionUploadModel.raw"
      :skip-dtp-model-sync="true"
      class="hidden"
      @uploading="onModelUploading"
    />
    <label for="workbench-drawing-upload" class="sr-only">上传图纸</label>
    <input
      id="workbench-drawing-upload"
      ref="drawingFileInputRef"
      type="file"
      accept=".dxf,.dwg"
      class="hidden"
      @change="onDrawingFilePicked"
    />
    <DeleteDialog
      v-if="deleteTargetModel"
      v-model:open="showDeleteModelConfirm"
      :project-id="props.projectId"
      :model="deleteTargetModel.raw"
      @deleted="onModelDeleted"
    />
    <UploadsDialog
      v-if="selectedDownloadModel"
      v-model:open="downloadsDialogOpen"
      :project-id="props.projectId"
      :model-id="selectedDownloadModel.id"
      title="选择要下载的版本"
      :use-auth-download="true"
      @downloaded="onUploadDownloaded"
    />
    <ValidationReportModal
      v-if="selectedValidationModel"
      v-model:open="validationReportDialogOpen"
      :project-id="props.projectId"
      :model-id="selectedValidationModel.id"
      :model-name="selectedValidationModel.name"
    />

    <!-- Delete Directory Confirm Modal -->
    <div
      v-if="showDeleteDirConfirm"
      class="absolute inset-0 z-50 flex items-center justify-center bg-white/40 backdrop-blur-sm"
    >
      <div
        class="bg-white/80 backdrop-blur-md rounded-[26px] shadow-2xl w-[400px] flex flex-col overflow-hidden"
      >
        <div class="p-4 border-b border-gray-100 flex justify-between items-center">
          <h3 class="text-lg font-medium text-[#333]">删除目录</h3>
          <button
            class="text-gray-400 hover:text-gray-600"
            @click="closeDeleteDirConfirm"
          >
            关闭
          </button>
        </div>
        <div class="p-6">
          <p class="text-sm text-gray-700">
            确定要删除目录
            <span class="font-medium text-[#333]">「{{ deleteDirTargetName }}」</span>
            吗？该操作不可恢复。
          </p>
        </div>
        <div
          class="p-4 border-t border-gray-100 flex justify-end space-x-3 bg-white/50"
        >
          <button
            class="px-4 py-2 text-sm text-gray-600 hover:text-gray-800 transition-colors"
            @click="closeDeleteDirConfirm"
          >
            取消
          </button>
          <button
            :disabled="deletingDir"
            :class="[
              'px-4 py-2 text-sm font-medium text-white rounded-md transition-colors',
              deletingDir
                ? 'bg-gray-300 cursor-not-allowed'
                : 'bg-red-500 hover:bg-red-600'
            ]"
            @click="deleteDirectory"
          >
            {{ deletingDir ? '删除中...' : '确认删除' }}
          </button>
        </div>
      </div>
    </div>

    <!-- Add Directory Modal -->
    <div
      v-if="showDirModal"
      class="absolute inset-0 z-50 flex items-center justify-center bg-white/40 backdrop-blur-sm"
    >
      <div
        class="bg-white/80 backdrop-blur-md rounded-[26px] shadow-2xl w-[400px] flex flex-col overflow-hidden"
      >
        <div class="p-4 border-b border-gray-100 flex justify-between items-center">
          <h3 class="text-lg font-medium text-[#333]">
            {{
              dirModalParentId && dirModalParentId !== ROOT_ID
                ? '新建子目录'
                : '新建目录'
            }}
          </h3>
          <button class="text-gray-400 hover:text-gray-600" @click="closeDirModal">
            关闭
          </button>
        </div>
        <div class="p-6">
          <label
            for="new-directory-name"
            class="block text-sm font-medium text-gray-700 mb-2"
          >
            目录名称
          </label>
          <input
            id="new-directory-name"
            v-model="newDirName"
            type="text"
            placeholder="请输入目录名称"
            class="w-full bg-white/80 backdrop-blur-md border border-gray-300 rounded-md py-2 px-3 text-sm focus:outline-none focus:border-[#00b4b6] focus:ring-1 focus:ring-[#00b4b6] text-[#333]"
            @keyup.enter="addDirectory"
          />
        </div>
        <div
          class="p-4 border-t border-gray-100 flex justify-end space-x-3 bg-white/50"
        >
          <button
            class="px-4 py-2 text-sm text-gray-600 hover:text-gray-800 transition-colors"
            @click="closeDirModal"
          >
            取消
          </button>
          <button
            :disabled="!newDirName.trim()"
            :class="[
              'px-4 py-2 text-sm font-medium text-white rounded-md transition-colors',
              newDirName.trim()
                ? 'bg-[#00b4b6] hover:bg-[#009fa1]'
                : 'bg-gray-300 cursor-not-allowed'
            ]"
            @click="addDirectory"
          >
            确认
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import {
  ArrowLeftIcon,
  EyeIcon,
  InboxIcon,
  ArrowUpTrayIcon,
  PlusIcon,
  MagnifyingGlassIcon,
  EllipsisHorizontalIcon,
  CubeIcon,
  ChatBubbleLeftIcon,
  ClockIcon,
  ArrowDownTrayIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  DocumentChartBarIcon,
  FolderIcon,
  TrashIcon
} from '@heroicons/vue/24/outline'
import { useApolloClient, useQuery } from '@vue/apollo-composable'
import type {
  ProjectCardImportFileArea_ProjectFragment,
  ProjectPageLatestItemsModelItemFragment,
  GetModelUploadsQuery
} from '~/lib/common/generated/gql/graphql'
import { GetModelUploadsDocument } from '~/lib/common/generated/gql/graphql'
import {
  latestModelsPaginationQuery,
  latestModelsQuery
} from '~/lib/projects/graphql/queries'
import { FileUploadConvertedStatus } from '~/lib/core/api/fileImport'
import type { InfiniteLoaderState } from '~~/lib/global/helpers/components'
import { getModelItemRoute } from '~/lib/projects/helpers/models'
import dayjs from 'dayjs'
import type { FileAreaUploadingPayload } from '~/lib/form/helpers/fileUpload'
import { gql } from 'graphql-tag'
import DeleteDialog from '~/components/project/page/models/card/DeleteDialog.vue'
import UploadsDialog from '~/components/project/page/models/UploadsDialog.vue'
import ValidationReportModal from '~/components/Model/ValidationReportModal.vue'
import ImportDialog from '~/components/projects/workbench/ImportDialog.vue'
import DrawingsTab from '~/components/projects/workbench/DrawingsTab.vue'
import ProjectCardImportFileArea from '~/components/project/CardImportFileArea.vue'
import WorkbenchUploadSyncProjectSubscriber from '~/components/singleton/WorkbenchUploadSyncProjectSubscriber.vue'
import { useWorkbenchDrawingsApi } from '~/components/projects/workbench/drawingsApi'
import {
  resumableUpload,
  type ResumableUploadBackend
} from '~/lib/core/api/resumableUpload'
import { useActiveUser } from '~~/lib/auth/composables/activeUser'
import { useUserPermissions } from '~~/lib/auth/composables/userPermissions'
import {
  mapClientUploadProgressToRuntimePercent,
  mapProgressPhaseToDescription,
  useWorkbenchUploadSync
} from '~~/lib/projects/composables/workbenchUploadSync'
import { ToastNotificationType, useGlobalToast } from '~~/lib/common/composables/toast'
import { ensureError, Roles } from '@speckle/shared'
import { prettyFileSize } from '@speckle/ui-components'
import { sanitizeModelName } from '~~/lib/projects/helpers/models'
import { useFileImportBaseSettings } from '~~/lib/core/composables/fileImport'
import type { ModelLibraryListItem } from '~/lib/projects/composables/modelLibrary'
import { useApiOrigin } from '~~/composables/env'
import { useAuthCookie } from '~~/lib/auth/composables/auth'
import { useFileDownload } from '~~/lib/core/composables/fileUpload'

const props = defineProps<{
  projectId: string
}>()

const router = useRouter()
const logger = useLogger()
const apollo = useApolloClient().client
const { triggerNotification } = useGlobalToast()
const apiOrigin = useApiOrigin()
const authToken = useAuthCookie()
const { downloadWithAuth } = useFileDownload()
const { activeUser, isLoggedIn } = useActiveUser()
const { ensureLoaded: ensureUserPermsLoaded, hasModelOp } = useUserPermissions()
void ensureUserPermsLoaded()

const goBack = () => {
  router.push('/projects')
}

type RawTreeItem = {
  id: string
  name: string
  parent: string | null
  relative: string[]
}

type VisibleRow = {
  id: string
  name: string
  level: number
  hasChildren: boolean
}

type ModelListItem = {
  id: string
  name: string
  seedId: string
  updatedAt: string
  versionsCount: number
  commentCount: number
  previewUrl?: string | null
  raw: ProjectPageLatestItemsModelItemFragment
}

type ActiveModelUpload = FileAreaUploadingPayload['upload'] & {
  model?: {
    id?: string | null
  } | null
}

const ROOT_ID = 'all'
const projectName = computed(() => uploadProject.value?.name || '项目工作台')

const activeDir = ref(ROOT_ID)
const activeTab = ref<'models' | 'drawings'>('models')
const viewMode = ref<'grid' | 'list'>('list')
const searchQuery = ref('')

const showImportModal = ref(false)
const showDirModal = ref(false)
const dirModalParentId = ref<string | null>(null)
const validationReportDialogOpen = ref(false)
const selectedValidationModel = ref<ModelListItem | null>(null)

const openValidationReport = (model: ModelListItem) => {
  selectedValidationModel.value = model
  validationReportDialogOpen.value = true
}
const newDirName = ref('')
const infiniteLoaderId = ref('')
const loadCacheBuster = ref(0)
const isModelUploading = ref(false)
const activeModelUpload = ref<ActiveModelUpload | null>(null)
const versionUploadAreaRef = ref<null | { triggerPicker: () => void }>(null)
const selectedVersionUploadModel = ref<ModelListItem | null>(null)
const showDeleteModelConfirm = ref(false)
const deleteTargetModel = ref<ModelListItem | null>(null)
const isImportingFromLibrary = ref(false)
const drawingsRefreshKey = ref(0)
const isDrawingUploading = ref(false)
const drawingUploadProgress = ref(0)
const drawingFileInputRef = ref<HTMLInputElement | null>(null)
const drawingsApi = useWorkbenchDrawingsApi()
const { maxSizeInBytes, accept: modelAccept } = useFileImportBaseSettings()

const batchModelFileInputRef = ref<HTMLInputElement | null>(null)
const pendingUploadFiles = ref<File[]>([])
const showBatchUploadConfirm = ref(false)
const isBatchModelUploading = ref(false)
const batchModelUploadProgress = ref(0)
const batchModelUploadStatusText = ref('')

// 从模型库导入进度
type ImportStage = 'prepare' | 'objects' | 'version' | 'source'
const importProgress = ref(0)
const importStatusText = ref('')
const importStage = ref<ImportStage>('prepare')
const importElapsedSeconds = ref(0)
const isImportCopyingObjects = computed(
  () => isImportingFromLibrary.value && importStage.value === 'objects'
)
let importTimer: ReturnType<typeof setInterval> | undefined

// 每个阶段在「单个模型」内对应的起始占比，用于把阶段映射成整体进度
const IMPORT_STAGE_START_AT: Record<ImportStage, number> = {
  prepare: 0,
  objects: 0.05,
  version: 0.85,
  source: 0.95
}
const IMPORT_STAGE_LABELS: Record<ImportStage, string> = {
  prepare: '准备导入',
  objects: '正在复制模型对象（大模型可能较慢）',
  version: '正在创建版本',
  source: '正在同步源文件与属性'
}

const setImportStage = (params: {
  index: number
  total: number
  modelName: string
  stage: ImportStage
}) => {
  const { index, total, modelName, stage } = params
  importStage.value = stage
  const perModel = IMPORT_STAGE_START_AT[stage]
  const overall = total > 0 ? (index + perModel) / total : 0
  importProgress.value = Math.min(99, Math.round(overall * 100))
  importStatusText.value = `正在导入 (${index + 1}/${total})：${modelName} · ${IMPORT_STAGE_LABELS[stage]}`
}

const startImportTimer = () => {
  importElapsedSeconds.value = 0
  if (importTimer) clearInterval(importTimer)
  importTimer = setInterval(() => {
    importElapsedSeconds.value += 1
  }, 1000)
}

const stopImportTimer = () => {
  if (importTimer) {
    clearInterval(importTimer)
    importTimer = undefined
  }
}

onBeforeUnmount(() => {
  stopImportTimer()
})

// 同名模型确认：key 为文件 name，value 为命中的已有模型
const showDuplicateModelConfirm = ref(false)
const pendingDuplicateModels = ref<Map<string, { id: string; name: string }>>(new Map())
const duplicateModelNames = computed(() => [
  ...new Set([...pendingDuplicateModels.value.values()].map((m) => m.name))
])

const {
  getLatestTask,
  isModelSyncing,
  retryTask,
  syncVisibleTasks,
  upsertServerTask,
  onModelSyncSettled,
  cleanupVisibleTaskSubscriptions,
  getModelRuntimeProgress: getTaskRuntimeProgress,
  getModelRuntimeProgressMessage,
  uploadModelFile
} = useWorkbenchUploadSync()

const downloadsDialogOpen = ref(false)
const selectedDownloadModel = ref<ModelListItem | null>(null)

const openDownloadsDialog = (model: ModelListItem) => {
  selectedDownloadModel.value = model
  downloadsDialogOpen.value = true
}

const downloadCustomAttributesExcel = async (model: ModelListItem) => {
  const response = await fetch(
    `${apiOrigin}/api/v1/projects/${props.projectId}/models/${model.id}/custom-attributes-excel`,
    {
      method: 'GET',
      credentials: 'same-origin',
      headers: authToken.value
        ? {
            Authorization: `Bearer ${authToken.value}`
          }
        : undefined
    }
  )

  if (!response.ok) {
    let message = `导出自定义属性失败 (${response.status})`
    try {
      const body = (await response.json()) as {
        message?: string
        statusMessage?: string
      }
      if (body.message) message = body.message
      else if (body.statusMessage) message = body.statusMessage
    } catch {
      // ignore non-json body
    }
    throw new Error(message)
  }

  const blob = await response.blob()
  const disposition = response.headers.get('content-disposition') || ''
  const fileNameMatch =
    disposition.match(/filename\*=UTF-8''([^;]+)/i) ||
    disposition.match(/filename="?([^"]+)"?/i)
  const fileName = fileNameMatch?.[1]
    ? decodeURIComponent(fileNameMatch[1])
    : `${(model.name || model.id).trim() || model.id}-自定义属性.xlsx`
  const objectUrl = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = objectUrl
  anchor.download = fileName
  document.body.appendChild(anchor)
  anchor.click()
  document.body.removeChild(anchor)
  URL.revokeObjectURL(objectUrl)
}

const onUploadDownloaded = async () => {
  const model = selectedDownloadModel.value
  if (!model) return

  try {
    await downloadCustomAttributesExcel(model)
  } catch (e) {
    triggerNotification({
      type: ToastNotificationType.Danger,
      title: '自定义属性导出失败',
      description: ensureError(e).message
    })
  }
}

const getModelRuntimeStatus = (model: ModelListItem) => {
  if (activeModelUpload.value?.model?.id === model.id) {
    return '上传中'
  }

  const pendingUpload = model.raw.pendingImportedVersions?.[0]
  const hasVersion = !!model.raw.lastVersion?.items?.[0]?.id
  const latestTask = getLatestModelTask(model)
  const isOrphanPendingUpload =
    !!pendingUpload &&
    !(pendingUpload as { convertedCommitId?: string | null })?.convertedCommitId &&
    !isModelSyncing({ projectId: props.projectId, modelId: model.id }) &&
    activeModelUpload.value?.model?.id !== model.id &&
    (hasVersion || !latestTask || latestTask.status === 'succeeded')

  if (
    pendingUpload &&
    !isOrphanPendingUpload &&
    [FileUploadConvertedStatus.Queued, FileUploadConvertedStatus.Converting].includes(
      pendingUpload.convertedStatus as FileUploadConvertedStatus
    )
  ) {
    return '模型处理中'
  }

  const latestVersion = model.raw.lastVersion?.items?.[0]
  const latestUpload = model.raw.lastUpload?.items?.[0]
  if (!latestVersion?.id && !pendingUpload && !latestUpload?.id) {
    return '暂无模型'
  }

  const latestUploadStatus = latestUpload?.convertedStatus
  if (latestUploadStatus === FileUploadConvertedStatus.Error) {
    return '转换失败'
  }

  if (
    isModelSyncing({
      projectId: props.projectId,
      modelId: model.id
    })
  ) {
    return '同步中'
  }

  if (latestTask && ['failed'].includes(latestTask.status)) {
    return '待同步'
  }

  if (model.raw.lastVersion?.items?.[0]?.seedId?.trim()) {
    return '已同步'
  }

  if (latestTask && ['speckle_converting', 'failed'].includes(latestTask.status)) {
    return '待同步'
  }

  return null
}

const getModelRuntimeStatusDescription = (model: ModelListItem) => {
  const pendingUpload = model.raw.pendingImportedVersions?.[0]
  const fileType =
    pendingUpload?.fileType?.toLowerCase() ||
    model.name.split('.').pop()?.toLowerCase() ||
    ''
  const isSupportedFile =
    ['rvt', 'nwd', 'nwc', 'ifc', 'dxf', 'skp'].includes(fileType) ||
    /\.(rvt|nwd|nwc|ifc|dxf|skp)$/i.test(pendingUpload?.fileName || '') ||
    /\.(rvt|nwd|nwc|ifc|dxf|skp)$/i.test(model.name || '')
  if (!isSupportedFile) return null

  const convertedStatus = pendingUpload?.convertedStatus
  const latestTask = getLatestModelTask(model)
  const isConvertingStage =
    convertedStatus === FileUploadConvertedStatus.Queued ||
    convertedStatus === FileUploadConvertedStatus.Converting ||
    latestTask?.status === 'speckle_converting'

  if (!isConvertingStage) return null

  const message = getModelRuntimeProgressMessage({
    projectId: props.projectId,
    modelId: model.id
  })
  if (message?.trim()) return message.trim()

  if (pendingUpload?.progressMessage?.trim())
    return pendingUpload.progressMessage.trim()

  const phaseDescription = mapProgressPhaseToDescription(pendingUpload?.progressPhase)
  if (phaseDescription) return phaseDescription

  return null
}

const getModelRuntimeStatusText = (model: ModelListItem) => {
  const status = getModelRuntimeStatus(model)
  if (!status) return null
  const desc = getModelRuntimeStatusDescription(model)
  return desc ? `${status}（${desc}）` : status
}

const mapIfcConversionProgressToRuntimePercent = (
  progress: number | null | undefined
) => {
  if (typeof progress !== 'number' || Number.isNaN(progress)) return null

  const normalizedProgress = Math.max(0, Math.min(100, progress))
  const runtimeStart = 20
  const runtimeEnd = 60
  if (normalizedProgress >= 100) return runtimeEnd

  return Math.min(
    runtimeEnd,
    Math.round(runtimeStart + (normalizedProgress / 100) * (runtimeEnd - runtimeStart))
  )
}

const getLocalUploadRuntimeProgress = (model: ModelListItem) => {
  if (activeModelUpload.value?.model?.id !== model.id) return null
  return mapClientUploadProgressToRuntimePercent(activeModelUpload.value.progress)
}

const getModelRuntimeProgress = (model: ModelListItem) => {
  const localUploadProgress = getLocalUploadRuntimeProgress(model)
  if (localUploadProgress !== null) return localUploadProgress

  const taskProgress = getTaskRuntimeProgress({
    projectId: props.projectId,
    modelId: model.id
  })?.percent
  if (typeof taskProgress === 'number') return taskProgress

  return mapIfcConversionProgressToRuntimePercent(
    model.raw.pendingImportedVersions?.[0]?.progressPercent
  )
}

const getModelRuntimeProgressPhase = (model: ModelListItem) =>
  getTaskRuntimeProgress({
    projectId: props.projectId,
    modelId: model.id
  })?.phase ?? null

const getLatestModelTask = (model: ModelListItem) =>
  getLatestTask({
    projectId: props.projectId,
    modelId: model.id
  })

const shouldShowRetryAction = (model: ModelListItem) => {
  if (getModelRuntimeStatus(model) === '转换失败') return true
  return getLatestModelTask(model)?.status === 'failed'
}

const shouldShowProgressBar = (status: string | null) => {
  if (!status) return false
  return ['上传中', '模型处理中', '同步中', '待同步', '转换失败'].includes(status)
}

const canDeleteModel = (model: ModelListItem) => {
  return (
    model.raw.permissions.canDelete.authorized ||
    activeUser.value?.role === Roles.Server.User ||
    activeUser.value?.role === Roles.Server.Admin
  )
}

const allowedModelExts = computed(() =>
  modelAccept.value
    .split(',')
    .map((ext) => ext.trim().toLowerCase())
    .filter(Boolean)
)

const getFileExtension = (fileName: string) => {
  const lastDot = fileName.lastIndexOf('.')
  return lastDot !== -1 ? fileName.slice(lastDot).toLowerCase() : ''
}

const triggerUploadPicker = () => {
  if (isBatchModelUploading.value) {
    triggerNotification({
      type: ToastNotificationType.Info,
      title: '正在上传中',
      description: '已有模型正在上传中，请稍候'
    })
    return
  }
  batchModelFileInputRef.value?.click()
}

const onBatchModelFilesPicked = (e: Event) => {
  const input = e.target as HTMLInputElement
  const files = Array.from(input.files || [])
  input.value = ''
  if (!files.length) return

  const validFiles: File[] = []
  const invalidFiles: string[] = []
  const oversizedFiles: string[] = []

  for (const file of files) {
    const ext = getFileExtension(file.name)
    if (!allowedModelExts.value.includes(ext)) {
      invalidFiles.push(file.name)
      continue
    }
    if (file.size > maxSizeInBytes.value) {
      oversizedFiles.push(file.name)
      continue
    }
    validFiles.push(file)
  }

  if (invalidFiles.length) {
    triggerNotification({
      type: ToastNotificationType.Danger,
      title: '存在不支持的文件格式',
      description: `以下文件格式不受支持：${invalidFiles.join('、')}`
    })
  }

  if (oversizedFiles.length) {
    triggerNotification({
      type: ToastNotificationType.Danger,
      title: '存在超出大小限制的文件',
      description: `以下文件超过 ${prettyFileSize(
        maxSizeInBytes.value
      )}：${oversizedFiles.join('、')}`
    })
  }

  if (!validFiles.length) return

  pendingUploadFiles.value = validFiles
  showBatchUploadConfirm.value = true
}

const getModelNameFromFile = (file: File) =>
  file.name.replace(/\.[^/.]+$/, '').trim() || file.name

const getGraphQLErrorCode = (err: unknown) => {
  const errors = (err as { graphQLErrors?: Array<{ extensions?: { code?: string } }> })
    ?.graphQLErrors
  return errors?.[0]?.extensions?.code
}

const normalizeModelNameForCompare = (name: string) =>
  sanitizeModelName(name).toLowerCase()

// 按名称查询项目内已有模型。后端判重是大小写不敏感的（LOWER(name) ilike），
// 而 modelByName 走的数据加载器按原始名称回填、是大小写敏感的，会漏判，
// 因此改用模糊搜索 + 大小写不敏感的精确比对，命中返回模型，否则返回 null。
const findProjectModelByName = async (name: string) => {
  const target = normalizeModelNameForCompare(name)
  if (!target) return null
  try {
    const res = await apollo.query<{
      project?: {
        models?: { items: Array<{ id: string; name: string }> }
      } | null
    }>({
      query: findProjectModelsByNameQuery,
      variables: { projectId: props.projectId, search: name },
      fetchPolicy: 'network-only'
    })
    const items = res.data?.project?.models?.items ?? []
    return (
      items.find((item) => normalizeModelNameForCompare(item.name) === target) ?? null
    )
  } catch (err) {
    logger.error(`查询同名模型 ${name} 失败:`, err)
    return null
  }
}

// 检测待上传文件中与项目已有模型同名的项，key 为文件 name
const findExistingModelsForFiles = async (files: File[]) => {
  const duplicateMap = new Map<string, { id: string; name: string }>()
  const entries = files
    .map((file) => ({
      file,
      name: sanitizeModelName(getModelNameFromFile(file))
    }))
    .filter((entry) => !!entry.name)

  const uniqueNames = [...new Set(entries.map((entry) => entry.name))]
  const foundByName = new Map<string, { id: string; name: string }>()

  await Promise.all(
    uniqueNames.map(async (name) => {
      const match = await findProjectModelByName(name)
      if (match) foundByName.set(name, match)
    })
  )

  for (const { file, name } of entries) {
    const match = foundByName.get(name)
    if (match) duplicateMap.set(file.name, match)
  }

  return duplicateMap
}

const startBatchModelUpload = async () => {
  const filesToUpload = [...pendingUploadFiles.value]
  if (!filesToUpload.length || isBatchModelUploading.value) return

  // 先检测是否存在同名模型，命中则弹窗让用户确认是否更新版本
  const duplicateMap = await findExistingModelsForFiles(filesToUpload)
  if (duplicateMap.size > 0) {
    pendingDuplicateModels.value = duplicateMap
    showBatchUploadConfirm.value = false
    showDuplicateModelConfirm.value = true
    return
  }

  showBatchUploadConfirm.value = false
  await runBatchModelUpload(filesToUpload, new Map())
}

// 点击【更新】：对所有同名模型上传新版本
const confirmDuplicateModelUpdate = async () => {
  const filesToUpload = [...pendingUploadFiles.value]
  const duplicateMap = new Map(pendingDuplicateModels.value)
  pendingDuplicateModels.value = new Map()
  showDuplicateModelConfirm.value = false
  if (!filesToUpload.length || isBatchModelUploading.value) return

  await runBatchModelUpload(filesToUpload, duplicateMap)
}

// 点击【取消】：仅跳过同名文件，其余文件照常上传
const cancelDuplicateModelUpload = async () => {
  const duplicateMap = new Map(pendingDuplicateModels.value)
  const filesToUpload = pendingUploadFiles.value.filter(
    (file) => !duplicateMap.has(file.name)
  )
  pendingDuplicateModels.value = new Map()
  showDuplicateModelConfirm.value = false
  if (!filesToUpload.length) {
    pendingUploadFiles.value = []
    return
  }
  if (isBatchModelUploading.value) return

  await runBatchModelUpload(filesToUpload, new Map())
}

// 直接关闭同名确认弹窗（如点击右上角关闭）时，按“取消”处理
watch(showDuplicateModelConfirm, (open) => {
  if (!open && pendingDuplicateModels.value.size > 0) {
    void cancelDuplicateModelUpload()
  }
})

const runBatchModelUpload = async (
  filesToUpload: File[],
  existingModelByName: Map<string, { id: string; name: string }>
) => {
  if (!filesToUpload.length || isBatchModelUploading.value) return

  isBatchModelUploading.value = true
  batchModelUploadProgress.value = 0

  const total = filesToUpload.length
  let completedCount = 0
  let successCount = 0
  const failedNames: string[] = []
  const targetFolderId = activeDir.value === ROOT_ID ? null : activeDir.value

  const fileProgressMap = new Map<string, number>()
  filesToUpload.forEach((f, idx) => fileProgressMap.set(`${f.name}-${idx}`, 0))

  const updateOverallProgress = () => {
    let sum = 0
    fileProgressMap.forEach((pct) => {
      sum += pct
    })
    batchModelUploadProgress.value = Math.min(99, Math.round(sum / total))
  }

  batchModelUploadStatusText.value = `模型批量上传中 (0/${total})`

  const CONCURRENCY = 2
  let currentIndex = 0

  const uploadSingleFile = async (file: File, fileIndex: number) => {
    const fileKey = `${file.name}-${fileIndex}`
    const modelName = getModelNameFromFile(file)

    try {
      // 1. 命中同名模型则复用，否则创建新模型
      const existingModel = existingModelByName.get(file.name)
      let modelId: string

      if (existingModel) {
        // 在已存在的 branch 上上传新版本
        modelId = existingModel.id
      } else {
        const sanitizedName = sanitizeModelName(modelName)
        try {
          const createModelRes = await apollo.mutate<{
            modelMutations?: {
              create?: {
                id: string
                name: string
              } | null
            }
          }>({
            mutation: createImportedModelMutation,
            variables: {
              input: {
                projectId: props.projectId,
                name: sanitizedName
              }
            }
          })

          const createdModelId = createModelRes.data?.modelMutations?.create?.id
          if (!createdModelId) {
            throw new Error(`创建模型 ${modelName} 失败`)
          }
          modelId = createdModelId
        } catch (err) {
          // 兜底：若因并发或检测遗漏导致同名冲突，复用已有模型继续上传新版本
          if (getGraphQLErrorCode(err) !== 'BRANCH_CREATE_ERROR') throw err

          const existing = await findProjectModelByName(sanitizedName)
          if (!existing) throw err
          modelId = existing.id
        }

        // 2. 如果当前在子目录下，关联到目录
        if (targetFolderId) {
          await apollo.mutate({
            mutation: addModelToFolderMutation,
            variables: {
              input: {
                projectId: props.projectId,
                folderId: targetFolderId,
                modelId
              }
            }
          })
        }
      }

      // 3. 上传模型文件 (REST)
      await uploadModelFile({
        projectId: props.projectId,
        modelId,
        file,
        onProgress: (percentage) => {
          fileProgressMap.set(fileKey, percentage)
          updateOverallProgress()
        }
      })

      fileProgressMap.set(fileKey, 100)
      updateOverallProgress()
      successCount++
    } catch (err) {
      logger.error(`上传模型 ${file.name} 失败:`, err)
      failedNames.push(file.name)
      fileProgressMap.set(fileKey, 100)
      updateOverallProgress()
    } finally {
      completedCount++
      batchModelUploadStatusText.value = `模型批量上传中 (${completedCount}/${total})`
    }
  }

  const workers: Promise<void>[] = []
  const workerCount = Math.min(CONCURRENCY, filesToUpload.length)
  for (let i = 0; i < workerCount; i++) {
    workers.push(
      (async () => {
        while (currentIndex < filesToUpload.length) {
          const index = currentIndex++
          await uploadSingleFile(filesToUpload[index], index)
        }
      })()
    )
  }

  try {
    await Promise.all(workers)
    batchModelUploadProgress.value = 100

    if (failedNames.length === 0) {
      triggerNotification({
        type: ToastNotificationType.Success,
        title: '批量上传完成',
        description: `成功上传 ${successCount} 个模型`
      })
    } else if (successCount > 0) {
      triggerNotification({
        type: ToastNotificationType.Warning,
        title: '批量上传部分完成',
        description: `成功 ${successCount} 个，失败 ${
          failedNames.length
        } 个（${failedNames.join('、')}）`
      })
    } else {
      triggerNotification({
        type: ToastNotificationType.Danger,
        title: '批量上传失败',
        description: `所有文件均上传失败（${failedNames.join('、')}）`
      })
    }

    loadCacheBuster.value++
    await Promise.all([loadFolders(), refreshModels()])
  } finally {
    isBatchModelUploading.value = false
    batchModelUploadProgress.value = 0
    batchModelUploadStatusText.value = ''
    pendingUploadFiles.value = []
  }
}

const triggerDrawingUpload = () => {
  if (isDrawingUploading.value) return
  drawingFileInputRef.value?.click()
}

const onDrawingFilePicked = async (e: Event) => {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return

  isDrawingUploading.value = true
  drawingUploadProgress.value = 0
  try {
    const backend: ResumableUploadBackend = {
      createMultipart: async () => {
        const { blobId, uploadId } = await drawingsApi.createMultipartUpload(
          props.projectId,
          file.name
        )
        return { fileId: blobId, uploadId }
      },
      getPartUploadUrl: ({ fileId, uploadId, partNumber }) =>
        drawingsApi
          .getPartUploadUrl(props.projectId, {
            blobId: fileId,
            uploadId,
            partNumber
          })
          .then((res) => res.url),
      listUploadedParts: ({ fileId, uploadId }) =>
        drawingsApi.listUploadedParts(props.projectId, {
          blobId: fileId,
          uploadId
        }),
      completeMultipart: ({ fileId, uploadId, parts }) =>
        drawingsApi.completeMultipartUpload(props.projectId, {
          blobId: fileId,
          uploadId,
          parts
        }),
      abortMultipart: ({ fileId, uploadId }) =>
        drawingsApi.abortMultipartUpload(props.projectId, {
          blobId: fileId,
          uploadId
        })
    }

    const uploaded = await resumableUpload(backend, {
      file,
      onProgress: (pct) => {
        drawingUploadProgress.value = Math.min(99, pct)
      },
      storageKey: `drawing-upload:${props.projectId}:${file.name}:${file.size}`
    })

    const blobId = uploaded.fileId
    const completed = uploaded.result as {
      fileSize: number | null
      fileHash: string | null
    }

    const name = file.name.replace(/\.[^/.]+$/, '')
    await drawingsApi.createDrawing(props.projectId, {
      blobId,
      fileName: file.name,
      contentType: file.type || 'application/octet-stream',
      fileSize: completed?.fileSize ?? file.size,
      folderId: activeDir.value === ROOT_ID ? null : activeDir.value,
      name: name.trim() || file.name
    })
    drawingUploadProgress.value = 100

    drawingsRefreshKey.value++
    triggerNotification({
      type: ToastNotificationType.Success,
      title: '上传成功',
      description: file.name
    })
  } catch (err) {
    triggerNotification({
      type: ToastNotificationType.Danger,
      title: '上传失败',
      description: ensureError(err).message
    })
  } finally {
    isDrawingUploading.value = false
    drawingUploadProgress.value = 0
  }
}

const triggerVersionUploadPicker = async (model: ModelListItem) => {
  selectedVersionUploadModel.value = model
  await nextTick()
  versionUploadAreaRef.value?.triggerPicker()
}

const onModelUploading = async (payload: FileAreaUploadingPayload) => {
  const wasUploading = isModelUploading.value
  isModelUploading.value = payload.isUploading
  activeModelUpload.value = payload.isUploading
    ? (payload.upload as ActiveModelUpload)
    : null
  if (wasUploading && !payload.isUploading) {
    selectedVersionUploadModel.value = null
    loadCacheBuster.value++
    await Promise.all([loadFolders(), refreshModels()])
  }
}

const workbenchUploadProjectQuery = gql`
  query WorkbenchUploadProject($projectId: String!) {
    project(id: $projectId) {
      id
      name
      permissions {
        canCreateModel {
          authorized
          code
          message
          payload
          errorMessage
        }
      }
    }
  }
`

const { result: uploadProjectResult } = useQuery(workbenchUploadProjectQuery, () => ({
  projectId: props.projectId
}))
const uploadProject = computed(
  () =>
    (uploadProjectResult.value?.project as ProjectCardImportFileArea_ProjectFragment & {
      name?: string
    }) || null
)
const canUploadModel = computed(() => isLoggedIn.value && hasModelOp('canUpload'))

const searchInputId = computed(() =>
  activeTab.value === 'models' ? 'workbench-model-search' : 'workbench-drawing-search'
)
const searchLabel = computed(() =>
  activeTab.value === 'models' ? '搜索模型' : '搜索图纸'
)
const searchPlaceholder = computed(() =>
  activeTab.value === 'models' ? '搜索模型...' : '搜索图纸...'
)

const projectFoldersByParentQuery = gql`
  query WorkbenchProjectFoldersByParent($projectId: String!, $parentId: String) {
    project(id: $projectId) {
      id
      folders(limit: 100, filter: { parentId: $parentId }) {
        items {
          id
          name
          projectId
          parentId
          models {
            id
          }
        }
      }
    }
  }
`

const createFolderMutation = gql`
  mutation WorkbenchCreateFolder($input: CreateFolderInput!) {
    folderMutations {
      create(input: $input) {
        id
      }
    }
  }
`

const deleteFolderMutation = gql`
  mutation WorkbenchDeleteFolder($input: DeleteFolderInput!) {
    folderMutations {
      delete(input: $input)
    }
  }
`

const importSourceModelQuery = gql`
  query WorkbenchImportSourceModel($projectId: String!, $modelId: String!) {
    project(id: $projectId) {
      id
      model(id: $modelId) {
        id
        name
        versions(limit: 1) {
          items {
            id
            referencedObject
          }
        }
      }
    }
  }
`

const createImportedModelMutation = gql`
  mutation WorkbenchCreateImportedModel($input: CreateModelInput!) {
    modelMutations {
      create(input: $input) {
        id
        name
      }
    }
  }
`

const createImportedVersionMutation = gql`
  mutation WorkbenchCreateImportedVersion($input: CreateVersionInput!) {
    versionMutations {
      create(input: $input) {
        id
      }
    }
  }
`

const addModelToFolderMutation = gql`
  mutation WorkbenchAddModelToFolder($input: AddModelToFolderInput!) {
    folderMutations {
      addModel(input: $input)
    }
  }
`

const findProjectModelsByNameQuery = gql`
  query WorkbenchFindProjectModelsByName($projectId: String!, $search: String!) {
    project(id: $projectId) {
      id
      models(limit: 500, filter: { search: $search }) {
        items {
          id
          name
        }
      }
    }
  }
`

const getApiHeaders = () => {
  const headers: Record<string, string> = {}
  if (authToken.value) headers.Authorization = `Bearer ${authToken.value}`
  return headers
}

/**
 * 从模型库导入：让后端按源模型 root 的 __closure 校验并复制整棵对象树
 * （root + 全部子对象）到目标项目。
 *
 * 源模型残缺时后端会直接报错，此时不会创建模型/版本，等同于取消导入。
 * 也必须在创建导入版本前调用，因为创建版本时会校验 referencedObject 已存在。
 */
const importModelObjectTree = async (params: {
  sourceProjectId: string
  sourceModelId: string
}) => {
  try {
    return await $fetch<{
      data: {
        referencedObject: string
        objectCount: number
      }
    }>(`${apiOrigin}/api/v1/projects/${props.projectId}/import-object-tree`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getApiHeaders()
      },
      body: {
        sourceProjectId: params.sourceProjectId,
        sourceModelId: params.sourceModelId
      }
    })
  } catch (err) {
    // 把后端的业务错误（如「源模型数据不完整」）透传给上层提示用户
    const data = (err as { data?: { error?: string | { message?: string } } })?.data
    const serverMessage =
      typeof data?.error === 'string' ? data.error : data?.error?.message
    throw new Error(serverMessage || '导入失败，请稍后重试')
  }
}

/**
 * 导入完成后调用后端，把模型库源模型的源文件 / 中海同步标识 / 自定义属性
 * 复制到刚导入的模型上。
 */
const attachImportedModelSource = async (params: {
  modelId: string
  versionId: string
  sourceProjectId: string
  sourceModelId: string
}) => {
  const response = await $fetch<{
    data: {
      syncTask?: Parameters<typeof upsertServerTask>[0] | null
    }
  }>(
    `${apiOrigin}/api/v1/projects/${props.projectId}/models/${params.modelId}/import-library-source`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getApiHeaders()
      },
      body: {
        sourceProjectId: params.sourceProjectId,
        sourceModelId: params.sourceModelId,
        versionId: params.versionId
      }
    }
  )

  // 后端导入时会自动发起一次中海同步任务，这里直接把任务写入本地任务表，
  // 让模型导入后立刻显示「同步中/待同步」，无需刷新页面
  if (response?.data?.syncTask) {
    upsertServerTask(response.data.syncTask)
  }

  return response
}

const targetRetryModel = ref<ModelListItem | null>(null)
const showRetryConfirm = ref(false)
const isRetryingModel = ref(false)

const onRetryModelClicked = (model: ModelListItem) => {
  targetRetryModel.value = model
  showRetryConfirm.value = true
}

const confirmRetryModel = async () => {
  const model = targetRetryModel.value
  if (!model) return
  isRetryingModel.value = true

  try {
    const latestTask = getLatestModelTask(model)
    if (latestTask) {
      await retryTask(latestTask.id)
      triggerNotification({
        type: ToastNotificationType.Success,
        title: '已提交重试',
        description: `模型 ${model.name} 已重新排队等待转换`
      })
      showRetryConfirm.value = false
      await Promise.allSettled([refetchBaseModels(), refetchExtraModels()])
      return
    }

    // 若无 latestTask，通过 REST 接口直接根据 projectId / modelId 发起模型任务重试或创建
    await $fetch(
      `${apiOrigin}/api/v1/projects/${props.projectId}/models/${model.id}/model-sync/tasks`,
      {
        method: 'POST',
        headers: {
          ...(authToken.value ? { Authorization: `Bearer ${authToken.value}` } : {})
        }
      }
    )
    triggerNotification({
      type: ToastNotificationType.Success,
      title: '已重新发起转换',
      description: `模型 ${model.name} 已重新加入队列`
    })
    showRetryConfirm.value = false
    await Promise.allSettled([refetchBaseModels(), refetchExtraModels()])
  } catch (e) {
    triggerNotification({
      type: ToastNotificationType.Danger,
      title: '重试失败',
      description: ensureError(e).message
    })
  } finally {
    isRetryingModel.value = false
  }
}

const downloadModelSource = async (model: ModelListItem) => {
  if (model.versionsCount > 1) {
    openDownloadsDialog(model)
    return
  }

  try {
    const result = (await apollo.query({
      query: GetModelUploadsDocument,
      variables: {
        projectId: props.projectId,
        modelId: model.id,
        input: {
          cursor: null,
          limit: 2
        }
      },
      fetchPolicy: 'no-cache'
    })) as { data?: GetModelUploadsQuery }

    const uploads = result.data?.project?.model.uploads.items || []
    if (uploads.length > 1) {
      openDownloadsDialog(model)
      return
    }

    const upload = uploads[0]
    if (upload?.id && upload.fileName) {
      await downloadWithAuth({
        blobId: upload.id,
        fileName: upload.fileName,
        projectId: props.projectId
      })
      await downloadCustomAttributesExcel(model)
      return
    }
  } catch (e) {
    triggerNotification({
      type: ToastNotificationType.Danger,
      title: '加载版本列表失败',
      description: ensureError(e).message
    })
    return
  }

  triggerNotification({
    type: ToastNotificationType.Info,
    title: '暂无可下载源文件',
    description: '该模型当前没有可下载的源文件。'
  })
  try {
    await downloadCustomAttributesExcel(model)
  } catch (e) {
    triggerNotification({
      type: ToastNotificationType.Danger,
      title: '自定义属性导出失败',
      description: ensureError(e).message
    })
  }
}

const folderRows = ref<RawTreeItem[]>([])
const expandedDirIds = ref<Set<string>>(new Set([ROOT_ID]))

const setActiveDir = (id: string) => {
  activeDir.value = id
}

const toggleDir = (id: string) => {
  if (!visibleRows.value.find((row) => row.id === id)?.hasChildren) return
  if (expandedDirIds.value.has(id)) {
    expandedDirIds.value.delete(id)
  } else {
    expandedDirIds.value.add(id)
  }
  expandedDirIds.value = new Set(expandedDirIds.value)
}

const openAddDirModal = (parentId: string | null) => {
  dirModalParentId.value = parentId
  newDirName.value = ''
  showDirModal.value = true
}

const closeDirModal = () => {
  showDirModal.value = false
  dirModalParentId.value = null
  newDirName.value = ''
}

const showDeleteDirConfirm = ref(false)
const deleteDirTargetId = ref<string | null>(null)
const deleteDirTargetName = ref('')
const deletingDir = ref(false)

const openDeleteDirConfirm = (id: string, name: string) => {
  deleteDirTargetId.value = id
  deleteDirTargetName.value = name
  showDeleteDirConfirm.value = true
}

const closeDeleteDirConfirm = () => {
  showDeleteDirConfirm.value = false
  deleteDirTargetId.value = null
  deleteDirTargetName.value = ''
}

const deleteDirectory = async () => {
  if (!deleteDirTargetId.value) return
  deletingDir.value = true
  try {
    await apollo.mutate({
      mutation: deleteFolderMutation,
      variables: {
        input: {
          projectId: props.projectId,
          id: deleteDirTargetId.value
        }
      }
    })
    // If the active dir was the deleted one, reset to ROOT
    if (activeDir.value === deleteDirTargetId.value) {
      activeDir.value = ROOT_ID
    }
    expandedDirIds.value.delete(deleteDirTargetId.value)
    expandedDirIds.value = new Set(expandedDirIds.value)
    await loadFolders()
    triggerNotification({
      type: ToastNotificationType.Success,
      title: '删除成功',
      description: `目录「${deleteDirTargetName.value}」已删除`
    })
    closeDeleteDirConfirm()
  } catch (err) {
    const error = ensureError(err)
    triggerNotification({
      type: ToastNotificationType.Danger,
      title: '删除失败',
      description: error.message
    })
  } finally {
    deletingDir.value = false
  }
}

const loadFolders = async () => {
  if (!props.projectId) return

  const rows: RawTreeItem[] = []
  const traverse = async (parentId: string | null) => {
    const res = await apollo.query<{
      project?: {
        folders?: {
          items: Array<{
            id: string
            name: string
            parentId?: string | null
            models?: Array<{ id: string }>
          }>
        }
      }
    }>({
      query: projectFoldersByParentQuery,
      variables: {
        projectId: props.projectId,
        parentId
      },
      fetchPolicy: 'no-cache'
    })
    const items = res.data?.project?.folders?.items || []
    rows.push(
      ...items.map((item) => ({
        id: item.id,
        name: item.name,
        parent: item.parentId || null,
        relative: (item.models || []).map((m) => m.id)
      }))
    )
    for (const item of items) {
      await traverse(item.id)
    }
  }

  await traverse(null)
  folderRows.value = rows
}

const childrenMap = computed(() => {
  const map = new Map<string, RawTreeItem[]>()
  const ensure = (key: string) => {
    if (!map.has(key)) map.set(key, [])
    return map.get(key) as RawTreeItem[]
  }

  ensure(ROOT_ID)
  folderRows.value.forEach((item) => {
    const parentKey = item.parent || ROOT_ID
    ensure(parentKey).push(item)
  })
  return map
})

const visibleRows = computed<VisibleRow[]>(() => {
  const rows: VisibleRow[] = []
  const walk = (parentId: string, level: number) => {
    const children = childrenMap.value.get(parentId) || []
    children.forEach((child) => {
      const hasChildren = (childrenMap.value.get(child.id)?.length || 0) > 0
      rows.push({
        id: child.id,
        name: child.name,
        level,
        hasChildren
      })
      if (expandedDirIds.value.has(child.id)) {
        walk(child.id, level + 1)
      }
    })
  }
  rows.push({
    id: ROOT_ID,
    name: projectName.value,
    level: 0,
    hasChildren: (childrenMap.value.get(ROOT_ID)?.length || 0) > 0
  })
  if (expandedDirIds.value.has(ROOT_ID)) {
    walk(ROOT_ID, 1)
  }
  return rows
})

const isSelected = (id: string) => activeDir.value === id
const isExpanded = (id: string) => expandedDirIds.value.has(id)

const addDirectory = async () => {
  if (!newDirName.value.trim()) return

  const parentId =
    !dirModalParentId.value || dirModalParentId.value === ROOT_ID
      ? null
      : dirModalParentId.value

  await apollo.mutate({
    mutation: createFolderMutation,
    variables: {
      input: {
        projectId: props.projectId,
        name: newDirName.value.trim(),
        parentId
      }
    }
  })

  if (parentId) {
    expandedDirIds.value.add(parentId)
    expandedDirIds.value = new Set(expandedDirIds.value)
  }

  await loadFolders()
  closeDirModal()
}

const selectedDirModelIds = computed<string[] | null>(() => {
  if (activeDir.value === ROOT_ID) return null
  return folderRows.value.find((item) => item.id === activeDir.value)?.relative || []
})

const latestModelsQueryVariables = computed(() => {
  const ids = selectedDirModelIds.value
  const trimmedSearch = searchQuery.value.trim()
  const hasFilter = !!trimmedSearch || !!ids
  return {
    projectId: props.projectId,
    filter: hasFilter
      ? {
          search: trimmedSearch || null,
          ids: ids && ids.length ? ids : null
        }
      : null
  }
})

const shouldSkipModelsQuery = computed(
  () => activeDir.value !== ROOT_ID && !selectedDirModelIds.value?.length
)

const {
  result: baseModelsResult,
  variables: baseModelsVariables,
  loading: baseModelsLoading,
  onResult: onBaseModelsResult,
  refetch: refetchBaseModels
} = useQuery(
  latestModelsQuery,
  () => latestModelsQueryVariables.value,
  () => ({ enabled: !shouldSkipModelsQuery.value })
)

const {
  result: extraModelsResult,
  fetchMore: fetchMoreModels,
  loading: extraModelsLoading,
  onResult: onExtraModelsResult,
  refetch: refetchExtraModels
} = useQuery(
  latestModelsPaginationQuery,
  () => ({
    ...latestModelsQueryVariables.value,
    cursor: null as string | null
  }),
  () => ({ enabled: !shouldSkipModelsQuery.value })
)

const displayedModelFragments = computed<ProjectPageLatestItemsModelItemFragment[]>(
  () => {
    if (shouldSkipModelsQuery.value) return []
    return extraModelsResult.value
      ? extraModelsResult.value?.project?.models?.items || []
      : baseModelsResult.value?.project?.models?.items || []
  }
)

const displayedModels = computed<ModelListItem[]>(() =>
  displayedModelFragments.value.map((model) => ({
    id: model.id,
    name: model.displayName || model.name,
    seedId: model.lastVersion?.items?.[0]?.seedId || '',
    updatedAt: model.updatedAt,
    versionsCount: model.versionCount.totalCount,
    commentCount: model.commentThreadCount.totalCount,
    previewUrl: model.previewUrl,
    raw: model
  }))
)

const visibleModelSyncTargets = computed(() =>
  displayedModels.value.length
    ? [
        {
          projectId: props.projectId,
          modelIds: displayedModels.value.map((model) => model.id)
        }
      ]
    : []
)

const visibleModelSyncTargetsSignature = computed(() =>
  visibleModelSyncTargets.value
    .map((target) => `${target.projectId}:${[...target.modelIds].sort().join(',')}`)
    .join('|')
)

watch(
  visibleModelSyncTargetsSignature,
  () => {
    void syncVisibleTasks(visibleModelSyncTargets.value)
  },
  {
    immediate: true
  }
)

onUnmounted(() => {
  cleanupVisibleTaskSubscriptions()
})

const refreshModels = async () => {
  await Promise.allSettled([refetchBaseModels(), refetchExtraModels()])
}

// 中海同步任务进入终态（成功/失败）后，自动刷新模型列表状态，无需手动刷新
onModelSyncSettled(() => {
  void refreshModels()
})

const modelsLoading = computed(() => {
  if (shouldSkipModelsQuery.value) return false
  return baseModelsLoading.value || extraModelsLoading.value
})

const moreToLoad = computed(() => {
  if (shouldSkipModelsQuery.value) return false
  if (!baseModelsResult.value?.project) return true
  const loadedCount =
    extraModelsResult.value?.project?.models?.items.length ||
    baseModelsResult.value.project.models.items.length
  return loadedCount < baseModelsResult.value.project.models.totalCount
})

const calculateLoaderId = () => {
  const id = JSON.stringify(baseModelsVariables.value?.filter || {})
  infiniteLoaderId.value = `${id}-${loadCacheBuster.value}`
}

const infiniteLoad = async (state: InfiniteLoaderState) => {
  const cursor =
    extraModelsResult.value?.project?.models?.cursor ||
    baseModelsResult.value?.project?.models?.cursor ||
    null

  if (!moreToLoad.value || !cursor) return state.complete()

  try {
    await fetchMoreModels({
      variables: {
        cursor
      }
    })
  } catch (e) {
    logger.error(e)
    state.error()
    return
  }

  state.loaded()
  if (!moreToLoad.value) state.complete()
}

const handleImport = async (models: ModelLibraryListItem[]) => {
  if (!models.length || isImportingFromLibrary.value) return

  isImportingFromLibrary.value = true
  importProgress.value = 0
  importStatusText.value = '开始导入…'
  startImportTimer()

  const total = models.length
  let index = 0
  const targetFolderId = activeDir.value === ROOT_ID ? null : activeDir.value
  let successCount = 0
  const importedModelIds: string[] = []

  try {
    for (const sourceModel of models) {
      setImportStage({
        index,
        total,
        modelName: sourceModel.title,
        stage: 'prepare'
      })

      const sourceRes = await apollo.query<{
        project?: {
          model?: {
            id: string
            name: string
            versions?: {
              items: Array<{
                id: string
                referencedObject?: string | null
              }>
            }
          } | null
        } | null
      }>({
        query: importSourceModelQuery,
        variables: {
          projectId: sourceModel.projectId,
          modelId: sourceModel.id
        },
        fetchPolicy: 'no-cache'
      })

      const sourceVersion = sourceRes.data?.project?.model?.versions?.items?.[0]
      const referencedObject = sourceVersion?.referencedObject?.trim()
      if (!referencedObject) {
        throw new Error(`模型 ${sourceModel.title} 缺少可导入的快照数据`)
      }

      // 先让后端按 root.__closure 校验并复制整棵对象树：
      // 源模型残缺（例如残缺副本）时这里会直接报错、中断导入，
      // 且因为此时还没创建模型/版本，不会留下任何残留。
      setImportStage({
        index,
        total,
        modelName: sourceModel.title,
        stage: 'objects'
      })
      const copyRes = await importModelObjectTree({
        sourceProjectId: sourceModel.projectId,
        sourceModelId: sourceModel.id
      })
      if (!copyRes.data?.objectCount) {
        throw new Error(`模型 ${sourceModel.title} 的对象复制失败`)
      }

      const createModelRes = await apollo.mutate<{
        modelMutations?: {
          create?: {
            id: string
            name: string
          } | null
        }
      }>({
        mutation: createImportedModelMutation,
        variables: {
          input: {
            projectId: props.projectId,
            name: sourceModel.title
          }
        }
      })

      const createdModelId = createModelRes.data?.modelMutations?.create?.id
      if (!createdModelId) {
        throw new Error(`模型 ${sourceModel.title} 创建失败`)
      }

      setImportStage({
        index,
        total,
        modelName: sourceModel.title,
        stage: 'version'
      })
      const createVersionRes = await apollo.mutate<{
        versionMutations?: {
          create?: {
            id: string
          } | null
        }
      }>({
        mutation: createImportedVersionMutation,
        variables: {
          input: {
            projectId: props.projectId,
            modelId: createdModelId,
            objectId: referencedObject,
            message: '从模型库导入快照'
          }
        }
      })

      const createdVersionId = createVersionRes.data?.versionMutations?.create?.id
      if (!createdVersionId) {
        throw new Error(`模型 ${sourceModel.title} 的版本创建失败`)
      }

      // 把模型库的源文件 / 中海同步标识 / 自定义属性复制到导入模型，
      // 否则导入模型没有中海同步，也无法下载源文件、导出模型数据
      setImportStage({
        index,
        total,
        modelName: sourceModel.title,
        stage: 'source'
      })
      await attachImportedModelSource({
        modelId: createdModelId,
        versionId: createdVersionId,
        sourceProjectId: sourceModel.projectId,
        sourceModelId: sourceModel.id
      })

      if (targetFolderId) {
        await apollo.mutate({
          mutation: addModelToFolderMutation,
          variables: {
            input: {
              projectId: props.projectId,
              folderId: targetFolderId,
              modelId: createdModelId
            }
          }
        })
      }

      importedModelIds.push(createdModelId)
      successCount++

      // 当前模型导入完成，推进整体进度
      index++
      importProgress.value = Math.min(99, Math.round((index / total) * 100))
    }

    showImportModal.value = false
    triggerNotification({
      type: ToastNotificationType.Success,
      title: '导入成功',
      description: `已从模型库导入 ${successCount} 个模型快照`
    })
    loadCacheBuster.value++
    await Promise.all([loadFolders(), refetchBaseModels(), refetchExtraModels()])

    // 导入后立刻拉取一次中海同步任务快照，让「同步中/待同步」状态直接
    // 显示出来，不需要手动刷新页面
    if (importedModelIds.length) {
      await syncVisibleTasks(visibleModelSyncTargets.value)
    }
  } catch (e) {
    triggerNotification({
      type: ToastNotificationType.Danger,
      title: '导入失败',
      description: ensureError(e).message
    })
  } finally {
    stopImportTimer()
    isImportingFromLibrary.value = false
    importProgress.value = 0
    importStatusText.value = ''
    importStage.value = 'prepare'
  }
}

const activeDirName = computed(() => {
  if (activeDir.value === ROOT_ID) return '全部模型'
  return folderRows.value.find((dir) => dir.id === activeDir.value)?.name || '全部模型'
})

const openModel = (model: ModelListItem) => {
  // console.log(model)
  router.push(getModelItemRoute(model.raw))
}

const handleDeleteModel = (model: ModelListItem) => {
  deleteTargetModel.value = model
  showDeleteModelConfirm.value = true
}

const onModelDeleted = async () => {
  const model = deleteTargetModel.value
  if (!model) return

  if (selectedVersionUploadModel.value?.id === model.id) {
    selectedVersionUploadModel.value = null
  }

  showDeleteModelConfirm.value = false
  deleteTargetModel.value = null
  loadCacheBuster.value++

  await Promise.all([loadFolders(), refetchBaseModels(), refetchExtraModels()])
}

watch(showDeleteModelConfirm, (open) => {
  if (!open) {
    deleteTargetModel.value = null
  }
})

const formatDate = (dateStr: string) => {
  return dayjs(dateStr).format('YYYY-MM-DD HH:mm')
}

const viewAllIn3D = () => {
  if (!displayedModels.value.length) return
  router.push(`/projects/${props.projectId}/models/all`)
}

onBaseModelsResult(calculateLoaderId)
onExtraModelsResult(calculateLoaderId)
onMounted(loadFolders)
</script>

<style scoped>
/* 强制覆盖搜索框聚焦时的边框颜色与背景色 */
input.search-input:focus,
input.search-input:focus-visible {
  border: 1px solid #00b4b6 !important;
  background-color: #ffffff !important;
  outline: none !important;
  box-shadow: none !important;
}
</style>
