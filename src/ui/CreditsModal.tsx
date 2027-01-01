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
            Every clip in the bundled pack is a real internet meme with its original sound, cut from the public YouTube
            upload linked on each entry. Copyright in the footage, audio and characters stays with the original creators;
            the uploads below are credited for each clip. The pack is bundled for personal, local use only — not for
            commercial redistribution. Each file is a plain edit: the chosen moment is trimmed, centre-cropped to 1:1,
            loudness-normalised and encoded for the web.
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
            <h3 className="credit-deck">Chess pieces</h3>
            <p>
              The flat piece sprites come from the classic Cburnett chess set on Wikimedia Commons (author Cburnett),
              licensed under Creative Commons Attribution-ShareAlike 3.0 (CC BY-SA 3.0). They were rasterised from SVG to
              PNG with a soft drop shadow (and a faint warm halo on the black pieces) so they stay crisp on the wooden
              board; the adapted sprites are shared under the same license. Full details are in{' '}
              <code>pieces/CREDITS.md</code>. Source:{' '}
              <a
                href="https://commons.wikimedia.org/wiki/Category:SVG_chess_pieces"
                target="_blank"
                rel="noreferrer noopener"
              >
                Wikimedia Commons — SVG chess pieces
              </a>
              .
            </p>
          </section>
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
          <span className="credit-by">Made by SAMAR SAHNI</span>
          <button type="button" className="btn-secondary" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  )
}
