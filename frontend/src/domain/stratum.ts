import type { EntryRow } from '@/data/types'

export const MODULE = 'stratum'
export const ENTITY = '地层'
export const NAME = '地层描述'
export const OPERATION_TERM = "地层确认"
export const FIELDS = ["描述编号", "地层深度", "岩性类型", "颜色特征", "负责人", "附注"]
export const REQUIRED_FIELDS = ["描述编号", "地层深度", "岩性类型"]
export const STATUS_ORDER = ["草稿", "待确认", "已确认", "已撤回"]
export const ACTION_RULES: Record<string, string> = {"地层确认": "已确认", "提交确认": "待确认", "撤回记录": "已撤回"}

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
