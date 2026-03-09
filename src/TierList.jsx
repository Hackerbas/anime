import { useState, useRef, useEffect, useCallback } from 'react'

// ─── Tier config ─────────────────────────────────────────────────────────────
export const TIERS = [
  { id: 'S', label: 'S', desc: 'Masterpiece',   color: '#ff3d5a', glow: 'rgba(255,61,90,0.5)',   bg: 'rgba(255,61,90,0.08)'  },
  { id: 'A', label: 'A', desc: 'Great',          color: '#ff8c42', glow: 'rgba(255,140,66,0.5)',  bg: 'rgba(255,140,66,0.08)' },
  { id: 'B', label: 'B', desc: 'Good',           color: '#ffd166', glow: 'rgba(255,209,102,0.5)', bg: 'rgba(255,209,102,0.08)'},
  { id: 'C', label: 'C', desc: 'Average',        color: '#06d6a0', glow: 'rgba(6,214,160,0.5)',   bg: 'rgba(6,214,160,0.08)'  },
  { id: 'D', label: 'D', desc: 'Below Average',  color: '#118ab2', glow: 'rgba(17,138,178,0.5)',  bg: 'rgba(17,138,178,0.08)' },
  { id: 'F', label: 'F', desc: 'Terrible',       color: '#7c3aed', glow: 'rgba(124,58,237,0.5)',  bg: 'rgba(124,58,237,0.08)' },
]

const TIER_STORAGE_KEY = 'anime-tierlist-v1'
const UNRANKED_KEY     = 'anime-tierlist-unranked-v1'

// ─── Jikan search (shared) ───────────────────────────────────────────────────
let tierSearchTimer = null
async function searchJikan(query, page = 1) {
  const url = query
    ? `https://api.jikan.moe/v4/anime?q=${encodeURIComponent(query)}&limit=16&page=${page}&sfw=false`
    : `https://api.jikan.moe/v4/top/anime?limit=16&page=${page}`
  const res = await fetch(url)
  if (!res.ok) throw new Error('API error')
  return res.json()
}

// ─── AddAnimeModal ───────────────────────────────────────────────────────────
function AddAnimeModal({ onAdd, onClose, existingIds }) {
  const [query, setQuery]     = useState('')
  const [results, setResults] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError]     = useState(null)
  const inputRef = useRef(null)

  useEffect(() => { inputRef.current?.focus() }, [])

  const doSearch = useCallback(async (q) => {
    setLoading(true); setError(null)
    try {
      const data = await searchJikan(q, 1)
      setResults((data.data || []).map(a => ({
        uid:      `tl-${a.mal_id}`,
        malId:    a.mal_id,
        title:    a.title_english || a.title,
        image:    a.images?.jpg?.large_image_url || a.images?.jpg?.image_url || '',
        genres:   a.genres?.map(g => g.name) || [],
        year:     a.year || a.aired?.prop?.from?.year,
        score:    a.score,
        rating:   a.rating,
      })))
    } catch { setError('Jikan API rate limited — wait a moment.') }
    finally { setLoading(false) }
  }, [])

  useEffect(() => {
    clearTimeout(tierSearchTimer)
    tierSearchTimer = setTimeout(() => doSearch(query), 500)
    return () => clearTimeout(tierSearchTimer)
  }, [query, doSearch])

  return (
    <div className="modal-backdrop" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal tl-modal">
        <div className="modal-header">
          <h2>Add to Tier List</h2>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>
        <div className="search-input-wrap">
          <span className="search-icon">🔍</span>
          <input ref={inputRef} className="search-input"
            placeholder="Search anime to add to your tier list…"
            value={query} onChange={e => setQuery(e.target.value)} />
          {query && <button className="clear-btn" onClick={() => setQuery('')}>✕</button>}
        </div>
        {error && <div className="search-error">{error}</div>}
        <div className="search-results tl-search-grid">
          {results.map(a => {
            const exists = existingIds.has(a.uid)
            return (
              <div key={a.malId} className={`tl-search-card${exists ? ' tl-exists' : ''}`}
                onClick={() => !exists && onAdd(a)}>
                <div className="tl-sc-img">
                  {a.image ? <img src={a.image} alt={a.title} /> : <span>⛩️</span>}
                  {exists && <div className="tl-sc-exists-overlay">✓ Added</div>}
                </div>
                <div className="tl-sc-title">{a.title}</div>
                {a.year && <div className="tl-sc-year">{a.year}</div>}
              </div>
            )
          })}
          {loading && <div className="search-loading"><div className="spinner"/><span>Loading…</span></div>}
          {!loading && results.length === 0 && (
            <div className="search-empty">Start typing to search anime.</div>
          )}
        </div>
      </div>
    </div>
  )
}

