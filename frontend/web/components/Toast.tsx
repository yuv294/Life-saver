'use client'
import { createContext, useContext, useState, useCallback, ReactNode } from 'react'
import { motion, AnimatePresence } from 'framer-motion'

type ToastType = 'success' | 'error' | 'info'
interface ToastItem { id: number; msg: string; type: ToastType }

const ToastCtx = createContext<{
  /** Show a message on screen, and have screen readers read it. */
  toast: (msg: string, type?: ToastType) => void
  /** Read a message to screen readers only, for changes sighted users can already see. */
  announce: (msg: string) => void
}>({ toast: () => {}, announce: () => {} })

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])
  let idRef = 0

  const toast = useCallback((msg: string, type: ToastType = 'info') => {
    const id = ++idRef
    setItems(p => [...p, { id, msg, type }])
    setTimeout(() => setItems(p => p.filter(i => i.id !== id)), 4000)
  }, [])

  const [spoken, setSpoken] = useState('')
  const announce = useCallback((msg: string) => {
    setSpoken('')  // clear first, so repeating the same message is read again
    setTimeout(() => setSpoken(msg), 100)
  }, [])

  const icons: Record<ToastType, string> = { success: '✓', error: '!', info: 'i' }
  const colors: Record<ToastType, string> = {
    success: 'var(--ink-sage)',
    error:   'var(--ink-coral)',
    info:    'var(--ink-blue)',
  }

  return (
    <ToastCtx.Provider value={{ toast, announce }}>
      {children}
      <div role="status" aria-live="polite" className="sr-only">{spoken}</div>
      <div role="status" aria-live="polite" className="fixed bottom-6 left-6 z-50 flex flex-col gap-2 pointer-events-none">
        <AnimatePresence>
          {items.map(i => (
            <motion.div
              key={i.id}
              initial={{ opacity: 0, x: -20, scale: 0.95 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.25 }}
              className="pointer-events-auto card px-4 py-3 flex items-center gap-3 max-w-xs"
            >
              <span aria-hidden="true" className="text-sm font-bold flex-shrink-0" style={{ color: colors[i.type] }}>{icons[i.type]}</span>
              <span className="text-sm" style={{ color: 'var(--text)' }}>{i.type === 'error' && <span className="sr-only">Error: </span>}{i.msg}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastCtx.Provider>
  )
}

export const useToast = () => useContext(ToastCtx)
