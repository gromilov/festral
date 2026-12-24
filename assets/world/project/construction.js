import { classicWall } from './classic.js'
import { merchantWall, bays } from './merchant.js'
import { dormerRoof } from './dormer.js'
import { insideDetails, stairVoid } from './interior.js'
import { cover, facade, roofParts } from './heritage.js'
import { hip, casing } from './timber.js'
import { edges, dist, area } from './plan.js'
import { systems } from './systems.js'
export function construct(m, box) {
  const p = m.plan,
    classic = p.finish === 'classic',
    mixed = p.finish === 'merchant',
    cut = m.cut || p.type === 'flat',
    count = cut ? 1 : m.levels
  const historic = p.finish === 'heritage' && !m.structure
  const parts = historic && (!cut || m.upper) ? roofParts(p) : null
  const wing = parts?.wing
  const drop = wing
    ? Math.min(0.94, Math.max(0, m.h - 0.4 - Math.max(0, ...p.openings.map((o) => o.sill + o.h))))
    : 0
  // A straight facade may consist of several segments after inserting vertices.
  const sides = edges(p).slice(0, p.outline.length),
    frontZ = Math.max(...p.outline.map((q) => q[1]))
  const portalWindow = m.plate
    ? p.openings
        .filter((o) => {
          const w = sides[o.wall]
          return (
            w && o.kind === 'window' && Math.abs(w.a[1] - frontZ) < 1e-5 && Math.abs(w.b[1] - frontZ) < 1e-5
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
  const slab = 0.2
  if (!m.preview || ((historic || mixed || classic) && !cut))
    box.slab(p.outline, -(m.baseDepth || 0.4), (m.baseDepth || 0.4) + 0.01, '#84796e')
  for (let floor = 0; floor < count; floor++) {
    const level = m.upper ? 1 : floor
    const sys = systems[mixed && level ? 'frame' : p.system]
    const y = floor * m.h + 0.025
    box.slab(
      p.outline,
      y - slab,
      slab,
      p.stair ? '#c19870' : '#dfc9aa',
      level === 1 && p.stair ? stairVoid(p.stair) : undefined,
    )
    if (historic && p.furniture?.length) {
      const hall = roofParts(p)
      if (hall)
        for (let z = hall.t + 0.13; z < hall.b; z += 0.246) {
          box((hall.l + hall.r) / 2, y + 0.002, z, hall.r - hall.l, 0.003, 0.008, '#966944')
        }
    }
    edges(p).forEach(({ a, b }, i) => {
      const length = dist(a, b),
        theta = Math.atan2(b[1] - a[1], b[0] - a[0])
      const outer = i < p.outline.length,
        t = outer ? sys.outer : sys.inner
      const shaped = outer && classic && !m.structure
      const ornate = outer && mixed && !m.structure
      const carved = outer && historic
      const H =
        m.h -
        slab -
        (wing && level === m.levels - 1 && Math.max(a[0], b[0]) <= wing.r && Math.min(a[0], b[0]) < wing.r
          ? drop
          : 0)
      const timber = outer && p.finish === 'timber' && !m.structure
      const active = m.preview && m.selected?.type === 'wall' && m.selected.i === i
      const fill = active ? '#279c8c' : outer ? (ornate && !level ? '#693926' : m.paint) : '#f1e8dc'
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
          if (p.stair && !active && !ornate && !shaped) {
            if (lo === 0) draw(x, r, 0, 0.135, t + 0.036, '#714934')
            if (hi === H) draw(x, r, H - 0.105, H, t + 0.032, '#bd956c')
          }
          if ((shaped || timber || carved || (ornate && level)) && p.outline.length <= 24 && m.levels <= 3) {
            for (let seam = 0.175; seam < hi - 0.01; seam += 0.175)
              if (seam > lo)
                draw(
                  x,
                  r,
                  seam,
                  seam + 0.009,
                  t + 0.009,
                  shaped ? '#775945' : carved || ornate ? p.decor.trim : '#704933',
                )
          }
        }
      }
      let cursor = -t * 0.48
      const openings = p.openings.filter((o) => o.wall === i).sort((a, b) => a.at - b.at)
      const sibling = classic && outer && level ? openings.find((o) => o.kind === 'window') : null
      const visible = []
      for (const entry of mixed && outer ? bays(openings, level, H) : openings) {
        const raw = entry.source ?? entry
        const o = entry.source
          ? entry
          : level && outer && raw.kind === 'door'
            ? {
                ...raw,
                kind: 'window',
                sill: sibling ? sibling.sill : 0.85,
                w: sibling ? Math.min(raw.w, sibling.w) : carved ? raw.w * 0.52 : raw.w,
                h: sibling ? sibling.h : Math.min(1.75, H - 0.85 - 0.18),
              }
            : raw
        const l = o.at - o.w / 2,
          r = l + o.w,
          u = o.sill + o.h
        solid(cursor, l, 0, H)
        solid(l, r, 0, o.sill)
        solid(l, r, u + 0.18, H)
        draw(l, r, u, u + 0.18, t, shaped || ornate ? fill : carved ? m.paint : sys.header)
        const oi = p.openings.indexOf(raw)
        visible.push({ ...o, index: oi })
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
        const trim = marked
          ? '#f68c35'
          : shaped
            ? level
              ? '#eee6da'
              : p.decor.accent
            : ornate
              ? p.decor.accent
              : carved
                ? p.decor.trim
                : '#594638'
        if (marked) {
          draw(l, l + 0.07, o.sill, u, t + 0.18, trim, true)
          draw(r - 0.07, r, o.sill, u, t + 0.18, trim, true)
          draw(l, r, u - 0.07, u, t + 0.18, trim, true)
        }
        draw(l, l + 0.055, o.sill, u, 0.09, trim)
        draw(r - 0.055, r, o.sill, u, 0.09, trim)
        draw(l, r, u - 0.06, u, 0.09, trim)
        if (o.kind === 'window') {
          draw(l - 0.04, r + 0.04, o.sill - 0.035, o.sill + 0.035, t + 0.09, carved ? trim : '#f8ead3')
          if (!(shaped && level) && !(ornate && level && o.upperPlain)) {
            if (ornate || shaped)
              draw(l, r, u - o.h * p.decor.transom - 0.03, u - o.h * p.decor.transom + 0.03, 0.104, trim)
            draw(
              o.at - 0.025,
              o.at + 0.025,
              o.sill,
              shaped || carved || ornate ? u - o.h * p.decor.transom : u,
              0.08,
              trim,
            )
          }
          const portal = raw === portalWindow
          if (portal) part = 'floor-' + level + '-bay-3'
          draw(
            l + 0.05,
            r - 0.05,
            o.sill + 0.03,
            u - 0.05,
            0.018,
            marked
              ? '#f5b572'
              : portal
                ? '#ffc784'
                : carved
                  ? level
                    ? '#9bafb4'
                    : '#68797e'
                  : timber
                    ? '#435562'
                    : '#82b2c4',
            (portal && !shaped) || (!marked && 'glass'),
          )
          part = 'wall-' + i
        }
        part = 'wall-' + i
        cursor = r
      }
      solid(cursor, length + t * 0.48, 0, H)
      if (shaped) classicWall(box, m, { a, b, t, length, level, y, i, openings: visible, active })
      if (ornate) merchantWall(box, m, { a, b, t, length, level, y, i, openings: visible, active })
      if (carved) facade(box, m, { a, b, i, y, t, length, level, H, openings: visible, active })
      if (timber) {
        draw(-0.14, 0.14, 0, H, t + 0.1, '#bc966d')
        draw(-0.13, length + 0.13, H - 0.085, H + 0.2, t + 0.12, '#694633')
        draw(-0.13, length + 0.13, H - 0.08, H - 0.035, t + 0.18, '#c69f7c')
        if (!level && !m.preview) draw(-0.1, length + 0.1, -(m.baseDepth || 0.4), 0, t + 0.06, '#854f3d')
      }
    })
  }
  insideDetails(box, m, wing, drop)
  if (mixed && !cut && !m.structure) {
    const bounds = roofParts(p)
    if (bounds && !bounds.wing && bounds.r - bounds.l >= 4)
      dormerRoof(box, { ...bounds, ...p.decor, y: count * m.h + 0.025, paint: m.paint })
  }
  if (!cut && (p.finish === 'timber' || classic)) hip(box, p, count * m.h + 0.025)
  if (parts && !cut) {
    const y = count * m.h + 0.025
    cover(box, m, parts, y, drop)
    if (wing) {
      box(
        (parts.l + parts.r) / 2,
        y - 0.1,
        (parts.t + parts.b) / 2,
        parts.r - parts.l,
        0.2,
        parts.b - parts.t,
        p.decor.trim,
      )
      box(
        (wing.l + wing.r) / 2,
        y - drop - 0.1,
        (wing.t + wing.b) / 2,
        wing.r - wing.l,
        0.2,
        wing.b - wing.t,
        p.decor.trim,
      )
      if (drop > 0) box(parts.l, y - drop / 2, (wing.t + wing.b) / 2, 0.18, drop, wing.b - wing.t, m.paint)
      return
    }
  }
  if (!cut) box.slab(p.outline, count * m.h + 0.025 - slab, slab, '#53636b')
}
