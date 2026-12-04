<template>
  <section class="revisit-todo-panel" data-testid="location-revisit-panel" aria-label="采样点位复访待办">
    <div class="todo-panel-head">
      <div>
        <h3 class="todo-panel-title">采样点位待办 · Q8 复访依据采用同步</h3>
        <p class="todo-panel-hint">
          点位经办从「素描对照视图」领取复访依据后，采用结果同步到这里；从本面板提交的东侧复访会记录进入方向「东」，并绑定对应素描。
        </p>
      </div>
      <RouterLink class="btn" data-testid="todo-open-compare" to="/sketch-compare">打开素描对照视图</RouterLink>
    </div>

    <div class="table-scroll">
      <table class="data-table todo-table">
        <thead>
          <tr>
            <th>采样点位</th>
            <th>复访待办</th>
            <th>进入方向</th>
            <th>对应素描</th>
            <th>同步状态</th>
            <th>办理</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="todo in todos"
            :key="todo.id"
            :data-testid="`todo-row-${todo.id}`"
            :data-status="todo.status"
          >
            <td>{{ todo.pointNo }} · {{ todo.pointName }}</td>
            <td>{{ todo.title }}</td>
            <td>
              <span class="dir-tag" :class="`dir-${todo.direction}`" :data-testid="`todo-direction-${todo.direction}`">
                {{ todo.direction }}
              </span>
            </td>
            <td>
              <span :data-testid="`todo-sketch-${todo.direction}`">{{ todo.sketchNo }}（{{ todo.direction }}图）</span>
            </td>
            <td>
              {{ todo.status }}
              <span v-if="todo.orderId" class="todo-order-link">复访单 {{ todo.orderId }}</span>
            </td>
            <td class="row-actions">
              <button
                class="btn primary"
                type="button"
                :data-testid="`submit-revisit-${todo.direction === '东' ? 'E' : 'W'}`"
                @click="handleClick(todo)"
              >
                {{ todo.status === '已提交' ? '查看原复访单' : `提交${todo.direction}侧复访` }}
              </button>
            </td>
          </tr>
          <tr v-if="!todos.length">
            <td colspan="6" class="empty-state">暂无同步的复访待办，可先在素描对照视图领取复访依据</td>
          </tr>
        </tbody>
      </table>
    </div>

    <p
      v-if="feedback"
      class="todo-feedback"
      :class="feedback.ok ? 'is-ok' : 'is-fail'"
      role="alert"
      data-testid="todo-feedback"
      :data-ok="String(feedback.ok)"
    >
      {{ feedback.message }}
    </p>
  </section>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { useRouter } from 'vue-router'

import { getCompareData, onRevisitChange, submitTodo } from '@/api/revisit-service'
import type { RevisitActionResult, RevisitTodo } from '@/data/revisit-types'

const router = useRouter()
const todos = ref<RevisitTodo[]>([])
const feedback = ref<RevisitActionResult | null>(null)

function reload() {
  todos.value = getCompareData().todos
}

function handleClick(todo: RevisitTodo) {
  if (todo.status === '已提交' && todo.orderId) {
    void router.push({ path: '/sketch-compare', hash: `#order-${todo.orderId}` })
    return
  }
  const result = submitTodo(todo.id)
  feedback.value = result
  reload()
}

const unsubscribe = onRevisitChange(() => reload())
onMounted(reload)
onUnmounted(unsubscribe)
</script>

<style scoped>
.revisit-todo-panel {
  background: #fff;
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 14px 16px;
  margin: 0 0 16px;
}
.todo-panel-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 10px;
}
.todo-panel-title {
  margin: 0 0 4px;
  font-size: 16px;
  color: #163e32;
}
.todo-panel-hint {
  margin: 0;
  font-size: 12.5px;
  color: var(--muted);
  line-height: 1.7;
  max-width: 760px;
}
.todo-table {
  box-shadow: none;
}
.dir-tag {
  display: inline-block;
  min-width: 26px;
  text-align: center;
  border-radius: 999px;
  padding: 2px 10px;
  font-weight: 700;
  font-size: 13px;
}
.dir-东 {
  background: #e3f0e6;
  color: #175849;
  border: 1px solid #9ec7ac;
}
.dir-西 {
  background: #e8eef7;
  color: #1f4e8c;
  border: 1px solid #a9c2e4;
}
.todo-order-link {
  display: block;
  color: var(--brand);
  font-size: 12px;
}
.todo-feedback {
  margin: 10px 0 0;
  padding: 9px 12px;
  border-radius: 8px;
  font-size: 13px;
  line-height: 1.7;
}
.todo-feedback.is-ok {
  background: #e7f4ec;
  color: #16503a;
  border: 1px solid #9ec7ac;
}
.todo-feedback.is-fail {
  background: #fdeceb;
  color: #b42318;
  border: 1px solid #f0b4ae;
}
</style>
