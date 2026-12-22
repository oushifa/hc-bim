/* eslint-disable camelcase */
export type RvtCategoryMeta = {
  label: string
  group: string
}

/**
 * 91-item Chinese display lookup table aligned with Revit 2024/2026 API.
 * Display-only; NOT a whitelist. Never merge counts by Chinese label within a version.
 */
export const RVT_CATEGORY_META: Readonly<Record<string, RvtCategoryMeta>> = {
  // 建筑
  OST_Walls: { label: '墙', group: '建筑' },
  OST_StackedWalls: { label: '叠层墙', group: '建筑' },
  OST_Cornices: { label: '墙饰条', group: '建筑' },
  OST_Doors: { label: '门', group: '建筑' },
  OST_Windows: { label: '窗', group: '建筑' },
  OST_Floors: { label: '楼板', group: '建筑' },
  OST_Roofs: { label: '屋顶', group: '建筑' },
  OST_Ceilings: { label: '天花板', group: '建筑' },
  OST_Columns: { label: '建筑柱', group: '建筑' },
  OST_CurtainWallPanels: { label: '幕墙嵌板', group: '建筑' },
  OST_CurtainWallMullions: { label: '幕墙竖梃', group: '建筑' },
  OST_Fascia: { label: '封檐板', group: '建筑' },
  OST_RoofSoffit: { label: '屋檐底板', group: '建筑' },
  OST_Gutter: { label: '檐沟', group: '建筑' },
  OST_Stairs: { label: '楼梯', group: '建筑' },
  OST_StairsRuns: { label: '楼梯梯段', group: '建筑' },
  OST_StairsLandings: { label: '楼梯平台', group: '建筑' },
  OST_StairsSupports: { label: '楼梯支撑', group: '建筑' },
  OST_StairsRailing: { label: '栏杆扶手', group: '建筑' },
  OST_RailingHandRail: { label: '扶手', group: '建筑' },
  OST_RailingTopRail: { label: '顶部扶栏', group: '建筑' },
  OST_Ramps: { label: '坡道', group: '建筑' },
  // 空间
  OST_Rooms: { label: '房间', group: '空间' },
  OST_Areas: { label: '面积', group: '空间' },
  OST_MEPSpaces: { label: '机电空间', group: '空间' },
  // 装修与设备
  OST_Furniture: { label: '家具', group: '装修与设备' },
  OST_FurnitureSystems: { label: '家具系统', group: '装修与设备' },
  OST_Casework: { label: '橱柜', group: '装修与设备' },
  OST_SpecialityEquipment: { label: '专用设备', group: '装修与设备' },
  OST_FoodServiceEquipment: { label: '餐饮设备', group: '装修与设备' },
  // 通用
  OST_GenericModel: { label: '常规模型', group: '通用' },
  OST_Mass: { label: '体量', group: '通用' },
  OST_Parts: { label: '零件', group: '通用' },
  // 场地
  OST_Site: { label: '场地', group: '场地' },
  OST_Topography: { label: '地形表面', group: '场地' },
  OST_Toposolid: { label: '地形实体', group: '场地' },
  OST_Hardscape: { label: '硬质景观', group: '场地' },
  OST_Parking: { label: '停车场', group: '场地' },
  OST_Planting: { label: '植物', group: '场地' },
  OST_Entourage: { label: '环境配景', group: '场地' },
  // 结构
  OST_StructuralColumns: { label: '结构柱', group: '结构' },
  OST_StructuralFraming: { label: '结构框架（梁、支撑等）', group: '结构' },
  OST_StructuralFoundation: { label: '结构基础', group: '结构' },
  OST_StructuralTruss: { label: '结构桁架', group: '结构' },
  OST_StructuralFramingSystem: { label: '梁系统', group: '结构' },
  OST_StructConnections: { label: '结构连接', group: '结构' },
  OST_StructConnectionPlates: { label: '结构连接板', group: '结构' },
  OST_StructConnectionBolts: { label: '结构连接螺栓', group: '结构' },
  OST_StructConnectionWelds: { label: '结构连接焊缝', group: '结构' },
  OST_StructConnectionAnchors: { label: '结构连接锚栓', group: '结构' },
  OST_EdgeSlab: { label: '楼板边缘', group: '结构' },
  OST_Rebar: { label: '钢筋', group: '结构' },
  OST_AreaRein: { label: '区域钢筋', group: '结构' },
  OST_PathRein: { label: '路径钢筋', group: '结构' },
  OST_FabricAreas: { label: '钢筋网区域', group: '结构' },
  OST_FabricReinforcement: { label: '钢筋网片', group: '结构' },
  // 暖通
  OST_MechanicalEquipment: { label: '机械设备', group: '暖通' },
  OST_DuctCurves: { label: '风管', group: '暖通' },
  OST_FlexDuctCurves: { label: '软风管', group: '暖通' },
  OST_DuctFitting: { label: '风管管件', group: '暖通' },
  OST_DuctAccessory: { label: '风管附件', group: '暖通' },
  OST_DuctTerminal: { label: '风口', group: '暖通' },
  OST_DuctInsulations: { label: '风管隔热层', group: '暖通' },
  OST_DuctLinings: { label: '风管内衬', group: '暖通' },
  // 给排水与消防
  OST_PipeCurves: { label: '管道', group: '给排水与消防' },
  OST_FlexPipeCurves: { label: '软管', group: '给排水与消防' },
  OST_PipeFitting: { label: '管件', group: '给排水与消防' },
  OST_PipeAccessory: { label: '管道附件', group: '给排水与消防' },
  OST_PipeInsulations: { label: '管道隔热层', group: '给排水与消防' },
  OST_PlumbingFixtures: { label: '卫浴装置', group: '给排水与消防' },
  OST_PlumbingEquipment: { label: '给排水设备', group: '给排水与消防' },
  OST_Sprinklers: { label: '消防喷头', group: '给排水与消防' },
  // 电气
  OST_ElectricalEquipment: { label: '电气设备', group: '电气' },
  OST_ElectricalFixtures: { label: '电气装置', group: '电气' },
  OST_LightingFixtures: { label: '照明灯具', group: '电气' },
  OST_LightingDevices: { label: '照明装置', group: '电气' },
  OST_Conduit: { label: '电线管', group: '电气' },
  OST_ConduitFitting: { label: '电线管配件', group: '电气' },
  OST_CableTray: { label: '电缆桥架', group: '电气' },
  OST_CableTrayFitting: { label: '电缆桥架配件', group: '电气' },
  OST_Wire: { label: '导线', group: '电气' },
  // 弱电
  OST_DataDevices: { label: '数据设备', group: '弱电' },
  OST_CommunicationDevices: { label: '通信设备', group: '弱电' },
  OST_TelephoneDevices: { label: '电话设备', group: '弱电' },
  OST_FireAlarmDevices: { label: '火灾报警设备', group: '弱电' },
  OST_SecurityDevices: { label: '安防设备', group: '弱电' },
  OST_NurseCallDevices: { label: '护士呼叫设备', group: '弱电' },
  // 机电预制
  OST_FabricationDuctwork: { label: '预制风管', group: '机电预制' },
  OST_FabricationPipework: { label: '预制管道', group: '机电预制' },
  OST_FabricationContainment: { label: '预制电气线槽', group: '机电预制' },
  OST_FabricationHangers: { label: '预制吊架', group: '机电预制' }
}

