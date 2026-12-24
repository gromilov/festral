import { area } from './plan.js'
import { porch } from './porch.js'

// An entrance can carry a paired window group on the next storey.
// Keep the original opening as the picking / editing target for both sashes.
export function bays(openings, level, H) {
  return openings.flatMap((source) => {
    if (!level) return [{ ...source, source }]
    if (source.kind === 'window') return [{ ...source, source, sill: 0.46, h: Math.min(1.69, H - 0.66) }]
    const pair = source.w >= 1.55,
      gap = 0.15
    const w = pair ? (source.w - gap) / 2 : source.w
    return (pair ? [-1, 1] : [0]).map((sign) => ({
      source,
      at: source.at + (sign * (w + gap)) / 2,
      kind: 'window',
      w,
      h: Math.min(1.69, H - 0.66),
      sill: 0.46,
    }))
  })
}
export function merchantWall(box, m, { a, b, t, length, level, y, i, openings, active }) {
  const { trim, accent, roof, brick } = m.plan.decor
  const dx = (b[0] - a[0]) / length,
    dz = (b[1] - a[1]) / length
  const side = Math.sign(area(m.plan.outline)),
    theta = -Math.atan2(dz, dx)
  const front = -dx * side > 0.999
  const top = m.h,
    edge = 'wall-' + i
  const shade = '#49281f',
    clay = '#a64c32',
    dark = '#5e3020',
    light = '#ce8656'
  let part = edge
  function put(x, h, n, w, v, d, c, angle = 0) {
    if (w <= 0 || v <= 0 || d <= 0) return
    const off = (t / 2 + n) * side
    box(
      a[0] + x * dx + off * dz,
      y + h,
      a[1] + x * dz - off * dx,
      w,
      v,
      d,
      active ? '#279c8c' : c,
      0,
      angle,
      part,
      false,
      theta,
    )
  }
  function strip(h, n, v, d, c) {
    put(length / 2, h, n, length + t + 0.015, v, d, c)
  }
  function beam(x, h, X, H, width, n, c, depth = 0.04) {
    put(
      (x + X) / 2,
      (h + H) / 2,
      n,
      Math.hypot(X - x, H - h) + 0.006,
      width,
      depth,
      c,
      Math.atan2(H - h, X - x),
    )
  }
  function spiral(x, h, k, s, c, n) {
    let last
    for (let j = 0; j <= 15; j++) {
      const angle = -Math.PI * 0.52 + j * 0.395,
        r = k * (1 - j / 19)
      const q = [x + s * r * Math.cos(angle), h + r * Math.sin(angle)]
      if (last) beam(...last, ...q, 0.019, n, c, 0.023)
      last = q
    }
  }
  if (!level) {
    const base = m.baseDepth || 0.27
    strip(-base / 2, 0.006, base, 0.065, '#673c32')
    // Projecting courses follow the reveals. Keep the more costly bond on the street.
    const pitch = 0.091
    for (let row = 0; row * pitch < top - 0.25; row++) {
      const lo = row * pitch,
        hi = lo + pitch
      let x = -t / 2
      const course = (end) => {
        if (!front || length > 28) {
          put((x + end) / 2, lo + 0.044, 0.013, end - x, 0.084, 0.032, lo < 0.45 ? '#883e2c' : brick)
          return
        }
        const step = 0.265
        for (let j = Math.floor(x / step) - 1; j * step < end; j++) {
          const start = (j + (row % 2) * 0.5) * step,
            l = Math.max(start, x),
            r = Math.min(start + step, end)
          if (r - l < 0.012) continue
          const seed = (row * 31 + j * 19 + 99) % 13
          put(
            (l + r) / 2,
            lo + 0.044,
            0.019,
            r - l - 0.006,
            0.084,
            0.043,
            lo < 0.45 ? (seed % 2 ? dark : '#78412f') : seed === 1 ? clay : seed === 4 ? '#b96845' : brick,
          )
        }
      }
      for (const o of openings) {
        if (hi <= o.sill || lo >= o.sill + o.h) continue
        course(o.at - o.w / 2)
        x = o.at + o.w / 2
      }
      course(length + t / 2)
    }
    for (const [delta, n, v, d, c] of [
      [0.28, 0.042, 0.085, 0.12, clay],
      [0.18, 0.09, 0.13, 0.21, brick],
      [0.075, 0.14, 0.083, 0.32, light],
      [0.015, 0.15, 0.045, 0.36, roof],
    ])
      strip(top - delta, n, v, d, c)
    if (!front) return
    for (const o of openings) {
      part = 'opening-' + o.index
      const { at: x, w, h, sill } = o,
        u = sill + h
      if (o.kind === 'door') {
        porch(box, {
          x: a[0] + dx * x,
          y,
          z: a[1] + t / 2 + 0.04,
          w,
          h,
          closed: !!m.preview && !m.cut,
          trim,
          roof,
          accent,
        })
        for (const s of [-1, 1])
          for (let n = 0; n < 10; n++)
            put(x + s * (w / 2 + 0.31), 0.155 + n * 0.267, 0.072, 0.46, 0.239, 0.108, n % 2 ? brick : clay)
        continue
      }
      put(x, sill - 0.067, 0.062, w + 0.21, 0.093, 0.24, accent)
      put(x, sill - 0.176, 0.052, w + 0.13, 0.118, 0.145, clay)
      put(x, 0.185, 0.054, w * 0.76, 0.24, 0.099, dark)
      put(x, 0.195, 0.112, w * 0.68, 0.17, 0.052, brick)
      const span = w + 0.35
      for (let j = -5; j <= 5; j++) {
        const q = j / 5,
          ang = -q * 0.19
        put(
          x + q * span * 0.455,
          u + 0.102 + 0.074 * (1 - q * q),
          0.058,
          span / 11 - 0.007,
          0.18,
          0.112,
          j % 2 ? clay : brick,
          ang,
        )
        put(
          x + q * span * 0.455,
          u + 0.219 + 0.074 * (1 - q * q),
          0.121,
          span / 11 - 0.006,
          0.062,
          0.105,
          dark,
          ang,
        )
      }
      put(x, u + 0.425, 0.09, 0.19, 0.239, 0.164, brick)
      for (const s of [-1, 1]) {
        for (let j = 0; j < 3; j++)
          put(x + s * (w / 2 + 0.145), u + 0.135 - 0.127 * j, 0.127, 0.106, 0.12, 0.143, brick)
        put(x + s * (w / 2 + 0.145), u - 0.239, 0.103, 0.071, 0.104, 0.095, clay)
      }
      for (let j = -2; j <= 2; j++) put(x + (j * w) / 6, sill + h / 2, -0.067, 0.012, h - 0.1, 0.017, shade)
      for (const f of [0.18, 0.47, 0.86]) put(x, sill + h * f, -0.067, w - 0.095, 0.012, 0.017, shade)
    }
    return
  }
  strip(0.052, 0.109, 0.115, 0.35, trim)
  strip(0.122, 0.078, 0.035, 0.25, accent)
  strip(top - 0.17, 0.073, 0.29, 0.26, trim)
  strip(top - 0.036, 0.158, 0.08, 0.42, shade)
  strip(top - 0.335, 0.093, 0.052, 0.247, dark)
  if (!front) return
  // Lace frieze, pilasters between window groups and paired lozenges.
  for (let x = 0.045; x < length; x += 0.128) {
    put(x, top - 0.257, 0.21, 0.067, 0.067, 0.045, shade, Math.PI / 4)
    put(x, top - 0.392, 0.142, 0.077, 0.077, 0.08, trim, Math.PI / 4)
  }
  const posts = [0.11, length - 0.11]
  for (let j = 1; j < openings.length; j++) {
    const l = openings[j - 1],
      r = openings[j]
    if (r.at - l.at - (l.w + r.w) / 2 > 0.8) posts.push((r.at + l.at) / 2)
  }
  for (const x of posts) {
    put(x, top / 2, 0.072, 0.34, top - 0.22, 0.165, shade)
    put(x, 0.44, 0.17, 0.243, 0.46, 0.06, trim)
    put(x, 0.44, 0.21, 0.173, 0.35, 0.035, accent)
    for (const s of [-1, 1]) {
      put(x + 0.147 * s, top / 2, 0.17, 0.028, top - 0.28, 0.044, trim)
      for (let h = 0.78; h < top - 0.51; h += 0.119)
        put(x + s * 0.06, h, 0.182, 0.087, 0.087, 0.062, accent, Math.PI / 4)
    }
  }
  for (const o of openings) {
    const { at: x, w, h, sill } = o,
      u = sill + h
    part = 'opening-' + o.index
    for (const s of [-1, 1]) {
      const X = x + s * (w / 2 + 0.05)
      put(X, sill + h / 2, 0.048, 0.095, h + 0.23, 0.128, trim)
      put(X + s * 0.037, sill + h / 2, 0.122, 0.022, h + 0.2, 0.028, shade)
      put(X, sill - 0.153, 0.112, 0.09, 0.09, 0.065, accent, Math.PI / 4)
      put(X, sill - 0.228, 0.125, 0.044, 0.056, 0.05, accent)
      beam(x, u + 0.325, X + s * 0.068, u + 0.14, 0.077, 0.132, trim, 0.145)
      beam(x, u + 0.26, X, u + 0.107, 0.022, 0.206, shade)
      spiral(x + s * 0.145, u + 0.128, 0.078, s, accent, 0.189)
      beam(x, u + 0.126, x + s * 0.108, u + 0.188, 0.027, 0.19, accent)
      put(x + s * 0.31, u + 0.082, 0.19, 0.042, 0.042, 0.032, accent, Math.PI / 4)
    }
    put(x, u + 0.088, 0.062, w + 0.21, 0.185, 0.162, trim)
    put(x, u + 0.189, 0.195, 0.066, 0.066, 0.053, accent, Math.PI / 4)
    put(x, sill - 0.065, 0.062, w + 0.21, 0.145, 0.17, trim)
    for (let j = -1; j <= 1; j++) put(x + (j * w) / 3, sill - 0.062, 0.159, w * 0.27, 0.074, 0.039, shade)
    put(x, sill - 0.006, 0.164, w + 0.25, 0.033, 0.062, trim)
  }
}
