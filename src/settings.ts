import type { Note } from './model.ts'
export const defaults = {
  fiberAngle: 0,
  anisotropy: 1.55,
  humidity: 0.24,
  memory: 0.12,
  yieldAngle: 1.65,
  scattering: 1,
  absorption: 1,
  exposure: 1,
  occlusion: 0,
  radius: 1,
  lift: 1,
  bending: 1,
  stretch: 0,
  damping: 1,
  roughness: 0.74,
  grainScale: 1,
  grain: 0.012,
  light: 64,
  lightSize: 0.58,
  ambient: 0.54,
  softness: 1,
  thickness: 0.42,
  subdivisions: 0,
  debug: 0,
}
export type Settings = typeof defaults
export function settings(n: Note): Settings {
  return n.paper ? { ...defaults, ...n.paper } : defaults
}
export function variation(n: Note) {
  let x = n.seed ?? 42
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b)
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b)
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296
}
