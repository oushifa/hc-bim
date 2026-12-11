<template>
  <div class="h-full">
    <WorkbenchUploadSyncProjectSubscriber
      v-for="projectId in subscribedProjectIds"
      :key="projectId"
      :project-id="projectId"
      :on-version-update="scheduleRefreshModels"
    />
    <input
      id="light-model-batch-upload"
      ref="modelLibraryFileInput"
      type="file"
      class="hidden"
      aria-label="选择要上传到模型库的模型文件"
      :accept="modelAccept"
      multiple
      @change="onModelLibraryFileSelected"
    />
    <input
      ref="versionFileInput"
      type="file"
      class="hidden"
      aria-label="选择要上传的新版本文件"
      accept=".ifc,.rvt,.skp,.nwd,.nwc,.IFC,.RVT,.SKP,.NWD,.NWC"
      @change="onVersionFileSelected"
    />
    <div
      class="h-full flex flex-col bg-white/80 backdrop-blur-md rounded-[26px] shadow-sm overflow-hidden"
    >
      <!-- Header & Toolbar -->
      <div
        class="p-4 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shrink-0"
      >
        <div class="flex items-center space-x-2">
          <h2 class="text-xl font-bold text-[#333]">模型</h2>
        </div>

        <div class="flex flex-wrap items-center gap-3">
          <!-- Search -->
          <div class="relative">
            <label for="model-search" class="sr-only">搜索模型</label>
            <input
              id="model-search"
              v-model="searchQuery"
              type="text"
              placeholder="搜索模型..."
              :class="[
                'w-48 border rounded-[8px] py-1.5 pl-3 pr-8 text-sm focus:outline-none focus:ring-0 focus:border-[#00b4b6] focus:bg-white text-[#333] transition-all',
                searchQuery
                  ? 'border-[#00b4b6] bg-white'
                  : 'border-transparent bg-gray-50'
              ]"
              @input="debouncedFetch"
            />
            <MagnifyingGlassIcon
              class="absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400"
            />
          </div>

          <!-- Custom Dropdowns -->
          <div class="flex items-center gap-3">
            <div ref="memberSelectRef" class="relative w-32">
              <button
                type="button"
                :class="[
                  'w-full px-3 py-1.5 border rounded-[8px] text-sm flex items-center justify-between cursor-pointer transition-colors text-gray-600',
                  memberFilter !== 'all'
                    ? 'border-[#00b4b6] bg-white'
                    : 'border-transparent bg-gray-50'
                ]"
                @click="toggleMemberMenu"
              >
                <span class="truncate">
                  {{ memberOptions.find((o) => o.value === memberFilter)?.label }}
                </span>
                <ChevronDownIcon
                  :class="[
                    'w-4 h-4 text-gray-400 transition-transform',
                    memberOpen ? 'rotate-180' : ''
                  ]"
                />
              </button>
              <Transition name="fade-down">
                <div
                  v-if="memberOpen"
                  class="absolute top-full left-0 mt-1 w-full bg-white border border-[#00b4b6] rounded-[8px] shadow-lg z-50 overflow-hidden py-1"
                >
                  <button
                    v-for="opt in memberOptions"
                    :key="opt.value"
                    type="button"
                    class="w-full px-3 py-2 text-sm cursor-pointer transition-colors text-left"
                    :class="
                      memberFilter === opt.value
                        ? 'bg-[#00b4b6] text-white'
                        : 'text-gray-600 hover:bg-[#e6f7f8] hover:text-[#00b4b6]'
                    "
                    @click="selectMemberFilter(opt.value)"
                  >
                    {{ opt.label }}
                  </button>
                </div>
              </Transition>
            </div>

            <div ref="sourceSelectRef" class="relative w-32">
              <button
                type="button"
                :class="[
                  'w-full px-3 py-1.5 border rounded-[8px] text-sm flex items-center justify-between cursor-pointer transition-colors text-gray-600',
                  sourceFilter !== 'all'
                    ? 'border-[#00b4b6] bg-white'
                    : 'border-transparent bg-gray-50'
                ]"
                @click="toggleSourceMenu"
              >
                <span class="truncate">
                  {{ sourceOptions.find((o) => o.value === sourceFilter)?.label }}
                </span>
                <ChevronDownIcon
                  :class="[
                    'w-4 h-4 text-gray-400 transition-transform',
                    sourceOpen ? 'rotate-180' : ''
                  ]"
                />
              </button>
              <Transition name="fade-down">
                <div
                  v-if="sourceOpen"
                  class="absolute top-full left-0 mt-1 w-full bg-white border border-[#00b4b6] rounded-[8px] shadow-lg z-50 overflow-hidden py-1"
                >
                  <button
                    v-for="opt in sourceOptions"
                    :key="opt.value"
                    type="button"
                    class="w-full px-3 py-2 text-sm cursor-pointer transition-colors text-left"
                    :class="
                      sourceFilter === opt.value
                        ? 'bg-[#00b4b6] text-white'
                        : 'text-gray-600 hover:bg-[#e6f7f8] hover:text-[#00b4b6]'
                    "
                    @click="selectSourceFilter(opt.value)"
                  >
                    {{ opt.label }}
                  </button>
                </div>
              </Transition>
            </div>
          </div>

          <!-- Action Button -->
          <button
            v-if="hasModelOp('canUpload')"
            :disabled="creatingModel"
            class="bg-[#00b4b6] hover:bg-[#009fa1] text-white px-4 py-1.5 rounded-[8px] text-sm font-medium transition-colors"
            :class="creatingModel ? 'opacity-70 cursor-not-allowed' : ''"
            @click="openModelLibraryFilePicker"
          >
            {{
              creatingModel ? `上传中 ${Math.round(createModelProgress)}%` : '新建模型'
            }}
          </button>
        </div>
      </div>

      <div
        v-if="creatingModel"
        class="shrink-0 px-4 py-2 bg-white/80 backdrop-blur-md border-b border-gray-100"
      >
        <div class="flex items-center justify-between text-xs text-gray-600">
          <span>{{ batchModelUploadStatusText }}</span>
          <span>{{ createModelProgress }}%</span>
        </div>
        <div class="mt-1 h-2 w-full rounded bg-gray-200 overflow-hidden">
          <div
            class="h-full bg-[#00b4b6] transition-all"
            :style="{ width: `${createModelProgress}%` }"
          />
        </div>
      </div>

      <!-- Content Area -->
      <div class="flex-1 overflow-auto bg-[#f5f7fa] p-6">
        <div
          class="bg-white/80 backdrop-blur-md border border-gray-200 rounded-[8px] overflow-hidden"
        >
          <table class="w-full text-left border-collapse">
            <thead>
              <tr class="bg-[#f8f9fa] text-gray-500 text-sm border-b border-gray-200">
                <th class="px-4 py-3 font-medium">模型名称</th>
                <th class="px-4 py-3 font-medium">所属项目</th>
                <th class="px-4 py-3 font-medium">更新时间</th>
                <th class="px-4 py-3 font-medium">状态</th>
                <th class="px-4 py-3 font-medium text-center">评论数</th>
                <th class="px-4 py-3 font-medium text-center">版本数</th>
                <th class="px-4 py-3 font-medium text-right">操作</th>
              </tr>
            </thead>
            <tbody class="text-sm text-[#333] divide-y divide-gray-100">
              <template v-if="loading">
                <tr v-for="i in 5" :key="i" class="animate-pulse">
                  <td class="px-4 py-3">
                    <div class="h-10 w-48 bg-gray-200 rounded-lg"></div>
                  </td>
                  <td class="px-4 py-3">
                    <div class="h-4 w-24 bg-gray-200 rounded"></div>
                  </td>
                  <td class="px-4 py-3">
                    <div class="h-4 w-24 bg-gray-200 rounded"></div>
                  </td>
                  <td class="px-4 py-3">
                    <div class="h-4 w-12 bg-gray-200 rounded"></div>
                  </td>
                  <td class="px-4 py-3">
                    <div class="h-4 w-12 bg-gray-200 rounded mx-auto"></div>
                  </td>
                  <td class="px-4 py-3">
                    <div class="h-4 w-12 bg-gray-200 rounded mx-auto"></div>
                  </td>
                  <td class="px-4 py-3">
                    <div class="h-4 w-8 bg-gray-200 rounded ml-auto"></div>
                  </td>
                </tr>
              </template>
              <template v-else-if="models.length > 0">
                <tr
                  v-for="model in models"
                  :key="model.id"
                  class="hover:bg-[#fcfcfc] transition-colors relative"
                >
                  <td class="px-4 py-3">
                    <div class="flex items-center space-x-3">
                      <div
                        class="w-10 h-10 rounded-[8px] bg-gray-100 flex items-center justify-center shrink-0 overflow-hidden border border-gray-200"
                      >
                        <div v-if="model.previewUrl" class="w-full h-full">
                          <PreviewImage
                            :preview-url="model.previewUrl"
                            :eager-load="false"
                          />
                        </div>
                        <CubeIcon v-else class="h-4 w-4 text-gray-400" />
                      </div>
                      <button
                        type="button"
                        class="font-medium whitespace-pre-line text-left cursor-pointer transition-colors hover:text-[#00b4b6]"
                        @click="openModelDetail(model)"
                      >
                        <span>{{ model.title }}</span>
                        <span
                          v-if="getModelRuntimeStatus(model)"
                          class="ml-2 text-xs font-normal text-gray-400"
                        >
                          {{ getModelRuntimeStatusText(model) }}
                        </span>
                        <div
                          v-if="getModelRuntimeStatus(model)"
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
                      </button>
                    </div>
                  </td>
                  <td class="px-4 py-3 text-gray-500">
                    {{ model.streamName || '未分配项目' }}
                  </td>
                  <td class="px-4 py-3 text-gray-500">
                    {{ formatDate(model.updateTime) }}
                  </td>
                  <td class="px-4 py-3">
                    <span class="inline-flex items-center gap-1">
                      <span class="text-xs text-gray-500">
                        {{ getModelRuntimeStatusText(model) || '-' }}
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
                  </td>
                  <td class="px-4 py-3 text-center text-gray-500">
                    {{ model.comments }}
                  </td>
                  <td class="px-4 py-3 text-center text-gray-500">
                    {{ model.versions }}
                  </td>
                  <td class="px-4 py-3 text-right relative">
                    <div class="inline-flex items-center justify-end gap-1.5">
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
                        class="text-gray-400 hover:text-gray-600 p-1 action-menu-trigger"
                        @click.stop="toggleActionMenu(model, $event)"
                      >
                        <EllipsisHorizontalIcon class="h-4 w-4" />
                      </button>
                    </div>
                    <Teleport to="body">
                      <Transition name="fade-in">
                        <div
                          v-if="activeActionMenu === model.id"
                          :style="actionMenuStyle"
                          class="fixed w-40 bg-white rounded-xl shadow-xl border border-gray-100 py-1 z-[1000] overflow-hidden text-left action-menu-portal"
                        >
                          <button
                            class="menu-item"
                            @click.stop="openValidationReport(model)"
                          >
                            <DocumentChartBarIcon class="w-3.5 h-3.5" />
                            <span>查看报告</span>
                          </button>
                          <button
                            class="menu-item"
                            @click.stop="downloadModelSource(model)"
                          >
                            <ArrowDownTrayIcon class="w-3.5 h-3.5" />
                            <span>导出模型数据</span>
                          </button>
                          <button class="menu-item" @click.stop="shareModel(model)">
                            <ShareIcon class="w-3.5 h-3.5" />
                            <span>分享</span>
                          </button>
                          <button
                            v-if="hasModelOp('canEdit')"
                            class="menu-item"
                            @click.stop="openRenameDialog(model)"
                          >
                            <PencilSquareIcon class="w-3.5 h-3.5" />
                            <span>重命名</span>
                          </button>
                          <button
                            v-if="hasModelOp('canUpload')"
                            class="menu-item"
                            :disabled="uploadingModelId === model.id"
                            @click.stop="openVersionFilePicker(model)"
                          >
                            <ArrowUpTrayIcon class="w-3.5 h-3.5" />
                            <span>更新版本</span>
                          </button>
                          <button
                            v-if="hasModelOp('canEdit')"
                            class="menu-item text-danger hover:!text-danger"
                            @click.stop="openDeleteDialog(model)"
                          >
                            <TrashIcon class="w-3.5 h-3.5" />
                            <span>删除模型</span>
                          </button>
                        </div>
                      </Transition>
                    </Teleport>
                  </td>
                </tr>
              </template>
              <tr v-else>
                <td colspan="7" class="py-24 text-center">
                  <div class="flex flex-col items-center justify-center opacity-40">
                    <CubeIcon class="h-12 w-12 mb-4 text-gray-300" />
                    <p class="text-gray-400 font-medium">暂无匹配的模型数据</p>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Pagination -->
      <div
        v-if="!loading"
        class="h-14 border-t border-gray-100 flex items-center justify-end px-6 shrink-0 bg-white/80 backdrop-blur-md"
      >
        <div class="flex items-center space-x-4 text-sm text-gray-500">
          <span>
            共 {{ totalRecords }} 条记录 / 第 {{ startRecord }} - {{ endRecord }} 条
          </span>
          <div class="flex items-center space-x-1">
            <button
              class="p-1 border border-gray-200 rounded-[8px] text-gray-400 hover:text-[#00b4b6] hover:border-[#00b4b6] disabled:opacity-50 disabled:cursor-not-allowed"
              :disabled="currentPage <= 1"
              @click="changePage(currentPage - 1)"
            >
              <ChevronLeftIcon class="w-4 h-4" />
            </button>
            <template v-for="page in visiblePages" :key="page">
              <button
                v-if="page === '...'"
                class="w-8 h-8 flex items-center justify-center border-0 text-gray-400"
                disabled
              >
                <EllipsisHorizontalIcon class="w-4 h-4" />
              </button>
              <button
                v-else
                class="w-8 h-8 flex items-center justify-center border rounded hover:border-[#00b4b6] hover:text-[#00b4b6] transition-colors"
                :class="
                  page === currentPage
                    ? 'border-[#00b4b6] text-[#00b4b6] bg-[#e6f7f8]'
                    : 'border-gray-200 text-gray-600'
                "
                @click="changePage(page as number)"
              >
                {{ page }}
              </button>
            </template>
            <button
              class="p-1 border border-gray-200 rounded text-gray-600 hover:text-[#00b4b6] hover:border-[#00b4b6] disabled:opacity-50 disabled:cursor-not-allowed"
              :disabled="currentPage >= totalPages"
              @click="changePage(currentPage + 1)"
            >
              <ChevronRightIcon class="w-4 h-4" />
            </button>
          </div>
          <div ref="pageSizeSelectRef" class="relative" @click.stop>
            <button
              type="button"
              class="px-3 py-1 border border-[#00b4b6] rounded-[8px] text-sm text-gray-600 bg-white cursor-pointer transition-colors hover:bg-[#00b4b6]/5 flex items-center justify-between min-w-[88px]"
              @click="pageSizeDropdownOpen = !pageSizeDropdownOpen"
            >
              <span class="truncate">{{ currentPageSize }}/页</span>
              <ChevronDownIcon
                class="w-4 h-4 text-[#00b4b6] transition-transform shrink-0 ml-2"
                :class="pageSizeDropdownOpen ? 'rotate-180' : ''"
              />
            </button>
            <Transition name="fade-down">
              <div
                v-if="pageSizeDropdownOpen"
                class="absolute right-0 bottom-full mb-1 w-full bg-white border border-[#00b4b6] rounded-[8px] shadow-lg z-50 overflow-hidden py-1 min-w-[88px]"
              >
                <button
                  v-for="size in pageSizeOptions"
                  :key="size"
                  type="button"
                  class="w-full px-3 py-2 text-sm cursor-pointer transition-colors text-left whitespace-nowrap"
                  :class="
                    currentPageSize === size
                      ? 'bg-[#00b4b6] text-white'
                      : 'text-gray-600 hover:bg-[#e6f7f8] hover:text-[#00b4b6]'
                  "
                  @click="selectPageSize(size)"
                >
                  {{ size }}/页
                </button>
              </div>
            </Transition>
          </div>
        </div>
      </div>

      <!-- Error State -->
      <div
        v-if="error"
        class="fixed bottom-8 left-1/2 -translate-x-1/2 bg-red-500 text-white px-6 py-3 rounded-xl shadow-xl flex items-center space-x-3 z-[200]"
      >
        <ExclamationCircleIcon class="w-5 h-5" />
        <span class="font-medium">{{ error }}</span>
        <button
          class="bg-white/20 hover:bg-white/30 px-3 py-1 rounded-lg text-xs font-medium transition-colors"
          @click="retryFetch"
        >
          重试
        </button>
      </div>
    </div>
    <UploadsDialog
      v-if="selectedUploadModel"
      v-model:open="uploadsDialogOpen"
      :project-id="selectedUploadModel.projectId"
      :model-id="selectedUploadModel.id"
      title="选择要下载的版本"
      :use-auth-download="true"
    />
    <ValidationReportModal
      v-if="selectedValidationModel"
      v-model:open="validationReportDialogOpen"
      :project-id="selectedValidationModel.projectId"
      :model-id="selectedValidationModel.id"
      :model-name="selectedValidationModel.title"
    />
    <CommonConfirmDialog
      v-model:open="showBatchUploadConfirm"
      title="批量上传模型到模型库"
      confirm-text="确认上传"
      cancel-text="取消"
      :loading="creatingModel"
      :confirm-disabled="creatingModel || !pendingUploadFiles.length"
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
          个模型文件，确认上传并自动创建对应模型吗？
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
      :loading="creatingModel"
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
            「{{ targetRetryModel?.title }}」
          </span>
          的转换吗？
        </p>
        <p class="text-xs text-gray-500">系统将重置失败状态并重新加入队列开始转换。</p>
      </div>
    </CommonConfirmDialog>
    <LayoutDialog
      v-model:open="createModelDialogOpen"
      max-width="sm"
      hide-closer
      :buttons="createModelDialogButtons"
    >
      <template #header>新建模型</template>
      <div class="flex flex-col space-y-4">
        <div
          v-if="selectedCreateModelFile"
          class="rounded-[8px] bg-gray-50 px-3 py-2 text-sm text-gray-500"
        >
          已选择文件：{{ selectedCreateModelFile.name }}
        </div>
        <FormTextInput
          v-model="createModelName"
          color="foundation"
          name="light-model-name"
          label="模型名称"
          show-label
          placeholder="请输入模型名称"
          :custom-icon="CubeIcon"
          :disabled="creatingModel"
          autocomplete="off"
        />
        <FormTextArea
          v-model="createModelDescription"
          color="foundation"
          name="light-model-description"
          show-label
          show-optional
          label="模型描述"
          placeholder="请输入模型描述"
          size="lg"
          :disabled="creatingModel"
        />
        <p v-if="createModelNameError" class="text-sm text-danger">
          {{ createModelNameError }}
        </p>
      </div>
    </LayoutDialog>
    <LayoutDialog
      v-model:open="renameDialogOpen"
      max-width="sm"
      hide-closer
      :buttons="renameDialogButtons"
    >
      <template #header>重命名模型</template>
      <div class="flex flex-col space-y-4">
        <FormTextInput
          v-model="renameModelName"
          color="foundation"
          name="light-model-rename"
          label="模型名称"
          show-label
          placeholder="请输入模型名称"
          :custom-icon="CubeIcon"
          :disabled="renamingModel"
          autocomplete="off"
        />
        <p v-if="renameModelNameError" class="text-sm text-danger">
          {{ renameModelNameError }}
        </p>
      </div>
    </LayoutDialog>
    <LayoutDialog
      v-model:open="deleteDialogOpen"
      max-width="sm"
      hide-closer
      :buttons="deleteDialogButtons"
    >
      <template #header>删除模型</template>
      <div class="flex flex-col text-foreground">
        <p class="mb-2">
          您确定要删除模型
          <span class="inline font-medium">{{ deleteTargetModel?.title }}</span>
          吗？
        </p>
        <p>此操作不可逆，所有此模型中的版本都将被删除。</p>
      </div>
    </LayoutDialog>
    <Teleport to="body">
      <div
        v-if="shareDialogOpen"
        class="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-white/40 backdrop-blur-sm"
        role="button"
        tabindex="0"
        @click="shareDialogOpen = false"
        @keydown.enter="shareDialogOpen = false"
        @keydown.space.prevent="shareDialogOpen = false"
      >
        <div
          class="bg-white/80 backdrop-blur-md rounded-[26px] shadow-xl w-full max-w-md overflow-hidden border border-white/40"
          @click.stop
        >
          <div
            class="px-8 py-6 border-b border-gray-100 flex justify-between items-center bg-white/50"
          >
            <h3 class="text-xl font-bold text-gray-800">分享模型</h3>
            <button
              class="p-2 hover:bg-gray-100 rounded-full transition-colors"
              @click="shareDialogOpen = false"
            >
              <XMarkIcon class="w-5 h-5 text-gray-400" />
            </button>
          </div>
          <div class="p-8 space-y-6">
            <!-- 有效期限设置 -->
            <div class="space-y-3">
              <div class="text-sm font-medium text-gray-600 flex items-center">
                <CalendarIcon class="w-4 h-4 mr-2 text-[#00b4b6]" />
                设置有效期限
              </div>
              <div class="grid grid-cols-3 gap-3">
                <button
                  v-for="opt in expiryOptions"
                  :key="opt.value"
                  :class="[
                    'py-2 px-4 rounded-xl text-sm font-medium transition-all',
                    selectedShareExpiry === opt.value
                      ? 'bg-[#00b4b6] text-white shadow-md'
                      : 'bg-gray-50 text-gray-500 hover:bg-gray-100'
                  ]"
                  @click="selectedShareExpiry = opt.value"
                >
                  {{ opt.label }}
                </button>
              </div>
            </div>

            <!-- 分享链接 -->
            <div class="space-y-3">
              <div class="text-sm font-medium text-gray-600 flex items-center">
                <LinkIcon class="w-4 h-4 mr-2 text-[#00b4b6]" />
                分享链接
              </div>
              <div class="flex space-x-2">
                <input
                  type="text"
                  readonly
                  :value="shareUrl"
                  aria-label="分享链接"
                  class="flex-1 px-4 py-3 bg-gray-50 border border-transparent rounded-xl text-sm text-gray-500 focus:outline-none"
                />
                <button
                  class="px-6 py-3 bg-[#00b4b6] text-white rounded-xl font-medium hover:bg-[#009fa1] transition-colors shadow-md"
                  @click="copyShareLink"
                >
                  复制
                </button>
              </div>
            </div>

            <!-- 完成按钮 -->
            <div class="pt-4">
              <button
                class="w-full py-3 bg-gray-100 text-gray-600 rounded-xl font-medium hover:bg-gray-200 transition-colors"
                @click="shareDialogOpen = false"
              >
                完成
              </button>
            </div>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { useApolloClient } from '@vue/apollo-composable'
