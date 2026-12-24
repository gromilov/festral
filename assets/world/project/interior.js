import { furnish } from './furniture.js'
import { rooms } from './rooms.js'
import { stairs } from './stairs.js'
export function stairVoid(s) {
  const a = s.x - s.w / 2 - 0.06,
    b = s.x + s.w / 2 + 0.06
  return [
    [a, s.z],
    [b, s.z],
    [b, s.z - s.run],
    [a, s.z - s.run],
  ]
}
export function insideDetails(box, m, wing, drop) {
  const p = m.plan,
    s = p.stair
  furnish(box, m)
  if (s) stairs(box, s, m.h, m.upper ? 'upper' : m.cut ? 'lower' : 'whole')
  if (!p.lighting || m.structure || p.lampOnly) return
  const fixtures = rooms(p)
    .filter((r) => r.size > 1.5)
    .slice(0, 32)
    .map((r) => r.center)
  if (s) {
    // Keep the passage over the run and its landings clear.
    for (const q of fixtures)
      if (Math.abs(q[0] - s.x) < s.w / 2 + 0.38 && q[1] > s.z - s.run - 0.3 && q[1] < s.z + 0.3)
        q[0] = s.x + s.w / 2 + 0.58
  }
  for (let floor = 0; floor < (m.cut ? 1 : m.levels); floor++) {
    const level = m.upper ? 1 : floor
    for (const [x, z] of fixtures) {
      const top = (floor + 1) * m.h - 0.175 - (wing && x < wing.r && level === m.levels - 1 ? drop : 0)
      const y = top - Math.min(1.19, Math.max(0.32, top - floor * m.h - 2.35))
      const brass = '#84603d',
        glow = '#ffe2a2'
      if (!m.cut) {
        box(x, top - 0.045, z, 0.23, 0.09, 0.23, brass)
        box(x, (top + y) / 2, z, 0.028, top - y, 0.028, brass)
        box(x, y + 0.13, z, 0.28, 0.065, 0.28, brass)
        box(x, y, z, 0.32, 0.21, 0.32, glow, 0, 0, 'lamp', true, Math.PI / 4)
        box(x, y - 0.125, z, 0.18, 0.042, 0.18, brass)
      }
      box.light(x, y - 0.24, z, '#ffcb86', p.lighting * 0.16, 6.8)
    }
  }
}
