const API_BASE = '/clarity-api'

/**
 * Fetch options shared by every request to the clarity backend.
 *
 * credentials: 'include' — ensures the noversa.sid session cookie is forwarded
 * automatically on every request.  When the user is logged into the main Noversa
 * app the backend will resolve their real user ID from that cookie, giving them
 * the same data across all devices.  Unauthenticated visitors still work: the
 * backend falls back to the X-User-Id header with a locally-generated anonymous
 * ID so nothing breaks if the user hasn't signed in yet.
 */
function getOrCreateUserId() {
  const KEY = 'clarity_anon_id'
  try {
    let id = localStorage.getItem(KEY)
    if (!id) {
      id = crypto.randomUUID()
      localStorage.setItem(KEY, id)
    }
    return id
  } catch {
    return crypto.randomUUID()
  }
}

const ANON_USER_ID = getOrCreateUserId()

function baseHeaders(extra = {}) {
  return {
    'Content-Type': 'application/json',
    'X-User-Id': ANON_USER_ID,
    ...extra,
  }
}

async function apiFetch(path, options = {}) {
  const res = await fetch(API_BASE + path, {
    credentials: 'include',
    ...options,
    headers: {
      ...baseHeaders(),
      ...(options.headers || {}),
    },
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }))
    throw new Error(err.detail || 'Request failed')
  }
  return res
}

// ── Text-to-Speech ───────────────────────────────────────────────────────── //

export async function speakText(text, voice = null) {
  const body = voice ? { text, voice } : { text }
  const res = await fetch(API_BASE + '/api/tts', {
    method: 'POST',
    credentials: 'include',
    headers: baseHeaders(),
    body: JSON.stringify(body),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'TTS failed' }))
    throw new Error(err.detail || 'TTS failed')
  }
  const blob = await res.blob()
  return URL.createObjectURL(blob)
}

// ── Auth identity ────────────────────────────────────────────────────────── //

/**
 * Check whether the current browser session is authenticated with Noversa.
 * Returns { user_id: string, authenticated: boolean }.
 *
 * Strategy:
 *  1. Ask the main Noversa API server (/api/auth/me) — same session used by
 *     the PDF assistant and LaTeX editor, so if the user is already logged in
 *     there they are automatically authenticated here too.
 *  2. If that fails, fall back to the clarity-backend's own session lookup.
 *
 * When authenticated is true, user_id is the real Noversa user ID and all
 * data written to the backend (tasks, preferences, sessions) will be tied to
 * that account, making them available on every device the user signs in from.
 */
export async function fetchAuthMe() {
  // Primary: check against the shared Noversa session (same as chat / LaTeX)
  try {
    const res = await fetch('/api/auth/me', {
      credentials: 'include',
    })
    if (res.ok) {
      const user = await res.json()
      if (user && user.id) {
        return { user_id: String(user.id), authenticated: true }
      }
    }
  } catch {
    // fall through to clarity-backend check
  }

  // Fallback: ask the clarity-backend (resolves session independently)
  try {
    const res = await fetch(API_BASE + '/api/auth/me', {
      credentials: 'include',
      headers: { 'X-User-Id': ANON_USER_ID },
    })
    if (!res.ok) return { user_id: ANON_USER_ID, authenticated: false }
    return res.json()
  } catch {
    return { user_id: ANON_USER_ID, authenticated: false }
  }
}

// ── Preferences ────────────────────────────────────────────────────────── //
export async function fetchPreferences() {
  const res = await apiFetch('/api/preferences')
  return res.json()
}

export async function savePreferences(prefs) {
  const res = await apiFetch('/api/preferences', { method: 'PUT', body: JSON.stringify(prefs) })
  return res.json()
}

// ── Decompose ──────────────────────────────────────────────────────────── //
export async function decompose(payload) {
  const res = await apiFetch('/api/decompose', { method: 'POST', body: JSON.stringify(payload) })
  return res.json()
}

// ── Document Highlights (priority-based extraction) ───────────────────── //
export async function extractHighlights(payload) {
  const res = await apiFetch('/api/highlights', { method: 'POST', body: JSON.stringify(payload) })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || 'highlights extraction failed')
  }
  return res.json()
}

