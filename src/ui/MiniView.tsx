import { useState } from 'react'
import { safeColor } from '../domain/categories'
import { descendantsOf, inDaily, isOverdue, sortTasks } from '../domain/placement'
import type { ISODate, Snapshot, Task } from '../domain/types'

/** How many tasks the mini view lists before "+N more". */
export const MINI_LIMIT = 8

interface Props {
  data: Snapshot
  today: ISODate
  /** Where it is shown: the compact in-window view, or the always-on-top panel. */
  place: 'window' | 'pip'
  busy: boolean
  error: string | null
  /** Non-error status, e.g. offline. */
  notice: string | null
  toast: string | null
  onComplete: (t: Task) => Promise<boolean>
  onOpen: (t: Task) => void
  /** Saves one task due today; resolves to an error message, or null when saved. */
  onAdd: (title: string) => Promise<string | null>
  onFull: () => void
  onPopOut?: () => void
  /** Shown while the first click in the window will pop the panel out. */
  autoPopOutHint?: boolean
}

/**
 * Compact "what do I need to do now" view: overdue + due today, complete with
 * one click, one-line add (due today). Everything else opens the full app.
 */
export function MiniView({ data, today, place, busy, error, notice, toast, onComplete, onOpen, onAdd, onFull, onPopOut, autoPopOutHint }: Props) {
  const tasks = sortTasks(data.tasks.filter((t) => inDaily(t, today)), today)
  const overdue = tasks.filter((t) => isOverdue(t, today)).length
  const shown = tasks.slice(0, MINI_LIMIT)
  const [title, setTitle] = useState('')
  const [addError, setAddError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [confirmId, setConfirmId] = useState<string | null>(null)

  const add = async () => {
    if (!title.trim()) return setAddError('Type a title first.')
    setSaving(true)
    try {
      const err = await onAdd(title)
      setAddError(err)
      if (!err) setTitle('')
    } finally {
      setSaving(false)
    }
  }

  /** A task with open subtasks asks first (completing it completes them too). */
  const complete = (t: Task, confirmed = false) => {
    if (!confirmed && descendantsOf(data.tasks, t.id).length > 0) return setConfirmId(t.id)
    setConfirmId(null)
    void onComplete(t)
  }

  return (
    <div className={`mini mini-${place}`}>
      {autoPopOutHint && (
        <div className="mini-notice small" role="status">
          Click anywhere to pop out an always-on-top panel.
        </div>
      )}
      <header className="mini-head">
        <div>
          <div className="mini-title">Today</div>
          <div className="mini-sub muted small">
            <span className="mono">{today}</span> · {tasks.length} to do
            {overdue > 0 && <span className="mini-overdue"> · {overdue} overdue</span>}
          </div>
        </div>
        <div className="mini-actions">
          {onPopOut && (
            <button className="btn small" onClick={onPopOut} title="Keep a small Today panel on top of other windows">
              Pop out
            </button>
          )}
          <button className="btn small" onClick={onFull}>
            Full app
          </button>
        </div>
      </header>

      <form
        className="mini-add"
        onSubmit={(e) => {
          e.preventDefault()
          void add()
        }}
      >
        <input
          type="text"
          aria-label="New task due today"
          placeholder="Add a task for today…"
          value={title}
          maxLength={500}
          onChange={(e) => setTitle(e.target.value)}
        />
        <button className="btn small primary" type="submit" disabled={saving}>
          {saving ? '…' : 'Add'}
        </button>
      </form>
      {addError && (
        <div className="field-error" role="alert">
          {addError}
        </div>
      )}
      {notice && (
        <div className="mini-notice small" role="status">
          {notice}
        </div>
      )}
      {error && (
        <div className="error" role="alert">
          {error}
        </div>
      )}

      {tasks.length === 0 ? (
        <div className="empty">All clear for today.</div>
      ) : (
        <ul className="mini-list">
          {shown.map((t) => {
            const cat = data.categories.find((c) => c.id === t.categoryId)
            const late = isOverdue(t, today)
            const subs = descendantsOf(data.tasks, t.id).length
            return (
              <li key={t.id} className={`mini-row${late ? ' overdue' : ''}`}>
                <div className="mini-row-main">
                  <button className="check" aria-label={`Complete “${t.title}”`} disabled={busy} onClick={() => complete(t)} />
                  <span className="cat-dot" style={{ background: safeColor(cat?.color) }} title={cat?.name ?? 'No category'} />
                  <button className="mini-task" onClick={() => onOpen(t)} title="Open in the full app">
                    {t.title}
                  </button>
                  {late ? <span className="badge overdue-badge">{t.dueDate}</span> : t.recurrence && <span className="muted small">↻</span>}
                </div>
                {confirmId === t.id && (
                  <div className="mini-confirm" role="alert">
                    Also completes {subs} open subtask{subs === 1 ? '' : 's'}.
                    <button className="btn small good" disabled={busy} onClick={() => complete(t, true)}>
                      Complete all
                    </button>
                    <button className="btn small" onClick={() => setConfirmId(null)}>
                      Cancel
                    </button>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {tasks.length > shown.length && (
        <button className="link mini-more" onClick={onFull}>
          +{tasks.length - shown.length} more — open the full app
        </button>
      )}
      {toast && (
        <div className="mini-toast muted small" role="status">
          {toast}
        </div>
      )}
    </div>
  )
}
