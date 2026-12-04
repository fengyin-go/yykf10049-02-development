<template>
  <section class="page sketch-compare-page" data-testid="sketch-compare-view" data-scenario="Q8">
    <header class="page-head">
      <div>
        <h2>地质素描对照视图</h2>
        <p class="page-desc">
          同一露头 Q8 的朝向与构造对照：两张原图按入口方向排列（东 → 西），展示现场经办选过的复访依据；
          复访单的领取、撤图收回与领队退回都在原单上可查。两侧素描即使岩石类型相同，也各自保留朝向与出处；
          选中的东图失效时不会替经办改派西侧，已领走的路线也不能以无效图出发。
        </p>
      </div>
      <div class="page-actions">
        <RouterLink class="btn" data-testid="compare-to-geo-desc" to="/geo_desc">地质素描台账</RouterLink>
        <button class="btn" type="button" data-testid="refresh-compare" @click="reload">刷新对照</button>
        <button class="btn primary" type="button" data-testid="reset-q8-scenario" @click="handleReset">重置 Q8 场景</button>
      </div>
    </header>

    <p
      v-if="feedback"
      class="action-feedback"
      :class="feedback.ok ? 'is-ok' : 'is-fail'"
      role="status"
      data-testid="action-feedback"
      :data-ok="String(feedback.ok)"
    >
      <span class="feedback-mark">{{ feedback.ok ? '✓' : '!' }}</span>
      <span>{{ feedback.message }}</span>
    </p>

    <div class="stat-row compare-stats">
      <article class="stat-card" data-testid="stat-sketch-count">
        <span class="stat-label">Q8 对照素描（独立记录）</span>
        <strong class="stat-value">{{ data?.currentSketches.length ?? 0 }} 张</strong>
      </article>
      <article class="stat-card">
        <span class="stat-label">两侧共同岩性</span>
        <strong class="stat-value stat-text">{{ data?.sameRockType || '—' }}</strong>
      </article>
      <article class="stat-card" data-testid="stat-basis">
        <span class="stat-label">现场经办选定复访依据</span>
        <strong class="stat-value stat-text">{{ currentBasis ? `${currentBasis.direction}图 ${currentBasis.sketchNo}` : '未选择' }}</strong>
      </article>
      <article class="stat-card" data-testid="stat-orders">
        <span class="stat-label">原复访单 / 待退回</span>
        <strong class="stat-value">{{ data?.orders.length ?? 0 }} 单 / {{ pendingReturnCount }} 单待领队退出</strong>
      </article>
    </div>

    <!-- 当前复访依据条 -->
    <div v-if="currentBasis" class="basis-bar" data-testid="current-basis-bar" :data-direction="currentBasis.direction">
      <span class="basis-badge" :class="`dir-${currentBasis.direction}`" data-testid="current-basis-direction">
        当前复访依据：{{ currentBasis.direction }}图
      </span>
      <div class="basis-meta">
        <strong data-testid="current-basis-no">{{ currentBasis.sketchNo }}</strong>
        <span>进入方向「{{ currentBasis.entryDirection }}」· {{ currentBasis.orientationLabel }}</span>
        <span>选定人：{{ currentBasis.basisSelectedBy ?? '点位经办' }} · {{ currentBasis.basisSelectedAt ?? '' }}</span>
        <span class="basis-source">出处：{{ currentBasis.source }}</span>
      </div>
      <div class="basis-actions">
        <button
          class="btn primary"
          type="button"
          :data-testid="`submit-basis-${currentBasis.direction === '东' ? 'E' : 'W'}`"
          @click="handleSubmitBasis(currentBasis)"
        >
          据此提交{{ currentBasis.direction }}侧复访
        </button>
      </div>
    </div>

    <!-- Q8 朝向与构造对照：按入口方向排列原图 -->
    <section class="compare-board" data-testid="q8-compare-board">
      <div class="board-head">
        <h3>露头 Q8 · 朝向与构造对照（原图按入口方向排列）</h3>
        <span class="board-order-hint" data-testid="arrange-order">排列顺序：东侧入口（东图） → 西侧入口（西图）</span>
      </div>
      <div class="sketch-grid">
        <article
          v-for="sketch in data?.currentSketches ?? []"
          :key="sketch.id"
          class="sketch-card"
          :class="{ 'is-selected': sketch.basisSelected, 'is-withdrawn': sketch.status === '已撤回' }"
          :id="`sketch-card-${sketch.direction}`"
          :data-testid="`sketch-card-${sketch.direction === '东' ? 'E' : 'W'}`"
          :data-sketch-no="sketch.sketchNo"
          :data-direction="sketch.direction"
          :data-status="sketch.status"
          :data-selected="String(sketch.basisSelected)"
        >
          <header class="sketch-card-head">
            <span class="dir-badge" :class="`dir-${sketch.direction}`" data-testid="sketch-direction-badge">
              {{ sketch.direction }}侧 · 入口方向{{ sketch.entryDirection }}
            </span>
            <span class="status-pill" :class="sketch.status === '已撤回' ? 'pill-bad' : 'pill-ok'" data-testid="sketch-status">
              {{ sketch.status }}<template v-if="sketch.geoStatus && sketch.geoStatus !== sketch.status"> / 台账{{ sketch.geoStatus }}</template>
            </span>
          </header>

          <h4 class="sketch-title" data-testid="sketch-title">{{ sketch.title }}</h4>

          <SketchFigure :direction="sketch.direction" :structure="sketch.structure" />

          <dl class="sketch-fields">
            <div><dt>素描编号</dt><dd data-testid="sketch-no">{{ sketch.sketchNo }}</dd></div>
            <div><dt>岩石类型（两侧相同）</dt><dd data-testid="sketch-rock-type">{{ sketch.rockType }}</dd></div>
            <div><dt>朝向 / 观察方向</dt><dd data-testid="sketch-orientation">{{ sketch.orientationLabel }}</dd></div>
            <div><dt>构造特征对照</dt><dd data-testid="sketch-structure">{{ sketch.structure }}</dd></div>
            <div><dt>出处（各自保留）</dt><dd data-testid="sketch-source">{{ sketch.source }}</dd></div>
            <div><dt>现场经办</dt><dd>{{ sketch.handler }}</dd></div>
          </dl>

          <p v-if="sketch.basisSelected" class="basis-selected-note" data-testid="basis-selected-note">
            ★ 现场经办选过的复访依据：{{ sketch.direction }}图 {{ sketch.sketchNo }}
            <span v-if="sketch.basisSelectedBy">（{{ sketch.basisSelectedBy }} {{ sketch.basisSelectedAt }}）</span>
          </p>
          <p v-if="sketch.status === '已撤回'" class="withdrawn-note" data-testid="withdrawn-note">
            已于 {{ sketch.withdrawnAt ?? '—' }} 由 {{ sketch.withdrawnBy ?? '撤图人' }} 撤回并收回；
            该图失效，不会自动改派{{ sketch.direction === '东' ? '西' : '东' }}侧。
          </p>

          <div class="card-actions">
            <button
              class="btn"
              type="button"
              :data-testid="`select-basis-${sketch.direction === '东' ? 'E' : 'W'}`"
              @click="handleSelectBasis(sketch)"
            >
              {{ sketch.basisSelected ? `已领取复访依据（${sketch.direction}图）· 重新同步` : `领取复访依据（${sketch.direction}图）` }}
            </button>
            <button
              class="btn danger"
              type="button"
              :data-testid="`withdraw-sketch-${sketch.direction === '东' ? 'E' : 'W'}`"
              :disabled="sketch.status === '已撤回'"
              @click="handleWithdraw(sketch)"
            >
              {{ sketch.status === '已撤回' ? `${sketch.direction}图已撤回` : `撤图人撤回${sketch.direction}图` }}
            </button>
          </div>
        </article>
      </div>
    </section>

    <!-- 采样点位待办同步（与 /location 同一组件、同一服务） -->
    <RevisitTodoPanel />

    <!-- 有复访回执的旧素描：按当时的观察方向查回 -->
    <section class="panel receipt-panel" data-testid="receipt-lookup">
      <div class="panel-head-row">
        <div>
          <h3>复访回执查回 · 旧素描按当时观察方向检索</h3>
          <p class="panel-sub">回执保存了复访当时的观察方向快照；选择方向即可查回对应的旧素描与出处。</p>
        </div>
        <div class="receipt-filter" role="group" aria-label="按观察方向筛选回执">
          <button
            v-for="option in receiptOptions"
            :key="option"
            class="filter-chip"
            :class="{ active: receiptFilter === option }"
            type="button"
            :data-testid="`receipt-filter-${option === '全部' ? 'all' : option === '东' ? 'E' : 'W'}`"
            :aria-pressed="receiptFilter === option"
            @click="receiptFilter = option"
          >
            观察方向：{{ option }}
          </button>
        </div>
      </div>

      <div class="table-scroll">
        <table class="data-table" data-testid="receipt-table">
          <thead>
            <tr>
              <th>复访回执编号</th>
              <th>旧素描编号</th>
              <th>当时观察方向</th>
              <th>复访日期</th>
              <th>回执状态</th>
              <th>查回说明 / 出处</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="row in filteredReceipts"
              :key="row.receipt.id"
              :data-testid="`receipt-row-${row.receipt.receiptNo}`"
              :data-direction="row.receipt.observationDirection"
            >
              <td data-testid="receipt-no">{{ row.receipt.receiptNo }}</td>
              <td>{{ row.receipt.sketchNo }}</td>
              <td>
                <span class="dir-tag" :class="`dir-${row.receipt.observationDirection}`" data-testid="receipt-direction">
                  {{ row.receipt.observationDirection }}
                </span>
              </td>
              <td>{{ row.receipt.revisitDate }}</td>
              <td>{{ row.receipt.status }}</td>
              <td>{{ row.receipt.note }}<template v-if="row.sketch">；出处：{{ row.sketch.source }}</template></td>
            </tr>
            <tr v-if="!filteredReceipts.length">
              <td colspan="6" class="empty-state">该观察方向下没有回执记录</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div
        v-for="row in filteredReceipts.filter((item) => item.sketch)"
        :key="`old-${row.receipt.id}`"
        class="old-sketch-card"
        data-testid="old-sketch-result"
        :data-sketch-no="row.receipt.sketchNo"
        :data-direction="row.receipt.observationDirection"
      >
        <SketchFigure :direction="row.receipt.observationDirection" :structure="row.sketch!.structure" />
        <div class="old-sketch-info">
          <h4>查回旧素描：{{ row.sketch!.title }}</h4>
          <p><strong>旧素描编号：</strong><span data-testid="old-sketch-no">{{ row.receipt.sketchNo }}</span>（回执 {{ row.receipt.receiptNo }}）</p>
          <p><strong>回执当时的观察方向：</strong><span data-testid="old-sketch-direction">{{ row.receipt.observationDirection }}</span> 快照</p>
          <p><strong>岩石类型：</strong>{{ row.sketch!.rockType }}　<strong>朝向：</strong>{{ row.sketch!.orientationLabel }}</p>
          <p><strong>构造：</strong>{{ row.sketch!.structure }}</p>
          <p><strong>出处：</strong>{{ row.sketch!.source }}</p>
        </div>
      </div>
    </section>

    <!-- 原复访单台账：领队可查已撤销 / 待确认退回 -->
    <section class="panel order-panel" data-testid="order-ledger">
      <h3>原复访单台账（领队从原单核对撤销 / 退回）</h3>
      <p class="panel-sub">每张复访单保留进入方向、对应素描、办理时间线与队员核对结论；撤图人与领队均可叫停未出发的复访。</p>

      <div v-if="!data?.orders.length" class="empty-state order-empty" data-testid="order-empty">
        尚无复访单：请先在上方「采样点位待办」或
        <RouterLink class="link" to="/location">采样点位页</RouterLink>
        点击「提交东侧复访」。
      </div>

      <article
        v-for="order in data?.orders ?? []"
        :key="order.id"
        class="order-card"
        :class="`order-status-${order.status}`"
        :id="`order-${order.id}`"
        :data-testid="`order-card-${order.id}`"
        :data-status="order.status"
      >
        <header class="order-card-head">
          <div class="order-id-wrap">
            <h4 data-testid="order-id">{{ order.id }}</h4>
            <span class="order-point">点位 {{ order.pointNo }} · {{ order.pointName }}</span>
          </div>
          <span class="status-pill" :class="orderStatusClass(order.status)" data-testid="order-status">{{ order.status }}</span>
        </header>

        <div class="order-attrs">
          <div><span>进入方向</span><strong class="dir-inline" :class="`dir-${order.entryDirection}`" data-testid="order-direction">{{ order.entryDirection }}</strong></div>
          <div><span>对应素描</span><strong data-testid="order-sketch">{{ order.sketchNo }}（{{ order.sketchDirection }}图）</strong></div>
          <div><span>岩石类型</span><strong>{{ order.rockType }}</strong></div>
          <div><span>素描出处</span><strong class="order-source">{{ order.sketchSource }}</strong></div>
          <div><span>提交人 / 时间</span><strong>{{ order.createdBy }} · {{ order.createdAt }}</strong></div>
          <div v-if="order.claimedBy"><span>领队领单</span><strong>{{ order.claimedBy }} · {{ order.claimedAt }}</strong></div>
        </div>

        <p class="order-verdict" :class="verdictClass(order.status)" data-testid="order-verdict">
          <span class="verdict-label">队员核对：</span>{{ order.verdict }}
        </p>

        <ol class="event-timeline" data-testid="order-events">
          <li v-for="(event, index) in order.events" :key="index" :class="`tone-${event.tone ?? 'info'}`" :data-testid="`order-event-${index}`">
            <span class="event-at">{{ event.at }}</span>
            <span class="event-actor">{{ event.actor }}</span>
            <span class="event-action">{{ event.action }}</span>
            <span class="event-detail">{{ event.detail }}</span>
          </li>
        </ol>

        <div class="order-actions">
          <template v-if="order.status === '待领取'">
            <button class="btn primary" type="button" :data-testid="`claim-order-${order.id}`" @click="handleClaim(order)">
              领队领单（领取任务，尚未出发）
            </button>
            <button class="btn" type="button" :data-testid="`leader-cancel-order-${order.id}`" @click="handleLeaderCancel(order)">
              领队叫停本次复访
            </button>
            <button class="btn danger" type="button" :data-testid="`withdraw-order-basis-${order.id}`" @click="handleWithdrawById(order.sketchId)">
              撤图人撤回依据{{ order.entryDirection }}图
            </button>
          </template>

          <template v-else-if="order.status === '待出发'">
            <button class="btn primary" type="button" :data-testid="`depart-order-${order.id}`" @click="handleDepart(order)">
              领队出发（凭{{ order.entryDirection }}图）
            </button>
            <button class="btn warning" type="button" :data-testid="`leader-cancel-order-${order.id}`" @click="handleLeaderCancel(order)">
              领队叫停（未出发）
            </button>
            <button class="btn danger" type="button" :data-testid="`withdraw-order-basis-${order.id}`" @click="handleWithdrawById(order.sketchId)">
              撤图人撤回依据{{ order.entryDirection }}图
            </button>
          </template>

          <template v-else-if="order.status === '待确认退回'">
            <span class="locked-depart" data-testid="depart-locked">出发已锁定：依据{{ order.entryDirection }}图已撤回，不能以无效图出发</span>
            <button class="btn primary" type="button" :data-testid="`confirm-return-order-${order.id}`" @click="handleConfirmReturn(order)">
              领队确认退回（退出复访）
            </button>
          </template>

          <template v-else>
            <span class="terminal-note" data-testid="order-terminal-note">
              办理已终结：{{ order.status }}<template v-if="order.closedBy"> · 办结人 {{ order.closedBy }}（{{ order.closedAt }}）</template>
            </span>
          </template>
        </div>
      </article>
    </section>

    <!-- 队员核对：撤图人已收回 / 仍需领队退出 -->
    <section class="panel member-panel" data-testid="member-check">
      <h3>队员核对栏</h3>
      <div class="check-list">
        <p v-for="order in data?.orders ?? []" :key="`check-${order.id}`" class="check-line" :data-testid="`member-check-${order.id}`">
          <span class="check-icon" :class="order.status === '已撤销' ? 'icon-bad' : order.status === '待确认退回' ? 'icon-warn' : 'icon-ok'">
            {{ order.status === '已撤销' ? '收' : order.status === '待确认退回' ? '退' : '核' }}
          </span>
          <span>
            <template v-if="order.status === '已撤销'">
              <strong :data-testid="`check-recalled-${order.id}`">撤图人已收回</strong>
              ：{{ order.id }} 的依据{{ order.entryDirection }}图 {{ order.sketchNo }} 已由撤图人收回，复访单已撤销，无需领队退出。
            </template>
            <template v-else-if="order.status === '待确认退回'">
              <strong :data-testid="`check-leader-exit-${order.id}`">仍需领队退出</strong>
              ：{{ order.id }} 领单后依据图被撤回，正在等待领队确认退回。
            </template>
            <template v-else-if="order.status === '已退回'">
              <strong>领队已确认退出</strong>：{{ order.id }} 已退回关闭。
            </template>
            <template v-else-if="order.status === '已叫停'">
              <strong>领队已叫停</strong>：{{ order.id }} 未出发即办结。
            </template>
            <template v-else-if="order.status === '已出发'">
              <strong>复访已出发</strong>：{{ order.id }} 凭有效{{ order.entryDirection }}图出发。
            </template>
            <template v-else>
              {{ order.id }} 当前状态「{{ order.status }}」，依据{{ order.entryDirection }}图有效。
            </template>
          </span>
        </p>
        <p v-if="!(data?.orders.length)" class="panel-sub">暂无复访单，撤图 / 领单的核对结论会出现在这里。</p>
      </div>

      <h4 class="ledger-title">办理台账（按时间倒序）</h4>
      <ul class="ledger-list" data-testid="ledger-list">
        <li v-for="entry in data?.ledger ?? []" :key="entry.seq" :data-testid="`ledger-entry-${entry.seq}`" :class="{ 'ledger-fail': !entry.ok }">
          <span class="ledger-seq">#{{ entry.seq }}</span>
          <span class="ledger-at">{{ entry.at }}</span>
          <span class="ledger-actor">{{ entry.actor }}</span>
          <span class="ledger-op">{{ entry.op }} · {{ entry.target }}</span>
          <span class="ledger-outcome">{{ entry.outcome }}</span>
        </li>
      </ul>
    </section>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'

