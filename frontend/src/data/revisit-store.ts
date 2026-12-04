import { buildRevisitSeed } from './q8-scenario'
import type { RevisitState } from './revisit-types'

/**
 * 素描对照 / 复访办理的独立持久化切片。
 * 与既有 field-sampler:entries（各业务模块 EntryRow）分开存放，
 * 但 Q8 点位行与地质素描镜像行仍写入 entries，保证采样点位 / 地质素描页面可见。
 */
const STORAGE_KEY = 'field-sampler:revisit:v1'
const ENTRIES_KEY = 'field-sampler:entries'

let cache: RevisitState | null = null

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

function readStorage(): RevisitState {
  const fallback = buildRevisitSeed()
  if (typeof window === 'undefined' || !window.localStorage) {
    return fallback
  }
  const raw = window.localStorage.getItem(STORAGE_KEY)
  const entriesRaw = window.localStorage.getItem(ENTRIES_KEY)
  // 按 README 约定清掉 field-sampler:entries（或全新浏览器上下文）时，
  // 对照场景切片也一并回到 Q8 初始播种，避免旧复访单残留到新验收场景。
  if (!raw || entriesRaw === null) {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fallback))
    return fallback
  }
  try {
    const parsed = JSON.parse(raw) as Partial<RevisitState>
    // 简单的版本/结构兜底：缺关键字段时重新播种。
    if (!parsed || !Array.isArray(parsed.sketches) || !Array.isArray(parsed.todos)) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fallback))
      return fallback
    }
    return { ...fallback, ...parsed } as RevisitState
  } catch {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fallback))
    return fallback
  }
}

export function loadRevisitState(): RevisitState {
  if (cache === null) {
    cache = readStorage()
  }
  return cache
}

export function saveRevisitState(state: RevisitState): void {
  cache = state
  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  }
}

/** 在一次同步事务里读取—修改—落盘，保证「撤图 + 领单」等并发提交不会产生交叉写。 */
export function mutateRevisit<T>(mutator: (state: RevisitState) => T): T {
  const state = loadRevisitState()
  const result = mutator(state)
  saveRevisitState(state)
  return result
}

export function resetRevisitState(): RevisitState {
  const fresh = buildRevisitSeed()
  saveRevisitState(fresh)
  return clone(fresh)
}

export function revisitStorageKey(): string {
  return STORAGE_KEY
}
