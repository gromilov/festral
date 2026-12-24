export function porch(box, { x, y, z, w, h, closed, trim, roof, accent }) {
  const iron = '#403326',
    gold = '#b18a48',
    door = '#30241d',
    panel = '#392a20'
  trim ||= '#a97843'
  roof ||= '#73502d'
  accent ||= gold
  const B = (a, b, c, d, e, f, col, rx = 0, rz = 0) => box(a, b, c, d, e, f, col, rx, rz)
  function xy(x1, y1, x2, y2, zz, t, col, depth = t) {
    B(
      (x1 + x2) / 2,
      (y1 + y2) / 2,
      zz,
      Math.hypot(x2 - x1, y2 - y1),
      t,
      depth,
      col,
      0,
      Math.atan2(y2 - y1, x2 - x1),
    )
  }
  function yz(xx, y1, z1, y2, z2, t, col) {
    B(
      xx,
      (y1 + y2) / 2,
      (z1 + z2) / 2,
      t,
      t,
      Math.hypot(y2 - y1, z2 - z1),
      col,
      -Math.atan2(y2 - y1, z2 - z1),
    )
  }
  function curl(cx, cy, zz, r, flip, col) {
    let px = cx + flip * r,
      py = cy
    for (let i = 1; i <= 26; i++) {
      const a = (i / 26) * Math.PI * 2.15,
        rr = r * (1 - (0.82 * i) / 26)
      const nx = cx + flip * rr * Math.cos(a),
        ny = cy + rr * Math.sin(a)
      xy(px, py, nx, ny, zz, 0.023, col)
      px = nx
      py = ny
    }
  }
  // Door jambs and moulded lintel.
  for (const a of [-1, 1]) {
    B(x + a * (w / 2 + 0.045), y + h / 2, z + 0.035, 0.095, h + 0.06, 0.12, door)
    B(x + a * (w / 2 + 0.095), y + h / 2, z + 0.07, 0.035, h + 0.1, 0.07, trim)
  }
  B(x, y + h + 0.055, z + 0.045, w + 0.22, 0.12, 0.14, door)
  B(x, y + h + 0.13, z + 0.08, w + 0.28, 0.045, 0.17, trim)
  if (closed) {
    for (const a of [-1, 1]) {
      const cx = x + (a * w) / 4,
        leaf = w / 2 - 0.018
      B(cx, y + h / 2, z + 0.014, leaf, h - 0.025, 0.075, door)
      for (const [mid, ph] of [
        [0.21, 0.27],
        [0.48, 0.11],
        [0.76, 0.34],
      ]) {
        const cy = y + h * mid,
          hh = h * ph,
          ww = leaf * 0.7
        B(cx, cy, z + 0.058, ww, hh, 0.03, panel)
        for (const q of [-1, 1]) {
          B(cx + (q * ww) / 2, cy, z + 0.08, 0.028, hh + 0.025, 0.035, door)
          B(cx, cy + (q * hh) / 2, z + 0.08, ww, 0.028, 0.035, door)
        }
      }
      const hx = x + a * 0.15,
        hy = y + h * 0.53
      B(hx, hy, z + 0.085, 0.055, 0.21, 0.025, gold)
      B(hx, hy + 0.025, z + 0.125, 0.045, 0.045, 0.075, gold)
      B(hx + a * 0.06, hy + 0.025, z + 0.158, 0.15, 0.032, 0.035, gold)
    }
    B(x, y + h / 2, z + 0.067, 0.044, h, 0.035, trim)
  }
  const half = w * 0.85,
    dep = w * 0.53,
    eave = y + h + 0.25,
    peak = eave + w * 0.19
  const front = z + dep,
    zz = z + dep * 0.91
  for (const a of [-1, 1]) {
    const ex = x + a * half,
      slope = Math.atan2(peak - eave, half)
    B(
      (x + ex) / 2,
      (peak + eave) / 2 + 0.035,
      z + dep / 2,
      Math.hypot(half, peak - eave) + 0.07,
      0.07,
      dep + 0.12,
      roof,
      0,
      -a * slope,
    )
    xy(x, peak + 0.055, ex, eave + 0.055, front + 0.05, 0.065, trim, 0.075)
    xy(x, peak - 0.065, ex, eave - 0.065, zz, 0.045, iron)
    const bx = x + a * (w / 2 + 0.18)
    B(bx, y + h * 0.77, z + 0.08, 0.065, h * 0.55, 0.08, iron)
    yz(bx, y + h * 0.52, z + 0.1, eave - 0.07, front - 0.08, 0.055, iron)
    yz(bx, eave - 0.07, z + 0.08, eave - 0.07, front - 0.08, 0.055, iron)
    // Scrolls in the plane of the bracket.
    for (const [cy, cz, r] of [
      [y + h * 0.76, z + dep * 0.3, dep * 0.14],
      [eave - 0.2, z + dep * 0.68, dep * 0.13],
    ]) {
      let py = cy,
        pz = cz + r
      for (let i = 1; i <= 24; i++) {
        const t = (i / 24) * Math.PI * 2.1,
          rr = r * (1 - (0.8 * i) / 24)
        const ny = cy + rr * Math.sin(t),
          nz = cz + rr * Math.cos(t)
        yz(bx, py, pz, ny, nz, 0.022, iron)
        py = ny
        pz = nz
      }
    }
    for (let i = 1; i < 5; i++) {
      const t = i / 5,
        xx = x + a * half * t,
        yy = peak - (peak - eave) * t
      xy(xx, eave - 0.08, xx, yy - 0.08, zz, 0.025, iron)
    }
    curl(x + a * half * 0.28, eave + 0.025, zz + 0.015, half * 0.13, a, iron)
    curl(x + a * half * 0.62, eave - 0.015, zz + 0.015, half * 0.09, a, iron)
  }
  xy(x - half, eave - 0.08, x + half, eave - 0.08, zz, 0.055, iron)
  xy(x, eave - 0.08, x, peak - 0.06, zz, 0.04, iron)
  curl(x, peak - 0.2, zz + 0.02, 0.13, 1, iron)
}
