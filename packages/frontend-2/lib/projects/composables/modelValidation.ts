import { useAuthCookie } from '~/lib/auth/composables/auth'
import { useApiOrigin } from '~/composables/env'

export type ValidationDisciplineKey =
  | 'architecture'
  | 'structure'
  | 'water'
  | 'hvac'
  | 'electrical'
  | 'generic'

export type ValidationDeclaredDiscipline =
  | 'auto'
  | 'integrated'
  | ValidationDisciplineKey

export type ValidationReportStatus = 'queued' | 'running' | 'succeeded' | 'failed'

export type ValidationOverviewRow = {
  seq: string
  module: string
  checkName: string
  attribute: string
  checkedCount: string
  issueCount: string
  status: string
  detailRef: string
  passed: boolean
}

export type ValidationReconciliationRow = {
  discipline: ValidationDisciplineKey
  sourceCount: number | null
  platformCount: number
  diff: number | null
  diffRate: string
  result: string
}

export type ValidationDataSummaryRow = {
  key: string
  checkedCount: number
  issueCount: number
  issueRate: string
}

export type ValidationDisciplineSummaryRow = {
  discipline: ValidationDisciplineKey
  count: number
  ratio: string
  relation: string
  remark: string
}

export type ValidationStoreyMatrixRow = {
  level: string
  counts: Record<ValidationDisciplineKey, number>
  faultDisciplines: ValidationDisciplineKey[]
  total: number
  status: string
  isUnassigned?: boolean
}

export type ValidationSpatialSummaryRow = {
  key: string
  groupOrIssueCount: string
  affectedElementCount: string
}

export type ValidationReportSummary = {
  metadata: {
    reportNo: string
    modelName: string
    fileFormatDisplay: string
    uploadTimeDisplay: string
    validationTimeDisplay: string
    conversionTaskIdDisplay: string
    durationDisplay: string
    durationMs: number
    declaredDiscipline: ValidationDeclaredDiscipline
    declaredDisciplineDisplay: string
    resolvedPrimaryDiscipline: ValidationDisciplineKey | null
    totalElements: number
    excludedAuxiliaryCount: number
    activeDomainCount: number
    activeSystemCount: number
    activeLevelCount: number
    domainSystemLevelDisplay: string
    connectorModeDisplay: string
    platformInfoDisplay: string
    ruleTypeDisplay: string
    sourceFormat: string
  }
  overview: {
    rows: ValidationOverviewRow[]
    totalCheckedDisplay: string
    totalIssues: number
    passedCount: number
    pendingCount: number
    summaryStatusDisplay: string
  }
  reconciliation: {
    hasSourceCounts: boolean
    sourceCountsOrigin?:
      | 'rvt_worker'
      | 'worker_reported'
      | 'ifc_local_parse'
      | 'manual'
      | null
    sourceCategoryCounts?: Record<string, number> | null
    excludedSourceAuxiliaryCount?: number | null
    rows: ValidationReconciliationRow[]
    totalSourceCount: number | null
    totalPlatformCount: number
    totalDiff: number | null
    totalDiffRate: string
    totalResult: string
  }
  dataSummary: {
    rows: Record<string, ValidationDataSummaryRow>
  }
  disciplineDistribution: {
    rows: ValidationDisciplineSummaryRow[]
    totalCount: number
    fireProtectionCount: number
  }
  storeyMatrix: {
    rows: ValidationStoreyMatrixRow[]
    unassignedRow: ValidationStoreyMatrixRow
    totals: Record<ValidationDisciplineKey, number>
    grandTotal: number
    faultCount: number
  }
  spatialSummary: {
    rows: Record<string, ValidationSpatialSummaryRow>
    totalGroupsOrIssues: number
    totalAffectedElements: number
    topologyEnabled: boolean
  }
  attachments: {
    dataIssueCount: number
    spatialIssueCount: number
  }
}

