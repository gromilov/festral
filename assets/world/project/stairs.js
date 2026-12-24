export function stairs(box, s, h, mode) {
  const { x, z, w, run } = s
  const wood = '#865332',
    tread = '#a66e43',
    dark = '#684027',
    trim = '#b47b4d'
  const base = 0.025 + (mode === 'upper' ? -h : 0)
  const n = Math.max(2, Math.round(h / 0.18)),
    rise = h / n,
    go = run / n
  const B = (x, y, z, a, b, c, col, rx = 0, rz = 0) => box(x, y, z, a, b, c, col, rx, rz)
  // A beam running in the vertical plane parallel to the stair.
  function beam(xx, y1, z1, y2, z2, width, depth, col) {
    const dy = y2 - y1,
      dz = z2 - z1
    B(xx, (y1 + y2) / 2, (z1 + z2) / 2, width, depth, Math.hypot(dy, dz), col, -Math.atan2(dy, dz))
  }
  for (let i = 0; i < n; i++) {
    const zz = z - (i + 0.5) * go,
      yy = base + (i + 1) * rise
    B(x, yy - 0.027, zz + 0.014, w, 0.054, go + 0.028, tread)
    B(x, yy - rise / 2 - 0.025, z - i * go - 0.016, w - 0.06, rise - 0.035, 0.032, wood)
    B(x, yy - 0.045, z - i * go + 0.019, w, 0.022, 0.035, trim)
  }
  for (const sign of [-1, 1]) {
    const xx = x + sign * (w / 2 - 0.055)
    beam(xx, base + rise - 0.16, z - 0.04, base + h - 0.16, z - run + go * 0.65, 0.105, 0.24, dark)
    const railX = x + sign * (w / 2 - 0.045)
    const z0 = z - go * 0.5,
      z1 = z - run + go * 0.5
    const y0 = base + rise,
      y1 = base + h
    for (let i = 0; i < n; i++) {
      const zz = z - (i + 0.5) * go,
        yy = base + (i + 1) * rise
      const end = i === 0 || i === n - 1
      const size = end ? 0.105 : 0.038
      B(railX, yy + 0.46, zz, size, 0.92, size, wood)
      if (end) {
        B(railX, yy + 0.09, zz, 0.14, 0.18, 0.14, dark)
        B(railX, yy + 0.93, zz, 0.15, 0.065, 0.15, trim)
      } else {
        B(railX, yy + 0.38, zz, 0.061, 0.14, 0.061, trim)
      }
    }
    beam(railX, y0 + 0.94, z0 + 0.05, y1 + 0.94, z1 - 0.05, 0.09, 0.075, trim)
  }
  if (mode === 'lower') return
  const floor = 0.025 + (mode === 'upper' ? 0 : h)
  const edge = w / 2 + 0.06,
    front = z,
    back = z - run
  // Guard both long edges and the lower end of the opening. Leave the landing open.
  for (const sign of [-1, 1]) {
    const xx = x + sign * (edge + 0.045)
    B(xx, floor + 0.98, (front + back) / 2, 0.09, 0.075, run + 0.09, trim)
    B(xx, floor + 0.12, (front + back) / 2, 0.055, 0.065, run, wood)
    const count = Math.ceil(run / 0.18)
    for (let i = 0; i <= count; i++) {
      const zz = front - (run * i) / count,
        size = i === 0 || i === count ? 0.095 : 0.035
      B(xx, floor + 0.49, zz, size, 0.98, size, wood)
    }
  }
  B(x, floor + 0.98, front, 2 * edge + 0.18, 0.075, 0.09, trim)
  B(x, floor + 0.12, front, 2 * edge + 0.09, 0.065, 0.055, wood)
  const count = Math.ceil((2 * edge) / 0.18)
  for (let i = 1; i < count; i++)
    B(x - edge + (2 * edge * i) / count, floor + 0.49, front, 0.035, 0.98, 0.035, wood)
}