// ── Suggest Task (single-task preview from conversation) ───────────────── //
export async function suggestTask(conversation_history, granularity = 'normal') {
  const res = await apiFetch('/api/suggest-task', {
    method: 'POST',
    body: JSON.stringify({ conversation_history, granularity }),
  })
  return res.json()
}

// ── Summarise (streaming) ──────────────────────────────────────────────── //
export async function summariseStream(payload, onChunk, onDone, onError) {
  const res = await fetch(API_BASE + '/api/summarise', {
    method: 'POST',
    credentials: 'include',
    headers: baseHeaders(),
    body: JSON.stringify(payload),
  })
  if (!res.ok) { onError('something went quiet — please try again.'); return }

  // Content Safety can return plain JSON {flagged: true, message: "..."} at 200
  // instead of SSE — detect and handle before entering the stream loop
  const contentType = res.headers.get('content-type') || ''
  if (!contentType.includes('text/event-stream')) {
    const json = await res.json().catch(() => null)
    if (json?.flagged) {
      onError(json.message || "this content couldn't be processed right now.")
    } else {
      onError('something went quiet — please try again.')
    }
    return
  }

  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    const lines = buffer.split('\n')
    buffer = lines.pop()
    for (const line of lines) {
      if (!line.startsWith('data: ')) continue
      const data = line.slice(6).trim()
      if (data === '[DONE]') { onDone(); return }
      try {
        const parsed = JSON.parse(data)
        if (parsed.chunk) onChunk(parsed.chunk)
        if (parsed.error) { onError(parsed.error); return }
      } catch {}
    }
  }
  onDone()
}

// ── Explain ────────────────────────────────────────────────────────────── //
export async function explainSentence(sentence) {
  const res = await apiFetch('/api/explain', { method: 'POST', body: JSON.stringify({ sentence }) })
  return res.json()
}

// ── Task Description (one-liner for a new task) ────────────────────────── //
export async function fetchTaskDescription(task_name) {
  const res = await apiFetch('/api/task-description', { method: 'POST', body: JSON.stringify({ task_name }) })
  return res.json()
}

// ── Nudge ──────────────────────────────────────────────────────────────── //
export async function fetchNudge(task_name, elapsed_minutes) {
  const res = await apiFetch('/api/nudge', { method: 'POST', body: JSON.stringify({ task_name, elapsed_minutes }) })
  return res.json()
}

// ── Sessions ───────────────────────────────────────────────────────────── //
export async function createSession(payload) {
  const res = await apiFetch('/api/sessions', { method: 'POST', body: JSON.stringify(payload) })
  return res.json()
}

export async function listSessions() {
  const res = await apiFetch('/api/sessions')
  return res.json()
}

// ── Chat (streaming SSE) ────────────────────────────────────────────────── //
/**
 * Stream a chat message. SSE event types from backend:
 *   {type:"token", content:"..."}   — streamed text token
 *   {type:"replace", content:"..."}  — replace accumulated text (output safety)
 *   {type:"actions", buttons:[...]} — routing/action buttons
 *   {type:"done"}                   — stream complete
 */
export async function chatStream(payload, { onToken, onActions, onReplace, onDone, onError } = {}) {
  let res
  try {
    res = await fetch(API_BASE + '/api/chat', {
      method: 'POST',
      credentials: 'include',
      headers: baseHeaders(),
      body: JSON.stringify(payload),
    })
  } catch {
    onError?.('something went quiet — please try again.')
    return
  }

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }))
    onError?.(err.detail || 'something went quiet — please try again.')
    return
  }

  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''

  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      const lines = buffer.split('\n')
      buffer = lines.pop()
      for (const line of lines) {
        if (!line.startsWith('data: ')) continue
        const raw = line.slice(6).trim()
        if (!raw) continue
        try {
          const evt = JSON.parse(raw)
          if (evt.type === 'token')   { onToken?.(evt.content);    continue }
          if (evt.type === 'replace') { onReplace?.(evt.content);  continue }
          if (evt.type === 'actions') { onActions?.(evt.buttons);  continue }
          if (evt.type === 'done')    { onDone?.();                return  }
        } catch { /* malformed chunk — skip */ }
      }
    }
  } catch {
    onError?.('something went quiet — please try again.')
    return
  }
  onDone?.()
}

