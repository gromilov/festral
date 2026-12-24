import { area } from './plan.js'
// Local coordinates follow each wall. Positive relief always faces outdoors.
export function classicWall(box, m, { a, b, t, length, level, y, i, openings, active }) {
  const { trim, accent, base, number } = m.plan.decor
  const dx = (b[0] - a[0]) / length,
    dz = (b[1] - a[1]) / length,
    s = Math.sign(area(m.plan.outline))
  const front = -dx * s > 0.999,
    top = m.h,
    edge = 'wall-' + i,
    shadow = '#624538',
    iron = '#463934',
    light = '#e7d6b7'
  let part = edge
  function put(x, h, n, w, v, d, c, ang = 0) {
    if (w <= 0 || v <= 0 || d <= 0) return
    const k = (n + t / 2) * s
    box(
      a[0] + x * dx + dz * k,
      y + h,
      a[1] + x * dz - dx * k,
      w,
      v,
      d,
      active ? '#279c8c' : c,
      0,
      ang,
      part,
      false,
      -Math.atan2(dz, dx),
    )
  }
  function line(x, h, X, H, n, w, c, d = 0.043) {
    put((x + X) / 2, (h + H) / 2, n, Math.hypot(X - x, H - h) + 0.008, w, d, c, Math.atan2(H - h, X - x))
  }
  function band(h, n, v, d, c) {
    let start = -t / 2
    if (h < 0.6)
      for (const o of openings) {
        if (o.kind !== 'door') continue
        const end = o.at - o.w / 2
        put((start + end) / 2, h, n, end - start, v, d, c)
        start = o.at + o.w / 2
      }
    put((start + length + t / 2) / 2, h, n, length + t / 2 - start, v, d, c)
  }
  band(top - 0.102, 0.012, 0.208, 0.072, m.paint)
  if (!level) {
    const depth = m.baseDepth || 0.39
    band((0.49 - depth) / 2, 0.05, 0.49 + depth, 0.135, base)
    band(0.48, 0.092, 0.057, 0.21, shadow)
    band(0.526, 0.101, 0.038, 0.239, light)
  }
  if (level === m.levels - 1) {
    for (let j = 0; j < 4; j++)
      band(top - 0.28 + j * 0.086, 0.05 + j * 0.038, 0.084, 0.145 + j * 0.065, j === 1 ? m.paint : trim)
  }
  if (!front) return
  const posts = [0.07, length - 0.07]
  for (let j = 1; j < openings.length; j++) {
    const l = openings[j - 1],
      r = openings[j]
    if (r.at - l.at - (l.w + r.w) / 2 > 1.28) posts.push((r.at + l.at + (l.w - r.w) / 2) / 2)
  }
  for (const x of posts) {
    const start = level ? 0 : 0.52
    put(x, (top + start) / 2, 0.095, 0.275, top - start, 0.212, m.paint)
    for (let j = level ? 0.175 : 0.525; j < top; j += 0.175) put(x, j, 0.202, 0.275, 0.008, 0.01, shadow)
    for (const k of [-1, 1]) put(x + k * 0.129, (top + start) / 2, 0.205, 0.021, top - start, 0.03, trim)
  }
  for (const o of openings) {
    const { at: x, w, h, sill } = o,
      u = sill + h
    part = 'opening-' + o.index
    if (o.kind === 'door') {
      const W = w + 0.66,
        H = h + 0.19
      if (m.preview && !m.cut) {
        put(x, h / 2, 0.015, w, h, 0.12, '#423633')
        for (const k of [-1, 1]) {
          put(x + k * w * 0.25, h * 0.5, 0.087, w * 0.5 - 0.045, h - 0.085, 0.046, '#54473f')
          put(x + k * 0.09, 1, 0.15, 0.038, 0.32, 0.087, iron)
        }
      }
      put(x, H, 0.72, W, 0.063, 1.66, '#75675c')
      for (const k of [-1, 1]) {
        put(x + k * (W / 2 - 0.05), H / 2, 1.48, 0.044, H, 0.048, shadow)
        put(x + k * (W / 2 - 0.05), H - 0.048, 0.72, 0.061, 0.084, 1.66, shadow)
        put(x + k * (w / 2 + 0.059), h / 2, 0.08, 0.113, h, 0.136, trim)
      }
      put(x, H - 0.05, 1.52, W, 0.069, 0.056, shadow)
      if (h + 0.55 < top) {
        put(x, h + 0.299, 0.063, w, 0.39, 0.09, iron)
        for (const k of [-1, 1]) put(x + k * (w / 2 + 0.059), h + 0.3, 0.08, 0.113, 0.43, 0.136, trim)
        put(x, h + 0.51, 0.083, w + 0.24, 0.072, 0.124, trim)
      }
      put(x, h + 0.064, 0.083, w + 0.24, 0.129, 0.124, trim)
      if (m.preview && !m.cut)
        for (let j = 0; j < 3; j++)
          put(x, -0.067 - j * 0.13, 0.47 + 0.19 * j, W, 0.134, 0.98 + 0.38 * j, '#99897b')
      continue
    }
    const ext = level ? 0.2 : 0.41
    for (const k of [-1, 1]) {
      const X = x + k * (w / 2 + 0.087)
      put(X, (u + sill - ext) / 2, 0.066, 0.171, h + ext + 0.08, 0.159, trim)
      put(X + k * 0.072, (u + sill - ext) / 2, 0.158, 0.024, h + ext + 0.085, 0.046, shadow)
      put(X - k * 0.058, (u + sill - ext) / 2, 0.157, 0.021, h + ext + 0.08, 0.033, light)
      put(X, sill - ext, 0.079, 0.185, 0.054, 0.177, shadow)
    }
    put(x, sill - 0.115, 0.079, w, 0.207, 0.132, trim)
    put(x, sill - 0.218, 0.092, w, 0.038, 0.146, shadow)
    put(x, sill - 0.015, 0.13, w + 0.043, 0.074, 0.223, level ? trim : accent)
    put(x, u + 0.109, 0.058, w + 0.347, 0.235, 0.161, trim)
    const width = w / 2 + 0.249
    for (const k of [-1, 1]) {
      if (level) {
        for (let j = 0; j < 3; j++) {
          let q = u + 0.132 + j * 0.061
          line(x, q + 0.175, x + k * width * 0.55, q, 0.151, 0.057, j === 1 ? shadow : trim, 0.115)
          line(x + k * width * 0.55, q, x + k * width, q, 0.151, 0.057, j === 1 ? shadow : trim, 0.115)
        }
        put(x + k * 0.113, u + 0.165, 0.164, 0.175, 0.038, 0.06, shadow, k * -0.36)
      } else {
        put(x + k * w * 0.402, u + 0.135, 0.167, 0.072, 0.072, 0.067, shadow, Math.PI / 4)
        line(x, u + 0.094, x + k * w * 0.29, u + 0.137, 0.173, 0.035, shadow)
        for (let j = 0; j < 6; j++) {
          const f = j / 6,
            g = (j + 1) / 6
          line(
            x + (k * f * w) / 2,
            u - 0.079 * f * f,
            x + (k * g * w) / 2,
            u - 0.079 * g * g,
            0.104,
            0.082,
            accent,
            0.127,
          )
        }
      }
    }
    if (!level) {
      put(x, u + 0.25, 0.098, width * 2, 0.082, 0.244, shadow)
      put(x, u + 0.303, 0.107, width * 2 + 0.058, 0.045, 0.268, trim)
    }
  }
  if (!level && number && openings.length >= 3) {
    part = edge
    const wins = openings.filter((o) => o.kind === 'window').sort((a, b) => s * (b.at - a.at))
    if (wins.length < 3) return
    const x = (wins[1].at + wins[2].at) / 2,
      h = 2.32
    for (const [w, v, n, c] of [
      [0.42, 0.51, 0.095, light],
      [0.39, 0.49, 0.123, '#233038'],
    ]) {
      put(x, h, n, w, v, 0.05, c)
      put(x, h + v * 0.345, n, w * 0.69, w * 0.69, 0.046, c, Math.PI / 4)
    }
    const digits = String(number)
    for (let j = 0; j < digits.length; j++) {
      const X = x + s * ((digits.length - 1) / 2 - j) * 0.116
      for (const seg of [
        'abcdef',
        'bc',
        'abdeg',
        'abcdg',
        'bcfg',
        'acdfg',
        'acdefg',
        'abc',
        'abcdefg',
        'abcdfg',
      ][digits[j]]) {
        const q = 'abcdefg'.indexOf(seg),
          hor = [0, 3, 6].includes(q)
        put(
          X + (hor ? 0 : s * (q < 3 ? -0.04 : 0.04)),
          h + 0.052 + [0.082, 0.041, -0.041, -0.082, -0.041, 0.041, 0][q],
          0.159,
          hor ? 0.092 : 0.016,
          hor ? 0.016 : 0.088,
          0.016,
          light,
        )
      }
    }
    put(x, h - 0.63, 0.087, 0.45, 0.285, 0.063, '#ada28e')
    for (let j = 0; j < 4; j++) put(x, h - 0.555 - j * 0.044, 0.126, 0.31 - j * 0.02, 0.009, 0.017, iron)
  }
}
