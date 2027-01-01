import type { Difficulty } from './types'

export interface EngineMove {
  from: string
  to: string
  promotion?: 'q' | 'r' | 'b' | 'n'
}

interface DifficultyConfig {
  skill: number
  movetimeMs: number
  label: string
  blurb: string
}

export const DIFFICULTY: Record<Difficulty, DifficultyConfig> = {
  easy: { skill: 1, movetimeMs: 220, label: 'Easy', blurb: 'Makes mistakes. Good for learning.' },
  normal: { skill: 8, movetimeMs: 550, label: 'Normal', blurb: 'Solid club-casual strength.' },
  hard: { skill: 18, movetimeMs: 1300, label: 'Hard', blurb: 'Brace yourself.' },
}

export const DIFFICULTY_ORDER: Difficulty[] = ['easy', 'normal', 'hard']

export function parseUciBestMove(best: string): EngineMove | null {
  const m = /^([a-h][1-8])([a-h][1-8])([qrbn])?$/.exec(best)
  if (!m) return null
  return { from: m[1], to: m[2], promotion: m[3] as EngineMove['promotion'] }
}

interface Pending {
  token: number
  resolve: (move: EngineMove | null) => void
  reject: (err: Error) => void
  timer: ReturnType<typeof setTimeout>
}

/**
 * Thin UCI wrapper around Stockfish 19 (lite, single-threaded, WASM) running in a Web Worker.
 * Cancelling is done by terminating the worker; the next request boots a fresh one.
 * That is rarer and far less error-prone than tracking stray "bestmove" lines after "stop".
 */
export class BotEngine {
  private worker: Worker | null = null
  private ready = false
  private outbox: string[] = []
  private pending: Pending | null = null

  private engineUrl(): string {
    return `${import.meta.env.BASE_URL}engine/stockfish-19-lite-single.js`
  }

  private ensureWorker(): void {
    if (this.worker) return
    this.ready = false
    this.outbox = []
    const w = new Worker(this.engineUrl())
    this.worker = w
    w.onmessage = (e: MessageEvent) => {
      if (this.worker !== w) return
      this.handle(String(e.data))
    }
    w.onerror = () => {
      if (this.worker !== w) return
      this.fail(new Error('Stockfish could not be started. Tap retry.'))
    }
    w.postMessage('uci')
  }

  private post(cmd: string): void {
    if (this.worker && this.ready) this.worker.postMessage(cmd)
    else this.outbox.push(cmd)
  }

  private handle(line: string): void {
    if (!this.ready) {
      if (line.includes('uciok')) {
        this.ready = true
        const queued = this.outbox
        this.outbox = []
        this.post('setoption name Hash value 16')
        for (const cmd of queued) this.post(cmd)
      }
      return
    }
    const m = /^bestmove\s+(\S+)/.exec(line)
    if (m && this.pending) {
      const p = this.pending
      this.pending = null
      clearTimeout(p.timer)
      if (m[1] === '(none)' || m[1] === '0000') {
        p.resolve(null)
        return
      }
      const move = parseUciBestMove(m[1])
      if (!move) {
        p.reject(new Error('Stockfish returned an unexpected move.'))
        return
      }
      p.resolve(move)
    }
  }

  private fail(err: Error): void {
    const p = this.pending
    this.pending = null
    this.kill()
    if (p) {
      clearTimeout(p.timer)
      p.reject(err)
    }
  }

  private kill(): void {
    this.worker?.terminate()
    this.worker = null
    this.ready = false
    this.outbox = []
  }

  /** Ask Stockfish for a move. Resolves null if the search is cancelled. */
  findMove(fen: string, difficulty: Difficulty, token: number): Promise<EngineMove | null> {
    const cfg = DIFFICULTY[difficulty]
    return new Promise<EngineMove | null>((resolve, reject) => {
      if (this.pending) this.cancel()
      try {
        this.ensureWorker()
      } catch (err) {
        reject(err instanceof Error ? err : new Error('Stockfish could not be started.'))
        return
      }
      const timer = setTimeout(() => {
        this.fail(new Error('Stockfish took too long to answer. Tap retry.'))
      }, cfg.movetimeMs + 10000)
      this.pending = { token, resolve, reject, timer }
      this.post(`setoption name Skill Level value ${cfg.skill}`)
      this.post(`position fen ${fen}`)
      this.post(`go movetime ${cfg.movetimeMs}`)
    })
  }

  /** Drop the current search and shut the worker down. The next request boots a fresh engine. */
  cancel(): void {
    const p = this.pending
    this.pending = null
    if (p) {
      clearTimeout(p.timer)
      p.resolve(null)
    }
    this.kill()
  }
}

export const botEngine = new BotEngine()