import RevisitTodoPanel from '@/components/RevisitTodoPanel.vue'
import SketchFigure from '@/components/SketchFigure.vue'
import {
  claimOrder,
  confirmReturnOrder,
  departOrder,
  getCompareData,
  leaderCancelOrder,
  onRevisitChange,
  resetScenario,
  selectBasis,
  submitBySketch,
  withdrawSketch,
} from '@/api/revisit-service'
import type {
  CompareData,
  Direction,
  RevisitActionResult,
  RevisitOrder,
  CompareSketch,
} from '@/data/revisit-types'

const receiptOptions: Array<'全部' | Direction> = ['全部', '东', '西']

const data = ref<CompareData | null>(null)
const feedback = ref<RevisitActionResult | null>(null)
const receiptFilter = ref<'全部' | Direction>('全部')

const currentBasis = computed<CompareSketch | undefined>(() =>
  data.value?.currentSketches.find((sketch) => sketch.basisSelected),
)
const pendingReturnCount = computed(
  () => (data.value?.orders ?? []).filter((order) => order.status === '待确认退回').length,
)
const filteredReceipts = computed(() => {
  const rows = data.value?.receiptRows ?? []
  if (receiptFilter.value === '全部') return rows
  return rows.filter((row) => row.receipt.observationDirection === receiptFilter.value)
})

