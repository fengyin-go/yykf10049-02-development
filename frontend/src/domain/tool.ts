import type { EntryRow } from '@/data/types'

export const MODULE = 'tool'
export const ENTITY = '工具'
export const NAME = '工具管理'
export const OPERATION_TERM = "工具确认"
export const FIELDS = ["工具名称", "规格型号", "领用状态", "归还期限", "负责人", "附注"]
export const REQUIRED_FIELDS = ["工具名称", "规格型号", "领用状态"]
export const STATUS_ORDER = ["草稿", "待确认", "已确认", "已撤回"]
export const ACTION_RULES: Record<string, string> = {"工具确认": "已确认", "提交确认": "待确认", "撤回记录": "已撤回"}

export function validate(values: Record<string, string>): string[] {
  return REQUIRED_FIELDS.filter((field) => !values[field]?.trim())
}

export function actionTarget(action: string): string | undefined {
  return ACTION_RULES[action]
}

export function domainSnapshot(rows: EntryRow[]) {
  return {
    module: MODULE,
    entity: ENTITY,
    artifact: `${ENTITY}状态记录`,
    count: rows.length,
    abnormal: rows.filter((row) => row.abnormal).length,
    byStatus: Object.fromEntries(
      STATUS_ORDER.map((status) => [status, rows.filter((row) => row.status === status).length]),
    ),
  }
}
