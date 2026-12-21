import { bounds, area } from './plan.js'
export function casing(draw, l, r, o, t) {
  const u = o.sill + o.h,
    c = '#c29b74',
    shade = '#765039'
  draw(l - 0.11, l, o.sill - 0.14, u + 0.16, t + 0.085, c)
  draw(r, r + 0.11, o.sill - 0.14, u + 0.16, t + 0.085, c)
  draw(l - 0.13, r + 0.13, u, u + 0.14, t + 0.12, c)
  draw(l - 0.16, r + 0.16, u + 0.14, u + 0.185, t + 0.19, shade)
  if (o.kind === 'window') {
    draw(l, r, u - 0.42, u - 0.365, 0.08, '#67432e')
    draw(l - 0.05, r + 0.05, o.sill - 0.12, o.sill - 0.04, t + 0.07, c)
  } else draw(l - 0.18, r + 0.18, u + 0.19, u + 0.24, t + 1.25, '#4e4844')
}
export function hip(box, p, h) {
  const { l, r, t, b, cx, cz, w, d } = bounds(p.outline)
  if (Math.abs(Math.abs(area(p.outline)) - w * d) > 0.0001) return
  const x = l - 0.37,
    X = r + 0.37,
    z = t - 0.37,
    Z = b + 0.37,
    y = h + 0.06,
    H = y + Math.min(w, d) * 0.19
  box(cx, h, cz, w + 0.74, 0.14, d + 0.74, '#483c34')
  const a = [x, y, z],
    c = [X, y, Z],
    f = [X, y, z],
    g = [x, y, Z]
  const i = [cx - Math.max(0, w - d) / 2, H, cz - Math.max(0, d - w) / 2],
    j = [2 * cx - i[0], H, 2 * cz - i[2]]
  const faces =
    w >= d
      ? [
          [a, i, f],
          [i, j, f],
          [c, j, g],
          [j, i, g],
          [g, i, a],
          [f, j, c],
        ]
      : [
          [a, i, f],
          [c, j, g],
          [g, j, a],
          [j, i, a],
          [f, i, c],
          [i, j, c],
        ]
  box.faces(faces.flat(), '#484e51')
}
