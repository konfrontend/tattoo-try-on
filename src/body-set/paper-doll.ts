import type { Side } from '../try-on'
import { mirrorId } from './mirror'

interface PaperDollPiece {
  bodyPartId: string
  /** SVG path data. */
  outline: string
  /** SVG path data for inner lines, unfilled. */
  lines?: string
}

/** A paper doll in a `width` × `height` box. Later pieces lie on top, as on a paper doll held by brads. */
export interface PaperDollDrawing {
  width: number
  height: number
  pieces: PaperDollPiece[]
  /** Brad centres. */
  brads: [number, number][]
}

const WIDTH = 160

/** Only absolute `x,y` pairs are mirrored, so authored paths use absolute commands with comma-joined coordinates. */
function mirrorPath(d: string) {
  return d.replace(/(-?[\d.]+),(-?[\d.]+)/g, (_, x, y) => `${WIDTH - Number(x)},${y}`)
}

/** Each limb piece is authored on screen left and followed by its mirror image on screen right. */
function drawing(pieces: PaperDollPiece[], brads: [number, number][]): PaperDollDrawing {
  return {
    width: WIDTH,
    height: 256,
    pieces: pieces.flatMap((piece) => {
      const mirror = mirrorId(piece.bodyPartId)
      if (mirror === piece.bodyPartId) return [piece]
      return [piece, { bodyPartId: mirror, outline: mirrorPath(piece.outline), lines: piece.lines && mirrorPath(piece.lines) }]
    }),
    brads: brads.flatMap(([x, y]): [number, number][] => [
      [x, y],
      [WIDTH - x, y],
    ]),
  }
}

const TORSO = 'M54,52 Q80,44 106,52 C114,58 112,72 108,84 C105,96 101,104 102,112 C106,120 108,130 104,138 Q92,146 80,140 Q68,146 56,138 C52,130 54,120 58,112 C59,104 55,96 52,84 C48,72 46,58 54,52 Z'
const NECK = 'M73,34 L87,34 L89,54 Q80,58 71,54 Z'
const HEAD = 'M80,4 C92,4 96,16 94,26 C92,36 86,42 80,42 C74,42 68,36 66,26 C64,16 68,4 80,4 Z'
const FOOT = 'M57,228 C61,224 67,225 68,230 L69,244 C66,250 50,252 46,248 C46,243 54,242 57,236 Z'
const LOWER_LEG = 'M56,180 C60,174 68,174 71,180 C75,196 70,214 67,232 C66,237 59,237 58,232 C55,214 52,196 56,180 Z'
const THIGH = 'M56,124 C62,116 76,118 78,128 C80,146 74,166 70,184 C68,190 58,190 56,184 C52,166 50,140 56,124 Z'
const UPPER_ARM = 'M46,54 C52,48 62,52 62,60 C60,76 52,92 48,106 C46,112 37,111 36,105 C36,88 40,66 46,54 Z'
const FOREARM = 'M36,100 C40,95 48,97 49,103 C48,118 40,134 36,148 C34,152 27,151 27,146 C27,130 31,112 36,100 Z'
const HAND = 'M27,143 C30,139 36,140 37,145 C37,152 34,162 30,168 C27,171 22,168 22,163 C22,156 24,148 27,143 Z'

/** Screen left, as a brad pins each limb to the piece it overlaps. */
const BRADS: [number, number][] = [
  [54, 58],
  [42, 104],
  [31, 146],
  [66, 128],
  [63, 184],
  [62, 231],
]

/** Facing the customer: the Body's right is on screen left. */
const front = drawing(
  [
    { bodyPartId: 'torso', outline: TORSO },
    { bodyPartId: 'neck', outline: NECK },
    { bodyPartId: 'head', outline: HEAD },
    { bodyPartId: 'right-ankle', outline: FOOT },
    { bodyPartId: 'right-lower-leg', outline: LOWER_LEG },
    { bodyPartId: 'right-thigh', outline: THIGH },
    { bodyPartId: 'right-upper-arm', outline: UPPER_ARM },
    { bodyPartId: 'right-forearm', outline: FOREARM },
    { bodyPartId: 'right-wrist', outline: HAND },
  ],
  BRADS,
)

/** From behind: the Body's left is on screen left. */
const back = drawing(
  [
    {
      bodyPartId: 'torso',
      outline: TORSO,
      lines: 'M80,54 L80,118 M80,126 L80,140 M64,62 C66,72 70,80 74,84 M96,62 C94,72 90,80 86,84',
    },
    { bodyPartId: 'neck', outline: NECK },
    { bodyPartId: 'head', outline: HEAD, lines: 'M70,34 Q80,38 90,34' },
    { bodyPartId: 'left-ankle', outline: FOOT },
    { bodyPartId: 'left-lower-leg', outline: LOWER_LEG, lines: 'M59,184 Q64,188 69,184' },
    { bodyPartId: 'left-thigh', outline: THIGH, lines: 'M56,132 Q66,138 77,133' },
    { bodyPartId: 'left-upper-arm', outline: UPPER_ARM },
    { bodyPartId: 'left-forearm', outline: FOREARM },
    { bodyPartId: 'left-wrist', outline: HAND },
  ],
  BRADS,
)

/** Shared by every Body type. */
export const paperDoll: Record<Side, PaperDollDrawing> = { front, back }