function reload() {
  data.value = getCompareData()
}

function run(action: () => RevisitActionResult) {
  try {
    feedback.value = action()
  } catch (error) {
    feedback.value = {
      ok: false,
      message: error instanceof Error ? error.message : '办理失败，请重试',
    }
  } finally {
    reload()
  }
}

function handleSelectBasis(sketch: CompareSketch) {
  run(() => selectBasis(sketch.id))
}

function handleSubmitBasis(sketch: CompareSketch) {
  run(() => submitBySketch(sketch.id))
}

function handleWithdraw(sketch: CompareSketch) {
  run(() => withdrawSketch(sketch.id))
}

function handleWithdrawById(sketchId: string) {
  run(() => withdrawSketch(sketchId))
}

function handleClaim(order: RevisitOrder) {
  run(() => claimOrder(order.id))
}

function handleDepart(order: RevisitOrder) {
  run(() => departOrder(order.id))
}

function handleLeaderCancel(order: RevisitOrder) {
  run(() => leaderCancelOrder(order.id))
}

function handleConfirmReturn(order: RevisitOrder) {
  run(() => confirmReturnOrder(order.id))
}

function handleReset() {
  run(() => resetScenario())
}

function orderStatusClass(status: RevisitOrder['status']): string {
  switch (status) {
    case '待领取':
      return 'pill-info'
    case '待出发':
      return 'pill-ok'
    case '待确认退回':
      return 'pill-warn'
    case '已撤销':
    case '已叫停':
      return 'pill-bad'
    case '已退回':
      return 'pill-muted'
    case '已出发':
    case '已完成':
      return 'pill-ok'
    default:
      return 'pill-muted'
  }
}

