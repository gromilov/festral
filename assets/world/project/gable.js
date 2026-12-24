export function gable(box, { l, r, t, b, y, rise, spire = 0, archWidth, trim, paint, roof }) {
  const c = (l + r) / 2,
    half = (r - l) / 2,
    over = 0.42
  const x0 = l - over,
    x1 = r + over,
    z0 = t - over,
    z1 = b + over,
    eave = y + 0.08
  const peak = eave + rise
  const red = '#74352b'
  const groups = new Map()
  function quad(a, d, e, f, col) {
    if (!groups.has(col)) groups.set(col, [])
    groups.get(col).push(a, d, e, a, e, f)
  }
  function beam(x, h, X, H, z, w, d, col) {
    const dx = X - x,
      dy = H - h,
      len = Math.hypot(dx, dy)
    if (len > 1e-5) box((x + X) / 2, (h + H) / 2, z, len + w * 0.08, w, d, col, 0, Math.atan2(dy, dx))
  }
  function height(x) {
    const u = Math.min(1, Math.abs(x - c) / (half + over))
    const v = (Math.sqrt(u * u + 0.035) - Math.sqrt(0.035)) / (Math.sqrt(1.035) - Math.sqrt(0.035))
    return eave + rise * (1 - v * (1 - 0.35 * (1 - u)))
  }
  const n = 48
  for (let i = 0; i < n; i++) {
    const x = x0 + ((x1 - x0) * i) / n,
      X = x0 + ((x1 - x0) * (i + 1)) / n
    const h = height(x),
      H = height(X)
    // Roof and its soffit have opposite winding.
    quad([x, h, z0], [x, h, z1], [X, H, z1], [X, H, z0], roof)
    quad([x, h - 0.11, z0], [X, H - 0.11, z0], [X, H - 0.11, z1], [x, h - 0.11, z1], trim)
    for (const z of [t, b]) {
      const p = [
        [x, y, z],
        [X, y, z],
        [X, H - 0.11, z],
        [x, h - 0.11, z],
      ]
      if (z === t) p.reverse()
      quad(...p, paint)
    }
    for (const z of [z0, z1]) {
      const p = [
        [x, h - 0.11, z],
        [X, H - 0.11, z],
        [X, H, z],
        [x, h, z],
      ]
      if (z === z0) p.reverse()
      quad(...p, roof)
      beam(x, h - 0.16, X, H - 0.16, z, 0.13, 0.14, trim)
    }
  }
  for (const x of [x0, x1]) box(x, eave - 0.11, (z0 + z1) / 2, 0.14, 0.22, z1 - z0, trim)
  box(c, peak + 0.015, (z0 + z1) / 2, 0.13, 0.11, z1 - z0 + 0.04, roof)
  function reach(h) {
    let a = 0,
      d = half + over
    for (let i = 0; i < 24; i++) {
      const m = (a + d) / 2
      if (height(c + m) - 0.13 > h) a = m
      else d = m
    }
    return Math.min(half, a)
  }
  // Horizontal boards, trimmed to the roof profile.
  for (const [z, s] of [
    [t, -1],
    [b, 1],
  ]) {
    for (let h = y + 0.025; h < peak - 0.16; h += 0.16) {
      const a = reach(h + 0.15)
      if (a > 0.015) box(c, h + 0.075, z + s * 0.025, 2 * a, 0.15, 0.055, paint)
      if (a > 0.015) box(c, h, z + s * 0.048, 2 * a, 0.012, 0.023, trim)
    }
    box(c, y + 0.065, z + s * 0.065, 2 * half + 0.07, 0.14, 0.13, trim)
    for (const u of [-0.36, -0.18, 0, 0.18, 0.36]) {
      const x = c + u * half,
        h = height(x) - 0.19 - y
      if (h > 0) box(x, y + h / 2, z + s * 0.09, 0.13, h, 0.15, trim)
    }
  }
  const front = b + 0.19
  // Arch sits beneath the roof and follows its curvature at the shoulders.
  const A = half * archWidth,
    base = y + 0.075
  function arch(a) {
    const x = c + A * Math.cos(a)
    const h = Math.min(base + rise * 0.855 * Math.sin(a), height(x) - 0.36)
    return [x, Math.max(base, h)]
  }
  for (let i = 0; i < 40; i++) {
    const a = arch((Math.PI * i) / 40),
      d = arch((Math.PI * (i + 1)) / 40)
    beam(...a, ...d, front, 0.14, 0.17, trim)
    beam(a[0], a[1] - 0.085, d[0], d[1] - 0.085, front + 0.035, 0.035, 0.09, red)
  }
  // Center louver with individual slats.
  const ly = y + 0.095,
    lh = rise * 0.61,
    lw = half * 0.33
  box(c, ly + lh / 2, b + 0.15, lw, lh, 0.07, trim)
  for (let i = 0; i < Math.floor(lh / 0.105); i++)
    box(c, ly + 0.055 + i * 0.105, b + 0.205, lw - 0.06, 0.065, 0.09, paint, 0.18)
  for (const x of [c - lw / 2, c + lw / 2]) box(x, ly + lh / 2, b + 0.23, 0.065, lh + 0.07, 0.08, trim)
  // Small mirrored scrolls are bounded by the roof at every point.
  for (const s of [-1, 1]) {
    const cx = c + s * half * 0.815,
      cy = y + rise * 0.128
    let prev = null
    for (let i = 0; i <= 28; i++) {
      const a = -Math.PI / 2 + (i / 28) * Math.PI * 2.15,
        rad = Math.min(0.295, half * 0.078) * (1 - i / 34)
      const p = [cx + s * rad * Math.cos(a), cy + rad * Math.sin(a)]
      if (p[1] > y + 0.08 && p[1] < height(p[0]) - 0.22) {
        if (prev) beam(...prev, ...p, front, 0.085, 0.12, red)
        prev = p
      } else prev = null
    }
    const x = c + s * half * archWidth
    beam(x, y + 0.06, c + s * half * 0.94, y + 0.06, front, 0.12, 0.27, trim)
    beam(x, y + 0.065, c + s * half * 0.77, y + rise * 0.205, front, 0.09, 0.13, trim)
    for (const X of [x, c + s * half * 0.9]) {
      box(X, y - 0.035, b + 0.245, 0.185, 0.16, 0.51, trim)
      box(X, y - 0.15, b + 0.27, 0.12, 0.105, 0.25, red)
    }
    box(x, y - 0.22, b + 0.11, 0.15, 0.55, 0.19, trim)
    box(x, y + 0.015, b + 0.23, 0.19, 0.14, 0.5, trim)
    for (let i = 0; i < 5; i++)
      box(
        x,
        y - 0.48 + (i + 0.5) * 0.096,
        b + 0.08 + 0.32 * Math.pow((i + 1) / 5, 2),
        0.12,
        0.105,
        0.13,
        trim,
      )
  }
  if (spire > 0) {
    const z = z1 - 0.03
    box(c, peak + 0.07, z, 0.29, 0.14, 0.29, trim)
    box(c, peak + 0.19, z, 0.19, 0.13, 0.19, roof)
    const low = peak + Math.min(0.24, spire * 0.45),
      high = peak + spire,
      s = 0.075
    const corners = [
      [-s, -s],
      [s, -s],
      [s, s],
      [-s, s],
    ]
    for (let i = 0; i < 4; i++) {
      const [x, v] = corners[i],
        [X, V] = corners[(i + 1) % 4]
      if (!groups.has(trim)) groups.set(trim, [])
      groups.get(trim).push([c + X, low, z + V], [c + x, low, z + v], [c, high, z])
    }
    box(c, low + 0.18 * (high - low), z, 0.15, 0.045, 0.15, roof)
    box(c, high, z, 0.085, 0.105, 0.085, trim)
  }
  for (const [col, points] of groups) box.faces(points, col)
}