export type ModelValidationReportItem = {
  id: string
  reportNo: string
  projectId: string
  modelId: string | null
  versionId: string | null
  objectId: string
  fileUploadId: string | null
  modelName: string
  fileFormat: string | null
  fileSize: number | null
  declaredDiscipline: ValidationDeclaredDiscipline
  status: ValidationReportStatus
  durationMs: number | null
  totalElements: number | null
  passedChecks: number | null
  failedChecks: number | null
  dataIssueCount: number | null
  spatialIssueCount: number | null
  errorMessage: string | null
  downloads: {
    docx: string
    dataCsv: string
    spatialCsv: string
    bundle: string
  } | null
  summary?: ValidationReportSummary | null
  creator: string
  updater: string
  createdAt: string
  updatedAt: string
}

export type ValidationArtifactType = 'docx' | 'data-csv' | 'spatial-csv' | 'bundle'

const triggerBrowserBlobDownload = (blob: Blob, filename: string) => {
  const objectUrl = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = objectUrl
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1000)
}

export function useModelValidationApi() {
  const apiOrigin = useApiOrigin()
  const authCookie = useAuthCookie()

  const buildHeaders = (extra?: Record<string, string>) => ({
    ...(extra || {}),
    ...(authCookie.value ? { Authorization: `Bearer ${authCookie.value}` } : {})
  })

  const listModelValidationReports = async (params: {
    projectId: string
    modelId: string
    versionId?: string | null
    limit?: number
  }): Promise<ModelValidationReportItem[]> => {
    const query: Record<string, string> = {}
    if (params.versionId) query.versionId = params.versionId
    if (typeof params.limit === 'number') query.limit = String(params.limit)

    const res = await $fetch<{ data: ModelValidationReportItem[] }>(
      `${apiOrigin}/api/v1/projects/${params.projectId}/models/${params.modelId}/validation-reports`,
      {
        method: 'GET',
        query,
        headers: buildHeaders()
      }
    )
    return res.data || []
  }

  const getModelValidationReport = async (params: {
    projectId: string
    reportId: string
  }): Promise<ModelValidationReportItem> => {
    const res = await $fetch<{ data: ModelValidationReportItem }>(
      `${apiOrigin}/api/v1/projects/${params.projectId}/validation-reports/${params.reportId}`,
      {
        method: 'GET',
        headers: buildHeaders()
      }
    )
    return res.data
  }

  const createModelValidationReport = async (params: {
    projectId: string
    modelId: string
    versionId?: string | null
    declaredDiscipline?: ValidationDeclaredDiscipline
    enableTopologyCheck?: boolean
    async?: boolean
  }): Promise<ModelValidationReportItem> => {
    const res = await $fetch<{ data: ModelValidationReportItem }>(
      `${apiOrigin}/api/v1/projects/${params.projectId}/models/${params.modelId}/validation-reports`,
      {
        method: 'POST',
        headers: buildHeaders(),
        body: {
          ...(params.versionId ? { versionId: params.versionId } : {}),
          declaredDiscipline: params.declaredDiscipline || 'auto',
          enableTopologyCheck: params.enableTopologyCheck === true,
          async: params.async === true
        }
      }
    )
    return res.data
  }

  const downloadValidationArtifact = async (params: {
    projectId: string
    reportId: string
    artifact: ValidationArtifactType
    modelName: string
  }): Promise<void> => {
    const safeModelName =
      (params.modelName || 'model').replace(/[\\/:*?"<>|\r\n]+/g, '_').trim() ||
      'model'
    const filenameMap: Record<ValidationArtifactType, string> = {
      docx: `模型导入基础校验报告_${safeModelName}.docx`,
      'data-csv': '附件1_构件数据一致性问题明细.csv',
      'spatial-csv': '附件2_构件空间关系问题明细.csv',
      bundle: `模型导入基础校验报告_${safeModelName}.zip`
    }

    const blob = await $fetch<Blob>(
      `${apiOrigin}/api/v1/projects/${params.projectId}/validation-reports/${params.reportId}/download/${params.artifact}`,
      {
        method: 'GET',
        responseType: 'blob',
        headers: buildHeaders()
      }
    )

    triggerBrowserBlobDownload(blob, filenameMap[params.artifact])
  }

  return {
    listModelValidationReports,
    getModelValidationReport,
    createModelValidationReport,
    downloadValidationArtifact
  }
}
