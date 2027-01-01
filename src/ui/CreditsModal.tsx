import { useEffect } from 'react'
import { useGame } from '../game/store'
import { DECKS, DECK_COLORS, DECK_LABELS } from '../memes/manifest'

/** Attribution + license list for every bundled clip, read live from the manifest. */
export function CreditsModal({ onClose }: { onClose: () => void }) {
  const manifest = useGame((s) => s.manifest)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const total = DECKS.reduce((n, d) => n + (manifest?.decks?.[d]?.length ?? 0), 0)

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card credits-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="credits-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="credits-head">
          <h2 id="credits-title">Clip credits</h2>
          <button type="button" className="btn-chrome" onClick={onClose} aria-label="Close credits">
            ✕ Close
          </button>
        </div>
        <div className="credits-body">
          <p>
            The bundled pack uses free-license stock footage and sound effects from Mixkit (mixkit.co) under the Mixkit Stock
            Video Free License and the Mixkit Sound Effects Free License: free for commercial and non-commercial use,
            modification allowed, attribution not required. Each clip is an original edit — the silent stock footage is
            centre-cropped to 1:1, trimmed, loudness-normalised and paired with a Mixkit sound effect. The list below is
            generated from the clip manifest, one entry per clip, with author, license and source link. Square-specific
            overrides use the same clips.
          </p>
          {total === 0 && (
            <div className="credit-empty">
              No clips are loaded right now. The game falls back to original pop-art caption cards drawn on the affected square.
            </div>
          )}
          {DECKS.map((deck) => {
            const clips = manifest?.decks?.[deck] ?? []
            if (clips.length === 0) return null
            return (
              <section key={deck}>
                <h3 className="credit-deck">
                  <span className="swatch" style={{ background: DECK_COLORS[deck] }} aria-hidden="true" />
                  {DECK_LABELS[deck]} <span className="credit-count">({clips.length})</span>
                </h3>
                {clips.map((clip) => (
                  <div className="credit-item" key={`${deck}-${clip.id}`}>
                    <span className="credit-title">{clip.title || clip.id}</span>
                    <span className="credit-id">{clip.id}</span>
                    <span className="credit-meta">
                      {clip.author || 'Author not listed'} · {clip.license || 'License not listed'}
                      {clip.notes ? ` · ${clip.notes}` : ''}
                      {clip.source ? (
                        <>
                          {' · '}
                          <a href={clip.source} target="_blank" rel="noreferrer noopener">
                            Source
                          </a>
                        </>
                      ) : null}
                    </span>
                  </div>
                ))}
              </section>
            )
          })}
          <section>
            <h3 className="credit-deck">Stockfish</h3>
            <p>
              Chess engine: Stockfish 19 (lite, single-threaded WebAssembly build by Nathan Rugg / stockfish.js), licensed under
              the GNU General Public License v3. The license text ships with the engine at{' '}
              <code>engine/STOCKFISH-LICENSE.txt</code> and the source is available at{' '}
              <a href="https://github.com/official-stockfish/Stockfish" target="_blank" rel="noreferrer noopener">
                github.com/official-stockfish/Stockfish
              </a>
              .
            </p>
          </section>
        </div>
        <div className="credits-foot">
          <button type="button" className="btn-secondary" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  )
}