// ─── TierRow ─────────────────────────────────────────────────────────────────
function TierRow({ tier, items, onDragStart, onDrop, dragging, onRemove }) {
  const [dragOver, setDragOver] = useState(false)

  return (
    <div className="tier-row"
      onDragOver={e => { e.preventDefault(); setDragOver(true) }}
      onDragLeave={() => setDragOver(false)}
      onDrop={e => { e.preventDefault(); setDragOver(false); onDrop(tier.id) }}
      style={{ '--tc': tier.color, '--tg': tier.glow, '--tb': tier.bg }}
    >
      {/* label */}
      <div className="tier-label" style={{ background: tier.color, boxShadow: `0 0 24px ${tier.glow}` }}>
        <span className="tier-letter">{tier.label}</span>
        <span className="tier-desc">{tier.desc}</span>
      </div>

      {/* cards area */}
      <div className={`tier-cards${dragOver ? ' tier-dragover' : ''}`}>
        {items.map(anime => (
          <div
            key={anime.uid}
            className={`tier-card${dragging?.uid === anime.uid ? ' tier-card-dragging' : ''}`}
            draggable
            onDragStart={() => onDragStart(anime, tier.id)}
            title={anime.title}
          >
            {anime.image
              ? <img src={anime.image} alt={anime.title} draggable={false} />
              : <div className="tier-card-placeholder">⛩️</div>
            }
            <div className="tier-card-overlay">
              <span className="tier-card-title">{anime.title}</span>
              <button className="tier-card-remove" onClick={() => onRemove(anime.uid, tier.id)}>✕</button>
            </div>
            {(anime.rating === 'Rx') && <div className="tier-card-18">18+</div>}
          </div>
        ))}
        {items.length === 0 && (
          <div className="tier-empty-hint">Drop anime here</div>
        )}
      </div>
    </div>
  )
}

// ─── UnrankedPool ────────────────────────────────────────────────────────────
function UnrankedPool({ items, onDragStart, onDrop, dragging }) {
  const [dragOver, setDragOver] = useState(false)

  return (
    <div className="unranked-section">
      <div className="unranked-header">
        <span className="unranked-label">⬇ Unranked Pool</span>
        <span className="unranked-count">{items.length} anime</span>
      </div>
      <div
        className={`unranked-pool${dragOver ? ' tier-dragover' : ''}`}
        onDragOver={e => { e.preventDefault(); setDragOver(true) }}
        onDragLeave={() => setDragOver(false)}
        onDrop={e => { e.preventDefault(); setDragOver(false); onDrop('unranked') }}
      >
        {items.map(anime => (
          <div
            key={anime.uid}
            className={`tier-card${dragging?.uid === anime.uid ? ' tier-card-dragging' : ''}`}
            draggable
            onDragStart={() => onDragStart(anime, 'unranked')}
            title={anime.title}
          >
            {anime.image
              ? <img src={anime.image} alt={anime.title} draggable={false} />
              : <div className="tier-card-placeholder">⛩️</div>
            }
            <div className="tier-card-overlay">
              <span className="tier-card-title">{anime.title}</span>
            </div>
            {(anime.rating === 'Rx') && <div className="tier-card-18">18+</div>}
          </div>
        ))}
        {items.length === 0 && (
          <div className="tier-empty-hint" style={{ padding: '32px 0' }}>
            Add anime below — then drag them into tiers above
          </div>
        )}
      </div>
    </div>
  )
}

