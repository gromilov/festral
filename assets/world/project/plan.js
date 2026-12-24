import { names } from './furniture.js'
import { systems } from './systems.js'
// Metres, x east and z south before site rotation. The origin stays fixed during edits.
export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
export const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t)
export const edges = (p) =>
  p.outline.map((a, i) => ({ a, b: p.outline[(i + 1) % p.outline.length] })).concat(p.partitions)
export const area = (q) =>
  q.reduce((s, [x, z], i) => s + x * q[(i + 1) % q.length][1] - z * q[(i + 1) % q.length][0], 0) / 2
export function bounds(q) {
  const [x, z] = [0, 1].map((i) => q.map((v) => v[i]))
  const l = Math.min(...x),
    r = Math.max(...x),
    t = Math.min(...z),
    b = Math.max(...z)
  return { l, r, t, b, w: r - l, d: b - t, cx: (l + r) / 2, cz: (t + b) / 2 }
}
export function projectPoint({ a, b }, q) {
  const len = dist(a, b),
    t = Math.min(
      1,
      Math.max(0, ((q[0] - a[0]) * (b[0] - a[0]) + (q[1] - a[1]) * (b[1] - a[1])) / (len * len || 1)),
    )
  const point = mix(a, b, t)
  return { point, len, at: t * len, gap: dist(q, point) }
}
export function nearest(p, q) {
  return edges(p)
    .map((w, wall) => ({ ...projectPoint(w, q), wall }))
    .sort((a, b) => a.gap - b.gap)[0]
}
const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
const eps = 1e-6
function crosses({ a, b }, { a: c, b: d }) {
  return cross(a, b, c) * cross(a, b, d) < -eps && cross(c, d, a) * cross(c, d, b) < -eps
}
export function inside(q, p) {
  let hit = false
  for (const { a, b } of edges(p).slice(0, p.outline.length)) {
    if (projectPoint({ a, b }, q).gap < eps) return true
    if (a[1] > q[1] !== b[1] > q[1] && q[0] < a[0] + ((b[0] - a[0]) * (q[1] - a[1])) / (b[1] - a[1]))
      hit = !hit
  }
  return hit
}
const check = (v, msg) => {
  if (!v) throw Error(msg)
}
const number = (n, l, h) => {
  check(Number.isFinite(n) && n >= l && n <= h, 'Допустимо от ' + l + ' до ' + h)
  return n
}
const point = (q) => {
  check(Array.isArray(q) && q.length === 2, 'Нужна точка')
  return q.map((n) => number(n, -100, 100))
}
export function normalizePlanModel(m) {
  const src = m.plan
  check(
    typeof src.system === 'string' &&
      Object.hasOwn(systems, src.system) &&
      (src.version === undefined || src.version === 1) &&
      ['flat', 'house'].includes(src.type),
    'Неизвестная конструкция',
  )
  check(
    [src.outline, src.partitions, src.openings].every(Array.isArray) &&
      src.outline.length >= 3 &&
      src.outline.length <= 96 &&
      src.partitions.length <= 80 &&
      src.openings.length <= 100,
    'Проверьте количество элементов',
  )
  const p = {
    version: 1,
    ...(src.finish === 'timber' ? { finish: 'timber' } : {}),
    type: src.type,
    system: src.system,
    outline: src.outline.map(point),
    partitions: src.partitions.map(({ a, b }) => ({ a: point(a), b: point(b) })),
    openings: [],
  }
  if (src.finish === 'classic' || src.finish === 'heritage' || src.finish === 'merchant') {
    const d = src.decor ?? {}
    const tint = (v) => {
      check(typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v), 'Проверьте цвет отделки')
      return v
    }
    p.finish = src.finish
    if (p.finish === 'classic') {
      p.decor = {
        trim: tint(d.trim ?? '#cfb28b'),
        accent: tint(d.accent ?? '#672f22'),
        base: tint(d.base ?? '#955c49'),
        number: number(d.number ?? 0, 0, 999),
        transom: number(d.transom ?? 0.27, 0.2, 0.45),
      }
      check(Number.isInteger(p.decor.number), 'Введите целый номер дома')
    } else if (p.finish === 'merchant') {
      p.system = 'brick'
      p.decor = {
        trim: tint(d.trim ?? '#673724'),
        accent: tint(d.accent ?? '#f1d59d'),
        brick: tint(d.brick ?? '#b7603b'),
        roof: tint(d.roof ?? '#504a45'),
        rise: number(d.rise ?? 2.25, 1.35, 5),
        transom: number(d.transom ?? 0.3, 0.2, 0.45),
      }
    } else {
      p.decor = {
        archWidth: number(d.archWidth ?? 0.68, 0.46, 0.78),
        transom: number(d.transom ?? 0.3, 0.2, 0.45),
        rise: number(d.rise ?? 3.05, 0.6, 7),
        spire: number(d.spire ?? 1.95, 0, 5),
        teeth: number(d.teeth ?? 0.09, 0.06, 0.5),
        trim: tint(d.trim ?? '#512e23'),
        roof: tint(d.roof ?? '#504a45'),
        number: number(d.number ?? 0, 0, 999),
      }
      check(Number.isInteger(p.decor.number), 'Номер дома должен быть целым')
    }
  }
  const n = p.outline.length,
    walls = edges(p),
    { w, d } = bounds(p.outline)
  check(Math.abs(area(p.outline)) >= 2 && Math.max(w, d) <= 80, 'Площадь от 2 м², габарит до 80 м')
  for (const [i, e] of walls.entries()) {
    check(dist(e.a, e.b) >= 0.4 - eps, 'Участок стены короче 40 см')
    if (i >= n) {
      const ts = [0, 1]
      for (const q of p.outline) {
        const r = projectPoint(e, q)
        if (r.gap < eps) ts.push(r.at / r.len)
      }
      ts.sort((a, b) => a - b)
      check(
        ts.slice(1).every((v, k) => inside(mix(e.a, e.b, (v + ts[k]) / 2), p)),
        'Перегородка выходит за контур',
      )
    }
    for (const [j, f] of walls.slice(0, i).entries()) {
      check(!crosses(e, f), 'Стены пересекаются. Разбейте перегородку в точке стыка')
      const touch = (a, b) => [a.a, a.b].some((q) => projectPoint(b, q).gap < eps)
      if (i < n && i !== j + 1 && !(j === 0 && i === n - 1))
        check(!touch(e, f) && !touch(f, e), 'Контур касается себя')
      if (Math.abs(cross(e.a, e.b, f.a)) + Math.abs(cross(e.a, e.b, f.b)) < eps) {
        check(Math.abs(projectPoint(e, f.a).at - projectPoint(e, f.b).at) < eps, 'Стены накладываются')
      }
    }
  }
  const h = number(m.h, 2.6, 6),
    levels = p.type === 'flat' ? 1 : number(m.levels, 1, 6)
  check(
    Number.isInteger(levels) && typeof m.paint === 'string' && /^#[0-9a-f]{6}$/i.test(m.paint),
    'Проверьте этажность и цвет',
  )
  if (src.lampOnly === true) p.lampOnly = true
  if (src.furniture != null) {
    check(Array.isArray(src.furniture) && src.furniture.length <= 96, 'До 96 предметов')
    p.furniture = src.furniture.map(({ kind, x, z, turn, floor }) => {
      check(
        Object.hasOwn(names, kind) && Number.isInteger(turn) && Number.isInteger(floor),
        'Проверьте предмет',
      )
      return {
        kind,
        x: number(x, -100, 100),
        z: number(z, -100, 100),
        turn: number(turn, 0, 3),
        floor: number(floor, 0, 5),
      }
    })
  }
  if (src.lighting != null) p.lighting = number(src.lighting, 0, 100)
  if (src.stair && levels >= 2) {
    const s = src.stair
    p.stair = {
      x: number(s.x, -100, 100),
      z: number(s.z, -100, 100),
      w: number(s.w, 0.9, 3),
      run: number(s.run, h, 16),
    }
    const a = s.x - s.w / 2 - 0.18,
      b = s.x + s.w / 2 + 0.18,
      t = s.z - s.run - 0.75,
      u = s.z + 0.75
    const corners = [
      [a, t],
      [b, t],
      [b, u],
      [a, u],
    ]
    const margin = 'Оставьте место для лестницы и двух площадок'
    check(
      corners.every((q) => inside(q, p)),
      margin,
    )
    for (const e of walls) {
      check(
        ![e.a, e.b].some(([x, z]) => x >= a && x <= b && z >= t && z <= u) &&
          !corners.some((q, i) => crosses(e, { a: q, b: corners[(i + 1) % 4] })),
        margin,
      )
    }
  }
  for (const v of src.openings) {
    const { wall, kind } = v
    check(
      Number.isInteger(wall) && walls[wall] && ['window', 'door'].includes(kind),
      'Укажите стену и тип проёма',
    )
    const { a, b } = walls[wall],
      width = number(v.w, 0.4, 4),
      sill = kind === 'door' ? 0 : number(v.sill, 0.1, 3)
    const height = number(v.h, kind === 'door' ? 1.8 : 0.3, 5),
      at = number(v.at, 0, dist(a, b))
    check(sill + height <= h - 0.4 + eps, 'Оставьте 40 см на перемычку и перекрытие')
    check(Math.min(at, dist(a, b) - at) >= width / 2 + 0.18 - eps, 'Сместите проём дальше от края стены')
    check(
      !p.openings.some((o) => o.wall === wall && Math.abs(o.at - at) < (width + o.w) / 2 + 0.24 - eps),
      'Между проёмами нужно 24 см',
    )
    for (const [i, f] of walls.entries())
      if (i !== wall)
        for (const q of [f.a, f.b]) {
          const r = projectPoint({ a, b }, q)
          check(r.gap > 0.05 || Math.abs(r.at - at) > width / 2 + 0.08, 'Проём попал на стык стен')
        }
    p.openings.push({
      wall,
      kind,
      at,
      w: width,
      h: height,
      sill,
      ...(v.upperPlain === true && kind === 'window' ? { upperPlain: true } : {}),
    })
  }
  return { kind: 'house', w, d, h, levels, paint: m.paint, yaw: number(m.yaw, -180, 180), plan: p }
}
export function extend(p, { wall, at, len }, width, depth) {
  check(
    wall < p.outline.length && width + 0.8 <= len + eps && width >= 0.8 && depth >= 0.6,
    'Выберите длинную наружную стену или уменьшите пристройку',
  )
  const { a, b } = edges(p)[wall],
    s = (Math.sign(area(p.outline)) * depth) / len
  const out = ([x, z]) => [x + (b[1] - a[1]) * s, z - (b[0] - a[0]) * s]
  const start = Math.max(0.4, Math.min(len - width - 0.4, at - width / 2)),
    end = start + width
  const l = mix(a, b, start / len),
    r = mix(a, b, end / len)
  for (const o of p.openings) {
    if (o.wall > wall) o.wall += 4
    else if (o.wall === wall) {
      if (o.at >= end) {
        o.wall += 4
        o.at -= end
      } else if (o.at > start) {
        o.wall += 2
        o.at -= start
      }
    }
  }
  p.outline.splice(wall + 1, 0, l, out(l), out(r), r)
}
export function starter(m = {}) {
  const x = (m.w || 10) / 2,
    z = (m.d || 8) / 2
  return normalizePlanModel({
    h: Math.max(m.h || 3, 2.8),
    levels: m.levels || 1,
    yaw: m.yaw || 0,
    paint: m.paint || '#bd9065',
    plan: {
      system: 'frame',
      type: 'house',
      outline: [
        [-x, -z],
        [x, -z],
        [x, z],
        [-x, z],
      ],
      partitions: [],
      openings: [
        { wall: 2, kind: 'door', at: x, w: 1, h: 2.1, sill: 0 },
        ...[0, 1, 3].map((wall) => ({
          wall,
          at: wall ? z : x,
          kind: 'window',
          w: 1.5,
          h: 1.35,
          sill: 0.85,
        })),
      ],
    },
  })
}
export function blocked(p, q, upper = false) {
  return edges(p).some((e, i) => {
    const r = projectPoint(e, q)
    return (
      r.gap < (i < p.outline.length ? 0.35 : 0.25) &&
      !p.openings.some(
        (o) =>
          o.wall === i &&
          (!upper || i >= p.outline.length) &&
          o.kind === 'door' &&
          Math.abs(o.at - r.at) < o.w / 2 - 0.14,
      )
    )
  })
}
