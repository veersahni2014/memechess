import { describe, expect, it } from 'vitest'
import { Chess } from 'chess.js'
import { classifyMove, findKing, tallyCaptures } from './chessEvents'

function play(moves: string[]) {
  const game = new Chess()
  let last: ReturnType<Chess['move']> | null = null
  for (const m of moves) last = game.move(m)
  return { game, last: last! }
}

describe('classifyMove', () => {
  it('quiet moves never trigger a meme', () => {
    const { game, last } = play(['e4'])
    expect(classifyMove(last, game)).toEqual({ deck: null, square: null })
  })

  it('captures play on the destination square', () => {
    const { game, last } = play(['e4', 'd5', 'exd5'])
    expect(classifyMove(last, game)).toEqual({ deck: 'capture', square: 'd5' })
  })

  it('checks play on the checked king square', () => {
    // Qxe5+ is a capture that gives check but is not mate: check wins over capture.
    const { game, last } = play(['e4', 'e5', 'Bc4', 'Nc6', 'Qh5', 'g6', 'Qxe5'])
    expect(last.san).toBe('Qxe5+')
    expect(game.inCheck() && !game.isCheckmate()).toBe(true)
    expect(classifyMove(last, game)).toEqual({ deck: 'check', square: 'e8' })
  })

  it('discovered check points at the king, not the piece that moved', () => {
    const game = new Chess('4k3/8/8/8/4N3/8/8/4R1K1 w - - 0 1')
    const move = game.move('Ned6')
    expect(game.inCheck()).toBe(true)
    expect(classifyMove(move, game)).toEqual({ deck: 'check', square: 'e8' })
  })

  it('castling plays on the king destination and flashes the rook square', () => {
    const { game, last } = play(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'O-O'])
    expect(classifyMove(last, game)).toEqual({ deck: 'castle', square: 'g1', secondarySquare: 'f1' })

    const q = play(['d4', 'd5', 'Nc3', 'Nc6', 'Bf4', 'Bf5', 'Qd2', 'Qd7', 'O-O-O'])
    expect(classifyMove(q.last, q.game)).toEqual({ deck: 'castle', square: 'c1', secondarySquare: 'd1' })
  })

  it('en passant plays on the landing square and flashes the captured pawn square', () => {
    const { game, last } = play(['e4', 'a6', 'e5', 'd5', 'exd6'])
    expect(last.san).toBe('exd6')
    expect(last.isEnPassant()).toBe(true)
    expect(classifyMove(last, game)).toEqual({ deck: 'enPassant', square: 'd6', secondarySquare: 'd5' })
  })

  it('promotion plays on the promotion square when it is not check or a draw', () => {
    // A black pawn remains on a2, so K+N vs K+pawn is not an insufficient-material draw.
    const game = new Chess('7k/2P5/8/8/8/8/p7/4K3 w - - 0 1')
    const move = game.move({ from: 'c7', to: 'c8', promotion: 'n' })
    expect(game.inCheck()).toBe(false)
    expect(game.isDraw()).toBe(false)
    expect(classifyMove(move, game)).toEqual({ deck: 'promotion', square: 'c8' })
  })

  it('promoting to a lone knight when it is the only material is a draw result', () => {
    const game = new Chess('7k/2P5/8/8/8/8/8/4K3 w - - 0 1')
    const move = game.move({ from: 'c7', to: 'c8', promotion: 'n' })
    expect(game.isInsufficientMaterial()).toBe(true)
    expect(classifyMove(move, game)).toEqual({ deck: 'result', square: 'c8' })
  })

  it('a promotion that gives check is classified as check', () => {
    const game = new Chess('4k3/2P5/8/8/8/8/8/4K3 w - - 0 1')
    const move = game.move({ from: 'c7', to: 'c8', promotion: 'q' })
    expect(game.inCheck()).toBe(true)
    expect(classifyMove(move, game)).toEqual({ deck: 'check', square: 'e8' })
  })

  it('checkmate plays on the mated king square', () => {
    const { game, last } = play(['f3', 'e5', 'g4', 'Qh4'])
    expect(game.isCheckmate()).toBe(true)
    expect(classifyMove(last, game)).toEqual({ deck: 'checkmate', square: 'e1' })
  })

  it('a capture that mates is classified as checkmate', () => {
    const { game, last } = play(['e4', 'e5', 'Bc4', 'Nc6', 'Qh5', 'Nf6', 'Qxf7'])
    expect(game.isCheckmate()).toBe(true)
    expect(classifyMove(last, game)).toEqual({ deck: 'checkmate', square: 'e8' })
  })

  it('stalemate is a draw result on the last move square', () => {
    const game = new Chess('7k/5K2/8/7Q/8/8/8/8 w - - 0 1')
    const move = game.move('Qg6')
    expect(game.isStalemate()).toBe(true)
    expect(classifyMove(move, game)).toEqual({ deck: 'result', square: 'g6' })
  })

  it('threefold repetition is a draw result', () => {
    const { game, last } = play(['Nf3', 'Nf6', 'Ng1', 'Ng8', 'Nf3', 'Nf6', 'Ng1', 'Ng8'])
    expect(game.isThreefoldRepetition()).toBe(true)
    expect(classifyMove(last, game)).toEqual({ deck: 'result', square: 'g8' })
  })

  it('insufficient material after a capture is a draw result', () => {
    const game = new Chess('8/8/6k1/4r3/4K3/8/8/8 w - - 0 1')
    const move = game.move('Kxe5')
    expect(move.isCapture()).toBe(true)
    expect(game.isInsufficientMaterial()).toBe(true)
    expect(classifyMove(move, game)).toEqual({ deck: 'result', square: 'e5' })
  })

  it('findKing locates both kings', () => {
    const game = new Chess()
    expect(findKing(game, 'w')).toBe('e1')
    expect(findKing(game, 'b')).toBe('e8')
  })
})

describe('tallyCaptures', () => {
  it('lists what each side has captured, in capture order', () => {
    // 1.e4 d5 2.exd5 Qxd5 3.Nc3 Qxa2
    const { game } = play(['e4', 'd5', 'exd5', 'Qxd5', 'Nc3', 'Qxa2'])
    expect(tallyCaptures(game)).toEqual({ w: ['p'], b: ['p', 'p'] })
  })

  it('starting position has no captures; quiet moves add none', () => {
    expect(tallyCaptures(new Chess())).toEqual({ w: [], b: [] })
    expect(tallyCaptures(play(['e4', 'e5', 'Nf3', 'Nc6']).game)).toEqual({ w: [], b: [] })
  })

  it('counts en passant as a pawn capture', () => {
    const { game } = play(['e4', 'a6', 'e5', 'd5', 'exd6'])
    expect(tallyCaptures(game)).toEqual({ w: ['p'], b: [] })
  })

  it('counts a capture made by a promoting pawn and ignores quiet promotions', () => {
    const promo = new Chess('1n2k3/P7/8/8/8/8/8/4K3 w - - 0 1')
    promo.move({ from: 'a7', to: 'b8', promotion: 'q' })
    expect(tallyCaptures(promo)).toEqual({ w: ['n'], b: [] })

    const quiet = new Chess('4k3/P7/8/8/8/8/8/4K3 w - - 0 1')
    quiet.move({ from: 'a7', to: 'a8', promotion: 'q' })
    expect(tallyCaptures(quiet)).toEqual({ w: [], b: [] })
  })
})