import type { LayoutDialogButton } from '@speckle/ui-components'
import {
  MagnifyingGlassIcon,
  CubeIcon,
  ChevronDownIcon,
  EllipsisHorizontalIcon,
  ArrowDownTrayIcon,
  ArrowUpTrayIcon,
  ShareIcon,
  PencilSquareIcon,
  TrashIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  DocumentChartBarIcon,
  ExclamationCircleIcon,
  XMarkIcon,
  CalendarIcon,
  LinkIcon
} from '@heroicons/vue/24/outline'
import UploadsDialog from '~~/components/project/page/models/UploadsDialog.vue'
import ValidationReportModal from '~~/components/Model/ValidationReportModal.vue'
import {
  GetModelUploadsDocument,
  type GetModelUploadsQuery
} from '~~/lib/common/generated/gql/graphql'
import { useAuthCookie } from '~~/lib/auth/composables/auth'
import { useUserPermissions } from '~~/lib/auth/composables/userPermissions'
import { useApiOrigin } from '~~/composables/env'
import { useFileDownload } from '~~/lib/core/composables/fileUpload'
import { ensureError } from '@speckle/shared'
import { useModelLibraryApi } from '~~/lib/projects/composables/modelLibrary'
import type { ModelLibraryEnsureModelResponse } from '~~/lib/projects/composables/modelLibrary'
import WorkbenchUploadSyncProjectSubscriber from '~~/components/singleton/WorkbenchUploadSyncProjectSubscriber.vue'
import {
  useDeleteModel,
  useUpdateModel
} from '~~/lib/projects/composables/modelManagement'
import {
  mapClientUploadProgressToRuntimePercent,
  mapProgressPhaseToDescription,
  useWorkbenchUploadSync
} from '~~/lib/projects/composables/workbenchUploadSync'
import { sanitizeModelName } from '~~/lib/projects/helpers/models'
import { prettyFileSize } from '@speckle/ui-components'
import { useFileImportBaseSettings } from '~~/lib/core/composables/fileImport'
import { FileUploadConvertedStatus } from '~~/lib/core/api/fileImport'
import dayjs from 'dayjs'
import relativeTime from 'dayjs/plugin/relativeTime'
import 'dayjs/locale/zh-cn'

