import type { EntryRow } from './types'
import {
  ACTORS,
  type RevisitReceipt,
  type RevisitState,
  type RevisitTodo,
  type SketchRecord,
} from './revisit-types'

/**
 * Q8 场景的唯一事实来源：
 * - 采样点位 Q8 在「采样点位」模块中有一条点位记录；
 * - 地质素描模块中镜像登记东 / 西两张同岩性独立素描，外加两张带复访回执的旧素描；
 * - 素描对照领域的种子状态（依据选择、同步待办、回执、台账）由 buildRevisitSeed 生成。
 */

export const Q8_POINT_NO = 'Q8'
export const Q8_POINT_NAME = 'Q8 露头采样点'
export const EAST_SKETCH_ID = 'SK-Q8-E'
export const WEST_SKETCH_ID = 'SK-Q8-W'
export const EAST_SKETCH_NO = 'GEO-Q8-E'
export const WEST_SKETCH_NO = 'GEO-Q8-W'
export const EAST_TODO_ID = 'TODO-Q8-E'

export const Q8_ROCK_TYPE = '中粒花岗岩'

function cloneRow(row: EntryRow): EntryRow {
  return JSON.parse(JSON.stringify(row)) as EntryRow
}

/** 采样点位模块里的 Q8 点位行（首次播种使用，id 与既有样例错开）。 */
export const Q8_LOCATION_ROW: EntryRow = {
  id: 4,
  status: '待确认',
  pending: true,
  abnormal: false,
  点位编号: 'Q8',
  经纬度值: '116.4072°E, 39.9041°N（野外示例坐标）',
  海拔高度: '486 m',
  地形描述: 'Q8 露头，东、西两侧均有出露；东侧入口通向主构造面，西侧见褶皱转折端',
  负责人: '周屹（领队）',
  附注:
    'Q8 复访待办已同步：东侧复访，进入方向东，依据素描 GEO-Q8-E（东图，现场经办林岚选定）；东图撤回后不得自动改派西图',
}

/** 地质素描模块里的 Q8 镜像行：东、西各一条独立记录，旧素描带回执。 */
export const Q8_GEO_ROWS: EntryRow[] = [
  {
    id: 4,
    status: '已确认',
    pending: false,
    abnormal: false,
    素描编号: EAST_SKETCH_NO,
    素描对象: 'Q8 露头·东侧原图',
    岩石类型: Q8_ROCK_TYPE,
    构造特征: '近南北向节理组，节理面倾向西；石英脉沿节理穿插，东侧见平直主构造面',
    露头编号: Q8_POINT_NO,
    朝向: '东（自东侧入口向西观察）',
    入口方向: '东',
    出处: '现场手绘原图（方格纸 1:50），Q8 东壁素描簿第 12 页',
    负责人: ACTORS.handler,
    附注: '现场经办已选作 Q8 东侧复访依据；撤图人：沈砚；与西图岩性相同但朝向、构造、出处独立',
  },
  {
    id: 5,
    status: '已确认',
    pending: false,
    abnormal: false,
    素描编号: WEST_SKETCH_NO,
    素描对象: 'Q8 露头·西侧原图',
    岩石类型: Q8_ROCK_TYPE,
    构造特征: '西侧见褶皱转折端，层理向北倾伏；两组交叉节理，密度大于东侧，伴生小型碎裂带',
    露头编号: Q8_POINT_NO,
    朝向: '西（自西侧入口向东观察）',
    入口方向: '西',
    出处: '现场手绘原图（方格纸 1:50），Q8 西壁素描簿第 7 页',
    负责人: ACTORS.handler,
    附注: '与东图同为中粒花岗岩，但保留西侧朝向、构造与出处；是独立可选记录，未被选作复访依据',
  },
  {
    id: 6,
    status: '已确认',
    pending: false,
    abnormal: false,
    素描编号: 'GEO-Q8-E-2025',
    素描对象: 'Q8 露头·东侧旧素描（2025 复访）',
    岩石类型: Q8_ROCK_TYPE,
    构造特征: '2025-06 复访复核：东侧节理产状与新图一致，石英脉宽度略有变化',
    露头编号: Q8_POINT_NO,
    朝向: '东（回执记录的当时观察方向：东）',
    入口方向: '东',
    出处: '旧素描归档柜 GEO-2025-Q8-E；附复访回执 HF-2025-0618-Q8-E',
    负责人: ACTORS.handler,
    附注: '有复访回执的旧素描，按当时观察方向「东」查回归档',
  },
  {
    id: 7,
    status: '已确认',
    pending: false,
    abnormal: false,
    素描编号: 'GEO-Q8-W-2025',
    素描对象: 'Q8 露头·西侧旧素描（2025 复访）',
    岩石类型: Q8_ROCK_TYPE,
    构造特征: '2025-11 复访复核：西侧褶皱转折端位置稳定，转折端层理倾角记录完整',
    露头编号: Q8_POINT_NO,
    朝向: '西（回执记录的当时观察方向：西）',
    入口方向: '西',
    出处: '旧素描归档柜 GEO-2025-Q8-W；附复访回执 HF-2025-1108-Q8-W',
    负责人: ACTORS.handler,
    附注: '有复访回执的旧素描，按当时观察方向「西」查回归档',
  },
]