function verdictClass(status: RevisitOrder['status']): string {
  if (status === '已撤销') return 'verdict-bad'
  if (status === '待确认退回') return 'verdict-warn'
  if (status === '已退回' || status === '已叫停') return 'verdict-muted'
  return 'verdict-info'
}

const unsubscribe = onRevisitChange(() => reload())

onMounted(() => {
  reload()
  if (typeof window !== 'undefined' && window.location.hash.startsWith('#order-')) {
    const id = window.location.hash.slice('#order-'.length)
    requestAnimationFrame(() => {
      document.getElementById(`order-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    })
  }
})

onUnmounted(unsubscribe)
</script>

<style scoped>
.sketch-compare-page {
  display: block;
}
.action-feedback {
  display: flex;
  gap: 10px;
  align-items: flex-start;
  margin: 0 0 14px;
  padding: 11px 14px;
  border-radius: 10px;
  font-size: 13.5px;
  line-height: 1.7;
  border: 1px solid;
}
.action-feedback.is-ok {
  background: #e7f4ec;
  border-color: #9ec7ac;
  color: #16503a;
}
.action-feedback.is-fail {
  background: #fdeceb;
  border-color: #f0b4ae;
  color: #b42318;
}
.feedback-mark {
  flex: 0 0 auto;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  display: inline-grid;
  place-items: center;
  font-weight: 700;
  color: #fff;
  background: currentColor;
  margin-top: 2px;
}
.action-feedback.is-ok .feedback-mark {
  background: #175849;
}
.action-feedback.is-fail .feedback-mark {
  background: #b42318;
}
.stat-text {
  font-size: 17px;
  line-height: 1.4;
}
.basis-bar {
  display: flex;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
  background: linear-gradient(100deg, #eef6ee, #f7f4e8);
  border: 1px solid #bcd3c2;
  border-left: 5px solid #175849;
  border-radius: 12px;
  padding: 14px 16px;
  margin-bottom: 16px;
}
.basis-badge {
  border-radius: 999px;
  padding: 6px 14px;
  font-weight: 700;
  font-size: 14px;
  white-space: nowrap;
  border: 1px solid;
}
.dir-东 {
  background: #dce9cc;
  color: #163e32;
  border-color: #9ec7ac;
}
.dir-西 {
  background: #e8eef7;
  color: #1f4e8c;
  border-color: #a9c2e4;
}
.basis-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 13px;
  color: #344e40;
  flex: 1;
  min-width: 260px;
}
.basis-meta strong {
  font-size: 15px;
}
.basis-source {
  color: var(--muted);
}
.basis-actions {
  margin-left: auto;
}
.compare-board,
.panel {
  background: #fff;
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 16px 18px;
  margin-bottom: 18px;
}
.board-head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 14px;
}
.board-head h3,
.panel h3 {
  margin: 0;
  font-size: 17px;
  color: #163e32;
}
.board-order-hint,
.panel-sub {
  margin: 4px 0 0;
  font-size: 12.5px;
  color: var(--muted);
}
.sketch-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(380px, 1fr));
  gap: 16px;
}
.sketch-card {
  border: 1.5px solid var(--border);
  border-radius: 12px;
  padding: 14px;
  background: #fdfefd;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.sketch-card.is-selected {
  border-color: #175849;
  box-shadow: 0 0 0 3px rgb(23 88 73 / 12%);
}
.sketch-card.is-withdrawn {
  background: #fbf7f6;
  border-style: dashed;
}
.sketch-card-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.dir-badge {
  border-radius: 999px;
  padding: 4px 12px;
  font-size: 13px;
  font-weight: 700;
  border: 1px solid;
}
.status-pill {
  border-radius: 999px;
  padding: 3px 10px;
  font-size: 12px;
  font-weight: 700;
  white-space: nowrap;
}
.pill-ok {
  background: #e3f0e6;
  color: #175849;
}
.pill-bad {
  background: #fdeceb;
  color: #b42318;
}
.pill-warn {
  background: #fdf3e3;
  color: #9a6a1f;
}
.pill-info {
  background: #e8eef7;
  color: #1f4e8c;
}
.pill-muted {
  background: #eef2f7;
  color: #50665e;
}
.sketch-title {
  margin: 0;
  font-size: 16px;
  color: #192e27;
}
.sketch-fields {
  margin: 0;
  display: grid;
  grid-template-columns: 1fr;
  gap: 6px;
}
.sketch-fields div {
  display: grid;
  grid-template-columns: 118px 1fr;
  gap: 8px;
  font-size: 12.5px;
  line-height: 1.6;
}
.sketch-fields dt {
  color: var(--muted);
}
.sketch-fields dd {
  margin: 0;
  color: #1f2937;
}
.basis-selected-note {
  margin: 0;
  background: #eef6ee;
  border: 1px solid #bcd3c2;
  color: #16503a;
  border-radius: 8px;
  padding: 8px 10px;
  font-size: 12.5px;
  line-height: 1.6;
}
.withdrawn-note {
  margin: 0;
  background: #fdeceb;
  border: 1px solid #f0b4ae;
  color: #b42318;
  border-radius: 8px;
  padding: 8px 10px;
  font-size: 12.5px;
  line-height: 1.6;
}
.card-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: auto;
}
.btn.danger {
  border-color: #e3b4ae;
  color: #b42318;
  background: #fff;
}
.btn.danger:hover:not(:disabled) {
  background: #fdeceb;
}
.btn.warning {
  border-color: #e3c98f;
  color: #8a5a12;
  background: #fff;
}
.panel-head-row {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 12px;
}
.receipt-filter {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.filter-chip {
  border: 1px solid var(--border);
  background: #fff;
  border-radius: 999px;
  padding: 6px 14px;
  font-size: 13px;
  cursor: pointer;
  color: #344e40;
}
.filter-chip.active {
  background: #175849;
  border-color: #175849;
  color: #fff;
  font-weight: 700;
}
.old-sketch-card {
  display: grid;
  grid-template-columns: minmax(280px, 380px) 1fr;
  gap: 16px;
  align-items: start;
  margin-top: 14px;
  border: 1px dashed #bcd3c2;
  border-radius: 10px;
  padding: 12px;
  background: #fafcf8;
}
.old-sketch-info h4 {
  margin: 0 0 8px;
  font-size: 15px;
  color: #163e32;
}
.old-sketch-info p {
  margin: 4px 0;
  font-size: 12.5px;
  line-height: 1.7;
}
.order-empty {
  padding: 22px;
  text-align: center;
}
.order-card {
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 14px 16px;
  margin-top: 14px;
  background: #fdfefd;
}
.order-card.order-status-待确认退回 {
  border-color: #e3c98f;
  background: #fffdf7;
}
.order-card.order-status-已撤销 {
  border-color: #f0b4ae;
  background: #fdf7f6;
}
.order-card-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.order-id-wrap h4 {
  margin: 0;
  font-family: 'IBM Plex Mono', monospace;
  font-size: 16px;
  color: #163e32;
}
.order-point {
  font-size: 12px;
  color: var(--muted);
}
.order-attrs {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 8px 18px;
  margin: 12px 0;
}
.order-attrs > div {
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 12.5px;
}
.order-attrs span {
  color: var(--muted);
  font-size: 11.5px;
}
.order-attrs strong {
  color: #1f2937;
  line-height: 1.5;
}
.dir-inline {
  display: inline-block;
  min-width: 22px;
  text-align: center;
  border-radius: 6px;
  padding: 0 8px;
  font-size: 14px;
}
.order-source {
  font-weight: 500;
}
.order-verdict {
  margin: 8px 0 12px;
  padding: 10px 12px;
  border-radius: 8px;
  font-size: 13px;
  line-height: 1.7;
  border: 1px solid;
}
.verdict-label {
  font-weight: 700;
}
.verdict-info {
  background: #eef4f0;
  border-color: #c3d6ca;
  color: #234;
}
.verdict-warn {
  background: #fdf3e3;
  border-color: #e3c98f;
  color: #7a4d10;
}
.verdict-bad {
  background: #fdeceb;
  border-color: #f0b4ae;
  color: #9b1c12;
}
.verdict-muted {
  background: #eef2f7;
  border-color: var(--border);
  color: #50665e;
}
.event-timeline {
  list-style: none;
  margin: 0 0 12px;
  padding: 0;
  border-left: 3px solid #d8e2db;
}
.event-timeline li {
  display: grid;
  grid-template-columns: 132px 150px 150px 1fr;
  gap: 8px;
  padding: 6px 10px;
  font-size: 12px;
  line-height: 1.6;
  border-bottom: 1px dashed #e6ebe7;
}
.event-timeline li:last-child {
  border-bottom: none;
}
.event-at {
  color: var(--muted);
  font-family: 'IBM Plex Mono', monospace;
}
.event-actor {
  color: #344e40;
  font-weight: 600;
}
.event-action {
  color: #175849;
  font-weight: 700;
}
.event-detail {
  color: #4b5563;
}
.tone-bad .event-action {
  color: #b42318;
}
.tone-warn .event-action {
  color: #9a6a1f;
}
.order-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  align-items: center;
}
.locked-depart {
  font-size: 12.5px;
  color: #b42318;
  background: #fdeceb;
  border: 1px dashed #f0b4ae;
  border-radius: 8px;
  padding: 8px 12px;
  margin-right: auto;
}
.terminal-note {
  font-size: 13px;
  color: var(--muted);
}
.member-panel .check-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 10px 0 16px;
}
.check-line {
  display: flex;
  gap: 10px;
  align-items: flex-start;
  margin: 0;
  font-size: 13px;
  line-height: 1.7;
  background: #f8faf8;
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 9px 12px;
}
.check-icon {
  flex: 0 0 auto;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  display: inline-grid;
  place-items: center;
  color: #fff;
  font-weight: 700;
  font-size: 12px;
}
.icon-ok {
  background: #175849;
}
.icon-warn {
  background: #9a6a1f;
}
.icon-bad {
  background: #b42318;
}
.ledger-title {
  margin: 14px 0 8px;
  font-size: 14px;
  color: #163e32;
}
.ledger-list {
  list-style: none;
  margin: 0;
  padding: 0;
  max-height: 320px;
  overflow-y: auto;
  border: 1px solid var(--border);
  border-radius: 8px;
}
.ledger-list li {
  display: grid;
  grid-template-columns: 44px 128px 160px 200px 1fr;
  gap: 8px;
  padding: 7px 10px;
  font-size: 12px;
  line-height: 1.6;
  border-bottom: 1px solid #eef1ee;
}
.ledger-list li:last-child {
  border-bottom: none;
}
.ledger-seq {
  color: var(--muted);
  font-family: 'IBM Plex Mono', monospace;
}
.ledger-at {
  color: var(--muted);
  font-family: 'IBM Plex Mono', monospace;
}
.ledger-actor {
  font-weight: 600;
  color: #344e40;
}
.ledger-op {
  color: #175849;
}
.ledger-outcome {
  color: #4b5563;
}
.ledger-fail .ledger-op,
.ledger-fail .ledger-outcome {
  color: #b42318;
}
@media (max-width: 900px) {
  .old-sketch-card {
    grid-template-columns: 1fr;
  }
  .event-timeline li {
    grid-template-columns: 1fr;
  }
  .ledger-list li {
    grid-template-columns: 1fr;
  }
}
</style>