dayjs.extend(relativeTime)
dayjs.locale('zh-cn')

const { ensureLoaded: ensureUserPermsLoaded, hasModelOp } = useUserPermissions()
void ensureUserPermsLoaded()

interface Model {
  id: string
  title: string
  projectId: string
  seedId?: string | null
  streamName?: string
  previewUrl?: string | null
  sourceFileId?: string | null
  sourceFileName?: string | null
  updateTime: string
  comments: number
  versions: number
  status?: string
  hasModel: boolean
  latestUpload?: {
    id: string
    fileName: string
    uploadComplete: boolean
    convertedStatus: number | null
    convertedMessage?: string | null
    progressPercent?: number | null
    progressPhase?: string | null
    progressMessage?: string | null
  } | null
}

const searchQuery = ref('')
const memberFilter = ref('all')
const sourceFilter = ref('all')
const memberOpen = ref(false)
const sourceOpen = ref(false)
const activeActionMenu = ref<string | null>(null)
const validationReportDialogOpen = ref(false)
const selectedValidationModel = ref<Model | null>(null)

const openValidationReport = (model: Model) => {
  activeActionMenu.value = null
  selectedValidationModel.value = model
  validationReportDialogOpen.value = true
}
const models = ref<Model[]>([])
const loading = ref(false)
const error = ref<string | null>(null)
const uploadsDialogOpen = ref(false)
const selectedUploadModel = ref<Model | null>(null)
const versionFileInput = ref<HTMLInputElement | null>(null)
const pendingVersionUploadModel = ref<Model | null>(null)
const uploadingModelId = ref<string | null>(null)
const uploadingModelProgress = ref<number | null>(null)
const renameDialogOpen = ref(false)
const renameTargetModel = ref<Model | null>(null)
const renameModelName = ref('')
const renamingModel = ref(false)
const deleteDialogOpen = ref(false)
const deleteTargetModel = ref<Model | null>(null)
const deletingModel = ref(false)
const shareDialogOpen = ref(false)
const sharingModel = ref<Model | null>(null)
const selectedShareExpiry = ref('7')

