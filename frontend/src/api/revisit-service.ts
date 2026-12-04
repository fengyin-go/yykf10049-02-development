import { listRows, resetRows, saveRows } from '@/data/local-store'
import { freshQ8GeoRows, freshQ8LocationRow, Q8_POINT_NO } from '@/data/q8-scenario'
import { loadRevisitState, mutateRevisit, resetRevisitState } from '@/data/revisit-store'
import type { EntryRow } from '@/data/types'
import {
  ACTORS,
  DIRECTION_ORDER,
  type CompareData,
  type CompareSketch,
  type Direction,
  type LedgerEntry,
  type OrderEvent,
  type RevisitActionResult,
  type RevisitOrder,
  type RevisitState,
  type RevisitTodo,
  type SketchRecord,
} from '@/data/revisit-types'

/**
 * 素描对照视图 / Q8 复访办理的统一数据服务。
 *
 * 所有动作都是「读取最新状态 → 校验前置条件 → 一次性写回」的同步事务，
 * 因此撤图与领单即使被同时触发（UI 双击、Promise.all、CDP 并发求值），
 * 也只会串行落盘，不会出现两张图互相覆盖或同一复访单出现两个可继续结果。
 */

const TERMINAL_ORDER_STATUS = new Set(['已撤销', '已退回', '已叫停', '已完成'])

function nowText(): string {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}

function ok(message: string, extra: Partial<RevisitActionResult> = {}): RevisitActionResult {
  return { ok: true, message, ...extra }
}

function fail(message: string, extra: Partial<RevisitActionResult> = {}): RevisitActionResult {
  return { ok: false, message, ...extra }
}

function addLedger(state: RevisitState, entry: Omit<LedgerEntry, 'seq' | 'at'> & { at?: string }): void {
  state.seq += 1
  state.ledger.push({
    seq: state.seq,
    at: entry.at ?? nowText(),
    actor: entry.actor,
    op: entry.op,
    target: entry.target,
    ok: entry.ok,
    outcome: entry.outcome,
  })
}

function addEvent(order: RevisitOrder, event: Omit<OrderEvent, 'at'> & { at?: string }): void {
  order.events.push({ at: event.at ?? nowText(), ...event })
}

function findGeoRow(sketchNo: string): EntryRow | undefined {
  return listRows('geo_desc').find((row) => String(row['素描编号'] ?? '') === sketchNo)
}

/** 素描是否仍可作为复访依据：领域状态与地质素描台账镜像都必须是有效 / 已确认。 */
function sketchUsable(sketch: SketchRecord): boolean {
  if (sketch.status === '已撤回') return false
  const geo = findGeoRow(sketch.sketchNo)
  if (geo && String(geo.status) === '已撤回') return false
  return true
}

function directionOther(direction: Direction): Direction {
  return direction === '东' ? '西' : '东'
}

function compareSketch(sketch: SketchRecord): CompareSketch {
  const geo = findGeoRow(sketch.sketchNo)
  return { ...sketch, geoStatus: geo ? String(geo.status) : '' }
}

/* ------------------------------------------------------------------ */
/* 变更订阅（同一页面内待办面板与对照视图联动刷新）                      */
/* ------------------------------------------------------------------ */

const changeListeners = new Set<() => void>()

export function onRevisitChange(listener: () => void): () => void {
  changeListeners.add(listener)
  return () => changeListeners.delete(listener)
}

function emitChange(): void {
  changeListeners.forEach((listener) => {
    try {
      listener()
    } catch {
      /* 订阅方刷新失败不影响落盘结果 */
    }
  })
}

/* ------------------------------------------------------------------ */
/* 启动引导：老的本地存储里可能还没有 Q8 镜像行，补齐而不覆盖用户数据     */
/* ------------------------------------------------------------------ */

