/**
 * 地质素描对照 · 原点位复访领域模型。
 *
 * 同一个露头 Q8 有东、西两个方向的独立素描记录：
 * - 两张图岩石类型相同，但朝向、构造、出处各自保留；
 * - 现场经办（点位经办）在素描对照视图选定其中一张作为复访依据；
 * - 选定结果同步为采样点位待办，从采样点位提交后生成原复访单；
 * - 东图撤回后不允许自动改派西侧，也不允许以失效图出发；
 * - 领单前后撤图分别走向「已撤销（撤图人已收回）」与「待确认退回（仍需领队退出）」。
 */

export type Direction = '东' | '西'

export type SketchStatus = '有效' | '已撤回'

export type SketchKind = 'current' | 'archive'

export interface SketchRecord {
  /** 领域内部稳定 id，例如 SK-Q8-E */
  id: string
  /** 素描编号，与地质素描模块 EntryRow 的「素描编号」一致 */
  sketchNo: string
  /** 露头编号，例如 Q8 */
  outcropNo: string
  title: string
  /** 岩石类型：Q8 两侧刻意相同 */
  rockType: string
  /** 方向归属：东侧图 / 西侧图（规范值为 东 / 西） */
  direction: Direction
  /** 朝向的完整描述（保留各自朝向） */
  orientationLabel: string
  /** 入口方向 / 复访进入方向 */
  entryDirection: Direction
  /** 绘图当时的观察方向说明 */
  observationNote: string
  /** 构造特征对照 */
  structure: string
  /** 出处（原图所在簿册 / 归档位置） */
  source: string
  /** 现场经办 */
  handler: string
  /** 绘图 / 登记人 */
  drawer: string
  kind: SketchKind
  /** 是否被现场经办选作该露头的复访依据 */
  basisSelected: boolean
  basisSelectedBy?: string
  basisSelectedAt?: string
  status: SketchStatus
  withdrawnBy?: string
  withdrawnAt?: string
  withdrawReason?: string
  /** 旧素描关联的复访回执编号 */
  receiptId?: string
}

export type TodoStatus = '待提交' | '已提交' | '已失效'

export interface RevisitTodo {
  id: string
  pointNo: string
  pointName: string
  title: string
  /** 进入方向：与所选素描方向一致 */
  direction: Direction
  sketchId: string
  sketchNo: string
  status: TodoStatus
  orderId?: string
  syncedAt: string
  syncNote: string
}

/**
 * 复访单状态机：
 * 待领取 → 待出发（领队已领单、未出发）→ 已出发 → 已完成
 * 待领取 时撤图 → 已撤销（撤图人已收回）
 * 待出发 时撤图 → 待确认退回 → 已退回（领队确认退出）
 * 待出发 时领队主动叫停 → 已叫停
 */
export type OrderStatus =
  | '待领取'
  | '待出发'
  | '待确认退回'
  | '已出发'
  | '已完成'
  | '已撤销'
  | '已退回'
  | '已叫停'

export type CloseKind = 'withdrawn-recall' | 'leader-return' | 'leader-stop'

export interface OrderEvent {
  at: string
  actor: string
  action: string
  detail: string
  tone?: 'info' | 'ok' | 'warn' | 'bad'
}

export interface RevisitOrder {
  id: string
  pointNo: string
  pointName: string
  outcropNo: string
  /** 记录的进入方向（提交时从待办 / 素描快照，必须为 东 或 西） */
  entryDirection: Direction
  sketchId: string
  sketchNo: string
  /** 对应素描的方向快照，保证素描与本次复访一一对应 */
  sketchDirection: Direction
  rockType: string
  sketchSource: string
  status: OrderStatus
  /** 队员核对用的结论性说明（撤图人已收回 / 仍需领队退出 等） */
  verdict: string
  createdAt: string
  createdBy: string
  claimedBy?: string
  claimedAt?: string
  departedAt?: string
  closedBy?: string
  closedAt?: string
  closeKind?: CloseKind
  events: OrderEvent[]
}

export type ReceiptStatus = '已回执'

export interface RevisitReceipt {
  id: string
  receiptNo: string
  sketchId: string
  sketchNo: string
  outcropNo: string
  /** 回执上记录的「当时的观察方向」快照 */
  observationDirection: Direction
  revisitDate: string
  status: ReceiptStatus
  observer: string
  note: string
}

export interface LedgerEntry {
  seq: number
  at: string
  actor: string
  op: string
  target: string
  ok: boolean
  outcome: string
}

export interface RevisitState {
  version: number
  seq: number
  sketches: SketchRecord[]
  todos: RevisitTodo[]
  orders: RevisitOrder[]
  receipts: RevisitReceipt[]
  ledger: LedgerEntry[]
}

export interface RevisitActionResult {
  ok: boolean
  message: string
  orderId?: string
  /** 撤图对账分支：revoked=撤图人已收回；pending_return=仍需领队退出；none=无在途单 */
  branch?: 'revoked' | 'pending_return' | 'none'
}

/** 对照视图读取模型（附带地质素描台账中的镜像状态）。 */
export interface CompareSketch extends SketchRecord {
  geoStatus: string
}

export interface ReceiptRow {
  receipt: RevisitReceipt
  sketch?: CompareSketch
}

export interface CompareData {
  currentSketches: CompareSketch[]
  archiveSketches: CompareSketch[]
  todos: RevisitTodo[]
  orders: RevisitOrder[]
  receiptRows: ReceiptRow[]
  ledger: LedgerEntry[]
  sameRockType: string
}

export const DIRECTION_ORDER: Record<Direction, number> = { 东: 0, 西: 1 }

export const ACTORS = {
  handler: '林岚（点位经办 / 现场经办）',
  leader: '周屹（领队）',
  withdrawer: '沈砚（撤图人）',
} as const
