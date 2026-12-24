import { hip } from './timber.js'
export function frontage(p, b) {
  const { w, d, levels, h, brick, paint } = p,
    H = h * levels,
    F = d / 2
  const wood = '#4d3025',
    trim = brick ? '#e4b580' : p.address === 68 ? '#c3d6c6' : '#deb98a',
    roof = ['#5f493e', '#44575d', '#695448'][Math.round(w) % 3]
  b(0, -1.2, 0, w + 0.12, 2.52, d + 0.14, '#754435')
  b(0, H / 2, 0, w, H, d, paint)
  function put(x, y, z, W, T, D, c, a = 0, lit = false) {
    b(x, y, F + z, W, T, D, c, 0, a, null, lit)
  }
  const count = p.address === 68 ? 4 : Math.max(3, Math.round((w - 1) / 2.17)),
    step = (w - 0.85) / count
  const glass = '#314452',
    accent = brick ? '#a05035' : wood
  for (let j = 0; j < levels; j++) {
    const y = j * h
    for (let i = 1; i < h / 0.195; i++) put(0, y + i * 0.195, 0.008, w, 0.012, 0.018, accent)
    for (const k of [-1, 1]) put(k * (w / 2 - 0.155), y + h / 2, 0.056, 0.235, h, 0.14, wood)
    put(0, y + 0.14, 0.053, w + 0.16, 0.23, 0.162, wood)
    put(0, y + h - 0.183, 0.119, w + 0.26, 0.225, 0.272, wood)
    put(0, y + h - 0.072, 0.159, w + 0.37, 0.071, 0.336, trim)
    for (let i = 0; i < count; i++) {
      const x = (i + 0.5 - count / 2) * step,
        door = !j && i === (Math.floor(w) % 2 ? 0 : count - 1) && count >= 3
      const sill = y + (door ? 0.05 : 0.677),
        u = y + 2.57,
        W = Math.min(step * 0.59, 1.15),
        height = u - sill
      put(
        x,
        sill + height / 2,
        0.048,
        W,
        height,
        0.09,
        door ? wood : glass,
        0,
        !door && i === 1 && j === levels - 1 && Math.round(d) % 4 === 1,
      )
      for (const k of [-1, 1])
        put(x + k * (W / 2 + 0.065), sill + height / 2, 0.113, 0.121, height + 0.32, 0.131, trim)
      put(x, u + 0.107, 0.14, W + 0.37, 0.213, 0.16, trim)
      put(x, u + 0.193, 0.171, W + 0.46, 0.064, 0.209, wood)
      put(x, sill, 0.142, W + 0.35, 0.099, 0.206, trim)
      if (door) {
        put(x, u + 0.29, 0.48, W + 0.68, 0.09, 1.03, roof)
        put(x + 0.34, 1.05, 0.132, 0.068, 0.216, 0.062, trim)
        for (let t = 0; t < 3; t++)
          put(x, -0.08 - t * 0.145, 0.314 + t * 0.15, W + 0.41, 0.16, 0.66 + t * 0.3, wood)
      } else {
        put(x, y + 1.4, 0.108, 0.042, 1.45, 0.055, trim)
        put(x, y + 2.065, 0.104, W, 0.061, 0.071, trim)
        if (!brick && count < 9)
          for (const k of [-1, 1])
            put(x + (k * (W + 0.46)) / 4, u + 0.286, 0.18, (W + 0.5) / 2, 0.057, 0.127, trim, -k * 0.238)
        if (brick)
          for (let t = -2; t <= 2; t++)
            put(x + t * 0.168, u + 0.227 - 0.013 * t * t, 0.176, 0.141, 0.174, 0.107, accent, -t * 0.095)
      }
    }
    for (const k of [-1, 1])
      for (let t = 1; t <= Math.floor(d / 3.6); t++) {
        const z = (t / (Math.floor(d / 3.6) + 1) - 0.5) * d
        b(k * (w / 2 + 0.036), y + 1.57, z, 0.066, 1.936, 1.198, trim)
        b(k * (w / 2 + 0.078), y + 1.57, z, 0.037, 1.743, 1.039, glass)
        b(k * (w / 2 + 0.11), y + 1.57, z, 0.043, 1.741, 0.049, trim)
        b(k * (w / 2 + 0.11), y + 2, z, 0.046, 0.048, 1.072, trim)
      }
  }
  hip(
    b,
    {
      outline: [
        [-w / 2, -F],
        [w / 2, -F],
        [w / 2, F],
        [-w / 2, F],
      ],
      partitions: [],
    },
    H,
  )
  b(w * 0.24, H + Math.min(w, d) * 0.164, 0, 0.554, 1.61, 0.723, '#8a4937')
  b(w * 0.24, H + Math.min(w, d) * 0.164 + 0.808, 0, 0.66, 0.156, 0.828, wood)
}