export function bootstrapScenario(): void {
  // 触发对照领域种子初始化（独立 localStorage 切片）。
  loadRevisitState()

  const locationRows = listRows('location')
  if (!locationRows.some((row) => String(row['点位编号'] ?? '') === Q8_POINT_NO)) {
    saveRows('location', [...locationRows, freshQ8LocationRow()])
  }

  const geoRows = listRows('geo_desc')
  const existingNos = new Set(geoRows.map((row) => String(row['素描编号'] ?? '')))
  const missingRows = freshQ8GeoRows().filter((row) => !existingNos.has(String(row['素描编号'])))
  if (missingRows.length > 0) {
    const maxId = Math.max(0, ...geoRows.map((row) => Number(row.id) || 0))
    const additions = missingRows.map((row, index) => ({ ...row, id: maxId + index + 1 }))
    saveRows('geo_desc', [...geoRows, ...additions])
  }
}

/* ------------------------------------------------------------------ */
/* 读模型                                                              */
/* ------------------------------------------------------------------ */

export function getCompareData(): CompareData {
  const state = loadRevisitState()
  const all = state.sketches.map(compareSketch)
  const currentSketches = all
    .filter((sketch) => sketch.kind === 'current')
    .sort((a, b) => DIRECTION_ORDER[a.direction] - DIRECTION_ORDER[b.direction])
  const archiveSketches = all
    .filter((sketch) => sketch.kind === 'archive')
    .sort((a, b) => DIRECTION_ORDER[a.direction] - DIRECTION_ORDER[b.direction])
  const receiptRows = state.receipts.map((receipt) => ({
    receipt,
    sketch: all.find((sketch) => sketch.id === receipt.sketchId || sketch.sketchNo === receipt.sketchNo),
  }))
  const rockTypes = [...new Set(currentSketches.map((sketch) => sketch.rockType))]
  return {
    currentSketches,
    archiveSketches,
    todos: [...state.todos].sort((a, b) => a.id.localeCompare(b.id)),
    orders: [...state.orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    receiptRows,
    ledger: [...state.ledger].sort((a, b) => b.seq - a.seq),
    sameRockType: rockTypes.join('、'),
  }
}

/* ------------------------------------------------------------------ */
/* 1. 点位经办在对照视图选择 / 领取复访依据 → 同步采样点位待办           */
/* ------------------------------------------------------------------ */

export function selectBasis(sketchId: string): RevisitActionResult {
  return mutateRevisit((state) => {
    const sketch = state.sketches.find((item) => item.id === sketchId)
    if (!sketch) {
      return fail('没有找到这条素描记录，请刷新对照视图后重试')
    }
    if (!sketchUsable(sketch)) {
      const other = state.sketches.find(
        (item) => item.outcropNo === sketch.outcropNo && item.kind === 'current' && item.direction !== sketch.direction,
      )
      return fail(
        `「${sketch.direction}图 ${sketch.sketchNo}」已撤回失效，不能选作复访依据；系统不会替经办改派${directionOther(sketch.direction)}侧有效图，` +
          `也不得以${directionOther(sketch.direction)}侧有效图代替${sketch.direction}图` +
          (other ? `（${other.sketchNo} 仍有效，但须由点位经办显式选择）` : ''),
      )
    }

    const at = nowText()
    for (const item of state.sketches) {
      if (item.outcropNo === sketch.outcropNo && item.kind === 'current') {
        item.basisSelected = item.id === sketch.id
        if (item.id === sketch.id) {
          item.basisSelectedBy = ACTORS.handler
          item.basisSelectedAt = at
        } else {
          item.basisSelectedBy = undefined
          item.basisSelectedAt = undefined
        }
      }
    }

    let todo = state.todos.find((item) => item.pointNo === sketch.outcropNo && item.direction === sketch.direction)
    if (!todo) {
      todo = {
        id: `TODO-${sketch.outcropNo}-${sketch.direction}`,
        pointNo: sketch.outcropNo,
        pointName: `${sketch.outcropNo} 露头采样点`,
        title: `${sketch.outcropNo} ${sketch.direction}侧原点位复访`,
        direction: sketch.entryDirection,
        sketchId: sketch.id,
        sketchNo: sketch.sketchNo,
        status: '待提交',
        syncedAt: at,
        syncNote: `点位经办在素描对照视图选定${sketch.direction}图 ${sketch.sketchNo} 为复访依据，采用结果同步到采样点位 ${sketch.outcropNo} 待办`,
      }
      state.todos.push(todo)
    } else {
      todo.sketchId = sketch.id
      todo.sketchNo = sketch.sketchNo
      todo.direction = sketch.entryDirection
      todo.title = `${sketch.outcropNo} ${sketch.direction}侧原点位复访`
      todo.syncNote = `点位经办在素描对照视图领取${sketch.direction}图 ${sketch.sketchNo} 为复访依据，采用结果同步到采样点位 ${sketch.outcropNo} 待办`
      // 显式重新选择有效依据后，旧的失效标记清除；已提交的待办保留其复访单关联。
      if (todo.status === '已失效') todo.status = '待提交'
      todo.syncedAt = at
    }

    syncLocationNote(sketch.outcropNo, todo)

    addLedger(state, {
      actor: ACTORS.handler,
      op: '领取复访依据',
      target: sketch.sketchNo,
      ok: true,
      outcome: `点位经办领取${sketch.direction}图为 Q8 复访依据，采用结果已同步到采样点位 ${sketch.outcropNo} 待办（进入方向：${sketch.entryDirection}）`,
    })

    emitChange()
    return ok(
      `已领取${sketch.direction}图 ${sketch.sketchNo} 作为 Q8 复访依据：朝向「${sketch.orientationLabel}」、出处「${sketch.source}」已保留；采用结果同步到采样点位 Q8 待办，进入方向为「${sketch.entryDirection}」。`,
    )
  })
}

/* ------------------------------------------------------------------ */
/* 2. 从采样点位待办提交复访：进入方向必须与素描对应                      */
/* ------------------------------------------------------------------ */

export function submitTodo(todoId: string): RevisitActionResult {
  return mutateRevisit((state) => {
    const todo = state.todos.find((item) => item.id === todoId)
    if (!todo) {
      return fail('采样点位待办不存在，可能已被重置')
    }
    const sketch = state.sketches.find((item) => item.id === todo.sketchId)
    if (!sketch) {
      return fail(`待办 ${todo.id} 关联的素描记录缺失，无法提交复访`)
    }

    // 核心拦截：选中的东图失效时，绝不能用西侧有效图代替。
    if (!sketchUsable(sketch)) {
      const other = state.sketches.find(
        (item) => item.outcropNo === todo.pointNo && item.kind === 'current' && item.direction !== sketch.direction,
      )
      const otherUsable = other && sketchUsable(other)
      if (todo.status !== '已提交') todo.status = '已失效'
      addLedger(state, {
        actor: ACTORS.handler,
        op: '提交复访',
        target: todo.id,
        ok: false,
        outcome: `提交被拦截：选中的${sketch.direction}图 ${sketch.sketchNo} 已撤回失效；未改派${directionOther(sketch.direction)}侧${otherUsable ? `有效图 ${other!.sketchNo}` : '图'}`,
      })
      emitChange()
      return fail(
        `提交失败：当前复访依据是${sketch.direction}图「${sketch.sketchNo}」，该图已撤回失效，不能据此提交${sketch.direction}侧复访；` +
          `系统不会替经办改派${directionOther(sketch.direction)}侧有效图，也不得以${directionOther(sketch.direction)}侧有效图代替${sketch.direction}图` +
          `${otherUsable ? `（${other!.sketchNo} 虽有效，也须由点位经办在对照视图显式重新选择）` : ''}。`,
      )
    }

    if (todo.direction !== sketch.direction || todo.direction !== sketch.entryDirection) {
      return fail(`进入方向「${todo.direction}」与素描朝向「${sketch.direction} / ${sketch.entryDirection}」不一致，不能建立对应关系`)
    }

    if (todo.status === '已提交' && todo.orderId) {
      const existing = state.orders.find((order) => order.id === todo.orderId)
      if (existing && !TERMINAL_ORDER_STATUS.has(existing.status)) {
        return ok(`复访单 ${existing.id} 已提交，当前状态「${existing.status}」，无需重复提交`, { orderId: existing.id })
      }
    }

    const sameDirectionCount = state.orders.filter((order) => order.entryDirection === todo.direction).length
    const orderId = `RF-${todo.pointNo}-${todo.direction}-${String(sameDirectionCount + 1).padStart(3, '0')}`
    const at = nowText()
    const order: RevisitOrder = {
      id: orderId,
      pointNo: todo.pointNo,
      pointName: todo.pointName,
      outcropNo: todo.pointNo,
      entryDirection: todo.direction,
      sketchId: sketch.id,
      sketchNo: sketch.sketchNo,
      sketchDirection: sketch.direction,
      rockType: sketch.rockType,
      sketchSource: sketch.source,
      status: '待领取',
      verdict: `东侧复访已提交：记录进入方向「${todo.direction}」，素描 ${sketch.sketchNo}（${sketch.direction}图）对应本次复访，等待领队领取任务。`,
      createdAt: at,
      createdBy: ACTORS.handler,
      events: [
        {
          at,
          actor: ACTORS.handler,
          action: `提交${todo.direction}侧复访`,
          detail: `从采样点位 ${todo.pointNo} 待办提交；进入方向=${todo.direction}；对应素描=${sketch.sketchNo}（朝向快照 ${sketch.direction}）`,
          tone: 'info',
        },
      ],
    }
    state.orders.push(order)
    todo.status = '已提交'
    todo.orderId = orderId

    syncLocationOrderNote(todo.pointNo, order)

    addLedger(state, {
      actor: ACTORS.handler,
      op: '提交复访',
      target: orderId,
      ok: true,
      outcome: `复访单 ${orderId} 已创建：进入方向「${todo.direction}」，素描 ${sketch.sketchNo} 对应本次复访`,
    })
    emitChange()
    return ok(
      `从采样点位 ${todo.pointNo} 提交${todo.direction}侧复访成功：复访单 ${orderId} 已建立，记录进入方向必须为「${todo.direction}」（当前为${todo.direction}），并与素描 ${sketch.sketchNo}（${sketch.direction}图）一一对应，等待领队领单。`,
      { orderId },
    )
  })
}

/** 对照视图中已选依据卡片上的提交入口：按素描找到 / 建立待办后复用同一事务。 */
export function submitBySketch(sketchId: string): RevisitActionResult {
  const data = getCompareData()
  const sketch = data.currentSketches.find((item) => item.id === sketchId)
  if (!sketch) return fail('没有找到这条 Q8 对照素描')
  let todo = loadRevisitState().todos.find((item) => item.sketchId === sketch.id && item.direction === sketch.direction)
  if (!todo) {
    selectBasis(sketchId)
    todo = loadRevisitState().todos.find((item) => item.sketchId === sketch.id && item.direction === sketch.direction)
  }
  if (!todo) return fail('复访待办同步失败，请先在对照视图领取依据')
  return submitTodo(todo.id)
}

/* ------------------------------------------------------------------ */
/* 3. 领队领取复访单（领单）                                            */
/* ------------------------------------------------------------------ */

export function claimOrder(orderId: string): RevisitActionResult {
  return mutateRevisit((state) => {
    const order = state.orders.find((item) => item.id === orderId)
    if (!order) return fail(`没有找到复访单 ${orderId}`)
    if (order.status !== '待领取') {
      return fail(`复访单 ${order.id} 当前状态为「${order.status}」，不能重复领单；请按原复访单上的办理结论核对`)
    }
    const sketch = state.sketches.find((item) => item.id === order.sketchId)
    if (!sketch || !sketchUsable(sketch)) {
      order.status = '已撤销'
      order.closeKind = 'withdrawn-recall'
      order.closedBy = ACTORS.withdrawer
      order.closedAt = nowText()
      order.verdict = `领单时依据图 ${order.sketchNo} 已失效：复访单 ${order.id} 不予领取并按撤回办结（撤图人已收回），未产生可出发路线。`
      addEvent(order, {
        actor: ACTORS.leader,
        action: '领队领单被拦截',
        detail: `依据素描 ${order.sketchNo} 已撤回，失效图不能用于出发`,
        tone: 'bad',
      })
      addLedger(state, {
        actor: ACTORS.leader,
        op: '领队领单',
        target: order.id,
        ok: false,
        outcome: `领单被拦截：东图已撤回，复访单 ${order.id} 按撤图人收回办结`,
      })
      emitChange()
      return fail(`东图 ${order.sketchNo} 已撤回失效，领队不能以无效图领取并出发；复访单 ${order.id} 已按「撤图人已收回」办结。`, {
        orderId: order.id,
        branch: 'revoked',
      })
    }

    const at = nowText()
    order.status = '待出发'
    order.claimedBy = ACTORS.leader
    order.claimedAt = at
    order.verdict = `领队已领取复访单 ${order.id}（路线已领走，尚未出发）；依据 ${order.sketchNo}（${order.entryDirection}图）当前有效，进入方向「${order.entryDirection}」。`
    addEvent(order, {
      at,
      actor: ACTORS.leader,
      action: '领队领单',
      detail: `周屹领取任务并领走路线；尚未出发；依据素描 ${order.sketchNo} 有效`,
      tone: 'ok',
    })
    addLedger(state, {
      actor: ACTORS.leader,
      op: '领队领单',
      target: order.id,
      ok: true,
      outcome: `复访单 ${order.id} 已由领队领取，状态「待出发」（尚未出发）`,
    })
    emitChange()
    return ok(`领队已领取复访单 ${order.id}：路线已领走，当前状态「待出发」，尚未出发；依据东图 ${order.sketchNo}，进入方向「东」。`, {
      orderId: order.id,
    })
  })
}

/* ------------------------------------------------------------------ */
/* 4. 撤图人撤回素描：按复访单当前状态做唯一的对账流转                   */
/* ------------------------------------------------------------------ */

export function withdrawSketch(sketchIdOrNo: string, actor: string = ACTORS.withdrawer): RevisitActionResult {
  return mutateRevisit((state) => {
    const sketch = state.sketches.find((item) => item.id === sketchIdOrNo || item.sketchNo === sketchIdOrNo)
    if (!sketch) return fail(`没有找到素描 ${sketchIdOrNo}`)

    const at = nowText()
    const firstWithdraw = sketch.status !== '已撤回'
    if (firstWithdraw) {
      sketch.status = '已撤回'
      sketch.withdrawnBy = actor
      sketch.withdrawnAt = at
      sketch.withdrawReason = '撤图人撤回原图，该图不再作为复访依据'

      // 同步地质素描台账镜像行（与通用「撤回记录」动作落盘结果保持一致）。
      const rows = listRows('geo_desc')
      const index = rows.findIndex((row) => String(row['素描编号'] ?? '') === sketch.sketchNo)
      if (index >= 0) {
        const nextRows = [...rows]
        nextRows[index] = {
          ...nextRows[index],
          status: '已撤回',
          pending: false,
          abnormal: true,
        }
        saveRows('geo_desc', nextRows)
      }
    }

    let branch: RevisitActionResult['branch'] = 'none'
    const relatedOrders = state.orders.filter(
      (order) => order.sketchId === sketch.id || order.sketchNo === sketch.sketchNo,
    )

    for (const order of relatedOrders) {
      if (order.status === '待领取') {
        // 撤图先于领单（或同时提交且撤图事务先落盘）：复访单直接撤销。
        order.status = '已撤销'
        order.closeKind = 'withdrawn-recall'
        order.closedBy = actor
        order.closedAt = at
        order.verdict = `撤图人已收回${sketch.direction}图（${sketch.sketchNo}）：复访单 ${order.id} 在领队领单前撤销，未产生可出发路线；队员核对结论为「撤图人已收回」。`
        addEvent(order, {
          at,
          actor,
          action: '撤回依据图并撤销复访',
          detail: `${sketch.direction}图被撤图人撤回收回；复访单尚未被领队领取，直接办结为已撤销`,
          tone: 'bad',
        })
        const todo = state.todos.find((item) => item.orderId === order.id)
        if (todo && todo.status !== '已提交') todo.status = '已失效'
        branch = 'revoked'
      } else if (order.status === '待出发') {
        // 领队刚领单、尚未出发时收到撤图：挂起为待确认退回，必须领队退出确认。
        order.status = '待确认退回'
        order.verdict = `领单后${sketch.direction}图被撤图人撤回：复访单 ${order.id} 已挂起，仍需领队确认退回（退出）；失效东图不得用于出发。队员核对结论为「仍需领队退出」。`
        addEvent(order, {
          at,
          actor,
          action: '领单后撤图',
          detail: `领队已领走路线但尚未出发；依据 ${sketch.sketchNo} 失效，复访转「待确认退回」，等待领队确认退出`,
          tone: 'warn',
        })
        branch = 'pending_return'
      } else if (order.status === '待确认退回') {
        order.verdict = `撤图人已收回${sketch.direction}图（${sketch.sketchNo}）；复访单 ${order.id} 仍待领队确认退回（退出）。`
        branch = 'pending_return'
      } else if (order.status === '已出发') {
        addEvent(order, {
          at,
          actor,
          action: '撤回通知到达',
          detail: '路线已出发，撤回通知仅记录，按现场回执与后续核对流程处理',
          tone: 'warn',
        })
      }
    }

    // 尚无复访单、只有同步待办：把待办置为失效，后续提交会被拦截且不改派。
    for (const todo of state.todos) {
      if (todo.sketchId === sketch.id && todo.status === '待提交') {
        todo.status = '已失效'
      }
    }

    addLedger(state, {
      at,
      actor,
      op: '撤回素描',
      target: sketch.sketchNo,
      ok: true,
      outcome:
        branch === 'revoked'
          ? `撤图人已收回${sketch.direction}图，关联复访单已撤销（只保留撤图收回这一办理结果）`
          : branch === 'pending_return'
            ? `撤图完成，关联复访单转「待确认退回」，仍需领队退出`
            : `${sketch.direction}图已撤回失效；未自动改派${directionOther(sketch.direction)}侧`,
    })

    emitChange()

    if (branch === 'revoked') {
      return ok(
        `东图 ${sketch.sketchNo} 已由撤图人${firstWithdraw ? '撤回并收回' : '确认处于撤回状态'}；关联复访单已撤销，队员可核对「撤图人已收回」。系统没有用西侧有效图代替。`,
        { branch, orderId: relatedOrders[0]?.id },
      )
    }
    if (branch === 'pending_return') {
      return ok(
        `东图 ${sketch.sketchNo} 已撤回；领队已领走的复访单转为「待确认退回」，队员可核对「仍需领队退出」；已失效东图不再用于出发。`,
        { branch, orderId: relatedOrders[0]?.id },
      )
    }
    return ok(
      `东图 ${sketch.sketchNo} 已撤回失效；对照视图保留其朝向与出处并标注已撤回，系统不会替经办改派西侧有效图。`,
      { branch: 'none' },
    )
  })
}

/**
 * 通用地质素描工作台的「撤回记录」动作钩子：
 * local-service 已把 geo_desc 行置为「已撤回」，这里补上复访单对账。
 */
export function handleGeoDescWithdrawal(row: EntryRow): void {
  const sketchNo = String(row['素描编号'] ?? '')
  if (!sketchNo) return
  const state = loadRevisitState()
  const sketch = state.sketches.find((item) => item.sketchNo === sketchNo)
  if (!sketch || sketch.status === '已撤回') return
  withdrawSketch(sketch.id, ACTORS.withdrawer)
}

/* ------------------------------------------------------------------ */
/* 5. 领队叫停 / 确认退回 / 出发（未出发复访的两条收口路径）             */
/* ------------------------------------------------------------------ */

export function leaderCancelOrder(orderId: string): RevisitActionResult {
  return mutateRevisit((state) => {
    const order = state.orders.find((item) => item.id === orderId)
    if (!order) return fail(`没有找到复访单 ${orderId}`)
    if (order.status !== '待领取' && order.status !== '待出发') {
      return fail(`复访单 ${order.id} 当前状态「${order.status}」，领队不能再叫停`)
    }
    const at = nowText()
    order.status = '已叫停'
    order.closeKind = 'leader-stop'
    order.closedBy = ACTORS.leader
    order.closedAt = at
    order.verdict = `领队已叫停复访单 ${order.id}（本次复访尚未出发）；依据 ${order.sketchNo} 未被用于出发。撤图人与领队均可叫停未出发复访。`
    addEvent(order, {
      at,
      actor: ACTORS.leader,
      action: '领队叫停',
      detail: '领队在出发前叫停本次 Q8 东侧复访，路线不出发',
      tone: 'warn',
    })
    addLedger(state, {
      actor: ACTORS.leader,
      op: '领队叫停',
      target: order.id,
      ok: true,
      outcome: `复访单 ${order.id} 已由领队叫停，未出发`,
    })
    emitChange()
    return ok(`领队已叫停复访单 ${order.id}：复访未出发，办理结果为「已叫停」。`, { orderId: order.id })
  })
}

export function confirmReturnOrder(orderId: string): RevisitActionResult {
  return mutateRevisit((state) => {
    const order = state.orders.find((item) => item.id === orderId)
    if (!order) return fail(`没有找到复访单 ${orderId}`)
    if (order.status !== '待确认退回') {
      return fail(`复访单 ${order.id} 当前状态「${order.status}」，不需要确认退回`)
    }
    const at = nowText()
    order.status = '已退回'
    order.closeKind = 'leader-return'
    order.closedBy = ACTORS.leader
    order.closedAt = at
    order.verdict = `领队已确认退回并退出复访单 ${order.id}：东图撤回流程办结；队员核对「仍需领队退出」事项已完成，失效东图未用于出发。`
    addEvent(order, {
      at,
      actor: ACTORS.leader,
      action: '领队确认退回',
      detail: '领队确认东图已撤回，退出本次未出发复访，复访单关闭为已退回',
      tone: 'ok',
    })
    addLedger(state, {
      actor: ACTORS.leader,
      op: '确认退回',
      target: order.id,
      ok: true,
      outcome: `复访单 ${order.id} 经领队确认退回后关闭（已退回）`,
    })
    emitChange()
    return ok(`领队已确认退回：复访单 ${order.id} 关闭为「已退回」，东图撤回与领队退出均已核对完成。`, { orderId: order.id })
  })
}

export function departOrder(orderId: string): RevisitActionResult {
  return mutateRevisit((state) => {
    const order = state.orders.find((item) => item.id === orderId)
    if (!order) return fail(`没有找到复访单 ${orderId}`)
    if (order.status !== '待出发') {
      return fail(`复访单 ${order.id} 当前状态「${order.status}」，不能出发`)
    }
    const sketch = state.sketches.find((item) => item.id === order.sketchId)
    if (!sketch || !sketchUsable(sketch)) {
      order.verdict = `出发被阻止：依据 ${order.sketchNo} 已撤回失效，已领走的路线不能以无效图出发；请走确认退回流程。`
      addEvent(order, {
        actor: ACTORS.leader,
        action: '出发被拦截',
        detail: '依据图已失效，禁止以无效图出发',
        tone: 'bad',
      })
      addLedger(state, {
        actor: ACTORS.leader,
        op: '领队出发',
        target: order.id,
        ok: false,
        outcome: `出发被拦截：${order.sketchNo} 已撤回，路线不得继续`,
      })
      emitChange()
      return fail(`不能出发：复访单 ${order.id} 依据的东图 ${order.sketchNo} 已撤回失效，已领走的路线不能继续以无效图出发；请确认退回。`, {
        orderId: order.id,
      })
    }
    const at = nowText()
    order.status = '已出发'
    order.departedAt = at
    order.verdict = `领队持 ${order.sketchNo}（${order.entryDirection}图，进入方向「${order.entryDirection}」）出发执行 Q8 复访。`
    addEvent(order, {
      at,
      actor: ACTORS.leader,
      action: '领队出发',
      detail: `以有效${order.entryDirection}图 ${order.sketchNo} 出发，进入方向=${order.entryDirection}`,
      tone: 'ok',
    })
    addLedger(state, {
      actor: ACTORS.leader,
      op: '领队出发',
      target: order.id,
      ok: true,
      outcome: `复访单 ${order.id} 已凭有效${order.entryDirection}图出发`,
    })
    emitChange()
    return ok(`复访单 ${order.id} 已出发：进入方向「${order.entryDirection}」，对应素描 ${order.sketchNo} 有效。`, { orderId: order.id })
  })
}

/* ------------------------------------------------------------------ */
/* 6. 历史回执按当时观察方向查回                                        */
/* ------------------------------------------------------------------ */

export function queryReceipts(direction?: Direction | '全部'): CompareData['receiptRows'] {
  const data = getCompareData()
  if (!direction || direction === '全部') return data.receiptRows
  return data.receiptRows.filter((row) => row.receipt.observationDirection === direction)
}

/* ------------------------------------------------------------------ */
/* 7. 重置 Q8 场景（验收 / 演示用，恢复初始播种）                         */
/* ------------------------------------------------------------------ */

export function resetScenario(): RevisitActionResult {
  resetRevisitState()
  resetRows('geo_desc')
  resetRows('location')
  emitChange()
  return ok('Q8 场景已重置：东、西两张同岩性独立素描已登记，东图为现场经办选定的复访依据，采样点位 Q8 待办已同步，复访单清空。')
}

/* ------------------------------------------------------------------ */
/* 跨模块同步：把待办 / 复访单状态写回采样点位 Q8 行的附注，             */
/* 让通用「采样点位」工作台也能看到同步结果。                            */
/* ------------------------------------------------------------------ */

function updateQ8LocationRow(mutate: (row: EntryRow) => EntryRow): void {
  const rows = listRows('location')
  const index = rows.findIndex((row) => String(row['点位编号'] ?? '') === Q8_POINT_NO)
  if (index < 0) {
    const base = freshQ8LocationRow()
    const maxId = Math.max(0, ...rows.map((row) => Number(row.id) || 0))
    saveRows('location', [...rows, mutate({ ...base, id: maxId + 1 })])
    return
  }
  const nextRows = [...rows]
  nextRows[index] = mutate({ ...nextRows[index] })
  saveRows('location', nextRows)
}

function syncLocationNote(pointNo: string, todo: RevisitTodo): void {
  if (pointNo !== Q8_POINT_NO) return
  updateQ8LocationRow((row) => ({
    ...row,
    附注: `Q8 复访待办已同步：${todo.direction}侧复访，进入方向${todo.direction}，依据素描 ${todo.sketchNo}（${todo.direction}图）；经办选依据结果已同步`,
  }))
}

function syncLocationOrderNote(pointNo: string, order: RevisitOrder): void {
  if (pointNo !== Q8_POINT_NO) return
  updateQ8LocationRow((row) => ({
    ...row,
    status: '待确认',
    pending: true,
    附注: `Q8 ${order.entryDirection}侧复访单 ${order.id} 已提交（进入方向${order.entryDirection}，对应素描 ${order.sketchNo}），当前状态「${order.status}」，待领队领单`,
  }))
}

/* ------------------------------------------------------------------ */
/* 调试 / 验收可直接在页面上下文调用的同一套服务                          */
/* ------------------------------------------------------------------ */

export const revisitApi = {
  getCompareData,
  selectBasis,
  submitTodo,
  submitBySketch,
  claimOrder,
  withdrawSketch,
  handleGeoDescWithdrawal,
  leaderCancelOrder,
  confirmReturnOrder,
  departOrder,
  queryReceipts,
  resetScenario,
  bootstrapScenario,
}

if (typeof window !== 'undefined') {
  ;(window as unknown as { __revisit?: typeof revisitApi }).__revisit = revisitApi
}
