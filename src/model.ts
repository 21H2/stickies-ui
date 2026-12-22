import type {Settings} from "./settings.ts"
export const formats = {
  Square: [280, 280],
  Wide: [310, 205],
  Mini: [178, 178],
  Bookmark: [82, 260],
  Flag: [224, 74],
  Divider: [304, 182],
} as const
export type Format = keyof typeof formats
export type Material = 'Paper' | 'Recycled' | 'Vellum' | 'Transparent' | 'Glossy' | 'Kraft'
export type Pattern = 'Plain' | 'Lined' | 'Grid' | 'Dots'
export type Attachment = 'None' | 'Pin' | 'Tape' | 'Clip'
export type Tool = 'select' | 'text' | 'draw' | 'list' | 'eraser'
export type Typeface = 'Hand' | 'Marker' | 'Print' | 'Sans'
export type Stroke = { d: string; color: string; width: number; fill?: string }
export type Block = {
  x: number
  y: number
  width: number
  size: number
  font: Typeface
  color: string
  text: string
  checked?: boolean
  align?: 'center' | 'left'
  angle?: number
}
export type Photo = { src: string; x: number; y: number; width: number; height: number }
export type Note = {
  seed?:number
  paper?:Partial<Settings>
  format: Format
  color: string
  material: Material
  pattern: Pattern
  attachment: Attachment
  x: number
  y: number
  angle: number
  scale: number
  depth: boolean
  shadow: boolean
  curl: number
  wind: number
  physics: boolean
  tack: number
  coverage: number
  surface: 'Glass' | 'Wood' | 'Wall' | 'Fabric'
  lifetime: number
  /** Bonded fraction of the glue strip. An omitted value is fully attached. */
  contact?: number
  peelFrom?: readonly [number, number]
  cycles: number
  back: boolean
  imprint: boolean
  fallen: boolean
  canvas?: readonly [number, number]
  blocks: Block[]
  strokes: Stroke[]
  images: Photo[]
}
export const colors = [
  ['Butter', '#ffed78'],
  ['Apricot', '#ffbc76'],
  ['Rose', '#ffadbd'],
  ['Lilac', '#d0b6ff'],
  ['Sky', '#a5d8ff'],
  ['Mint', '#a3ecc3'],
  ['Lime', '#d6f58c'],
  ['Ivory', '#fff6d7'],
  ['Mango', '#ffdb43'],
  ['Coral', '#ff876d'],
  ['Bubblegum', '#ff84ca'],
  ['Periwinkle', '#a9b6ff'],
  ['Aqua', '#77e3e2'],
  ['Sage', '#bfd5ae'],
  ['Snow', '#fffefd'],
  ['Sand', '#eac79e'],
  ['Peach', '#ffd0b3'],
  ['Petal', '#ffd2e3'],
  ['Lavender', '#e4d6ff'],
  ['Ice', '#d6edff'],
  ['Seafoam', '#c3fbe6'],
  ['Citron', '#f4ff51'],
  ['Orange', '#ff9948'],
  ['Cherry', '#ff626d'],
  ['Violet', '#b691fa'],
  ['Ocean', '#69b1ff'],
  ['Jade', '#55dfaa'],
  ['Graphite', '#41444c'],
] as const
export function createNote(options: Partial<Note> = {}): Note {
  return {
    format: 'Square',
    color: colors[0][1],
    material: 'Paper',
    pattern: 'Plain',
    attachment: 'None',
    x: 0,
    y: 0,
    angle: 0,
    scale: 1,
    depth: true,
    shadow: true,
    curl: 10,
    physics: true,
    wind: 0,
    tack: 85,
    coverage: 20,
    surface: 'Wall',
    lifetime: 0,
    cycles: 0,
    back: false,
    imprint: true,
    fallen: false,
    blocks: [],
    images: [],
    strokes: [],
    ...options,
  }
}
export function createText(text: string, options: Partial<Block> = {}): Block {
  return { x: 18, y: 36, width: 244, size: 28, font: 'Hand', color: '#232323', text, ...options }
}
