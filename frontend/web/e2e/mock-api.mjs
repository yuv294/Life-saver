// A tiny stand-in for the FastAPI backend, used by the accessibility checks.
// It returns fixed sample data so the pages look the same on every run and no
// database, Gemini key or Google account is needed. Response shapes follow
// backend/schemas and backend/routers.
import { createServer } from 'node:http'

const PORT = Number(process.env.MOCK_API_PORT || 8000)
const HOUR = 3600_000
const DAY = 24 * HOUR
const iso = (offset) => new Date(Date.now() + offset).toISOString()

function makeTask(n, over) {
  return {
    id: `task-${n}`, user_id: 'dev', description: null, skill_tags: ['analytical'], status: 'pending',
    complexity: 'medium', estimated_hours: 2, actual_hours: null, deadline: null, scheduled_for: null,
    calendar_event_id: null, eisenhower_quadrant: 2, importance: 'medium', urgency: 'medium',
    cascade_severity: 0, reschedule_count: 0, procrastination_trigger: null, depends_on: [],
    created_at: iso(-5 * DAY), updated_at: iso(-DAY), ...over,
  }
}

function seed() {
  return [
    makeTask(1, { title: 'Write the project report', description: 'Draft the results section and tidy up the figures.', eisenhower_quadrant: 1, skill_tags: ['analytical', 'creative'], complexity: 'high', deadline: iso(-2 * DAY), cascade_severity: 2, reschedule_count: 3 }),
    makeTask(2, { title: 'Email the team about the demo', description: 'Share the agenda and the meeting link.', eisenhower_quadrant: 1, skill_tags: ['communicative'], complexity: 'low', estimated_hours: 0.5, deadline: iso(0.5 * DAY) }),
    makeTask(3, { title: 'Prepare interview questions', description: 'Five questions with model answers.', eisenhower_quadrant: 2, skill_tags: ['relational'], deadline: iso(2.5 * DAY), reschedule_count: 1 }),
    makeTask(4, { title: 'File the travel receipts', eisenhower_quadrant: 3, skill_tags: ['administrative'], complexity: 'low', deadline: iso(9 * DAY) }),
    makeTask(5, { title: 'Morning run', eisenhower_quadrant: 4, skill_tags: ['physical'], estimated_hours: 1 }),
    makeTask(6, { title: 'Sketch the landing page', status: 'completed', skill_tags: ['creative'], actual_hours: 3 }),
    makeTask(7, { title: 'Clean the survey data', status: 'completed', skill_tags: ['analytical'], actual_hours: 2.5 }),
    makeTask(8, { title: 'Book the meeting room', status: 'completed', skill_tags: ['administrative'], actual_hours: 0.5 }),
  ]
}

let tasks = seed()
let shields = 2

const energy = () => ['peak', 'high', 'medium', 'low', 'medium', 'high', 'peak', 'low'].map((label, i) => ({
  start: iso(i * HOUR - 60_000), end: iso((i + 1) * HOUR - 60_000), label,
  energy_score: { peak: 0.95, high: 0.75, medium: 0.5, low: 0.25 }[label],
}))

const clusters = () => [
  { name: 'Deep analysis', dominant_skill: 'analytical', skill_tags: ['analytical'], task_ids: ['task-1'], estimated_total_hours: 2 },
  { name: 'Writing and email', dominant_skill: 'communicative', skill_tags: ['communicative'], task_ids: ['task-2'], estimated_total_hours: 1 },
  { name: 'Admin catch-up', dominant_skill: 'administrative', skill_tags: ['administrative'], task_ids: ['task-4'], estimated_total_hours: 2 },
]

