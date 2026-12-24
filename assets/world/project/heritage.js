import { bounds, area } from './plan.js'
import { gable } from './gable.js'

// The street is local +Z. Accept split edges, a rectangle or a rear-left recess.
export function roofParts(p) {
  const { l, r, b, t, d } = bounds(p.outline)
  const eq = (x, y) => Math.abs(x - y) < 1e-5
  const mid = p.outline.filter(([x, z]) => !eq(x, l) && !eq(x, r) && !eq(z, t) && !eq(z, b))
  const split = mid.length === 0 ? l : Math.max(...mid.map((q) => q[0]))
  const left = p.outline.filter(([x]) => eq(x, l)).map((q) => q[1])
  const back = Math.min(...left),
    front = Math.max(...left)
  if (
    !left.length ||
    front <= back ||
    r - split < 2 ||
    !eq(Math.abs(area(p.outline)), (r - split) * d + (split - l) * (front - back))
  )
    return null
  const onBoundary = ([x, z]) =>
    eq(x, r) ||
    (eq(x, l) && z >= back && z <= front) ||
    (x >= split && (eq(z, t) || eq(z, b))) ||
    (x <= split && (eq(z, back) || eq(z, front))) ||
    (eq(x, split) && (z <= back || z >= front))
  if (
    !p.outline.every(([x, z], i) => {
      const [X, Z] = p.outline[(i + 1) % p.outline.length]
      return (eq(x, X) || eq(z, Z)) && onBoundary([x, z]) && onBoundary([(x + X) / 2, (z + Z) / 2])
    })
  )
    return null
  return { l: split, r, t, b, wing: split > l ? { l, r: split, b: front, t: back } : null }
}
export function cover(box, m, parts, y, drop) {
  const { rise, spire, archWidth, trim, roof } = m.plan.decor
  gable(box, { ...parts, y, rise, spire, archWidth, trim, roof, paint: m.paint })
  const w = parts.wing
  if (!w) return
  const x = (w.l + w.r) / 2,
    z = (w.t + w.b) / 2,
    W = w.r - w.l,
    D = w.b - w.t
  const h = y + 0.02 - drop
  box(x - 0.1, h, z, W + 0.56, 0.18, D + 0.8, trim)
  box(x - 0.1, h + 0.11, z, W + 0.62, 0.07, D + 0.86, roof)
  const k = Math.min(0.31, W / 6)
  for (const s of [-1, 1]) {
    box(
      x + s * (W / 4 + 0.09),
      h + 0.16 + k / 2,
      z,
      Math.hypot(W / 2 + 0.24, k),
      0.095,
      D + 0.84,
      roof,
      0,
      -s * Math.atan2(k, W / 2 + 0.24),
    )
  }
  for (const Z of [w.b + 0.37, w.t - 0.37]) {
    const a = [w.l - 0.28, h + 0.14, Z],
      b = [w.r + 0.28, h + 0.14, Z],
      c = [x, h + 0.14 + k, Z]
    box.faces(Z > z ? [a, b, c] : [b, a, c], roof)
  }
  if (W < 2) return
  const top = h + k + 0.94,
    Z = w.b - 0.35
  box(x, top + 0.018, Z, 0.73, 0.19, 1.22, trim)
  box(x, top - 0.58, Z, 1.15, 1.16, 1.18, trim)
  for (let i = 0; i < 9; i++) box(x, top - 0.1 - i * 0.069, Z + 0.61, 0.89, 0.036, 0.085, m.paint, 0.25)
  for (const s of [-1, 1]) box(x + s * 0.36, top + 0.035, Z, 0.79, 0.095, 1.5, roof, 0, -s * 0.29)
}
// A local frame follows the outside normal, including reversed outlines.
export function facade(box, m, { a, b, i, y, t, length, level, H, openings, active }) {
  const p = m.plan,
    { trim, roof, number, teeth } = p.decor
  const dx = (b[0] - a[0]) / length,
    dz = (b[1] - a[1]) / length,
    side = Math.sign(area(p.outline))
  const yaw = -Math.atan2(dz, dx),
    front = -dx * side > 0.999
  const edge = 'wall-' + i,
    ink = active ? '#279c8c' : trim
  const board = active ? '#279c8c' : m.paint,
    dark = '#35241e',
    edgeLight = '#94634b'
  let part = edge
  function put(x, h, n, w, v, d, c, rz = 0, rx = 0) {
    if (w <= 0 || v <= 0 || d <= 0) return
    const off = (t / 2 + n) * side
    box(a[0] + x * dx + off * dz, y + h, a[1] + x * dz - off * dx, w, v, d, c, rx, rz, part, false, yaw)
  }
  const span = (h, n, v, d, c) => put(length / 2, h, n, length + t + 0.03, v, d, c)
  // Brick plinth, belt courses and projecting weatherboards.
  if (!level) {
    const base = m.baseDepth || 0.47
    span(-base / 2, 0.006, base, 0.06, '#774432')
    for (let row = 0; row < Math.min(5, Math.floor(base / 0.092)); row++) {
      for (let x = 0.15 + (row % 2) * 0.15; x < length; x += 0.31)
        put(
          x,
          -0.063 - row * 0.092,
          0.045,
          Math.min(0.3, 2 * (length - x)),
          0.081,
          0.04,
          row % 2 ? '#96563c' : '#874832',
        )
    }
    span(0.01, 0.055, 0.09, 0.19, ink)
  }
  const windows = openings.filter((o) => o.kind === 'window')
  const sill = windows.length ? Math.min(...windows.map((o) => o.sill)) : 0.76
  const top = H + 0.2
  const frieze = Math.max(top - 0.75, ...openings.map((o) => o.sill + o.h + 0.13))
  function boards(lo, hi, skipDoors) {
    if (hi - lo < 0.08) return
    const n = Math.ceil(length / 0.152)
    for (let j = 0; j < n; j++) {
      const x = ((j + 0.5) * length) / n
      if (skipDoors && openings.some((o) => o.kind === 'door' && Math.abs(o.at - x) < o.w / 2 + 0.09))
        continue
      put(x, (lo + hi) / 2, 0.022, length / n - 0.008, hi - lo, 0.05, board)
      if (j % 2 === 0) put(x - length / n / 2, (lo + hi) / 2, 0.041, 0.013, hi - lo, 0.019, ink)
    }
  }
  boards(0.04, sill - 0.06, true)
  boards(frieze, top, false)
  span(top - 0.035, 0.055, 0.13, 0.16, ink)
  span(frieze, 0.048, 0.095, 0.115, ink)
  if (front && level < m.levels - 1) {
    span(top - 0.03, 0.135, 0.07, 0.29, roof)
    span(top - 0.11, 0.095, 0.092, 0.17, ink)
    if (teeth > 0)
      for (let x = 0.025; x < length; x += teeth) {
        put(x, top - 0.2, 0.096, teeth * 0.58, 0.114, 0.135, ink)
        put(x, top - 0.263, 0.095, teeth * 0.32, 0.035, 0.115, ink)
      }
  }
  for (const x of [0, length]) put(x, top / 2, 0.065, 0.185, top, 0.16, ink)
  for (const o of openings) {
    const { at: x, w, h, sill: s } = o,
      u = s + h
    part = 'opening-' + o.index
    const selected = m.preview && m.selected?.type === 'opening' && m.selected.i === o.index
    const c = selected ? '#f68c35' : ink
    for (const sign of [-1, 1]) {
      const X = x + sign * (w / 2 + 0.096)
      put(X, top / 2, 0.051, 0.108, top, 0.132, ink)
      put(x + sign * (w / 2 + 0.035), s + h / 2, 0.048, 0.095, h + 0.14, 0.12, c)
      put(x + sign * (w / 2 - 0.012), s + h / 2, 0.08, 0.024, h + 0.04, 0.034, edgeLight)
    }
    put(x, u + 0.058, 0.055, w + 0.24, 0.116, 0.14, c)
    put(x, u + 0.135, 0.074, w + 0.29, 0.038, 0.18, ink)
    if (o.kind === 'door') {
      if (m.preview && !m.cut) {
        put(x, h / 2, -0.085, w - 0.08, h - 0.04, 0.065, '#281e1b')
        for (const side of [-1, 1]) {
          put(x + side * (w / 2 + 0.31), -0.18, 0.35, 0.42, 0.48, 0.75, '#915239')
          put(x + side * (w / 2 + 0.31), 0.075, 0.35, 0.5, 0.065, 0.82, ink)
        }
        put(x, -0.145, 0.355, w + 0.15, 0.23, 0.78, '#81634e')
        put(x, -0.32, 0.56, w + 0.2, 0.145, 1.1, '#755845')
        put(x + w * 0.33, h * 0.46, 0.018, 0.12, 0.038, 0.11, '#cc9857')
      }
      put(x, u + 0.37, 0.64, w + 1.18, 0.095, 1.54, roof, 0, -side * 0.17)
      put(x, u + 0.245, 1.39, w + 1.25, 0.115, 0.12, ink)
      for (const sign of [-1, 1]) {
        put(x + sign * (w / 2 + 0.43), u + 0.11, 0.47, 0.09, 0.09, 1.1, ink, 0, -side * 0.55)
      }
      continue
    }
    put(x, s - 0.04, 0.087, w + 0.36, 0.105, 0.23, c)
    put(x, s + 0.01, 0.09, w + 0.42, 0.035, 0.255, edgeLight)
    put(x, u - h * p.decor.transom, -0.073, w, 0.068, 0.093, c)
    // Mirror the mitres on the two halves, keeping every board inside the panel.
    if (front && s > 0.38) {
      const W = w / 2 + 0.035,
        V = s - 0.18
      for (const sign of [-1, 1]) {
        for (let j = -Math.ceil(W / 0.115); j <= Math.ceil(V / 0.115); j++) {
          const intercept = j * 0.115,
            lo = Math.max(0, -intercept),
            hi = Math.min(W, V - intercept)
          if (hi - lo < 0.03) continue
          const mid = (lo + hi) / 2
          put(
            x + sign * (W - mid),
            0.08 + mid + intercept,
            0.059,
            (hi - lo) * Math.SQRT2,
            0.074,
            0.034,
            j % 2 ? board : edgeLight,
            (-sign * Math.PI) / 4,
          )
        }
      }
    }
  }
  part = edge
  if (front && length > 3.5 && windows.length >= 2) {
    for (const x of [0.09, length - 0.09]) {
      const outside = x < 1 ? -1 : 1
      put(x, top / 2, 0.22, 0.102, top + 0.06, 0.106, roof)
      for (const h of [0.3, top - 0.32]) put(x, h, 0.22, 0.132, 0.065, 0.135, ink)
      if (level === m.levels - 1) {
        for (let j = 0; j < 10; j++) {
          const point = (k) => [
            x + outside * 0.49 * (1 - Math.cos((k * Math.PI) / 20)),
            top - 0.65 + 0.65 * Math.sin((k * Math.PI) / 20),
          ]
          const [X, Y] = point(j),
            [U, V] = point(j + 1)
          put(
            (X + U) / 2,
            (Y + V) / 2,
            0.22,
            Math.hypot(U - X, V - Y) + 0.024,
            0.103,
            0.112,
            roof,
            Math.atan2(V - Y, U - X),
          )
        }
        put(x + outside * 0.49, top + 0.015, 0.22, 0.195, 0.16, 0.19, roof)
      }
      if (!level) put(x, -0.095, 0.32, 0.12, 0.114, 0.38, roof, 0, -side * 0.6)
    }
    if (!level && number) {
      const X = dx < 0 ? 0.65 : length - 0.65,
        Y = top - 0.49
      put(X, Y, 0.102, 0.54, 0.48, 0.079, dark)
      for (const s of [-1, 1]) put(X, Y + s * 0.243, 0.106, 0.38, 0.065, 0.078, dark)
      put(X, 2.1, 0.105, 0.47, 0.33, 0.06, '#cfbda3')
      for (let j = 0; j < 4; j++) put(X, 2.18 - j * 0.051, 0.142, j === 3 ? 0.18 : 0.34, 0.014, 0.014, ink)
      const digits = String(number)
      const segs = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgecd', 'abc', 'abcdefg', 'abcdfg']
      for (let j = 0; j < digits.length; j++) {
        const cx = X + (j - (digits.length - 1) / 2) * 0.154 * dx
        for (const k of segs[+digits[j]]) {
          const z = 'abcdefg'.indexOf(k),
            horizontal = z % 3 === 0
          put(
            cx + dx * [0, 1, 1, 0, -1, -1, 0][z] * 0.048,
            Y + [2, 1, -1, -2, -1, 1, 0][z] * 0.05,
            0.15,
            horizontal ? 0.11 : 0.022,
            horizontal ? 0.022 : 0.102,
            0.02,
            '#ffeac1',
          )
        }
      }
    }
  }
}
