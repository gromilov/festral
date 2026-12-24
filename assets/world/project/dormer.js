export function dormerRoof(box, { l, r, t, b, y, rise, trim, paint, roof, accent }) {
  const c = (l + r) / 2,
    o = 0.55,
    L = l - o,
    R = r + o,
    T = t - o,
    B = b + o
  const e = y + 0.1,
    top = e + rise,
    mid = (t + b) / 2
  // Equal pitch on all four hips.
  const inset = Math.min((B - T) / 2, (R - L) / 2)
  const a = [L, e, T],
    d = [L, e, B],
    f = [R, e, B],
    g = [R, e, T]
  const u = [L + inset, top, mid],
    v = [R - inset, top, mid]
  const faces = []
  function up(A, C, D) {
    const ny = (C[2] - A[2]) * (D[0] - A[0]) - (C[0] - A[0]) * (D[2] - A[2])
    faces.push(...(ny >= 0 ? [A, C, D] : [A, D, C]))
  }
  up(a, g, v)
  up(a, v, u)
  up(d, u, v)
  up(d, v, f)
  up(a, u, d)
  up(g, f, v)
  box.faces(faces, roof)
  // Fascia and enclosed eave underside.
  box(c, e - 0.095, mid, R - L, 0.19, B - T, trim)
  box((u[0] + v[0]) / 2, top + 0.015, mid, Math.max(0.15, v[0] - u[0] + 0.12), 0.1, 0.14, roof)
  const z = b - 0.36,
    depth = Math.min(2.65, (b - t) * 0.48)
  const bottom = e + 0.12,
    shoulder = bottom + 1.01,
    crown = shoulder + 0.67
  const w = Math.min(3.35, (r - l) * 0.28),
    half = w / 2
  const win = Math.min(0.81, w * 0.4),
    low = bottom + 0.015,
    high = shoulder - 0.045
  // Side cheeks and front panels leave an open window aperture.
  for (const s of [-1, 1]) {
    const x = c + s * half
    box(x, (bottom + shoulder) / 2, z - depth / 2, 0.12, shoulder - bottom, depth, paint)
    const inner = c + (s * win) / 2,
      outer = c + s * half
    box(
      (inner + outer) / 2,
      (bottom + shoulder) / 2,
      z,
      Math.abs(outer - inner),
      shoulder - bottom,
      0.16,
      paint,
    )
    // Horizontal timber joints on the cheeks of the front.
    for (let h = bottom + 0.19; h < shoulder - 0.06; h += 0.18)
      box((inner + outer) / 2, h, z + 0.085, Math.abs(outer - inner) - 0.035, 0.018, 0.025, trim)
  }
  box(c, (bottom + low) / 2, z, win, low - bottom, 0.16, paint)
  box(c, (high + shoulder) / 2, z, win, shoulder - high, 0.16, paint)
  box(c, low - 0.04, z + 0.1, win + 0.2, 0.11, 0.25, trim)
  box(c, (low + high) / 2, z + 0.015, win - 0.07, high - low - 0.07, 0.035, '#b4d2d3', 0, 0, null, 'glass')
  for (const x of [c - win / 2, c + win / 2])
    box(x, (low + high) / 2, z + 0.12, 0.075, high - low + 0.1, 0.12, accent)
  const trans = high - (high - low) * 0.29
  box(c, trans, z + 0.13, win, 0.065, 0.12, accent)
  box(c, (low + trans) / 2, z + 0.13, 0.045, trans - low, 0.09, accent)
  function beam(x, h, X, H, Z, w, d, col) {
    const dx = X - x,
      dy = H - h
    box((x + X) / 2, (h + H) / 2, Z, Math.hypot(dx, dy) + w * 0.07, w, d, col, 0, Math.atan2(dy, dx))
  }
  beam(c - win / 2 + 0.05, trans + 0.035, c + win / 2 - 0.05, high - 0.04, z + 0.15, 0.04, 0.075, accent)
  beam(c - win / 2 + 0.05, high - 0.04, c + win / 2 - 0.05, trans + 0.035, z + 0.15, 0.04, 0.075, accent)
  // Stepped pediment and its small central gable.
  const tiers = [
    { w: w + 0.2, h: shoulder },
    { w: w * 0.72, h: shoulder + 0.18 },
    { w: w * 0.46, h: shoulder + 0.34 },
  ]
  let prev = shoulder - 0.04
  for (const tier of tiers) {
    if (tier.h > prev) box(c, (prev + tier.h) / 2, z, tier.w - 0.1, tier.h - prev, 0.17, paint)
    box(c, tier.h, z + 0.025, tier.w, 0.075, 0.27, trim)
    prev = tier.h
  }
  const cap = tiers[2].w / 2,
    base = prev + 0.035
  const tri = [
    [c - cap, base, z + 0.09],
    [c + cap, base, z + 0.09],
    [c, crown, z + 0.09],
  ]
  box.faces(tri, paint)
  beam(c - cap, base, c, crown, z + 0.1, 0.085, 0.2, trim)
  beam(c, crown, c + cap, base, z + 0.1, 0.085, 0.2, trim)
  // Small pitched cap extends back into the main roof.
  const roofFaces = []
  function slope(A, C, D) {
    const ny = (C[2] - A[2]) * (D[0] - A[0]) - (C[0] - A[0]) * (D[2] - A[2])
    roofFaces.push(...(ny >= 0 ? [A, C, D] : [A, D, C]))
  }
  const q = [c - cap, base, z + 0.14],
    p = [c, crown, z + 0.14],
    s = [c + cap, base, z + 0.14]
  const Q = [c - cap, base, z - depth],
    P = [c, crown, z - depth],
    S = [c + cap, base, z - depth]
  for (const sign of [-1, 1]) {
    for (const [outer, inner, h, H] of [
      [half, tiers[1].w / 2, shoulder, shoulder + 0.18],
      [tiers[1].w / 2, cap, shoulder + 0.18, base],
    ]) {
      box(c + (sign * (outer + inner)) / 2, h, z - depth / 2, outer - inner + 0.06, 0.07, depth, roof)
      box(c + sign * inner, (h + H) / 2, z - depth / 2, 0.065, H - h, depth, paint)
    }
  }
  let back = bottom
  for (const tier of tiers) {
    box(c, (tier.h + back) / 2, z - depth, tier.w - 0.14, tier.h - back, 0.075, paint)
    back = tier.h
  }
  box.faces([Q, P, S], paint)
  slope(q, p, P)
  slope(q, P, Q)
  slope(p, s, S)
  slope(p, S, P)
  box.faces(roofFaces, roof)
  for (const side of [-1, 1]) {
    const x = c + side * (half - 0.13)
    box(x, (bottom + shoulder) / 2, z + 0.12, 0.095, shoulder - bottom, 0.13, trim)
    for (let i = 0; i < 5; i++)
      box(
        c + side * (win / 2 + 0.18 + (i * (half - win / 2 - 0.3)) / 4),
        shoulder - 0.12,
        z + 0.14,
        0.055,
        0.07,
        0.07,
        accent || trim,
      )
  }
}