const RVT_GROUP_ORDER = [
  '建筑',
  '结构',
  '给排水与消防',
  '暖通',
  '电气',
  '弱电',
  '机电预制',
  '装修与设备',
  '场地',
  '空间',
  '通用',
  '其他'
]

export type SourceCategoryDisplayRow = {
  key: string
  label: string
  group: string
  count: number
}

export const resolveRvtCategoryDisplay = (rawKey: string): Omit<SourceCategoryDisplayRow, 'count'> => {
  const meta = RVT_CATEGORY_META[rawKey]
  if (meta) {
    return { key: rawKey, label: meta.label, group: meta.group }
  }
  return { key: rawKey, label: rawKey, group: '其他' }
}

export const formatSourceCategoryRows = (
  counts: Record<string, number> | null | undefined
): SourceCategoryDisplayRow[] => {
  if (!counts) return []
  return Object.entries(counts)
    .map(([key, count]) => ({
      ...resolveRvtCategoryDisplay(key),
      count
    }))
    .sort((a, b) => {
      const ga = RVT_GROUP_ORDER.indexOf(a.group)
      const gb = RVT_GROUP_ORDER.indexOf(b.group)
      const orderA = ga === -1 ? RVT_GROUP_ORDER.length : ga
      const orderB = gb === -1 ? RVT_GROUP_ORDER.length : gb
      if (orderA !== orderB) return orderA - orderB
      if (b.count !== a.count) return b.count - a.count
      return a.key.localeCompare(b.key)
    })
}

export const diffCategoryCountSnapshots = (
  current: Record<string, number>,
  previous: Record<string, number>
): Array<SourceCategoryDisplayRow & { prevCount: number; diff: number }> => {
  const allKeys = new Set([...Object.keys(current), ...Object.keys(previous)])
  return Array.from(allKeys)
    .map((key) => {
      const count = current[key] ?? 0
      const prevCount = previous[key] ?? 0
      return {
        ...resolveRvtCategoryDisplay(key),
        count,
        prevCount,
        diff: count - prevCount
      }
    })
    .sort((a, b) => a.key.localeCompare(b.key))
}
