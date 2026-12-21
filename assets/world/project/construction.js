import { hip, casing } from './timber.js'
import { edges, dist, area } from './plan.js'
import { systems } from './systems.js'
export function construct(m, box) {
  const p = m.plan,
    sys = systems[p.system],
    cut = m.cut || p.type === 'flat',
    count = cut ? 1 : m.levels
  // A straight facade may consist of several segments after inserting vertices.
  const sides = edges(p).slice(0, p.outline.length),
    frontZ = Math.max(...p.outline.map((q) => q[1]))
  const portalWindow = m.plate
    ? p.openings
        .filter((o) => {
          const w = sides[o.wall]
          return (
            w &&
            o.kind === 'window' &&
            Math.abs(w.a[1] - frontZ) < 1e-5 &&
            Math.abs(w.b[1] - frontZ) < 1e-5
          )
        })
        .sort((l, r) => {
          const center = (o) => {
            const { a, b } = sides[o.wall]
            return a[0] + ((b[0] - a[0]) * o.at) / dist(a, b)
          }
          return center(r) - center(l)
        })[2]
    : null
  const slab = 0.2,
    H = m.h - slab
  if (!m.preview) box.slab(p.outline, -(m.baseDepth || 0.4), (m.baseDepth || 0.4) + 0.01, '#84796e')
  for (let level = 0; level < count; level++) {
    const y = level * m.h + 0.025
    box.slab(p.outline, y - slab, slab, '#dfc9aa')
    edges(p).forEach(({ a, b }, i) => {
      const length = dist(a, b),
        theta = Math.atan2(b[1] - a[1], b[0] - a[0])
      const outer = i < p.outline.length,
        t = outer ? sys.outer : sys.inner
      const timber = outer && p.finish === 'timber' && !m.structure
      const active = m.preview && m.selected?.type === 'wall' && m.selected.i === i
      const fill = active ? '#279c8c' : outer ? m.paint : '#f1e8dc'
      let part = 'wall-' + i
      function draw(x, r, lo, hi, d, c, lit = false) {
        if (r - x < 0.0001 || hi - lo < 0.0001) return
        const s = (r + x) / 2
        box(
          a[0] + s * Math.cos(theta),
          y + (lo + hi) / 2,
          a[1] + s * Math.sin(theta),
          r - x,
          hi - lo,
          d,
          c,
          0,
          0,
          part,
          lit,
          -theta,
        )
      }
      function solid(x, r, lo, hi) {
        if (m.structure && !active) sys.structure(draw, x, r, lo, hi, t)
        else {
          draw(x, r, lo, hi, t, fill)
          if (timber && p.outline.length <= 24 && m.levels <= 3) {
            for (let seam = 0.175; seam < hi - 0.01; seam += 0.175)
              if (seam > lo) draw(x, r, seam, seam + 0.009, t + 0.009, '#704933')
          }
        }
      }
      let cursor = -t * 0.48
      const openings = p.openings.filter((o) => o.wall === i).sort((a, b) => a.at - b.at)
      for (const raw of openings) {
        const o =
          level && outer && raw.kind === 'door'
            ? { ...raw, kind: 'window', sill: 0.85, h: Math.min(1.75, m.h - 1.25) }
            : raw
        const l = o.at - o.w / 2,
          r = l + o.w,
          u = o.sill + o.h
        solid(cursor, l, 0, H)
        solid(l, r, 0, o.sill)
        solid(l, r, u + 0.18, H)
        draw(l, r, u, u + 0.18, t, sys.header)
        const oi = p.openings.indexOf(raw)
        const marked = m.preview && m.selected?.type === 'opening' && m.selected.i === oi
        if (m.preview) part = 'opening-' + oi
        if (timber) casing(draw, l, r, o, t)
        if (outer && o.kind === 'door' && !level && !m.preview && p.type === 'house') {
          const side = Math.sign(area(p.outline))
          for (let step = 0; step < 4; step++) {
            const offset = (0.24 + step * 0.29) * side
            const top = y - 0.01 - step * 0.15
            box(
              a[0] + o.at * Math.cos(theta) + offset * Math.sin(theta),
              top - 0.15,
              a[1] + o.at * Math.sin(theta) - offset * Math.cos(theta),
              o.w + 0.36,
              0.3,
              0.31,
              '#827566',
              0,
              0,
              'steps',
              false,
              -theta,
            )
          }
        }
        const trim = marked ? '#f68c35' : '#594638'
        if (marked) {
          draw(l, l + 0.07, o.sill, u, t + 0.18, trim, true)
          draw(r - 0.07, r, o.sill, u, t + 0.18, trim, true)
          draw(l, r, u - 0.07, u, t + 0.18, trim, true)
        }
        draw(l, l + 0.055, o.sill, u, 0.09, trim)
        draw(r - 0.055, r, o.sill, u, 0.09, trim)
        draw(l, r, u - 0.06, u, 0.09, trim)
        if (o.kind === 'window') {
          draw(l - 0.04, r + 0.04, o.sill - 0.035, o.sill + 0.035, t + 0.09, '#f8ead3')
          draw(o.at - 0.025, o.at + 0.025, o.sill, u, 0.08, trim)
          const portal = raw === portalWindow
          if (portal) part = 'floor-' + level + '-bay-3'
          draw(
            l + 0.05,
            r - 0.05,
            o.sill + 0.03,
            u - 0.05,
            0.018,
            marked ? '#f5b572' : portal ? '#ffc784' : timber ? '#435562' : '#82b2c4',
            portal,
          )
          part = 'wall-' + i
        }
        part = 'wall-' + i
        cursor = r
      }
      solid(cursor, length + t * 0.48, 0, H)
      if (timber) {
        draw(-0.14, 0.14, 0, H, t + 0.1, '#bc966d')
        draw(-0.13, length + 0.13, H - 0.085, H + 0.2, t + 0.12, '#694633')
        draw(-0.13, length + 0.13, H - 0.08, H - 0.035, t + 0.18, '#c69f7c')
        if (!level && !m.preview)
          draw(-0.1, length + 0.1, -(m.baseDepth || 0.4), 0, t + 0.06, '#854f3d')
      }
    })
  }
  if (!cut && p.finish === 'timber') hip(box, p, count * m.h + 0.025)
  if (!cut) box.slab(p.outline, count * m.h + 0.025 - slab, slab, '#53636b')
}