export function freshQ8LocationRow(): EntryRow {
  return cloneRow(Q8_LOCATION_ROW)
}

export function freshQ8GeoRows(): EntryRow[] {
  return Q8_GEO_ROWS.map(cloneRow)
}

function buildSketches(): SketchRecord[] {
  return [
    {
      id: EAST_SKETCH_ID,
      sketchNo: EAST_SKETCH_NO,
      outcropNo: Q8_POINT_NO,
      title: 'Q8 露头·东侧原图',
      rockType: Q8_ROCK_TYPE,
      direction: '东',
      orientationLabel: '东向观察（自东侧入口向西看）',
      entryDirection: '东',
      observationNote: '绘图时站在东侧入口，面向西记录主构造面与节理',
      structure: '近南北向节理组，节理面倾向西；石英脉沿节理穿插，东侧见平直主构造面',
      source: '现场手绘原图（方格纸 1:50），Q8 东壁素描簿第 12 页',
      handler: ACTORS.handler,
      drawer: '沈砚（地质素描登记）',
      kind: 'current',
      basisSelected: true,
      basisSelectedBy: ACTORS.handler,
      basisSelectedAt: '2026-12-03 09:20',
      status: '有效',
    },
    {
      id: WEST_SKETCH_ID,
      sketchNo: WEST_SKETCH_NO,
      outcropNo: Q8_POINT_NO,
      title: 'Q8 露头·西侧原图',
      rockType: Q8_ROCK_TYPE,
      direction: '西',
      orientationLabel: '西向观察（自西侧入口向东看）',
      entryDirection: '西',
      observationNote: '绘图时站在西侧入口，面向东记录褶皱转折端与交叉节理',
      structure: '西侧见褶皱转折端，层理向北倾伏；两组交叉节理，密度大于东侧，伴生小型碎裂带',
      source: '现场手绘原图（方格纸 1:50），Q8 西壁素描簿第 7 页',
      handler: ACTORS.handler,
      drawer: '沈砚（地质素描登记）',
      kind: 'current',
      basisSelected: false,
      status: '有效',
    },
    {
      id: 'SK-Q8-E-2025',
      sketchNo: 'GEO-Q8-E-2025',
      outcropNo: Q8_POINT_NO,
      title: 'Q8 露头·东侧旧素描（2025 复访）',
      rockType: Q8_ROCK_TYPE,
      direction: '东',
      orientationLabel: '东向观察（2025 年复访当时方向）',
      entryDirection: '东',
      observationNote: '回执 HF-2025-0618-Q8-E 记录的当时观察方向为东',
      structure: '2025-06 复访复核：东侧节理产状与新图一致，石英脉宽度略有变化',
      source: '旧素描归档柜 GEO-2025-Q8-E',
      handler: ACTORS.handler,
      drawer: '林岚（点位经办）',
      kind: 'archive',
      basisSelected: false,
      status: '有效',
      receiptId: 'RC-HF-2025-Q8-E',
    },
    {
      id: 'SK-Q8-W-2025',
      sketchNo: 'GEO-Q8-W-2025',
      outcropNo: Q8_POINT_NO,
      title: 'Q8 露头·西侧旧素描（2025 复访）',
      rockType: Q8_ROCK_TYPE,
      direction: '西',
      orientationLabel: '西向观察（2025 年复访当时方向）',
      entryDirection: '西',
      observationNote: '回执 HF-2025-1108-Q8-W 记录的当时观察方向为西',
      structure: '2025-11 复访复核：西侧褶皱转折端位置稳定，转折端层理倾角记录完整',
      source: '旧素描归档柜 GEO-2025-Q8-W',
      handler: ACTORS.handler,
      drawer: '林岚（点位经办）',
      kind: 'archive',
      basisSelected: false,
      status: '有效',
      receiptId: 'RC-HF-2025-Q8-W',
    },
  ]
}

