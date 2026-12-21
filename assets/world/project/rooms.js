import { edges, area, projectPoint, inside } from './plan.js'
// Split T junctions, then follow each directed edge around its adjacent face.
export function rooms(p) {
  const walls = edges(p),
    nodes = [],
    key = new Map(),
    adj = []
  function node(q) {
    const id = q.map((a) => a.toFixed(5)).join(',')
    if (!key.has(id)) {
      key.set(id, nodes.length)
      nodes.push(q)
      adj.push([])
    }
    return key.get(id)
  }
  for (const { a, b } of walls) {
    node(a)
    node(b)
  }
  for (const e of walls) {
    const ids = nodes
      .map((q, i) => ({ ...projectPoint(e, q), i }))
      .filter((r) => r.gap < 1e-6)
      .sort((a, b) => a.at - b.at)
    for (let j = 1; j < ids.length; j++) {
      const a = ids[j - 1].i,
        b = ids[j].i
      adj[a].push(b)
      adj[b].push(a)
    }
  }
  adj.forEach((list, i) => {
    const angle = (j) => Math.atan2(nodes[j][1] - nodes[i][1], nodes[j][0] - nodes[i][0])
    list.sort((a, b) => angle(a) - angle(b))
  })
  const seen = new Set(),
    result = []
  adj.forEach((list, start) =>
    list.forEach((end) => {
      const poly = []
      let i = start,
        j = end
      while (!seen.has(i + ',' + j)) {
        seen.add(i + ',' + j)
        poly.push(nodes[i])
        const out = adj[j],
          k = out[(out.indexOf(i) + out.length - 1) % out.length]
        i = j
        j = k
      }
      const size = area(poly)
      if (size < 0.01) return
      // Find a horizontal span inside concave rooms, away from the contour.
      let score = 0,
        center
      const zs = poly.map((q) => q[1]),
        min = Math.min(...zs),
        max = Math.max(...zs)
      for (let s = 1; s < 12; s++) {
        const z = min + ((max - min) * s) / 12,
          xs = []
        poly.forEach(([x, y], k) => {
          const [u, v] = poly[(k + 1) % poly.length]
          if (y > z !== v > z) xs.push(x + ((z - y) * (u - x)) / (v - y))
        })
        xs.sort((a, b) => a - b)
        for (let k = 1; k < xs.length; k += 2) {
          const q = [(xs[k] + xs[k - 1]) / 2, z]
          const gap = Math.min(...walls.map((e) => projectPoint(e, q).gap))
          const value = gap * (1 - Math.abs(6 - s) * 0.02)
          if (value > score) {
            score = value
            center = q
          }
        }
      }
      if (center && inside(center, p)) result.push({ size, center, clearance: score })
    }),
  )
  return result
}