const memberSelectRef = ref<HTMLElement | null>(null)
const sourceSelectRef = ref<HTMLElement | null>(null)
const pageSizeSelectRef = ref<HTMLElement | null>(null)
const actionMenuStyle = ref<Record<string, string>>({})

// 分页状态
const currentPage = ref(1)
const currentPageSize = ref(20)
const totalRecords = ref(0)
const pageSizeDropdownOpen = ref(false)
const pageSizeOptions = [20, 50, 100]

const totalPages = computed(() =>
  Math.max(1, Math.ceil(totalRecords.value / currentPageSize.value))
)
const startRecord = computed(() =>
  totalRecords.value === 0 ? 0 : (currentPage.value - 1) * currentPageSize.value + 1
)
const endRecord = computed(() =>
  Math.min(currentPage.value * currentPageSize.value, totalRecords.value)
)
const visiblePages = computed<(number | string)[]>(() => {
  const pages: (number | string)[] = []
  const total = totalPages.value
  const current = currentPage.value
  if (total <= 7) {
    for (let i = 1; i <= total; i++) pages.push(i)
  } else if (current <= 4) {
    for (let i = 1; i <= 5; i++) pages.push(i)
    pages.push('...')
    pages.push(total)
  } else if (current >= total - 3) {
    pages.push(1)
    pages.push('...')
    for (let i = total - 4; i <= total; i++) pages.push(i)
  } else {
    pages.push(1)
    pages.push('...')
    for (let i = current - 1; i <= current + 1; i++) pages.push(i)
    pages.push('...')
    pages.push(total)
  }
  return pages
})
const router = useRouter()
const apollo = useApolloClient().client
const { downloadWithAuth } = useFileDownload()
const apiOrigin = useApiOrigin()
const authToken = useAuthCookie()
const { triggerNotification } = useGlobalToast()
const { ensureModel } = useModelLibraryApi()
const updateModel = useUpdateModel()
const deleteModel = useDeleteModel()
const {
  uploadModelFile,
  getLatestTask,
  isModelSyncing,
  retryTask,
  syncVisibleTasks,
  onModelSyncSettled,
  cleanupVisibleTaskSubscriptions,
  getModelRuntimeProgress: getTaskRuntimeProgress,
  getModelRuntimeProgressMessage,
  stopModelSyncTask
} = useWorkbenchUploadSync()
const logger = useLogger()
const modelLibraryFileInput = ref<HTMLInputElement | null>(null)
const creatingModel = ref(false)
const createModelProgress = ref(0)
const createModelDialogOpen = ref(false)
const selectedCreateModelFile = ref<File | null>(null)
const createModelName = ref('')
const createModelDescription = ref('')