function buildTodos(): RevisitTodo[] {
  return [
    {
      id: EAST_TODO_ID,
      pointNo: Q8_POINT_NO,
      pointName: Q8_POINT_NAME,
      title: 'Q8 东侧原点位复访',
      direction: '东',
      sketchId: EAST_SKETCH_ID,
      sketchNo: EAST_SKETCH_NO,
      status: '待提交',
      syncedAt: '2026-12-03 09:24',
      syncNote:
        '点位经办林岚在素描对照视图按入口方向核对东、西原图后，选定东图 GEO-Q8-E 为复访依据；采用结果同步到采样点位 Q8 待办',
    },
  ]
}

function buildReceipts(): RevisitReceipt[] {
  return [
    {
      id: 'RC-HF-2025-Q8-E',
      receiptNo: 'HF-2025-0618-Q8-E',
      sketchId: 'SK-Q8-E-2025',
      sketchNo: 'GEO-Q8-E-2025',
      outcropNo: Q8_POINT_NO,
      observationDirection: '东',
      revisitDate: '2025-06-18',
      status: '已回执',
      observer: '林岚',
      note: 'Q8 东侧原点位复访回执：按当时观察方向「东」核对旧素描与露头构造，回执与旧素描一并归档',
    },
    {
      id: 'RC-HF-2025-Q8-W',
      receiptNo: 'HF-2025-1108-Q8-W',
      sketchId: 'SK-Q8-W-2025',
      sketchNo: 'GEO-Q8-W-2025',
      outcropNo: Q8_POINT_NO,
      observationDirection: '西',
      revisitDate: '2025-11-08',
      status: '已回执',
      observer: '林岚',
      note: 'Q8 西侧原点位复访回执：按当时观察方向「西」查回西侧旧素描，褶皱转折端构造核对一致',
    },
  ]
}

/** 生成一份全新的 Q8 场景种子（深拷贝，避免模块间共享可变对象）。 */
export function buildRevisitSeed(): RevisitState {
  const state: RevisitState = {
    version: 1,
    seq: 1,
    sketches: buildSketches(),
    todos: buildTodos(),
    orders: [],
    receipts: buildReceipts(),
    ledger: [
      {
        seq: 1,
        at: '2026-12-03 09:24',
        actor: ACTORS.handler,
        op: '选定复访依据',
        target: EAST_SKETCH_NO,
        ok: true,
        outcome: '现场经办选定 Q8 东图为复访依据，采用结果已同步到采样点位 Q8 待办（进入方向：东）',
      },
    ],
  }
  return JSON.parse(JSON.stringify(state)) as RevisitState
}
