// Seeds one development user with realistic planning data for UI screenshots.
// Usage: node seed.mjs <apiBase> <userId> <outJson>
import { writeFileSync } from 'node:fs'
const [api, userId, out] = process.argv.slice(2)
const H = { 'content-type': 'application/json', 'x-tidewell-user-id': userId }
async function call(method, path, body) {
  const r = await fetch(api + '/api/v1' + path, { method, headers: H, body: body ? JSON.stringify(body) : undefined })
  const text = await r.text()
  if (!r.ok) { console.error('SEED FAIL', method, path, r.status, text.slice(0, 300)); return null }
  try { return JSON.parse(text) } catch { return text }
}
const tz = 'Asia/Jakarta'
const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' })
const today = fmt.format(new Date())
const addDays = (d, n) => { const x = new Date(d + 'T00:00:00+07:00'); x.setUTCDate(x.getUTCDate() + n); return fmt.format(x) }
const at = (d, hm) => new Date(`${d}T${hm}:00+07:00`).toISOString()

await fetch(api + '/api/v1/development/session', { method: 'POST', headers: H })
await call('PUT', '/settings', { theme: 'system', automatic_daily_review: false, sidebar_visible: true, sync_conflict_policy: 'ask', expected_version: 1 })
const p1 = await call('POST', '/projects', { name: 'Thesis proposal', outcome: 'Submit a defensible research proposal to my supervisor.', status: 'active', target_date: addDays(today, 21) })
const p2 = await call('POST', '/projects', { name: 'Kernel practice', outcome: 'Write and profile five CUDA kernels from PMPP.', status: 'active', target_date: addDays(today, 40) })
const p3 = await call('POST', '/projects', { name: 'Move to new flat', outcome: 'Settled in before the semester starts.', status: 'planned' })
const T = []
const task = async (b) => { const t = await call('POST', '/tasks', b); if (t) T.push(t); return t }
await task({ title: 'Draft literature review section', project_id: p1?.id, priority: 'high', due_at: at(today, '17:00'), labels: ['writing'] })
await task({ title: 'Email supervisor about meeting slot', project_id: p1?.id, priority: 'medium', due_at: at(addDays(today, -1), '12:00') })
await task({ title: 'Tiled matrix multiply with shared memory', project_id: p2?.id, priority: 'urgent', due_at: at(today, '21:00'), labels: ['cuda', 'pmpp'], scheduled_start: at(today, '14:00'), scheduled_end: at(today, '16:00') })
await task({ title: 'Profile vector add with Nsight Compute', project_id: p2?.id, priority: 'low', due_at: at(addDays(today, 3), '18:00'), labels: ['cuda'] })
await task({ title: 'Compare rent and deposit for two flats', project_id: p3?.id, priority: 'medium', due_at: at(addDays(today, 5), '10:00') })
await task({ title: 'Buy groceries', priority: 'low' })
await task({ title: 'Renew student ID card', priority: 'medium', due_at: at(addDays(today, 1), '09:00'), status: 'in_progress' })
await task({ title: 'Read chapter 4 of Programming Massively Parallel Processors and write a one-page summary of the warp scheduling and latency tolerance sections', priority: 'high', labels: ['reading', 'pmpp'] })
const done = await task({ title: 'Submit DaaS paper', priority: 'high', due_at: at(addDays(today, -2), '08:00') })
if (done) await call('PUT', `/tasks/${done.id}`, { title: done.title, description: done.description ?? '', priority: done.priority, status: 'completed', expected_version: done.version })
if (T[0]) await task({ title: 'Collect five recent papers', project_id: p1?.id, parent_task_id: T[0].id })
if (T[0] && T[2]) await call('PUT', `/daily-plans/${today}/focus`, { task_ids: [T[2].id, T[0].id] })
const cals = await call('GET', '/calendars')
const cal = (cals?.items ?? cals ?? [])[0]
if (cal) {
  await call('POST', '/events', { calendar_id: cal.id, title: 'DAI final exam', starts_at: at(addDays(today, 1), '12:30'), ends_at: at(addDays(today, 1), '14:30'), timezone: tz, location: 'GKU Timur' })
  await call('POST', '/events', { calendar_id: cal.id, title: 'Gym', starts_at: at(today, '07:00'), ends_at: at(today, '08:00'), timezone: tz })
  await call('POST', '/events', { calendar_id: cal.id, title: 'Supervisor meeting', starts_at: at(today, '10:00'), ends_at: at(today, '10:45'), timezone: tz, description: 'Bring the outline.' })
  await call('POST', '/events', { calendar_id: cal.id, title: 'Holiday', starts_at: at(addDays(today, 4), '00:00'), ends_at: at(addDays(today, 5), '00:00'), timezone: tz, all_day: true })
} else console.error('SEED: no calendar', JSON.stringify(cals).slice(0, 200))
await call('POST', '/notes', { title: 'Proposal outline', project_id: p1?.id, markdown: '# Outline\n\n1. Problem\n2. Related work\n3. Method\n\n- [ ] Ask about datasets\n- [x] Pick a topic\n\n> Keep it under 15 pages.\n\n```cuda\n__global__ void add(float *a) {}\n```' })
await call('POST', '/notes', { title: 'Warp scheduling notes', project_id: p2?.id, markdown: 'Latency is hidden by switching between warps. **Occupancy** matters.' })
let group = await call('POST', '/groups', { expected_user_id: userId, roster_notice_version: '2026-11-04', confirm_roster_visibility: true, name: 'IF3070 Kelas 02', timezone: tz })
if (group?.group) group = group.group
if (group?.id) {
  await call('POST', `/groups/${group.id}/assignments`, { expected_user_id: userId, title: 'Tugas Besar 2 report', description: 'Group report, PDF.', due_on: addDays(today, 6), due_time: '23:59', deadline_timezone: tz })
  await call('POST', `/groups/${group.id}/assignments`, { expected_user_id: userId, title: 'Quiz 3 preparation', due_on: addDays(today, 2) })
}
writeFileSync(out, JSON.stringify({ userId, today, groupId: group?.id ?? null, projectId: p1?.id, taskId: T[0]?.id }))
console.log('seeded', JSON.stringify({ today, tasks: T.length, group: group?.id }))