const { maxSizeInBytes, accept: modelAccept } = useFileImportBaseSettings()
const pendingUploadFiles = ref<File[]>([])
const showBatchUploadConfirm = ref(false)
const batchModelUploadStatusText = ref('')

// 同名模型确认：key 为文件 name，value 为命中的已有模型
const showDuplicateModelConfirm = ref(false)
const pendingDuplicateModels = ref<Map<string, { id: string; name: string }>>(
  new Map()
)
// 新建模型命中同名时，暂存待上传信息，等待用户确认是否更新版本
const pendingCreateModelUpload = ref<{
  ensured: ModelLibraryEnsureModelResponse
  file: File
} | null>(null)
const duplicateModelNames = computed(() => [
  ...new Set([...pendingDuplicateModels.value.values()].map((m) => m.name))
])

const expiryOptions = [
  { label: '7天', value: '7' },
  { label: '30天', value: '30' },
  { label: '永久', value: '0' }
]

const memberOptions = [
  { value: 'all', label: '所有成员' },
  { value: 'mine', label: '我的模型' }
]
const sourceOptions = [
  { value: 'all', label: '所有来源' },
  { value: 'local', label: '本地上传' },
  { value: 'plugin', label: '插件同步' }
]

const getModelNameFromFile = (fileName: string) => {
  return fileName.replace(/\.[^.]+$/, '').trim() || fileName.trim()
}

const shouldSubscribeProjectUpdates = (model: Model) => {
  // 中海同步阶段（DTP 上传/转换）可能晚于 Speckle 转换完成，
  // 此时仍需持续轮询任务状态，否则“同步中”会一直停留在页面上。
  if (
    isModelSyncing({
      projectId: model.projectId,
      modelId: model.id
    })
  ) {
    return true
  }

  if (model.latestUpload?.id && !model.latestUpload.uploadComplete) {
    return true
  }

  const convertedStatus = model.latestUpload?.convertedStatus as
    | FileUploadConvertedStatus
    | undefined

  return (
    convertedStatus === FileUploadConvertedStatus.Queued ||
    convertedStatus === FileUploadConvertedStatus.Converting
  )
}

const subscribedProjectIds = computed(() => {
  const ids = models.value
    .filter((model) => shouldSubscribeProjectUpdates(model))
    .map((model) => model.projectId)
    .filter((v): v is string => !!v)
  return Array.from(new Set(ids))
})

let refreshTimeout: ReturnType<typeof setTimeout> | null = null
const scheduleRefreshModels = () => {
  if (refreshTimeout) clearTimeout(refreshTimeout)
  refreshTimeout = setTimeout(() => {
    void fetchModels({ silent: true })
  }, 200)
}

// 中海同步任务进入终态（成功/失败）后，自动刷新模型列表状态，无需手动刷新
onModelSyncSettled(() => {
  scheduleRefreshModels()
})

const createModelNameError = computed(() => {
  const sanitized = sanitizeModelName(createModelName.value || '')
  if (!sanitized.length) return '请输入模型名称'
  return ''
})

const renameModelNameError = computed(() => {
  const sanitized = sanitizeModelName(renameModelName.value || '')
  if (!sanitized.length) return '请输入模型名称'
  return ''
})

const resetModelLibraryUploadState = () => {
  creatingModel.value = false
  createModelProgress.value = 0
  if (modelLibraryFileInput.value) {
    modelLibraryFileInput.value.value = ''
  }
}

const resetCreateModelDialogState = () => {
  createModelDialogOpen.value = false
  selectedCreateModelFile.value = null
  createModelName.value = ''
  createModelDescription.value = ''
}

