import { useState, useEffect, useCallback, useRef } from 'react'
import './App.css'
import TierList from './TierList.jsx'
import {
  DndContext, closestCenter, KeyboardSensor, PointerSensor,
  useSensor, useSensors, DragOverlay
} from '@dnd-kit/core'
import {
  arrayMove, SortableContext, sortableKeyboardCoordinates,
  rectSortingStrategy, useSortable
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'

// ─── constants ────────────────────────────────────────────────────────────────
const STATUS_META = {
  'Plan to Watch': { color: '#7c3aed', icon: '📋' },
  'Watching':      { color: '#06d6a0', icon: '▶️'  },
  'Completed':     { color: '#ffd166', icon: '✅'  },
  'On Hold':       { color: '#94a3b8', icon: '⏸️'  },
  'Dropped':       { color: '#e63946', icon: '🗑️'  },
}
const STATUS_LIST = Object.keys(STATUS_META)
const STORAGE_KEY = 'anime-watchlist-v2'

// ─── local storage helpers ─────────────────────────────────────────────────
const load = () => {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [] } catch { return [] }
}
const save = (list) => {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(list)) } catch {}
}

// ─── Jikan API helpers ─────────────────────────────────────────────────────
let searchTimer = null
async function searchJikan(query, page = 1) {
  const url = query
    ? `https://api.jikan.moe/v4/anime?q=${encodeURIComponent(query)}&limit=20&page=${page}&sfw=false`
    : `https://api.jikan.moe/v4/top/anime?limit=20&page=${page}`
  const res = await fetch(url)
  if (!res.ok) throw new Error('API error')
  return res.json()
}

// ─── AnimeCard (sortable) ────────────────────────────────────────────────────
function AnimeCard({ anime, onRemove, onStatusChange, onBookmark, priority, isDragOverlay }) {
  const {
    attributes, listeners, setNodeRef,
    transform, transition, isDragging,
  } = useSortable({ id: anime.uid })

  const [showBookmark, setShowBookmark] = useState(false)
  const [epInput, setEpInput]   = useState(anime.bookmarkEp  ?? '')
  const [minInput, setMinInput] = useState(anime.bookmarkMin ?? '')

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.3 : 1,
  }

  const sm = STATUS_META[anime.status] || STATUS_META['Plan to Watch']
  const hasBookmark = anime.bookmarkEp || anime.bookmarkMin

  const saveBookmark = () => {
    onBookmark(anime.uid, {
      bookmarkEp:  epInput  !== '' ? Number(epInput)  : null,
      bookmarkMin: minInput !== '' ? Number(minInput) : null,
    })
    setShowBookmark(false)
  }

  const clearBookmark = (e) => {
    e.stopPropagation()
    setEpInput(''); setMinInput('')
    onBookmark(anime.uid, { bookmarkEp: null, bookmarkMin: null })
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`anime-card${isDragOverlay ? ' drag-overlay' : ''}`}
    >
      {/* drag handle */}
      <div className="drag-handle" {...attributes} {...listeners} title="Drag to reorder">
        <span>⠿</span>
      </div>

      {/* priority number */}
      <div className="priority-badge">#{priority}</div>

      {/* 18+ badge */}
      {anime.rating === 'Rx' || anime.explicit ? (
        <div className="badge-18">18+</div>
      ) : null}

      {/* poster */}
      <div className="card-poster">
        {anime.image ? (
          <img src={anime.image} alt={anime.title} loading="lazy" />
        ) : (
          <div className="poster-placeholder">⛩️</div>
        )}
        <div className="poster-gradient" />

        {/* bookmark pill on poster */}
        {hasBookmark && !showBookmark && (
          <div className="bookmark-pill" onClick={() => setShowBookmark(true)} title="Edit bookmark">
            <span className="bookmark-icon">🔖</span>
            <span>
              {anime.bookmarkEp != null ? `Ep ${anime.bookmarkEp}` : ''}
              {anime.bookmarkEp != null && anime.bookmarkMin != null ? ' · ' : ''}
              {anime.bookmarkMin != null ? `${anime.bookmarkMin}m` : ''}
            </span>
            <button className="bookmark-clear" onClick={clearBookmark} title="Clear">✕</button>
          </div>
        )}
      </div>

      {/* info */}
      <div className="card-body">
        <h3 className="card-title">{anime.title}</h3>

        {anime.genres?.length > 0 && (
          <div className="card-genres">
            {anime.genres.slice(0, 3).map(g => (
              <span key={g} className="genre-tag">{g}</span>
            ))}
          </div>
        )}

        <div className="card-meta">
          {anime.year && <span>{anime.year}</span>}
          {anime.episodes && <span>{anime.episodes} eps</span>}
          {anime.score && (
            <span className="score">⭐ {anime.score}</span>
          )}
        </div>

        {/* ── Bookmark section ── */}
        {showBookmark ? (
          <div className="bookmark-editor">
            <div className="bookmark-editor-title">📍 Where did you stop?</div>
            <div className="bookmark-inputs">
              <div className="bm-field">
                <label>Episode</label>
                <input
                  type="number" min="1"
                  placeholder="e.g. 7"
                  value={epInput}
                  onChange={e => setEpInput(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && saveBookmark()}
                  autoFocus
                />
              </div>
              <div className="bm-field">
                <label>Minute</label>
                <input
                  type="number" min="0" max="59"
                  placeholder="e.g. 14"
                  value={minInput}
                  onChange={e => setMinInput(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && saveBookmark()}
                />
              </div>
            </div>
            <div className="bm-actions">
              <button className="bm-save" onClick={saveBookmark}>Save 🔖</button>
              <button className="bm-cancel" onClick={() => setShowBookmark(false)}>Cancel</button>
            </div>
          </div>
        ) : (
          <button
            className={`bookmark-trigger${hasBookmark ? ' has-bookmark' : ''}`}
            onClick={() => { setEpInput(anime.bookmarkEp ?? ''); setMinInput(anime.bookmarkMin ?? ''); setShowBookmark(true) }}
          >
            {hasBookmark
              ? `🔖 Ep ${anime.bookmarkEp ?? '?'} · ${anime.bookmarkMin ?? 0}min`
              : '🔖 Set bookmark'}
          </button>
        )}

        {/* status picker */}
        <div className="status-row">
          <select
            value={anime.status}
            onChange={e => onStatusChange(anime.uid, e.target.value)}
            style={{ '--sc': sm.color }}
            className="status-select"
          >
            {STATUS_LIST.map(s => (
              <option key={s} value={s}>{STATUS_META[s].icon} {s}</option>
            ))}
          </select>
        </div>

        <button className="remove-btn" onClick={() => onRemove(anime.uid)}>
          Remove
        </button>
      </div>
    </div>
  )
}

