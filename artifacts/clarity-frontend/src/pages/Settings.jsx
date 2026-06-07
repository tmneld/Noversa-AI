import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { useSelector, useDispatch } from 'react-redux'
import { prefsActions, tasksActions } from '../store'
import { savePreferences, clearChatHistory, clearAllDocuments, saveTasks } from '../utils/api'

const NOVERSA_LOGIN_URL = '/login'

const fadeUp = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.65, ease: [0.25, 0.46, 0.45, 0.94] } },
  exit:    { opacity: 0, y: -8, transition: { duration: 0.45, ease: [0.25, 0.46, 0.45, 0.94] } },
}

const stagger = {
  initial: {},
  animate: { transition: { staggerChildren: 0.12 } },
}

const staggerItem = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.25, 0.46, 0.45, 0.94] } },
}

const FONTS = [
  { label: 'default',           value: 'default',      css: 'var(--font-body)' },
  { label: 'Lexend',            value: 'lexend',        css: '"Lexend", sans-serif' },
  { label: 'Atkinson',          value: 'atkinson',      css: '"Atkinson Hyperlegible", sans-serif' },
  { label: 'OpenDyslexic',      value: 'opendyslexic',  css: '"OpenDyslexic", sans-serif' },
]

const THEMES = [
  { label: 'calm (auto)',    value: 'calm' },
  { label: 'morning',       value: 'morning' },
  { label: 'afternoon',     value: 'afternoon' },
  { label: 'evening',       value: 'evening' },
  { label: 'night',         value: 'night' },
  { label: 'dark',          value: 'dark' },
  { label: 'high contrast', value: 'high-contrast' },
]

const TIMERS = [
  { label: '15 min', value: 15 },
  { label: '25 min', value: 25 },
  { label: '45 min', value: 45 },
  { label: '60 min', value: 60 },
]

const COMM_STYLES = [
  { label: 'warm',      value: 'warm',     sub: 'a deep breath' },
  { label: 'direct',    value: 'direct',   sub: 'calm and to the point' },
  { label: 'balanced',  value: 'balanced', sub: 'a little of each' },
]

const READING_LEVELS = [
  { label: 'short and clear', value: 'simple',   sub: 'just the essentials' },
  { label: 'balanced',        value: 'standard', sub: 'enough detail, nothing extra' },
  { label: 'full picture',    value: 'detailed', sub: 'i like having everything' },
]

const GRANULARITIES = [
  { label: 'step by step', value: 'micro',  sub: 'the smaller, the better' },
  { label: 'clear plan',   value: 'normal', sub: 'not too detailed, not too vague' },
  { label: 'big picture',  value: 'broad',  sub: "i'll figure out the rest" },
]

const LANGUAGES = [
  { label: 'English',    value: 'en' },
  { label: 'العربية',    value: 'ar' },
  { label: 'Español',    value: 'es' },
  { label: 'Português',  value: 'pt' },
]

const PEBBLE_COLORS = [
  { name: 'sage',   hex: '#6FA99E' },
  { name: 'amber',  hex: '#C89450' },
  { name: 'lilac',  hex: '#9A88B4' },
  { name: 'sky',    hex: '#6A96B8' },
  { name: 'rose',   hex: '#C46A7A' },
  { name: 'mint',   hex: '#5AAA8A' },
  { name: 'coral',  hex: '#D0735A' },
  { name: 'ocean',  hex: '#4A80B0' },
  { name: 'sand',   hex: '#BFA068' },
  { name: 'forest', hex: '#5A8858' },
]

const TTS_VOICES = [
  { label: 'auto',    value: null,       sub: 'picks the best voice for the language' },
  { label: 'alloy',   value: 'alloy',    sub: 'neutral, clear' },
  { label: 'shimmer', value: 'shimmer',  sub: 'soft — best for Arabic' },
  { label: 'nova',    value: 'nova',     sub: 'warm, female' },
  { label: 'onyx',    value: 'onyx',     sub: 'deep, male' },
  { label: 'echo',    value: 'echo',     sub: 'crisp, male' },
]

