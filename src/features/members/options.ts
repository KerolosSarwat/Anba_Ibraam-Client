import { toOptions } from '../../types/labels'

/** يضيف القيمة المخزنة إذا لم تكن ضمن القائمة حتى لا تُمسح عند التعديل */
export function withCurrent(map: Record<string, string>, current?: string | null) {
  const options = toOptions(map)
  return current && !(current in map) ? [...options, { value: current, label: current }] : options
}
