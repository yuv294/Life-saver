'use client'
import { createContext, useContext, useEffect, useState, ReactNode } from 'react'
import { MotionConfig } from 'framer-motion'

const KEY = 'ls-motion'

const MotionCtx = createContext<{ motionOff: boolean; systemReduced: boolean; toggle: () => void }>({
  motionOff: false, systemReduced: false, toggle: () => {},
})

/**
 * Motion is off when the operating system asks for reduced motion, or when the user
 * presses "Pause motion" in the header. Sets data-motion on <html> for the CSS rules.
 */
export function MotionProvider({ children }: { children: ReactNode }) {
  const [paused, setPaused] = useState(false)
  const [systemReduced, setSystemReduced] = useState(false)

  useEffect(() => {
    setPaused(localStorage.getItem(KEY) === 'paused')
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setSystemReduced(mq.matches)
    update()
    mq.addEventListener('change', update)
    return () => mq.removeEventListener('change', update)
  }, [])

  const motionOff = paused || systemReduced
  useEffect(() => {
    document.documentElement.setAttribute('data-motion', motionOff ? 'off' : 'on')
  }, [motionOff])

  const toggle = () => {
    const next = !paused
    setPaused(next)
    localStorage.setItem(KEY, next ? 'paused' : 'on')
  }

  return (
    <MotionCtx.Provider value={{ motionOff, systemReduced, toggle }}>
      <MotionConfig reducedMotion={motionOff ? 'always' : 'user'}>{children}</MotionConfig>
    </MotionCtx.Provider>
  )
}

export const useMotionPref = () => useContext(MotionCtx)
