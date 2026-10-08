export type ToastType = 'ok' | 'heart' | 'bell' | 'dice' | 'check' | 'download'

export interface ToastItem {
  id: number
  message: string
  type: ToastType
  leaving?: boolean
}

let seq = 0

const toasts = ref<ToastItem[]>([])
const VISIBLE_MS = 2400
const LEAVE_MS = 420

/**
 * 全局情绪气泡：toast 单例状态由应用共享，ToastHost 负责渲染。
 */
export function useToast() {
  function toast(message: string, type: ToastType = 'ok') {
    const id = ++seq
    toasts.value.push({ id, message, type })
    setTimeout(() => dismiss(id), VISIBLE_MS)
  }

  function dismiss(id: number) {
    const item = toasts.value.find(t => t.id === id)
    if (!item || item.leaving)
      return
    item.leaving = true
    setTimeout(() => {
      toasts.value = toasts.value.filter(t => t.id !== id)
    }, LEAVE_MS)
  }

  return {
    toasts,
    toast,
    dismiss,
  }
}