const LINE_HEIGHTS = [
  { label: 'compact',   value: 1.4 },
  { label: 'normal',    value: 1.6 },
  { label: 'relaxed',   value: 1.85 },
  { label: 'spacious',  value: 2.1 },
]

const LETTER_SPACINGS = [
  { label: 'tight',   value: -0.3 },
  { label: 'normal',  value: 0 },
  { label: 'wide',    value: 0.8 },
  { label: 'wider',   value: 1.8 },
]


async function persist(updates) {
  // Convert camelCase Redux keys to snake_case backend keys
  const backendMap = {
    fontChoice:          'font_choice',
    colorTheme:          'color_theme',
    timerLengthMinutes:  'timer_length_minutes',
    communicationStyle:  'communication_style',
    readingLevel:        'reading_level',
    granularity:         'granularity',
    language:            'language',
    pebbleColor:         'pebble_color',
    lineHeight:          'line_height',
    letterSpacing:       'letter_spacing',
    bionicReading:       'bionic_reading',
    ttsVoice:            'tts_voice',
  }
  const payload = {}
  for (const [k, v] of Object.entries(updates)) {
    payload[backendMap[k] || k] = v
  }
  try { await savePreferences(payload) } catch { /* best effort */ }
}

export default function Settings() {
  const dispatch = useDispatch()
  const prefs    = useSelector(s => s.prefs)
  const auth     = useSelector(s => s.auth)
  // Two-step confirm state per action: null | 'confirm' | 'done'
  const [clearChatState,  setClearChatState]  = useState(null)
  const [clearDocsState,  setClearDocsState]  = useState(null)
  const [clearTasksState, setClearTasksState] = useState(null)

  // Apply font immediately when it changes
  useEffect(() => {
    document.documentElement.setAttribute('data-font', prefs.fontChoice || 'default')
  }, [prefs.fontChoice])

  function setFont(value) {
    dispatch(prefsActions.setPrefs({ fontChoice: value }))
    persist({ fontChoice: value })
  }

  function setTheme(value) {
    dispatch(prefsActions.setPrefs({ colorTheme: value }))
    persist({ colorTheme: value })
  }

  function setTimer(value) {
    dispatch(prefsActions.setPrefs({ timerLengthMinutes: value }))
    persist({ timerLengthMinutes: value })
  }

  function setCommStyle(value) {
    dispatch(prefsActions.setPrefs({ communicationStyle: value }))
    persist({ communicationStyle: value })
  }

  function setReadingLevel(value) {
    dispatch(prefsActions.setPrefs({ readingLevel: value }))
    persist({ readingLevel: value })
  }

  function setGranularity(value) {
    dispatch(prefsActions.setPrefs({ granularity: value }))
    persist({ granularity: value })
  }

  function setLanguage(value) {
    dispatch(prefsActions.setPrefs({ language: value }))
    persist({ language: value })
  }

  function setPebbleColor(name) {
    dispatch(prefsActions.setPrefs({ pebbleColor: name }))
    persist({ pebbleColor: name })
  }

  function setLineHeight(value) {
    dispatch(prefsActions.setPrefs({ lineHeight: value }))
    document.documentElement.style.setProperty('--reading-line-height', value)
    persist({ lineHeight: value })
  }

  function setLetterSpacing(value) {
    dispatch(prefsActions.setPrefs({ letterSpacing: value }))
    document.documentElement.style.setProperty('--reading-letter-spacing', `${value}px`)
    persist({ letterSpacing: value })
  }

  function toggleBionic() {
    const next = !prefs.bionicReading
    dispatch(prefsActions.setPrefs({ bionicReading: next }))
    persist({ bionicReading: next })
  }

  function setTtsVoice(value) {
    dispatch(prefsActions.setPrefs({ ttsVoice: value }))
    persist({ ttsVoice: value })
  }


  return (
    <motion.div
      {...fadeUp}
      style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flex: 1, padding: '1.5rem 2rem', paddingBottom: '22vh', overflowY: 'auto' }}
    >
      <motion.div
        variants={stagger}
        initial="initial"
        animate="animate"
        style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', maxWidth: '560px', width: '100%' }}
      >
        <motion.div variants={staggerItem}>
          <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.75rem', fontWeight: 400, color: 'var(--text-primary)', marginBottom: '0.35rem', display: 'flex', alignItems: 'baseline', gap: 0 }}>
            Settings
            <span aria-hidden="true" style={{ display: 'inline-block', width: 9, height: 9, borderRadius: '50%', background: 'var(--color-pebble)', marginLeft: 5, marginBottom: 2, verticalAlign: 'baseline', flexShrink: 0 }} />
          </h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.92rem' }}>
            Adjust how Noversa CalmFlow looks and feels — changes apply instantly.
          </p>
        </motion.div>

        {/* Reading & Display */}
        <motion.div variants={staggerItem} className="card" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <h3 style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text-primary)' }}>Reading & display</h3>

          {/* Font */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <label style={{ fontSize: '0.88rem', fontWeight: 500, color: 'var(--text-secondary)' }}>Font</label>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              {FONTS.map(f => (
                <button
                  key={f.value}
                  onClick={() => setFont(f.value)}
                  className={`btn ${prefs.fontChoice === f.value ? 'btn-primary' : 'btn-ghost'}`}
                  style={{ fontSize: '0.83rem', fontFamily: f.css }}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Theme */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <label style={{ fontSize: '0.88rem', fontWeight: 500, color: 'var(--text-secondary)' }}>Theme</label>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              {THEMES.map(t => (
                <button
                  key={t.value}
                  onClick={() => setTheme(t.value)}
                  className={`btn ${prefs.colorTheme === t.value ? 'btn-primary' : 'btn-ghost'}`}
                  style={{ fontSize: '0.83rem' }}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Accent colour */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <label style={{ fontSize: '0.88rem', fontWeight: 500, color: 'var(--text-secondary)' }}>Accent colour</label>
            <div style={{ display: 'flex', gap: '0.55rem', flexWrap: 'wrap', alignItems: 'center' }}>
              {PEBBLE_COLORS.map(c => {
                const active = (prefs.pebbleColor || 'sage') === c.name
                return (
                  <button
                    key={c.name}
                    title={c.name}
                    onClick={() => setPebbleColor(c.name)}
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: '50%',
                      background: c.hex,
                      border: active ? `3px solid var(--text-primary)` : '2px solid transparent',
                      outline: active ? `2px solid ${c.hex}` : 'none',
                      outlineOffset: 1,
                      cursor: 'pointer',
                      flexShrink: 0,
                      transition: 'transform 0.15s ease, border 0.15s ease',
                      transform: active ? 'scale(1.18)' : 'scale(1)',
                    }}
                  />
                )
              })}
            </div>
          </div>

          {/* Line height */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <label style={{ fontSize: '0.88rem', fontWeight: 500, color: 'var(--text-secondary)' }}>Line spacing</label>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              {LINE_HEIGHTS.map(lh => (
                <button
                  key={lh.value}
                  onClick={() => setLineHeight(lh.value)}
                  className={`btn ${(prefs.lineHeight || 1.6) === lh.value ? 'btn-primary' : 'btn-ghost'}`}
                  style={{ fontSize: '0.83rem' }}
                >
                  {lh.label}
                </button>
              ))}
            </div>
          </div>

          {/* Letter spacing */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <label style={{ fontSize: '0.88rem', fontWeight: 500, color: 'var(--text-secondary)' }}>Letter spacing</label>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              {LETTER_SPACINGS.map(ls => (
                <button
                  key={ls.value}
                  onClick={() => setLetterSpacing(ls.value)}
                  className={`btn ${(prefs.letterSpacing ?? 0) === ls.value ? 'btn-primary' : 'btn-ghost'}`}
                  style={{ fontSize: '0.83rem' }}
                >
                  {ls.label}
                </button>
              ))}
            </div>
          </div>

          {/* Bionic reading */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem' }}>
            <div>
              <div style={{ fontSize: '0.88rem', fontWeight: 500, color: 'var(--text-primary)' }}>Bionic reading</div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 2 }}>Bold the first half of each word to guide your eyes</div>
            </div>
            <button
              onClick={toggleBionic}
              style={{
                width: 44,
                height: 24,
                borderRadius: 12,
                background: prefs.bionicReading ? 'var(--color-pebble)' : 'var(--border)',
                border: 'none',
                cursor: 'pointer',
                position: 'relative',
                flexShrink: 0,
                transition: 'background 0.2s ease',
              }}
              aria-label="Toggle bionic reading"
            >
              <span style={{
                position: 'absolute',
                top: 3,
                left: prefs.bionicReading ? 23 : 3,
                width: 18,
                height: 18,
                borderRadius: '50%',
                background: 'white',
                transition: 'left 0.2s ease',
                boxShadow: '0 1px 3px rgba(0,0,0,0.2)',
              }} />
            </button>
          </div>

          {/* Read aloud voice */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <label style={{ fontSize: '0.88rem', fontWeight: 500, color: 'var(--text-secondary)' }}>Read aloud voice</label>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
              {TTS_VOICES.map(v => {
                const active = (prefs.ttsVoice ?? null) === v.value
                return (
                  <button
                    key={String(v.value)}
                    onClick={() => setTtsVoice(v.value)}
                    style={{
                      textAlign:    'left',
                      background:   active ? 'var(--accent-soft)' : 'var(--bg-card)',
                      border:       active ? '1.5px solid var(--color-pebble)' : '1px solid var(--border)',
                      borderRadius: 10,
                      padding:      '8px 14px',
                      cursor:       'pointer',
                      transition:   'all 0.2s ease',
                    }}
                  >
                    <div style={{ fontSize: '0.88rem', fontWeight: 500, color: 'var(--text-primary)' }}>{v.label}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 1 }}>{v.sub}</div>
                  </button>
                )
              })}
            </div>
          </div>

        </motion.div>

        {/* Focus & Timer */}
        <motion.div variants={staggerItem} className="card" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <h3 style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text-primary)' }}>Focus & timer</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <label style={{ fontSize: '0.88rem', fontWeight: 500, color: 'var(--text-secondary)' }}>Default timer length</label>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              {TIMERS.map(t => (
                <button
                  key={t.value}
                  onClick={() => setTimer(t.value)}
                  className={`btn ${prefs.timerLengthMinutes === t.value ? 'btn-primary' : 'btn-ghost'}`}
                  style={{ fontSize: '0.83rem' }}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
        </motion.div>

        {/* Communication & AI */}
        <motion.div variants={staggerItem} className="card" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <h3 style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text-primary)' }}>Communication & AI</h3>

          {/* Communication style */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <label style={{ fontSize: '0.88rem', fontWeight: 500, color: 'var(--text-secondary)' }}>
              What does helpful sound like?
            </label>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
              {COMM_STYLES.map(c => (
                <button
                  key={c.value}
                  onClick={() => setCommStyle(c.value)}
                  style={{
                    textAlign:    'left',
                    background:   prefs.communicationStyle === c.value ? 'var(--accent-soft)' : 'var(--bg-card)',
                    border:       prefs.communicationStyle === c.value ? '1.5px solid var(--color-pebble)' : '1px solid var(--border)',
                    borderRadius: 10,
                    padding:      '10px 14px',
                    cursor:       'pointer',
                    transition:   'all 0.2s ease',
                  }}
                >
                  <div style={{ fontSize: '0.88rem', fontWeight: 500, color: 'var(--text-primary)' }}>{c.label}</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 2 }}>{c.sub}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Reading level */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <label style={{ fontSize: '0.88rem', fontWeight: 500, color: 'var(--text-secondary)' }}>
              How much detail do you want in explanations?
            </label>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
              {READING_LEVELS.map(r => (
                <button
                  key={r.value}
                  onClick={() => setReadingLevel(r.value)}
                  style={{
                    textAlign:    'left',
                    background:   prefs.readingLevel === r.value ? 'var(--accent-soft)' : 'var(--bg-card)',
                    border:       prefs.readingLevel === r.value ? '1.5px solid var(--color-pebble)' : '1px solid var(--border)',
                    borderRadius: 10,
                    padding:      '10px 14px',
                    cursor:       'pointer',
                    transition:   'all 0.2s ease',
                  }}
                >
                  <div style={{ fontSize: '0.88rem', fontWeight: 500, color: 'var(--text-primary)' }}>{r.label}</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 2 }}>{r.sub}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Task granularity */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <label style={{ fontSize: '0.88rem', fontWeight: 500, color: 'var(--text-secondary)' }}>
              When I break tasks down, how detailed should they be?
            </label>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
              {GRANULARITIES.map(g => (
                <button
                  key={g.value}
                  onClick={() => setGranularity(g.value)}
                  style={{
                    textAlign:    'left',
                    background:   prefs.granularity === g.value ? 'var(--accent-soft)' : 'var(--bg-card)',
                    border:       prefs.granularity === g.value ? '1.5px solid var(--color-pebble)' : '1px solid var(--border)',
                    borderRadius: 10,
                    padding:      '10px 14px',
                    cursor:       'pointer',
                    transition:   'all 0.2s ease',
                  }}
                >
                  <div style={{ fontSize: '0.88rem', fontWeight: 500, color: 'var(--text-primary)' }}>{g.label}</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 2 }}>{g.sub}</div>
                </button>
              ))}
            </div>
          </div>
        </motion.div>

        {/* Language */}
        <motion.div variants={staggerItem} className="card" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <h3 style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text-primary)' }}>Language</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <label style={{ fontSize: '0.88rem', fontWeight: 500, color: 'var(--text-secondary)' }}>Noversa CalmFlow responds in</label>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              {LANGUAGES.map(l => (
                <button
                  key={l.value}
                  onClick={() => setLanguage(l.value)}
                  className={`btn ${(prefs.language || 'en') === l.value ? 'btn-primary' : 'btn-ghost'}`}
                  style={{ fontSize: '0.83rem' }}
                >
                  {l.label}
                </button>
              ))}
            </div>
          </div>
        </motion.div>

        {/* Account / sync */}
        <motion.div variants={staggerItem} className="card" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div>
            <h3 style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '0.25rem' }}>Account</h3>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: 0 }}>
              Log in with your Noversa account to sync tasks, preferences, and sessions across all your devices.
            </p>
          </div>

          {auth.loading ? (
            <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>checking…</div>
          ) : auth.authenticated ? (
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.6rem',
              padding: '10px 14px',
              borderRadius: 10,
              background: 'var(--accent-soft)',
              border: '1px solid color-mix(in srgb, var(--color-pebble) 25%, transparent)',
            }}>
              <span style={{
                width: 8,
                height: 8,
                borderRadius: '50%',
                background: 'var(--color-pebble)',
                flexShrink: 0,
              }} />
              <div>
                <div style={{ fontSize: '0.85rem', fontWeight: 500, color: 'var(--text-primary)' }}>
                  Syncing to your account
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 1 }}>
                  Your data is available on every device you sign in from.
                </div>
              </div>
            </div>
          ) : (
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '1rem',
              padding: '10px 14px',
              borderRadius: 10,
              background: 'var(--bg-secondary)',
              border: '1px solid var(--border)',
            }}>
              <div>
                <div style={{ fontSize: '0.85rem', fontWeight: 500, color: 'var(--text-primary)' }}>
                  Not signed in
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 1 }}>
                  Your data is stored locally on this device only.
                </div>
              </div>
              <a
                href={NOVERSA_LOGIN_URL}
                style={{
                  fontSize: '0.78rem',
                  padding: '5px 14px',
                  borderRadius: 8,
                  border: '1px solid var(--color-pebble)',
                  background: 'transparent',
                  color: 'var(--color-pebble)',
                  textDecoration: 'none',
                  fontWeight: 500,
                  flexShrink: 0,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                Sign in
              </a>
            </div>
          )}
        </motion.div>

        {/* Your data */}
        <motion.div variants={staggerItem} className="card" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div>
            <h3 style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '0.25rem' }}>Your data</h3>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: 0 }}>Clear things you no longer need. This can't be undone.</p>
          </div>

          {[
            {
              key: 'chat',
              label: 'Clear chat history',
              sub: 'Removes all past conversations with Noversa CalmFlow',
              state: clearChatState,
              setState: setClearChatState,
              onConfirm: async () => {
                await clearChatHistory()
                try { localStorage.removeItem('pebble_chat_sessions') } catch {}
                setClearChatState('done')
                setTimeout(() => setClearChatState(null), 2000)
              },
            },
            {
              key: 'docs',
              label: 'Clear all documents',
              sub: 'Removes all previously uploaded files',
              state: clearDocsState,
              setState: setClearDocsState,
              onConfirm: async () => {
                await clearAllDocuments()
                setClearDocsState('done')
                setTimeout(() => setClearDocsState(null), 2000)
              },
            },
            {
              key: 'tasks',
              label: 'Clear all tasks',
              sub: 'Removes all task groups and items',
              state: clearTasksState,
              setState: setClearTasksState,
              onConfirm: async () => {
                try {
                  await saveTasks([])
                  dispatch(tasksActions.clearAll())
                  setClearTasksState('done')
                } catch {
                  // Backend call failed — don't wipe local state, let user try again
                  setClearTasksState(null)
                  return
                }
                setTimeout(() => setClearTasksState(null), 2000)
              },
            },
          ].map(action => (
            <div key={action.key} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem' }}>
              <div>
                <div style={{ fontSize: '0.88rem', fontWeight: 500, color: 'var(--text-primary)' }}>{action.label}</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 2 }}>{action.sub}</div>
              </div>
              <div style={{ flexShrink: 0 }}>
                {action.state === 'done' ? (
                  <span style={{ fontSize: '0.78rem', color: 'var(--color-done)' }}>Cleared</span>
                ) : action.state === 'confirm' ? (
                  <div style={{ display: 'flex', gap: '0.4rem' }}>
                    <button
                      onClick={action.onConfirm}
                      style={{ fontSize: '0.78rem', padding: '4px 12px', borderRadius: 7, border: '1px solid var(--color-ai)', background: 'transparent', color: 'var(--color-ai)', cursor: 'pointer', fontWeight: 500 }}
                    >Yes, clear it</button>
                    <button
                      onClick={() => action.setState(null)}
                      style={{ fontSize: '0.78rem', padding: '4px 12px', borderRadius: 7, border: '1px solid var(--border)', background: 'transparent', color: 'var(--text-muted)', cursor: 'pointer' }}
                    >Cancel</button>
                  </div>
                ) : (
                  <button
                    onClick={() => action.setState('confirm')}
                    className="btn btn-ghost"
                    style={{ fontSize: '0.78rem', padding: '4px 12px' }}
                  >Clear</button>
                )}
              </div>
            </div>
          ))}

        </motion.div>

        {/* Demo mode */}
        <motion.div variants={staggerItem} className="card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem' }}>
          <div>
            <h3 style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '0.25rem' }}>Demo Mode</h3>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: 0 }}>
              Restart the onboarding flow to show a friend.
            </p>
          </div>
          <button
            className="btn btn-ghost"
            style={{ fontSize: '0.82rem', padding: '0.45rem 1rem', flexShrink: 0, whiteSpace: 'nowrap' }}
            onClick={() => {
              try { localStorage.removeItem('pebble_onboarding_complete') } catch {}
              try { localStorage.removeItem('pebble_walkthrough_complete') } catch {}
              try { sessionStorage.removeItem('pebble_wt_step') } catch {}
              savePreferences({ onboarding_complete: false, walkthrough_complete: false }).catch(() => {})
              dispatch(prefsActions.setPrefs({ onboardingComplete: false, walkthroughComplete: false }))
            }}
          >
            Start Demo
          </button>
        </motion.div>

      </motion.div>

      <div style={{
        textAlign: 'center',
        paddingTop: '2rem',
        paddingBottom: '1rem',
      }}>
        <a
          href="https://www.linkedin.com/in/diego-figueroa-deibis/"
          target="_blank"
          rel="noopener noreferrer"
          style={{
            fontFamily: 'var(--font-display)',
            fontSize: '0.72rem',
            letterSpacing: '0.18em',
            color: 'var(--text-muted)',
            opacity: 0.35,
            userSelect: 'none',
            textDecoration: 'none',
            cursor: 'pointer',
          }}
        >
          dfig
        </a>
      </div>

    </motion.div>
  )
}