function route(method, path, body) {
  const [, id, action] = path.match(/^\/tasks\/([^/]+)(?:\/([^/]+))?$/) || []
  if (path === '/__reset') { tasks = seed(); shields = 2; return { ok: true } }
  if (path === '/tasks/clusters') return { clusters: clusters(), total_tasks: tasks.length }
  if (path === '/tasks/next-session') return { cluster: clusters()[0] }
  if (path === '/tasks' && method === 'GET') return tasks
  if (path === '/tasks' && method === 'POST') {
    const t = makeTask(tasks.length + 1, body)
    tasks = [...tasks, t]
    return t
  }
  if (id) {
    const t = tasks.find((x) => x.id === id)
    if (!t) return null
    if (action === 'complete') return Object.assign(t, { status: 'completed' })
    if (action === 'reschedule') return Object.assign(t, { deadline: body.new_datetime, reschedule_count: t.reschedule_count + 1 })
    if (action === 'context-save') return { breadcrumb: method === 'POST' ? body.raw_brain_dump : 'Finished the intro. Next: describe the dataset.', task_id: id, saved_at: iso(-HOUR) }
    if (action === 'cascade') return { cascade_severity: 2, at_risk_titles: ['Email the team about the demo', 'Prepare interview questions'], critical_path_affected: true }
    if (action === 'reschedule-options') {
      return {
        task_id: id, reschedule_count: t.reschedule_count, no_options: false, no_options_alternatives: [],
        requires_reason: t.reschedule_count >= 2,
        windows: [
          { start: iso(2 * HOUR), end: iso(4 * HOUR), energy_score: 0.9, tasks_displaced: 0, cascade_impact: 0, label: 'peak' },
          { start: iso(DAY), end: iso(DAY + 2 * HOUR), energy_score: 0.7, tasks_displaced: 1, cascade_impact: 2, label: 'high' },
          { start: iso(3 * DAY), end: iso(3 * DAY + 2 * HOUR), energy_score: 0.4, tasks_displaced: 0, cascade_impact: 1, label: 'low' },
        ],
      }
    }
    if (method === 'DELETE') { tasks = tasks.filter((x) => x !== t); return { ok: true } }
    if (method === 'PATCH') return Object.assign(t, body)
    return t
  }
  if (path.endsWith('/procrastination')) return { trigger: 'ambiguity', trigger_explanation: 'The next step is not clear yet.', intervention: 'Write down what finished looks like in one line.', first_step: 'Open the document and write one heading.', estimated_start_minutes: 5 }
  if (path === '/agents/me/morning-brief') return { brief: 'Start with the project report, then send the demo email. Take a short break after lunch.' }
  if (path === '/agents/me/resequence') return { overdue_count: 1, plans: [{ task_id: 'task-1', task_title: 'Write the project report', days_overdue: 2, summary: 'The report is two days overdue and blocks two tasks.', reorder: ['Spend 15 focused minutes on the report', 'Tell the team it is moving'], deprioritize: 'Defer the travel receipts.', critical_path_affected: true }] }
  if (path === '/agents/me/backlog-audit') {
    return { health_score: 72, candidates: [
      { task_id: 'task-4', task_title: 'File the travel receipts', reason: 'Not touched for three weeks', recommendation: 'delegate' },
      { task_id: 'task-5', task_title: 'Morning run', reason: 'No deadline and low importance', recommendation: 'abandon' },
    ] }
  }
  if (path === '/schedule/energy-windows') return { windows: energy(), hours_shown: 8 }
  if (path === '/calendar/vacation-finder') {
    return { windows: [
      { start: iso(12 * DAY), end: iso(15 * DAY), duration_days: 3, blast_radius: 0, recommendation: 'Nothing is due. A good time to step away.' },
      { start: iso(30 * DAY), end: iso(34 * DAY), duration_days: 4, blast_radius: 1, tasks_at_risk: ['File the travel receipts'], recommendation: 'One small task would wait for you.' },
    ] }
  }
  if (path === '/users/me/streak') return { streak_count: 8, recovery_days_remaining: shields }
  if (path === '/users/me/recovery-day') { shields = Math.max(0, shields - 1); return { days_remaining: shields } }
  if (path === '/users/me/planning-summary') return { overall_inflation: 1.4, sample_count: 3, per_skill: { analytical: { inflation: 1.25, count: 1 }, creative: { inflation: 1.5, count: 1 }, administrative: { inflation: 0.5, count: 1 } } }
  return null
}

createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', req.headers.origin || '*')
  res.setHeader('Access-Control-Allow-Headers', 'content-type, authorization')
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE')
  if (req.method === 'OPTIONS') return res.writeHead(204).end()
  let raw = ''
  req.on('data', (c) => { raw += c })
  req.on('end', () => {
    const path = new URL(req.url, 'http://mock').pathname
    if (path === '/health') return res.writeHead(200).end('ok')
    let body = {}
    try { body = raw ? JSON.parse(raw) : {} } catch { /* multipart voice upload */ }
    const out = route(req.method, path, body)
    res.writeHead(out === null ? 404 : 200, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify(out ?? { detail: 'Not found' }))
  })
}).listen(PORT, 'localhost', () => console.log(`mock API on http://localhost:${PORT}`))
