'use client'
import { useState, useEffect, useCallback } from 'react'
import { motion } from 'framer-motion'
import Nav from '@/components/Nav'
import AuthGate from '@/components/AuthGate'
import TaskCard from '@/components/TaskCard'
import CreateTaskModal from '@/components/CreateTaskModal'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/auth-context'
import { Task } from '@/lib/types'

type Filter = 'all' | 'pending' | 'completed' | 'do_first' | 'schedule'

export default function TasksPage() {
  const { token } = useAuth()
  const [tasks, setTasks] = useState<Task[]>([])
  const [filter, setFilter] = useState<Filter>('pending')
  const [createOpen, setCreateOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [auditResult, setAuditResult] = useState<any>(null)
  const [auditLoading, setAuditLoading] = useState(false)

  const load = useCallback(async () => {
    if (!token) return
    setLoading(true)
    try {
      const t = await api.getTasks(token)
      setTasks(t)
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => { load() }, [load])

  const filtered = tasks.filter(t => {
    if (filter === 'all') return true
    if (filter === 'pending') return t.status === 'pending' || t.status === 'in_progress'
    if (filter === 'completed') return t.status === 'completed'
    if (filter === 'do_first') return t.eisenhower_quadrant === 1
    if (filter === 'schedule') return t.eisenhower_quadrant === 2
    return true
  })

  // Group by dominant skill tag
  const byCluster = new Map<string, Task[]>()
  for (const t of filtered) {
    const key = (t.skill_tags && t.skill_tags[0]) || 'general'
    if (!byCluster.has(key)) byCluster.set(key, [])
    byCluster.get(key)!.push(t)
  }

  const runAudit = async () => {
    if (!token) return
    setAuditLoading(true)
    try {
      const r = await api.runBacklogAudit(token)
      setAuditResult(r)
    } finally {
      setAuditLoading(false)
    }
  }

  const applyAudit = async (taskId: string, action: 'abandon' | 'delegate' | 'defer') => {
    if (!token) return
    try {
      if (action === 'defer') {
        const d = new Date(Date.now() + 14 * 86400000).toISOString()
        await api.updateTask(token, taskId, { deadline: d })
      } else {
        // abandon + delegate both leave the active backlog
        await api.updateTask(token, taskId, { status: 'abandoned' })
      }
      // drop the handled candidate from the panel + refresh list
      setAuditResult((r: any) => r ? { ...r, candidates: r.candidates.filter((c: any) => c.task_id !== taskId) } : r)
      load()
    } catch {}
  }

  const FILTERS: { key: Filter; label: string }[] = [
    { key: 'pending', label: 'Active' },
    { key: 'do_first', label: 'Do First' },
    { key: 'schedule', label: 'Schedule' },
    { key: 'completed', label: 'Done' },
    { key: 'all', label: 'All' },
  ]

  return (
    <div className="min-h-screen">
      <Nav />
      <AuthGate>
        <main id="main" tabIndex={-1} className="max-w-3xl mx-auto px-6 pb-24">
          {/* Header */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            className="mt-6 mb-7"
          >
            <div className="flex items-end justify-between">
              <div>
                <h1 className="text-4xl font-bold text-navy" style={{ fontFamily: 'Fraunces, serif' }}>
                  Your tasks
                </h1>
                <p className="text-subtle text-sm font-body mt-1 font-light">
                  {tasks.filter(t => t.status !== 'completed').length} remaining · {tasks.filter(t => t.status === 'completed').length} complete
                </p>
              </div>
              <button
                onClick={runAudit}
                disabled={auditLoading}
                className="text-sm font-semibold text-white font-body rounded-xl px-4 py-2.5 transition-transform hover:-translate-y-0.5 disabled:opacity-60 flex items-center gap-2"
                style={{ background: 'var(--btn-blue)', boxShadow: '0 4px 16px rgba(109,143,216,0.4)' }}
              >
                {auditLoading ? 'Auditing…' : <><span aria-hidden="true">✦</span> Audit backlog</>}
              </button>
            </div>
          </motion.div>

          {/* Audit result */}
          {auditResult && auditResult.candidates?.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              className="glass-card p-5 mb-5 border border-amber/30"
            >
              <div className="flex items-center gap-2 mb-3">
                <span aria-hidden="true">🌊</span>
                <h2 className="text-sm font-medium text-navy font-body">Backlog health: {auditResult.health_score}/100</h2>
              </div>
              <div className="space-y-3">
                {auditResult.candidates.slice(0, 5).map((c: any) => (
                  <div key={c.task_id} className="border-b border-navy/5 last:border-0 pb-3 last:pb-0">
                    <div className="flex items-start gap-2 mb-1.5">
                      <span className={`text-xs font-medium px-2 py-0.5 rounded-full font-body ${c.recommendation === 'abandon' ? 'bg-coral/10 text-ink-coral' : 'bg-amber/10 text-ink-amber'}`}>
                        {c.recommendation}
                      </span>
                      <span className="text-xs text-muted font-body flex-1">{c.task_title} — {c.reason}</span>
                    </div>
                    <div className="flex gap-1.5 pl-1">
                      {(['abandon', 'delegate', 'defer'] as const).map(a => (
                        <button
                          key={a}
                          onClick={() => applyAudit(c.task_id, a)}
                          className={`text-[11px] font-body px-2.5 py-1 rounded-lg transition-all hover:-translate-y-0.5 ${a === c.recommendation ? 'text-white' : 'text-muted glass-card'}`}
                          style={a === c.recommendation ? { background: a === 'abandon' ? 'var(--btn-coral)' : 'var(--btn-blue)' } : {}}
                        >
                          <span aria-hidden="true">{a === 'abandon' ? '🗑' : a === 'delegate' ? '🤝' : '⏳'}</span>{' '}
                          {a === 'abandon' ? 'Abandon' : a === 'delegate' ? 'Delegate' : 'Defer 2w'}
                          <span className="sr-only">: {c.task_title}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {/* Filters */}
          <div role="group" aria-label="Filter tasks" className="flex gap-2 mb-5 -mx-1.5 overflow-x-auto p-1.5">
            {FILTERS.map(f => (
              <button
                key={f.key}
                onClick={() => setFilter(f.key)}
                aria-pressed={filter === f.key}
                className={`flex-shrink-0 px-4 py-1.5 rounded-2xl text-sm font-medium font-body transition-all duration-200 ${filter === f.key ? 'text-white' : 'text-muted hover:text-navy glass-card'}`}
                style={filter === f.key ? {
                  background: 'var(--btn-blue)',
                  boxShadow: '0 2px 12px rgba(109,143,216,0.3)',
                } : {}}
              >
                {f.label}
              </button>
            ))}
          </div>

          {/* Task groups */}
          {loading && tasks.length === 0 ? (
            <div role="status" className="flex justify-center py-16">
              <span className="sr-only">Loading tasks</span>
              <div className="w-8 h-8 rounded-full border-2 border-night-blue/20 border-t-night-blue animate-spin" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="glass-card p-12 text-center">
              <div aria-hidden="true" className="text-3xl mb-3 opacity-30">✦</div>
              <p className="text-subtle text-sm font-body">Nothing here yet</p>
            </div>
          ) : (
            <div className="space-y-8">
              {Array.from(byCluster.entries()).map(([cluster, clusterTasks], gi) => (
                <motion.div
                  key={cluster}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: gi * 0.1, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                >
                  <div className="flex items-center gap-2 mb-3">
                    <div className="constellation-dot" style={{ width: 5, height: 5 }} />
                    <h2 className="text-xs font-medium text-subtle tracking-widest uppercase font-body">
                      {cluster}
                    </h2>
                    <div className="h-px flex-1 bg-navy/5" />
                    <span className="text-[10px] text-subtle font-body">{clusterTasks.length}<span className="sr-only"> task{clusterTasks.length === 1 ? '' : 's'}</span></span>
                  </div>
                  <div className="space-y-3">
                    {clusterTasks.map(t => (
                      <TaskCard key={t.id} task={t} onUpdate={load} />
                    ))}
                  </div>
                </motion.div>
              ))}
            </div>
          )}

        <motion.button
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ delay: 0.5, type: 'spring', stiffness: 260, damping: 20 }}
          whileHover={{ scale: 1.08, y: -2 }}
          whileTap={{ scale: 0.95 }}
          onClick={() => setCreateOpen(true)}
          className="fixed bottom-8 right-8 w-14 h-14 rounded-full text-white text-xl flex items-center justify-center z-20 animate-glow-pulse"
          style={{
            background: 'var(--btn-blue)',
            boxShadow: '0 6px 24px rgba(109, 143, 216, 0.45)',
          }}
          aria-label="Add task"
        >
          <span aria-hidden="true">+</span>
        </motion.button>
        </main>

        <CreateTaskModal open={createOpen} onClose={() => setCreateOpen(false)} onCreated={load} />
      </AuthGate>
    </div>
  )
}
