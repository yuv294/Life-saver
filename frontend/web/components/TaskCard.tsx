'use client'
import { useState, useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import { Task, quadrantInfo, skillColor } from '@/lib/types'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/auth-context'
import { useToast } from './Toast'
import ProcrastinationInsight from './ProcrastinationInsight'
import ContextSave from './ContextSave'
import RescheduleModal from './RescheduleModal'
import CascadeBadge from './CascadeBadge'
import CompletionBurst from './CompletionBurst'

// Same words as the Difficulty field in the Add task form.
const COMPLEXITY_LABEL: Record<string, string> = { low: 'Easy', medium: 'Medium', high: 'Hard' }

const COMPLEXITY_DOTS: Record<string, string> = {
  low: '#7EBF95',
  medium: '#F5C96A',
  high: '#E8A090',
}

interface Props {
  task: Task
  onUpdate?: () => void
  compact?: boolean
}

export default function TaskCard({ task, onUpdate, compact = false }: Props) {
  const { token } = useAuth()
  const { announce } = useToast()
  const q = quadrantInfo(task.eisenhower_quadrant)
  const [reschedOpen, setReschedOpen] = useState(false)
  const [celebrating, setCelebrating] = useState(false)
  const isComplete = task.status === 'completed'

  // Completing a task can remove its card from the list, and keyboard focus with it.
  // Send focus to the page content so the user isn't thrown back to the top.
  const justCompleted = useRef(false)
  useEffect(() => () => {
    if (!justCompleted.current) return
    requestAnimationFrame(() => {
      if (document.activeElement === document.body) document.getElementById('main')?.focus({ preventScroll: true })
    })
  }, [])

  const handleComplete = async () => {
    if (!token || celebrating || isComplete) return
    try {
      await api.completeTask(token, task.id)
      justCompleted.current = true
      announce(`Task completed: ${task.title}`)
      setCelebrating(true)  // burst plays, then refreshes via onDone
    } catch {}
  }

  const handleStart = async () => {
    if (!token) return
    try {
      await api.updateTask(token, task.id, { status: 'in_progress' })
      onUpdate?.()
    } catch {}
  }

  const daysUntil = task.deadline
    ? Math.ceil((new Date(task.deadline).getTime() - Date.now()) / 86400000)
    : null

  return (
    <motion.div
      whileHover={{ y: -3, boxShadow: '0 8px 32px rgba(109,143,216,0.14)' }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
      className="glass-card p-5 group cursor-default relative"
    >
      {celebrating && (
        <CompletionBurst onDone={() => { setCelebrating(false); onUpdate?.() }} />
      )}
      <div className="flex items-start gap-3">
        {/* Complete checkbox */}
        <button
          onClick={handleComplete}
          aria-disabled={isComplete}
          className={`mt-0.5 flex-shrink-0 w-5 h-5 rounded-full border-2 transition-all duration-200 flex items-center justify-center ${isComplete ? 'border-ink-sage cursor-default' : 'border-[var(--control-edge)] hover:border-sage hover:bg-sage/10'}`}
          title={isComplete ? 'Completed' : 'Mark complete'}
          aria-label={`${isComplete ? 'Completed' : 'Mark complete'}: ${task.title}`}
        >
          {isComplete
            ? <span aria-hidden="true" className="text-[11px] leading-none font-bold text-ink-sage">✓</span>
            : <div className="w-2 h-2 rounded-full bg-transparent group-hover:bg-sage transition-colors duration-200" />}
        </button>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <h3 className={`font-medium text-navy truncate font-body ${compact ? 'text-[14px]' : 'text-[15px]'}`}>
              {task.title}
            </h3>
          </div>

          {!compact && task.description && (
            <p className="text-subtle text-[13px] font-body font-light mb-3 line-clamp-2 leading-relaxed">
              {task.description}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {/* Quadrant badge */}
            {q && (
              <span
                className="skill-badge"
                style={{ background: q.bg, color: q.dot }}
              >
                {q.label}
              </span>
            )}

            {/* Skill tags */}
            {(task.skill_tags || []).slice(0, 3).map(skill => {
              const c = skillColor(skill)
              return (
                <span key={skill} className="skill-badge" style={{ background: c.bg, color: c.fg }}>
                  {skill}
                </span>
              )
            })}

            {/* Complexity dot */}
            <div className="flex items-center gap-1">
              <div
                aria-hidden="true"
                className="w-2 h-2 rounded-full"
                style={{ background: COMPLEXITY_DOTS[task.complexity] || '#B8A9D4' }}
              />
              <span className="text-[11px] text-subtle font-body">{COMPLEXITY_LABEL[task.complexity] && `${COMPLEXITY_LABEL[task.complexity]} · `}{task.estimated_hours}h</span>
            </div>

            {/* Deadline */}
            {daysUntil !== null && (
              <span className={`text-[11px] font-body ${daysUntil <= 1 ? 'text-ink-coral font-medium' : daysUntil <= 3 ? 'text-ink-amber' : 'text-subtle'}`}>
                {daysUntil === 0 ? 'today' : daysUntil < 0 ? (
                  <><span aria-hidden="true">⚠ </span>overdue</>
                ) : (
                  <><span aria-hidden="true">{daysUntil}d</span><span className="sr-only">due in {daysUntil} day{daysUntil === 1 ? '' : 's'}</span></>
                )}
              </span>
            )}

            {/* Rescheduled */}
            {task.reschedule_count > 0 && (
              <span className="text-[11px] text-subtle font-body"><span aria-hidden="true">↺ {task.reschedule_count}</span><span className="sr-only">moved {task.reschedule_count} time{task.reschedule_count === 1 ? '' : 's'}</span></span>
            )}
          </div>
        </div>
      </div>

      {/* Cascade — click to see which tasks this blocks */}
      <CascadeBadge taskId={task.id} severity={task.cascade_severity || 0} />

      {/* Procrastination insight + context save + reschedule — only on full active cards */}
      {!compact && task.status !== 'completed' && task.status !== 'abandoned' && (
        <>
          <ProcrastinationInsight taskId={task.id} onStartFirstStep={handleStart} />
          <ContextSave taskId={task.id} />
          <button
            onClick={() => setReschedOpen(true)}
            className="mt-2 text-[11px] font-body text-subtle hover:text-navy transition-colors flex items-center gap-1.5"
          >
            <span aria-hidden="true">🗓️</span> Reschedule<span className="sr-only">: {task.title}</span>
          </button>
          <RescheduleModal
            task={task}
            open={reschedOpen}
            onClose={() => setReschedOpen(false)}
            onDone={() => onUpdate?.()}
          />
        </>
      )}
    </motion.div>
  )
}