// ── Conversation History ────────────────────────────────────────────────── //
export async function loadConversation() {
  const res = await apiFetch('/api/conversations')
  return res.json()
}

export async function saveConversation(messages) {
  const res = await apiFetch('/api/conversations', {
    method: 'POST',
    body: JSON.stringify({ messages }),
  })
  return res.json()
}

export async function loadDocuments() {
  const res = await apiFetch('/api/documents')
  return res.json()
}

export async function loadDocumentById(docId) {
  const res = await apiFetch(`/api/documents/${encodeURIComponent(docId)}`)
  return res.json()
}

// ── Tasks ──────────────────────────────────────────────────────────────── //

export function toBackendGroups(groups) {
  return groups.map(_toBackendGroup)
}

function _toBackendGroup(g) {
  return {
    id:          g.id,
    group_name:  g.name || g.group_name || 'Tasks',
    source:      g.source || 'manual',
    group_color: g.groupColor || 'sage',
    created_at:  g.created_at || '',
    tasks: (g.tasks || []).map(t => ({
      id:               t.id,
      task_name:        t.task_name,
      description:      t.motivation_nudge || '',
      duration_minutes: t.duration_minutes || 15,
      priority:         t.priority ?? 2,
      status:           t.done ? 'done' : (t.paused ? 'in_progress' : 'pending'),
      due_date:         t.due_date || null,
      due_label:        t.due_label || null,
    })),
  }
}

function _toFrontendGroup(g) {
  return {
    id:         g.id,
    name:       g.group_name || g.name || 'Tasks',
    source:     g.source || 'manual',
    groupColor: g.group_color || 'sage',
    created_at: g.created_at || '',
    tasks: (g.tasks || []).map(t => ({
      id:               t.id,
      task_name:        t.task_name,
      duration_minutes: t.duration_minutes || 15,
      priority:         (t.priority === 1 || t.priority === 3) ? t.priority : null,
      motivation_nudge: t.description || '',
      due_date:         t.due_date || null,
      due_label:        t.due_label || null,
      done:             t.status === 'done',
      paused:           t.status === 'in_progress',
      timerStarted:     null,
      nudgeText:        null,
    })),
  }
}

export async function saveTasks(groups) {
  const res = await apiFetch('/api/tasks', {
    method: 'POST',
    body: JSON.stringify({ groups: groups.map(_toBackendGroup) }),
  })
  const data = await res.json()
  return { groups: (data.groups || []).map(_toFrontendGroup) }
}

export async function loadTasks() {
  const res = await apiFetch('/api/tasks')
  const data = await res.json()
  return { groups: (data.groups || []).map(_toFrontendGroup) }
}

// ── Smart Plan (AI time-fit selection) ─────────────────────────────────── //
export async function fetchSmartPlan(groups, available_minutes) {
  const res = await apiFetch('/api/smart-plan', {
    method: 'POST',
    body: JSON.stringify({ groups: groups.map(_toBackendGroup), available_minutes }),
  })
  return res.json()
}

// ── Documents (delete) ─────────────────────────────────────────────────── //
export async function deleteDocument(docId) {
  const res = await apiFetch(`/api/documents/${encodeURIComponent(docId)}`, { method: 'DELETE' })
  return res.json()
}

export async function clearAllDocuments() {
  const res = await apiFetch('/api/documents', { method: 'DELETE' })
  return res.json()
}

// ── Conversations (clear) ──────────────────────────────────────────────── //
export async function clearChatHistory() {
  const res = await apiFetch('/api/conversations', { method: 'DELETE' })
  return res.json()
}

// ── Generate AI title for a session ────────────────────────────────────── //
export async function generateSessionTitle(messages) {
  try {
    const res = await apiFetch('/api/title', {
      method: 'POST',
      body: JSON.stringify({ messages }),
    })
    const data = await res.json()
    return data.title || 'untitled conversation'
  } catch {
    return null
  }
}

// ── Upload document (multipart) ────────────────────────────────────────── //
export async function uploadDocument(file) {
  const formData = new FormData()
  formData.append('file', file)
  const res = await fetch(API_BASE + '/api/upload', {
    method: 'POST',
    credentials: 'include',
    headers: { 'X-User-Id': ANON_USER_ID },
    body: formData,
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }))
    throw new Error(err.detail || 'Upload failed')
  }
  return res.json()
}