// ─── Main TierList component ──────────────────────────────────────────────────
export default function TierList() {
  // tiers: { S: [...anime], A: [...], ... }
  const [tiers, setTiers] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(TIER_STORAGE_KEY))
      if (saved) return saved
    } catch {}
    return Object.fromEntries(TIERS.map(t => [t.id, []]))
  })

  const [unranked, setUnranked] = useState(() => {
    try { return JSON.parse(localStorage.getItem(UNRANKED_KEY)) || [] } catch { return [] }
  })

  const [showAdd, setShowAdd]   = useState(false)
  const [dragging, setDragging] = useState(null) // { anime, fromTier }
  const boardRef = useRef(null)

  // persist
  useEffect(() => {
    try { localStorage.setItem(TIER_STORAGE_KEY, JSON.stringify(tiers)) } catch {}
  }, [tiers])
  useEffect(() => {
    try { localStorage.setItem(UNRANKED_KEY, JSON.stringify(unranked)) } catch {}
  }, [unranked])

  // all existing ids across tiers + unranked
  const allIds = new Set([
    ...Object.values(tiers).flat().map(a => a.uid),
    ...unranked.map(a => a.uid),
  ])

  const addAnime = (anime) => {
    if (allIds.has(anime.uid)) return
    setUnranked(prev => [...prev, anime])
  }

  const handleDragStart = (anime, fromTier) => {
    setDragging({ anime, fromTier })
  }

  const handleDrop = (toTier) => {
    if (!dragging) return
    const { anime, fromTier } = dragging

    // remove from source
    if (fromTier === 'unranked') {
      setUnranked(prev => prev.filter(a => a.uid !== anime.uid))
    } else {
      setTiers(prev => ({ ...prev, [fromTier]: prev[fromTier].filter(a => a.uid !== anime.uid) }))
    }

    // add to dest
    if (toTier === 'unranked') {
      setUnranked(prev => [...prev, anime])
    } else {
      setTiers(prev => ({ ...prev, [toTier]: [...prev[toTier], anime] }))
    }

    setDragging(null)
  }

  const removeAnime = (uid, fromTier) => {
    if (fromTier === 'unranked') {
      setUnranked(prev => prev.filter(a => a.uid !== uid))
    } else {
      setTiers(prev => ({ ...prev, [fromTier]: prev[fromTier].filter(a => a.uid !== uid) }))
    }
  }

  const clearAll = () => {
    if (!confirm('Clear your entire tier list? This cannot be undone.')) return
    setTiers(Object.fromEntries(TIERS.map(t => [t.id, []])))
    setUnranked([])
  }

  // ── Download as PNG using Canvas ──────────────────────────────────────────
  const downloadPNG = async () => {
    const CARD_W = 96, CARD_H = 136, GAP = 6, PAD = 20
    const LABEL_W = 100, ROW_H = CARD_H + GAP * 2
    const rows = TIERS.filter(t => tiers[t.id]?.length > 0)
    if (rows.length === 0) { alert('No ranked anime yet!'); return }

    const maxCards = Math.max(...rows.map(t => tiers[t.id].length))
    const canvasW = LABEL_W + PAD + maxCards * (CARD_W + GAP) + PAD
    const canvasH = PAD + rows.length * (ROW_H + GAP) + PAD + 60

    const canvas = document.createElement('canvas')
    canvas.width = canvasW * 2; canvas.height = canvasH * 2
    const ctx = canvas.getContext('2d')
    ctx.scale(2, 2)

    // background
    ctx.fillStyle = '#07070e'
    ctx.fillRect(0, 0, canvasW, canvasH)

    // title
    ctx.fillStyle = '#ffffff'
    ctx.font = 'bold 22px "Bebas Neue", sans-serif'
    ctx.letterSpacing = '4px'
    ctx.fillText('MY ANIME TIER LIST', PAD, PAD + 18)
    ctx.font = '11px sans-serif'
    ctx.fillStyle = '#475569'
    ctx.fillText(`Generated • ${new Date().toLocaleDateString()}`, PAD, PAD + 34)

    let y = PAD + 50

    for (const tier of rows) {
      const tierAnimes = tiers[tier.id]
      const tierMeta = TIERS.find(t => t.id === tier.id)
      const rowBg = tierMeta.bg.replace('0.08', '0.15')

      // row bg
      ctx.fillStyle = rowBg
      ctx.beginPath()
      ctx.roundRect(0, y, canvasW, ROW_H, 10)
      ctx.fill()

      // tier label box
      ctx.fillStyle = tierMeta.color
      ctx.beginPath()
      ctx.roundRect(PAD / 2, y + GAP, LABEL_W - PAD, CARD_H, 8)
      ctx.fill()

      ctx.fillStyle = '#fff'
      ctx.font = 'bold 36px "Bebas Neue", sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText(tier.id, PAD / 2 + (LABEL_W - PAD) / 2, y + CARD_H / 2 + 8)
      ctx.font = '9px sans-serif'
      ctx.fillText(tierMeta.desc.toUpperCase(), PAD / 2 + (LABEL_W - PAD) / 2, y + CARD_H / 2 + 22)
      ctx.textAlign = 'left'

      // cards
      let x = LABEL_W + GAP
      for (const anime of tierAnimes) {
        if (anime.image) {
          try {
            const img = await loadImage(anime.image)
            ctx.save()
            ctx.beginPath()
            ctx.roundRect(x, y + GAP, CARD_W, CARD_H, 6)
            ctx.clip()
            ctx.drawImage(img, x, y + GAP, CARD_W, CARD_H)
            ctx.restore()
          } catch {
            ctx.fillStyle = '#1e1e2e'
            ctx.beginPath()
            ctx.roundRect(x, y + GAP, CARD_W, CARD_H, 6)
            ctx.fill()
          }
        }
        // title overlay
        const grad = ctx.createLinearGradient(x, y + GAP + CARD_H - 36, x, y + GAP + CARD_H)
        grad.addColorStop(0, 'transparent')
        grad.addColorStop(1, 'rgba(0,0,0,0.9)')
        ctx.fillStyle = grad
        ctx.beginPath()
        ctx.roundRect(x, y + GAP, CARD_W, CARD_H, 6)
        ctx.fill()

        ctx.fillStyle = '#fff'
        ctx.font = 'bold 8px sans-serif'
        ctx.fillText(anime.title.slice(0, 14), x + 4, y + GAP + CARD_H - 6)

        x += CARD_W + GAP
      }

      y += ROW_H + GAP
    }

    // watermark
    ctx.fillStyle = 'rgba(99,102,241,0.4)'
    ctx.font = '10px sans-serif'
    ctx.textAlign = 'right'
    ctx.fillText('made with ⛩️ Anime Watchlist', canvasW - PAD, canvasH - 10)

    const link = document.createElement('a')
    link.download = 'my-anime-tierlist.png'
    link.href = canvas.toDataURL('image/png')
    link.click()
  }

  const loadImage = (src) => new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })

  // ── Download as JSON ───────────────────────────────────────────────────────
  const downloadJSON = () => {
    const data = {
      exported: new Date().toISOString(),
      tiers: Object.fromEntries(
        TIERS.map(t => [t.id, tiers[t.id].map(a => ({ title: a.title, year: a.year, score: a.score, genres: a.genres }))])
      )
    }
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a'); a.href = url; a.download = 'anime-tierlist.json'; a.click()
    URL.revokeObjectURL(url)
  }

  const totalRanked = Object.values(tiers).flat().length

  return (
    <div className="tierlist-page">
      {/* Hero */}
      <div className="tl-hero">
        <div className="tl-hero-text">
          <h2 className="tl-title">TIER LIST</h2>
          <p className="tl-subtitle">Rank every anime you've watched · S is god-tier · F is pain</p>
        </div>
        <div className="tl-hero-actions">
          <span className="tl-count">{totalRanked} ranked</span>
          <button className="tl-add-btn" onClick={() => setShowAdd(true)}>+ Add Anime</button>
          <button className="tl-dl-btn" onClick={downloadPNG} title="Download as image">⬇ PNG</button>
          <button className="tl-dl-btn" onClick={downloadJSON} title="Download as JSON">⬇ JSON</button>
          {(totalRanked > 0 || unranked.length > 0) && (
            <button className="tl-clear-btn" onClick={clearAll}>🗑 Clear</button>
          )}
        </div>
      </div>

      {/* Legend */}
      <div className="tl-legend">
        {TIERS.map(t => (
          <div key={t.id} className="tl-legend-pill" style={{ '--tc': t.color, '--tg': t.glow }}>
            <span className="tl-legend-letter">{t.id}</span>
            <span className="tl-legend-desc">{t.desc}</span>
          </div>
        ))}
      </div>

      {/* Board */}
      <div className="tl-board" ref={boardRef}>
        {TIERS.map(tier => (
          <TierRow
            key={tier.id}
            tier={tier}
            items={tiers[tier.id]}
            dragging={dragging?.anime}
            onDragStart={handleDragStart}
            onDrop={handleDrop}
            onRemove={removeAnime}
          />
        ))}
      </div>

      {/* Unranked pool */}
      <UnrankedPool
        items={unranked}
        dragging={dragging?.anime}
        onDragStart={handleDragStart}
        onDrop={handleDrop}
      />

      {/* tip */}
      <p className="tl-tip">💡 Drag anime cards from the pool into a tier · Drag between tiers to re-rank · Hover a card to remove it</p>

      {/* Modal */}
      {showAdd && (
        <AddAnimeModal
          onAdd={addAnime}
          onClose={() => setShowAdd(false)}
          existingIds={allIds}
        />
      )}
    </div>
  )
}