const resetRenameDialogState = () => {
  renameDialogOpen.value = false
  renameTargetModel.value = null
  renameModelName.value = ''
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

const openModelLibraryFilePicker = () => {
  if (creatingModel.value) {
    triggerNotification({
      type: ToastNotificationType.Info,
      title: '正在上传中',
      description: '已有模型正在上传中，请稍候'
    })
    return
  }
  modelLibraryFileInput.value?.click()
}

const onModelLibraryFileSelected = (event: Event) => {
  const input = event.target as HTMLInputElement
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

// 检测待上传文件中与模型库已有模型同名的项，key 为文件 name
const detectDuplicateLightModels = async (files: File[]) => {
  const duplicateMap = new Map<string, { id: string; name: string }>()
  const entries = files
    .map((file) => ({
      file,
      name: sanitizeModelName(getModelNameFromFile(file.name))
    }))
    .filter((entry) => !!entry.name)

  const uniqueNames = [...new Set(entries.map((entry) => entry.name))]
  const foundByName = new Map<string, { id: string; name: string }>()

  await Promise.all(
    uniqueNames.map(async (name) => {
      try {
        const ensured = await ensureModel({ name })
        if (ensured.existed) foundByName.set(name, ensured.model)
      } catch (err) {
        logger.error(`检测同名模型 ${name} 失败:`, err)
      }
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
  if (!filesToUpload.length || creatingModel.value) return

  // 先检测是否存在同名模型，命中则弹窗让用户确认是否更新版本
  const duplicateMap = await detectDuplicateLightModels(filesToUpload)
  if (duplicateMap.size > 0) {
    pendingDuplicateModels.value = duplicateMap
    showBatchUploadConfirm.value = false
    showDuplicateModelConfirm.value = true
    return
  }

  showBatchUploadConfirm.value = false
  await runBatchModelUpload(filesToUpload)
}

// 点击【更新】：对所有同名模型上传新版本
const confirmDuplicateModelUpdate = async () => {
  pendingDuplicateModels.value = new Map()
  showDuplicateModelConfirm.value = false

  // 新建模型（单文件）场景
  if (pendingCreateModelUpload.value) {
    const { ensured, file } = pendingCreateModelUpload.value
    pendingCreateModelUpload.value = null
    creatingModel.value = true
    createModelProgress.value = 0
    try {
      await performCreateModelUpload(ensured, file)
    } catch (e) {
      triggerNotification({
        type: ToastNotificationType.Danger,
        title: '新建模型失败',
        description: ensureError(e).message
      })
    } finally {
      resetModelLibraryUploadState()
    }
    return
  }

  // 批量上传场景
  const filesToUpload = [...pendingUploadFiles.value]
  if (!filesToUpload.length || creatingModel.value) return
  await runBatchModelUpload(filesToUpload)
}

// 点击【取消】：新建模型场景放弃上传；批量场景仅跳过同名文件
const cancelDuplicateModelUpload = async () => {
  const duplicateMap = new Map(pendingDuplicateModels.value)
  pendingDuplicateModels.value = new Map()
  showDuplicateModelConfirm.value = false

  if (pendingCreateModelUpload.value) {
    pendingCreateModelUpload.value = null
    resetCreateModelDialogState()
    resetModelLibraryUploadState()
    return
  }

  const filesToUpload = pendingUploadFiles.value.filter(
    (file) => !duplicateMap.has(file.name)
  )
  if (!filesToUpload.length) {
    pendingUploadFiles.value = []
    return
  }
  if (creatingModel.value) return
  await runBatchModelUpload(filesToUpload)
}

// 直接关闭同名确认弹窗（如点击右上角关闭）时，按“取消”处理
watch(showDuplicateModelConfirm, (open) => {
  if (!open && pendingDuplicateModels.value.size > 0) {
    void cancelDuplicateModelUpload()
  }
})

const runBatchModelUpload = async (filesToUpload: File[]) => {
  if (!filesToUpload.length || creatingModel.value) return

  creatingModel.value = true
  createModelProgress.value = 0

  const total = filesToUpload.length
  let completedCount = 0
  let successCount = 0
  const failedNames: string[] = []

  const fileProgressMap = new Map<string, number>()
  filesToUpload.forEach((f, idx) => fileProgressMap.set(`${f.name}-${idx}`, 0))

  const updateOverallProgress = () => {
    let sum = 0
    fileProgressMap.forEach((pct) => {
      sum += pct
    })
    createModelProgress.value = Math.min(99, Math.round(sum / total))
  }

  batchModelUploadStatusText.value = `模型批量上传中 (0/${total})`

  const CONCURRENCY = 2
  let currentIndex = 0

  const uploadSingleFile = async (file: File, fileIndex: number) => {
    const fileKey = `${file.name}-${fileIndex}`
    const modelName = getModelNameFromFile(file.name)

    try {
      // 1. 创建轻量模型 (REST)
      const ensured = await ensureModel({
        name: sanitizeModelName(modelName)
      })

      // 2. 上传模型文件 (REST)
      await uploadModelFile({
        projectId: ensured.projectId,
        modelId: ensured.model.id,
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
    createModelProgress.value = 100

    if (failedNames.length === 0) {
      triggerNotification({
        type: ToastNotificationType.Success,
        title: '批量上传完成',
        description: `成功上传 ${successCount} 个模型到模型库`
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

    await fetchModels()
  } finally {
    creatingModel.value = false
    createModelProgress.value = 0
    batchModelUploadStatusText.value = ''
    pendingUploadFiles.value = []
  }
}

const openVersionFilePicker = (model: Model) => {
  if (uploadingModelId.value) return
  pendingVersionUploadModel.value = model
  closeActionMenu()
  versionFileInput.value?.click()
}

const performCreateModelUpload = async (
  ensured: ModelLibraryEnsureModelResponse,
  file: File
) => {
  await uploadModelFile({
    projectId: ensured.projectId,
    modelId: ensured.model.id,
    file,
    onProgress: (percentage) => {
      createModelProgress.value = percentage
    }
  })

  triggerNotification({
    type: ToastNotificationType.Success,
    title: '模型已提交到模型库',
    description: `模型 ${ensured.model.name} 已开始上传和处理`
  })

  resetCreateModelDialogState()
  await fetchModels()
}

const submitCreateModel = async () => {
  const file = selectedCreateModelFile.value
  const modelName = sanitizeModelName(createModelName.value || '')
  if (!file) {
    triggerNotification({
      type: ToastNotificationType.Danger,
      title: '新建模型失败',
      description: '请先选择要上传的模型文件'
    })
    return
  }

  if (!modelName.length) return

  creatingModel.value = true
  createModelProgress.value = 0

  try {
    const ensured = await ensureModel({
      name: modelName,
      description: createModelDescription.value.trim() || undefined
    })

    // 命中同名模型：弹窗让用户确认是否更新版本
    if (ensured.existed) {
      pendingCreateModelUpload.value = { ensured, file }
      pendingDuplicateModels.value = new Map([[file.name, ensured.model]])
      createModelDialogOpen.value = false
      showDuplicateModelConfirm.value = true
      return
    }

    await performCreateModelUpload(ensured, file)
  } catch (e) {
    triggerNotification({
      type: ToastNotificationType.Danger,
      title: '新建模型失败',
      description: ensureError(e).message
    })
  } finally {
    resetModelLibraryUploadState()
  }
}

const uploadNewVersion = async (model: Model, file: File) => {
  uploadingModelId.value = model.id
  uploadingModelProgress.value = 0

  try {
    await uploadModelFile({
      projectId: model.projectId,
      modelId: model.id,
      file,
      onProgress: (percentage) => {
        uploadingModelProgress.value = percentage
      }
    })

    triggerNotification({
      type: ToastNotificationType.Success,
      title: '新版本已提交',
      description: `模型 ${model.title} 已开始处理并等待同步中海`
    })

    scheduleRefreshModels()
  } catch (e) {
    triggerNotification({
      type: ToastNotificationType.Danger,
      title: '更新版本失败',
      description: ensureError(e).message
    })
  } finally {
    uploadingModelId.value = null
    uploadingModelProgress.value = null
    pendingVersionUploadModel.value = null
    if (versionFileInput.value) {
      versionFileInput.value.value = ''
    }
  }
}

const onVersionFileSelected = (event: Event) => {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  const model = pendingVersionUploadModel.value
  if (!file || !model) return

  void uploadNewVersion(model, file)
}

const getModelRuntimeStatus = (model: Model) => {
  if (uploadingModelId.value === model.id) {
    return '上传中'
  }

  if (model.latestUpload?.id && !model.latestUpload.uploadComplete) {
    return '上传中'
  }

  const convertedStatus = model.latestUpload?.convertedStatus
  const latestTask = getLatestModelTask(model)
  const isOrphanPendingUpload =
    !!model.latestUpload &&
    !(model.latestUpload as { convertedCommitId?: string | null })?.convertedCommitId &&
    !isModelSyncing({ projectId: model.projectId, modelId: model.id }) &&
    uploadingModelId.value !== model.id &&
    (model.hasModel || !latestTask || latestTask.status === 'succeeded')

  if (
    !isOrphanPendingUpload &&
    (convertedStatus === FileUploadConvertedStatus.Queued ||
      convertedStatus === FileUploadConvertedStatus.Converting)
  ) {
    return '模型处理中'
  }

  if (!model.hasModel && !model.latestUpload?.id) {
    return '暂无模型'
  }

  if (convertedStatus === FileUploadConvertedStatus.Error) {
    return '转换失败'
  }

  if (isModelSyncing({ projectId: model.projectId, modelId: model.id })) {
    return '同步中'
  }

  if (latestTask && ['failed'].includes(latestTask.status)) {
    return '待同步'
  }

  if (model.seedId?.trim()) {
    return '已同步'
  }

  if (latestTask && ['speckle_converting', 'failed'].includes(latestTask.status)) {
    return '待同步'
  }

  return null
}

const getModelRuntimeStatusDescription = (model: Model) => {
  const latestUploadWithExt = model.latestUpload as
    | { fileType?: string; fileName?: string }
    | undefined
  const fileType =
    latestUploadWithExt?.fileType?.toLowerCase() ||
    model.title.split('.').pop()?.toLowerCase() ||
    ''
  const isSupportedFile =
    ['rvt', 'nwd', 'nwc', 'ifc', 'dxf', 'skp'].includes(fileType) ||
    /\.(rvt|nwd|nwc|ifc|dxf|skp)$/i.test(latestUploadWithExt?.fileName || '') ||
    /\.(rvt|nwd|nwc|ifc|dxf|skp)$/i.test(model.title || '')
  if (!isSupportedFile) return null

  const convertedStatus = model.latestUpload?.convertedStatus
  const latestTask = getLatestModelTask(model)
  const isConvertingStage =
    convertedStatus === FileUploadConvertedStatus.Queued ||
    convertedStatus === FileUploadConvertedStatus.Converting ||
    latestTask?.status === 'speckle_converting'

  if (!isConvertingStage) return null

  const message = getModelRuntimeProgressMessage({
    projectId: model.projectId,
    modelId: model.id
  })
  if (message?.trim()) return message.trim()

  const latestUploadMessage = model.latestUpload?.progressMessage
  if (latestUploadMessage?.trim()) return latestUploadMessage.trim()

  const phaseDescription = mapProgressPhaseToDescription(
    model.latestUpload?.progressPhase
  )
  if (phaseDescription) return phaseDescription

  return null
}

const getModelRuntimeStatusText = (model: Model) => {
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

const getLocalUploadRuntimeProgress = (model: Model) => {
  if (uploadingModelId.value !== model.id) return null
  return mapClientUploadProgressToRuntimePercent(uploadingModelProgress.value)
}

const getModelRuntimeProgress = (model: Model) => {
  const localUploadProgress = getLocalUploadRuntimeProgress(model)
  if (localUploadProgress !== null) return localUploadProgress

  const taskProgress = getTaskRuntimeProgress({
    projectId: model.projectId,
    modelId: model.id
  })?.percent
  if (typeof taskProgress === 'number') return taskProgress

  return mapIfcConversionProgressToRuntimePercent(model.latestUpload?.progressPercent)
}

const getModelRuntimeProgressPhase = (model: Model) =>
  getTaskRuntimeProgress({
    projectId: model.projectId,
    modelId: model.id
  })?.phase ?? null

const getLatestModelTask = (model: Model) =>
  getLatestTask({
    projectId: model.projectId,
    modelId: model.id
  })

const shouldShowRetryAction = (model: Model) => {
  if (getModelRuntimeStatus(model) === '转换失败') return true
  return getLatestModelTask(model)?.status === 'failed'
}

const createModelDialogButtons = computed((): LayoutDialogButton[] => [
  {
    text: '取消',
    props: {
      color: 'outline'
    },
    onClick: () => {
      if (creatingModel.value) return
      resetCreateModelDialogState()
    },
    disabled: creatingModel.value
  },
  {
    text: creatingModel.value
      ? `上传中 ${Math.round(createModelProgress.value)}%`
      : '创建',
    props: {},
    onClick: () => {
      void submitCreateModel()
    },
    disabled:
      creatingModel.value ||
      !selectedCreateModelFile.value ||
      !!createModelNameError.value
  }
])

const renameDialogButtons = computed((): LayoutDialogButton[] => [
  {
    text: '取消',
    props: { color: 'outline' },
    onClick: () => {
      if (renamingModel.value) return
      resetRenameDialogState()
    },
    disabled: renamingModel.value
  },
  {
    text: '保存',
    onClick: () => {
      void submitRenameModel()
    },
    disabled:
      renamingModel.value || !renameTargetModel.value || !!renameModelNameError.value
  }
])

const deleteDialogButtons = computed((): LayoutDialogButton[] => [
  {
    text: '取消',
    props: { color: 'outline' },
    onClick: () => {
      if (deletingModel.value) return
      deleteDialogOpen.value = false
      deleteTargetModel.value = null
    },
    disabled: deletingModel.value
  },
  {
    text: '删除',
    props: { color: 'danger' },
    onClick: () => {
      void submitDeleteModel()
    },
    disabled: deletingModel.value || !deleteTargetModel.value
  }
])

const fetchModels = async (options?: { silent?: boolean }) => {
  const silent = options?.silent
  if (!silent) {
    loading.value = true
    error.value = null
  }
  try {
    const apiOrigin = useApiOrigin()
    const response = await $fetch<{ data: Model[]; total?: number }>(
      `${apiOrigin}/api/v1/models`,
      {
        params: {
          search: searchQuery.value,
          member: memberFilter.value,
          source: sourceFilter.value,
          page: currentPage.value,
          pageSize: currentPageSize.value
        }
      }
    )
    models.value = response.data || []
    totalRecords.value = response.total ?? 0
  } catch {
    if (!silent) {
      error.value = '连接服务器失败'
    }
  } finally {
    if (!silent) {
      loading.value = false
    }
  }
}

const visibleModelSyncTargets = computed(() => {
  const modelIdsByProjectId = new Map<string, string[]>()
  for (const model of models.value) {
    if (!shouldSubscribeProjectUpdates(model)) continue
    const current = modelIdsByProjectId.get(model.projectId) || []
    current.push(model.id)
    modelIdsByProjectId.set(model.projectId, current)
  }

  return [...modelIdsByProjectId.entries()].map(([projectId, modelIds]) => ({
    projectId,
    modelIds
  }))
})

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

// Simple debounce
let timeout: ReturnType<typeof setTimeout> | undefined
const debouncedFetch = () => {
  clearTimeout(timeout)
  timeout = setTimeout(() => {
    currentPage.value = 1
    fetchModels()
  }, 400)
}

const formatDate = (date: string) => {
  return dayjs(date).fromNow()
}

const openModelDetail = (model: Model) => {
  // 设置来源标记，用于返回按钮判断
  sessionStorage.setItem('viewer-from-page', 'light-models')
  router.push(`/projects/${model.projectId}/models/${model.id}`)
}

const openUploadsDialog = (model: Model) => {
  selectedUploadModel.value = model
  uploadsDialogOpen.value = true
}

const shareModel = (model: Model) => {
  closeActionMenu()
  sharingModel.value = model
  selectedShareExpiry.value = '7'
  shareDialogOpen.value = true
}

const shareUrl = computed(() => {
  if (!sharingModel.value) return ''
  const baseUrl = window.location.origin

  // 计算过期时间戳
  const expiryDays = parseInt(selectedShareExpiry.value)
  let expiryTimestamp: number

  if (expiryDays === 0) {
    // 永久有效，设置为 0
    expiryTimestamp = 0
  } else {
    // 计算过期时间：当前时间 + 天数
    const expiryDate = new Date()
    expiryDate.setDate(expiryDate.getDate() + expiryDays)
    expiryTimestamp = Math.floor(expiryDate.getTime() / 1000)
  }

  return `${baseUrl}/projects/${sharingModel.value.projectId}/models/${sharingModel.value.id}?exp=${expiryTimestamp}`
})

const copyShareLink = () => {
  // 安全检查：确保 navigator.clipboard 可用
  if (typeof navigator === 'undefined' || !navigator.clipboard) {
    // 降级方案：使用传统的 document.execCommand
    const textArea = document.createElement('textarea')
    textArea.value = shareUrl.value
    textArea.style.position = 'fixed'
    textArea.style.left = '-999999px'
    textArea.style.top = '-999999px'
    document.body.appendChild(textArea)
    textArea.focus()
    textArea.select()

    try {
      const successful = document.execCommand('copy')
      if (successful) {
        triggerNotification({
          type: ToastNotificationType.Success,
          title: '链接已复制',
          description: '分享链接已复制到剪贴板'
        })
      } else {
        throw new Error('execCommand copy failed')
      }
    } catch {
      triggerNotification({
        type: ToastNotificationType.Danger,
        title: '复制失败',
        description: '无法复制到剪贴板，请手动复制链接'
      })
    } finally {
      document.body.removeChild(textArea)
    }
    return
  }

  // 使用现代 Clipboard API
  navigator.clipboard
    .writeText(shareUrl.value)
    .then(() => {
      triggerNotification({
        type: ToastNotificationType.Success,
        title: '链接已复制',
        description: '分享链接已复制到剪贴板'
      })
    })
    .catch(() => {
      triggerNotification({
        type: ToastNotificationType.Danger,
        title: '复制失败',
        description: '无法复制到剪贴板，请手动复制链接'
      })
    })
}

const openRenameDialog = (model: Model) => {
  closeActionMenu()
  renameTargetModel.value = model
  renameModelName.value = model.title
  renameDialogOpen.value = true
}

const submitRenameModel = async () => {
  const model = renameTargetModel.value
  const name = sanitizeModelName(renameModelName.value || '')
  if (!model || !name) return

  try {
    renamingModel.value = true
    await updateModel({
      id: model.id,
      projectId: model.projectId,
      name
    })
    resetRenameDialogState()
    await fetchModels()
  } finally {
    renamingModel.value = false
  }
}

const openDeleteDialog = (model: Model) => {
  closeActionMenu()
  deleteTargetModel.value = model
  deleteDialogOpen.value = true
}

const submitDeleteModel = async () => {
  const model = deleteTargetModel.value
  if (!model) return

  try {
    deletingModel.value = true

    // 模型处于转换/同步阶段时，删除前先停止对应的后台任务（停止失败不阻塞删除）
    await stopModelSyncTask({
      projectId: model.projectId,
      modelId: model.id,
      reason: '模型已删除，任务已停止'
    })

    const deleted = await deleteModel({
      id: model.id,
      projectId: model.projectId
    })
    if (deleted) {
      deleteDialogOpen.value = false
      deleteTargetModel.value = null
      await fetchModels()
    }
  } finally {
    deletingModel.value = false
  }
}

const targetRetryModel = ref<Model | null>(null)
const showRetryConfirm = ref(false)
const isRetryingModel = ref(false)

const onRetryModelClicked = (model: Model) => {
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
        description: `模型 ${model.title} 已重新排队等待转换`
      })
      showRetryConfirm.value = false
      await fetchModels()
      return
    }

    // 若无 latestTask，通过 REST 接口直接根据 projectId / modelId 发起模型任务重试或创建
    await $fetch(
      `${apiOrigin}/api/v1/projects/${model.projectId}/models/${model.id}/model-sync/tasks`,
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
      description: `模型 ${model.title} 已重新加入队列`
    })
    showRetryConfirm.value = false
    await fetchModels()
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

const downloadCustomAttributesExcel = async (model: Model) => {
  const response = await fetch(
    `${apiOrigin}/api/v1/projects/${model.projectId}/models/${model.id}/custom-attributes-excel`,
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
    : `${(model.title || model.id).trim() || model.id}-自定义属性.xlsx`
  const objectUrl = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = objectUrl
  anchor.download = fileName
  document.body.appendChild(anchor)
  anchor.click()
  document.body.removeChild(anchor)
  URL.revokeObjectURL(objectUrl)
}

const downloadModelSource = async (model: Model) => {
  closeActionMenu()

  if (model.versions > 1) {
    openUploadsDialog(model)
    return
  }

  if (!model.sourceFileId || !model.sourceFileName) {
    try {
      const result = (await apollo.query({
        query: GetModelUploadsDocument,
        variables: {
          projectId: model.projectId,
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
        openUploadsDialog(model)
        return
      }

      const upload = uploads[0]
      if (upload?.id && upload.fileName) {
        await downloadWithAuth({
          blobId: upload.id,
          fileName: upload.fileName,
          projectId: model.projectId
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
    return
  }

  try {
    await downloadWithAuth({
      blobId: model.sourceFileId,
      fileName: model.sourceFileName,
      projectId: model.projectId
    })
    await downloadCustomAttributesExcel(model)
  } catch (e) {
    triggerNotification({
      type: ToastNotificationType.Danger,
      title: '模型下载失败',
      description: ensureError(e).message
    })
  }
}

const toggleActionMenu = (model: Model, event: MouseEvent) => {
  if (activeActionMenu.value === model.id) {
    closeActionMenu()
    return
  }
  const btn = event.currentTarget as HTMLElement
  const rect = btn.getBoundingClientRect()
  const menuWidth = 160 // w-40
  // 估算菜单高度：最多 5 项 × ~36px + py-1 padding ≈ 200px，留 8px 安全间距
  const menuHeight = 220
  const gap = 4
  const safeMargin = 8

  const spaceBelow = window.innerHeight - rect.bottom
  const spaceAbove = rect.top
  // 下方放不下且上方更宽裕 → 翻转到按钮上方
  const flipUp = spaceBelow < menuHeight + gap + safeMargin && spaceAbove > spaceBelow
  const top = flipUp
    ? Math.max(safeMargin, rect.top - menuHeight - gap)
    : rect.bottom + gap

  const left = Math.min(
    Math.max(safeMargin, rect.right - menuWidth),
    window.innerWidth - menuWidth - safeMargin
  )

  actionMenuStyle.value = {
    top: `${top}px`,
    left: `${left}px`
  }
  activeActionMenu.value = model.id
}

const closeActionMenu = () => {
  activeActionMenu.value = null
}

const toggleMemberMenu = () => {
  memberOpen.value = !memberOpen.value
}

const selectMemberFilter = (val: string) => {
  memberFilter.value = val
  memberOpen.value = false
  currentPage.value = 1
  fetchModels()
}

const toggleSourceMenu = () => {
  sourceOpen.value = !sourceOpen.value
}

const selectSourceFilter = (val: string) => {
  sourceFilter.value = val
  sourceOpen.value = false
  currentPage.value = 1
  fetchModels()
}

const retryFetch = () => {
  fetchModels()
}

const changePage = async (page: number) => {
  if (page < 1 || page > totalPages.value || page === currentPage.value) return
  currentPage.value = page
  await fetchModels()
}

const selectPageSize = async (size: number) => {
  pageSizeDropdownOpen.value = false
  if (currentPageSize.value === size) return
  currentPageSize.value = size
  currentPage.value = 1
  await fetchModels()
}

const handleClickOutside = (e: MouseEvent) => {
  if (memberSelectRef.value && !memberSelectRef.value.contains(e.target as Node)) {
    memberOpen.value = false
  }
  if (sourceSelectRef.value && !sourceSelectRef.value.contains(e.target as Node)) {
    sourceOpen.value = false
  }
  if (pageSizeSelectRef.value && !pageSizeSelectRef.value.contains(e.target as Node)) {
    pageSizeDropdownOpen.value = false
  }
  if (activeActionMenu.value) {
    const target = e.target as HTMLElement
    if (
      !target.closest('.action-menu-portal') &&
      !target.closest('.action-menu-trigger')
    ) {
      closeActionMenu()
    }
  }
}

const handleScrollClose = () => {
  if (activeActionMenu.value) closeActionMenu()
}

onMounted(() => {
  document.addEventListener('mousedown', handleClickOutside)
  window.addEventListener('scroll', handleScrollClose, true)
  window.addEventListener('resize', handleScrollClose)
  fetchModels()
})

onUnmounted(() => {
  document.removeEventListener('mousedown', handleClickOutside)
  window.removeEventListener('scroll', handleScrollClose, true)
  window.removeEventListener('resize', handleScrollClose)
  cleanupVisibleTaskSubscriptions()
  if (refreshTimeout) clearTimeout(refreshTimeout)
})
</script>

<style scoped>
.menu-item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 16px;
  font-size: 13px;
  color: #4b5563;
  transition: all 0.2s;
  text-align: left;
}

.menu-item:hover {
  background: #f5f7fa;
  color: #00b4b6;
}

/* Transitions */
.fade-down-enter-active,
.fade-down-leave-active {
  transition: all 0.2s ease;
}
.fade-down-enter-from,
.fade-down-leave-to {
  opacity: 0;
  transform: translateY(-8px);
}

.fade-in-enter-active,
.fade-in-leave-active {
  transition: all 0.15s ease;
}
.fade-in-enter-from,
.fade-in-leave-to {
  opacity: 0;
  transform: scale(0.95);
}

/* Custom Scrollbar */
::-webkit-scrollbar {
  width: 6px;
}
::-webkit-scrollbar-track {
  background: transparent;
}
::-webkit-scrollbar-thumb {
  background: #e5e7eb;
  border-radius: 10px;
}
::-webkit-scrollbar-thumb:hover {
  background: #d1d5db;
}
</style>
