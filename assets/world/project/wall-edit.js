import { edges, dist, projectPoint, mix } from './plan.js'
const eps = 1e-6
const same = (a, b) => dist(a, b) < eps
const delta = (a, b) => [a[0] - b[0], a[1] - b[1]]
const plus = (a, d) => a.map((v, k) => v + d[k])
const dot = (a, b) => a[0] * b[0] + a[1] * b[1]
const cross = (a, b) => a[0] * b[1] - a[1] * b[0]
function intersection(a, b, c, d) {
  const u = delta(b, a),
    v = delta(d, c),
    det = cross(u, v)
  return Math.abs(det) < eps ? null : mix(a, b, cross(delta(c, a), v) / det)
}
// Rebuild shared endpoints and T joints from the original geometry, once per edit.
// Changes are performed on a draft. The caller validates the whole plan before saving.
function reshape(p, targets) {
  const before = structuredClone(edges(p)),
    n = p.outline.length
  const lookup = (q) => targets.find(([a]) => same(a, q))?.[1]
  p.outline = p.outline.map((q) => lookup(q) || q)
  const fixed = new Set()
  for (const [j, w] of p.partitions.entries())
    for (const k of ['a', 'b']) {
      const q = lookup(w[k])
      if (q) {
        w[k] = q
        fixed.add(j + ':' + k)
      }
    }
  const after = edges(p),
    joints = []
  for (const [j, w] of p.partitions.entries())
    for (const k of ['a', 'b']) {
      if (fixed.has(j + ':' + k)) continue
      for (const [i, e] of before.entries()) {
        if (i === n + j) continue
        const r = projectPoint(e, w[k])
        if (r.gap < eps && r.at > eps && r.len - r.at > eps) {
          joints.push({ w, k, i, t: r.at / r.len })
          break
        }
      }
    }
  for (let pass = 0; pass <= joints.length; pass++) {
    let changed = false
    for (const { w, k, i, t } of joints) {
      const { a, b } = after[i],
        q = mix(a, b, t)
      if (!same(q, w[k])) {
        w[k] = q
        changed = true
      }
    }
    if (!changed) break
  }
  for (const o of p.openings) {
    const e = before[o.wall],
      f = after[o.wall]
    o.at *= dist(f.a, f.b) / dist(e.a, e.b)
  }
}
export function splitWall(p, i, q) {
  const w = edges(p)[i],
    r = projectPoint(w, q),
    n = p.outline.length
  if (Math.min(r.at, r.len - r.at) < 0.4 - eps) throw Error('Оставьте от точки до угла хотя бы 40 см.')
  for (const o of p.openings) {
    if (o.wall === i) {
      if (Math.abs(o.at - r.at) < o.w / 2 + 0.18 - eps)
        throw Error('Выберите место не ближе 18 см от края проёма.')
      if (o.at > r.at) {
        o.wall++
        o.at -= r.at
      }
    } else if (o.wall > i) o.wall++
  }
  if (i < n) p.outline.splice(i + 1, 0, r.point)
  else p.partitions.splice(i - n, 1, { a: w.a, b: r.point }, { a: r.point, b: w.b })
}
export function moveJoint(p, old, q) {
  reshape(p, [[old, q]])
}
export function resizeWall(p, i, length, fixed = 'a') {
  const all = edges(p),
    { a, b } = all[i],
    n = p.outline.length
  if (!Number.isFinite(length) || length < 0.4) throw Error('Минимальная длина стены — 40 см.')
  const start = fixed === 'a' ? a : b,
    end = fixed === 'a' ? b : a
  const next = mix(start, end, length / dist(a, b)),
    changes = [[end, next]]
  // Keep a rectangular house rectangular by translating the adjoining side.
  if (
    n === 4 &&
    i < n &&
    all.slice(0, 4).every((e, k) => {
      const f = all[(k + 1) % 4]
      return Math.abs(dot(delta(e.a, e.b), delta(f.a, f.b))) < eps
    })
  ) {
    const corner = p.outline[(i + (fixed === 'a' ? 2 : 3)) % 4]
    changes.push([corner, plus(corner, delta(next, end))])
  }
  reshape(p, changes)
}
export function shiftWall(p, i, from, to, tolerance = 0.1) {
  const all = edges(p),
    { a, b } = all[i],
    n = p.outline.length,
    len = dist(a, b)
  const normal = [(a[1] - b[1]) / len, (b[0] - a[0]) / len]
  const raw = dot(delta(to, from), normal)
  let amount = Math.round(raw * 20) / 20,
    snapped = false
  for (const [j, e] of all.entries()) {
    if (j === i || Math.abs(dot(delta(e.a, e.b), normal)) > eps) continue
    const t = dot(delta(e.a, a), normal)
    if (Math.abs(t) > eps && Math.abs(raw - t) < tolerance) {
      tolerance = Math.abs(raw - t)
      amount = t
      snapped = true
    }
  }
  const d = normal.map((v) => v * amount),
    A = plus(a, d),
    B = plus(b, d)
  const slide = (q, fallback, neighbor) => {
    const candidates =
      i < n ? [all[neighbor]] : all.filter((e, j) => j !== i && projectPoint(e, q).gap < eps)
    for (const e of candidates) {
      const hit = intersection(A, B, e.a, e.b)
      if (hit) return hit
    }
    return fallback
  }
  const nextA = slide(a, A, (i + n - 1) % n),
    nextB = slide(b, B, (i + 1) % n)
  if (dot(delta(nextB, nextA), delta(b, a)) <= 0)
    throw Error('Стена не может пересечь собственный угол.')
  reshape(p, [
    [a, nextA],
    [b, nextB],
  ])
  return { amount, snapped, length: dist(nextA, nextB) }
}