// ─── SearchModal ────────────────────────────────────────────────────────────
function SearchModal({ onAdd, onClose, watchlistIds }) {
  const [query, setQuery]     = useState('')
  const [results, setResults] = useState([])
  const [loading, setLoading] = useState(false)
  const [page, setPage]       = useState(1)
  const [hasMore, setHasMore] = useState(true)
  const [error, setError]     = useState(null)
  const inputRef = useRef(null)

  useEffect(() => { inputRef.current?.focus() }, [])

  const doSearch = useCallback(async (q, p) => {
    setLoading(true)
    setError(null)
    try {
      const data = await searchJikan(q, p)
      const items = data.data || []
      setHasMore(data.pagination?.has_next_page || false)
      const mapped = items.map(a => ({
        malId:    a.mal_id,
        uid:      `mal-${a.mal_id}`,
        title:    a.title_english || a.title,
        image:    a.images?.jpg?.large_image_url || a.images?.jpg?.image_url || '',
        genres:   a.genres?.map(g => g.name) || [],
        episodes: a.episodes,
        year:     a.year || a.aired?.prop?.from?.year,
        score:    a.score,
        rating:   a.rating,
        explicit: a.rating === 'Rx',
        synopsis: a.synopsis,
        status:   'Plan to Watch',
      }))
      if (p === 1) setResults(mapped)
      else setResults(prev => [...prev, ...mapped])
    } catch (e) {
      setError('Failed to fetch. Jikan API has rate limits — wait a moment and retry.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    clearTimeout(searchTimer)
    setPage(1)
    searchTimer = setTimeout(() => doSearch(query, 1), 500)
    return () => clearTimeout(searchTimer)
  }, [query, doSearch])

  const loadMore = () => {
    const nextPage = page + 1
    setPage(nextPage)
    doSearch(query, nextPage)
  }

  return (
    <div className="modal-backdrop" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-header">
          <h2>Search Anime</h2>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>

        <div className="search-input-wrap">
          <span className="search-icon">🔍</span>
          <input
            ref={inputRef}
            className="search-input"
            placeholder="Search any anime... (e.g. Attack on Titan, Berserk, One Piece)"
            value={query}
            onChange={e => setQuery(e.target.value)}
          />
          {query && (
            <button className="clear-btn" onClick={() => setQuery('')}>✕</button>
          )}
        </div>

        {error && <div className="search-error">{error}</div>}

        <div className="search-results">
          {results.map(anime => {
            const inList = watchlistIds.has(anime.uid)
            return (
              <div key={anime.malId} className="result-row">
                <img
                  src={anime.image}
                  alt={anime.title}
                  className="result-img"
                  onError={e => { e.target.style.display = 'none' }}
                />
                <div className="result-info">
                  <div className="result-title">
                    {anime.title}
                    {(anime.rating === 'Rx' || anime.explicit) && (
                      <span className="result-18">18+</span>
                    )}
                  </div>
                  <div className="result-meta">
                    {anime.year && <span>{anime.year}</span>}
                    {anime.episodes && <span>{anime.episodes} eps</span>}
                    {anime.score && <span>⭐ {anime.score}</span>}
                    {anime.genres?.slice(0, 2).map(g => (
                      <span key={g} className="result-genre">{g}</span>
                    ))}
                  </div>
                  {anime.synopsis && (
                    <p className="result-synopsis">
                      {anime.synopsis.slice(0, 100)}…
                    </p>
                  )}
                </div>
                <button
                  className={`add-btn${inList ? ' added' : ''}`}
                  onClick={() => !inList && onAdd(anime)}
                  disabled={inList}
                >
                  {inList ? '✓ Added' : '+ Add'}
                </button>
              </div>
            )
          })}

          {loading && (
            <div className="search-loading">
              <div className="spinner" />
              <span>Loading anime…</span>
            </div>
          )}

          {!loading && results.length === 0 && !error && (
            <div className="search-empty">
              {query ? 'No results found.' : 'Start typing to search all anime.'}
            </div>
          )}

          {!loading && hasMore && results.length > 0 && (
            <button className="load-more-btn" onClick={loadMore}>
              Load more
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

// ─── Main App ───────────────────────────────────────────────────────────────
export default function App() {
  const [tab, setTab] = useState('watchlist') // 'watchlist' | 'tierlist'
  const [watchlist, setWatchlist] = useState(load)
  const [showSearch, setShowSearch]   = useState(false)
  const [filterStatus, setFilterStatus] = useState('All')
  const [filterText, setFilterText]   = useState('')
  const [activeId, setActiveId]       = useState(null)
  const [sortBy, setSortBy]           = useState('priority') // priority | score | title | year

  // persist
  useEffect(() => { save(watchlist) }, [watchlist])

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const handleDragEnd = ({ active, over }) => {
    setActiveId(null)
    if (!over || active.id === over.id) return
    setWatchlist(prev => {
      const from = prev.findIndex(a => a.uid === active.id)
      const to   = prev.findIndex(a => a.uid === over.id)
      return arrayMove(prev, from, to)
    })
  }

  const addAnime = (anime) => {
    setWatchlist(prev => {
      if (prev.find(a => a.uid === anime.uid)) return prev
      return [...prev, anime]
    })
  }

  const removeAnime = (uid) => setWatchlist(prev => prev.filter(a => a.uid !== uid))

  const updateStatus = (uid, status) => {
    setWatchlist(prev => prev.map(a => a.uid === uid ? { ...a, status } : a))
  }

  const updateBookmark = (uid, { bookmarkEp, bookmarkMin }) => {
    setWatchlist(prev => prev.map(a => a.uid === uid ? { ...a, bookmarkEp, bookmarkMin } : a))
  }

  // filtered + sorted
  const displayed = watchlist
    .map((a, i) => ({ ...a, _priority: i }))
    .filter(a => {
      if (filterStatus !== 'All' && a.status !== filterStatus) return false
      if (filterText && !a.title.toLowerCase().includes(filterText.toLowerCase())) return false
      return true
    })
    .sort((a, b) => {
      if (sortBy === 'score') return (b.score || 0) - (a.score || 0)
      if (sortBy === 'title') return a.title.localeCompare(b.title)
      if (sortBy === 'year')  return (b.year || 0) - (a.year || 0)
      return a._priority - b._priority
    })

  const watchlistIds = new Set(watchlist.map(a => a.uid))
  const activeAnime  = watchlist.find(a => a.uid === activeId)

  // stats
  const stats = STATUS_LIST.reduce((acc, s) => {
    acc[s] = watchlist.filter(a => a.status === s).length
    return acc
  }, {})

  return (
    <div className="app">
      {/* ── Header ── */}
      <header className="header">
        <div className="header-left">
          <span className="header-icon">⛩️</span>
          <div>
            <h1 className="header-title">ANIME WATCHLIST</h1>
            <p className="header-sub">{watchlist.length} titles · your personal anime hub</p>
          </div>
        </div>
        {tab === 'watchlist' && (
          <button className="primary-btn" onClick={() => setShowSearch(true)}>
            <span>+</span> Add Anime
          </button>
        )}
      </header>

      {/* ── Tab Nav ── */}
      <nav className="tab-nav">
        <button className={`tab-btn${tab === 'watchlist' ? ' tab-active' : ''}`} onClick={() => setTab('watchlist')}>
          📋 Watchlist
        </button>
        <button className={`tab-btn${tab === 'tierlist' ? ' tab-active' : ''}`} onClick={() => setTab('tierlist')}>
          🏆 Tier List
        </button>
      </nav>

      {/* ── Tier List ── */}
      {tab === 'tierlist' && <TierList />}

      {/* ── Watchlist tab content ── */}
      {tab === 'watchlist' && <>
        {/* ── Stats bar ── */}
        {watchlist.length > 0 && (
          <div className="stats-bar">
            {STATUS_LIST.map(s => stats[s] > 0 && (
              <div key={s} className="stat-pill" style={{ '--sc': STATUS_META[s].color }}>
                <span className="stat-icon">{STATUS_META[s].icon}</span>
                <span className="stat-label">{s}</span>
                <span className="stat-count">{stats[s]}</span>
              </div>
            ))}
          </div>
        )}

        {/* ── Controls ── */}
        <div className="controls">
          <div className="filter-input-wrap">
            <span>🔍</span>
            <input
              className="filter-input"
              placeholder="Filter your list…"
              value={filterText}
              onChange={e => setFilterText(e.target.value)}
            />
          </div>

          <div className="filter-btns">
            {['All', ...STATUS_LIST].map(s => (
              <button
                key={s}
                className={`filter-btn${filterStatus === s ? ' active' : ''}`}
                style={filterStatus === s ? { '--sc': STATUS_META[s]?.color || '#7c3aed' } : {}}
                onClick={() => setFilterStatus(s)}
              >
                {STATUS_META[s]?.icon} {s}
              </button>
            ))}
          </div>

          <div className="sort-row">
            <span className="sort-label">Sort:</span>
            {[['priority','⠿ Priority'],['score','⭐ Score'],['title','🔤 A–Z'],['year','📅 Year']].map(([val, label]) => (
              <button
                key={val}
                className={`sort-btn${sortBy === val ? ' active' : ''}`}
                onClick={() => setSortBy(val)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* ── Drag hint ── */}
        {watchlist.length > 0 && sortBy === 'priority' && (
          <p className="drag-hint">⠿ Drag cards to set your watch priority — #1 = watch first</p>
        )}

        {/* ── Grid ── */}
        {watchlist.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">🎌</div>
            <h2>Your watchlist is empty</h2>
            <p>Search and add anime to get started</p>
            <button className="primary-btn" onClick={() => setShowSearch(true)}>
              + Search Anime
            </button>
          </div>
        ) : displayed.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">🔍</div>
            <h2>No results</h2>
            <p>Try a different filter or search term</p>
          </div>
        ) : (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragStart={({ active }) => setActiveId(active.id)}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={displayed.map(a => a.uid)}
              strategy={rectSortingStrategy}
              disabled={sortBy !== 'priority'}
            >
              <div className="anime-grid">
                {displayed.map((anime, i) => (
                  <AnimeCard
                    key={anime.uid}
                    anime={anime}
                    priority={anime._priority + 1}
                    onRemove={removeAnime}
                    onStatusChange={updateStatus}
                    onBookmark={updateBookmark}
                  />
                ))}
              </div>
            </SortableContext>

            <DragOverlay>
              {activeAnime && (
                <AnimeCard
                  anime={activeAnime}
                  priority={watchlist.findIndex(a => a.uid === activeId) + 1}
                  onRemove={() => {}}
                  onStatusChange={() => {}}
                  isDragOverlay
                />
              )}
            </DragOverlay>
          </DndContext>
        )}

        {/* ── Search Modal ── */}
        {showSearch && (
          <SearchModal
            onAdd={addAnime}
            onClose={() => setShowSearch(false)}
            watchlistIds={watchlistIds}
          />
        )}
      </>}
    </div>
  )
}
