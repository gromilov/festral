import { rooms } from './rooms.js'
import { area, bounds, edges, dist, projectPoint, mix, nearest } from './plan.js'
import { systems } from './systems.js'
export function sheet(canvas) {
  const g = canvas.getContext('2d')
  let cached,
    labels,
    k,
    x,
    z,
    W,
    H,
    zoom = 1,
    cx = 0,
    cz = 0,
    base = 12
  const px = ([a, b]) => [a * k + x, b * k + z]
  function fit(p) {
    const b = bounds(p.outline)
    cx = b.cx
    cz = b.cz
    base = Math.max(4, b.w, b.d)
    zoom = 1
  }
  function scale(n) {
    zoom = Math.max(0.15, Math.min(10, zoom * n))
  }
  function pan(a, b) {
    cx -= a / k
    cz -= b / k
  }
  function coord(e) {
    const r = canvas.getBoundingClientRect()
    return [(e.clientX - r.left - x) / k, (e.clientY - r.top - z) / k]
  }
  function snap(q, p, skip = false) {
    const step = zoom >= 2 ? 0.05 : 0.1
    const a = q.map((v) => Math.round(v / step) * step)
    if (skip) return a
    const r = nearest(p, a)
    return r.gap * k < 11 ? r.point : a
  }
  function hit(q, p) {
    const walls = edges(p)
    const i = p.outline.findIndex((a) => dist(a, q) * k < 10)
    if (i >= 0) return { type: 'vertex', i }
    for (const [j, w] of p.partitions.entries())
      for (const key of ['a', 'b']) if (dist(w[key], q) * k < 9) return { type: 'end', key, i: j }
    for (const [j, o] of p.openings.entries()) {
      const r = projectPoint(walls[o.wall], q)
      if (r.gap * k < 12 && Math.abs(r.at - o.at) < o.w / 2 + 0.05) return { type: 'opening', i: j }
    }
    const r = nearest(p, q)
    if (r.gap * k < 11) return { type: 'wall', i: r.wall }
  }
  function draw(p, selected, draft, hover, ghost) {
    const dpr = Math.min(devicePixelRatio, 2)
    W = canvas.clientWidth
    H = canvas.clientHeight
    canvas.width = W * dpr
    canvas.height = H * dpr
    g.scale(dpr, dpr)
    k = Math.max(1, ((Math.min(W, H) * 0.73) / base) * zoom)
    x = W / 2 - cx * k
    z = H / 2 - cz * k
    const ink = '#243e48',
      green = '#008b76',
      blue = '#2183be'
    function line(a, b, c, width = 1) {
      g.strokeStyle = c
      g.lineWidth = width
      g.beginPath()
      g.moveTo(...px(a))
      g.lineTo(...px(b))
      g.stroke()
    }
    function dot(a, c, r = 4) {
      g.beginPath()
      g.arc(...px(a), r, 0, Math.PI * 2)
      g.fillStyle = c
      g.fill()
    }
    const step = k > 80 ? 0.1 : k > 30 ? 0.5 : k > 10 ? 1 : 5
    for (let a = Math.floor(-x / k / step) * step; a < (W - x) / k; a += step)
      line([a, -z / k], [a, (H - z) / k], '#dfe5e5')
    for (let a = Math.floor(-z / k / step) * step; a < (H - z) / k; a += step)
      line([-x / k, a], [(W - x) / k, a], '#dfe5e5')
    g.font = '12px Segoe UI'
    g.textAlign = 'center'
    function label(a, b, s, side = 1) {
      const [u, v] = px(mix(a, b, 0.5))
      g.save()
      g.translate(u, v)
      let angle = Math.atan2(b[1] - a[1], b[0] - a[0])
      if (Math.abs(angle) > Math.PI / 2) {
        angle += Math.PI
        side *= -1
      }
      g.rotate(angle)
      if (side < 0) g.translate(0, 35)
      g.fillStyle = '#f8faf8'
      g.fillRect(-21, -26, 42, 16)
      g.fillStyle = ink
      g.fillText(s, 0, -14)
      g.restore()
    }
    if (!draft.redraw) {
      g.beginPath()
      p.outline.forEach((a) => g.lineTo(...px(a)))
      g.closePath()
      g.fillStyle = '#ffffffde'
      g.fill()
      if (p.stair) {
        const { x: X, z: Z, w, run } = p.stair
        const a = X - w / 2,
          b = X + w / 2,
          end = Z - run
        const n = Math.max(2, Math.round(run / 0.28))
        for (let j = 0; j <= n; j++) line([a, Z - (run * j) / n], [b, Z - (run * j) / n], '#ad8967', 1)
        for (const v of [a, b]) line([v, Z], [v, end], '#845238', 2)
        line([X, Z - 0.18], [X, end + 0.22], green, 2)
        for (const s of [-1, 1]) line([X, end + 0.22], [X + s * 0.21, end + 0.62], green, 2)
      }
      const walls = edges(p),
        sys = systems[p.system],
        thickness = (i) => Math.max(4, k * (i < p.outline.length ? sys.outer : sys.inner))
      g.lineCap = 'square'
      walls.forEach(({ a, b }, i) => {
        line(a, b, selected?.type === 'wall' && selected.i === i ? green : ink, thickness(i))
        if (
          dist(a, b) * k > 48 &&
          (i < p.outline.length || (selected?.type === 'wall' && selected.i === i))
        ) {
          const outside = i < p.outline.length ? Math.sign(area(p.outline)) : 1
          label(a, b, dist(a, b).toFixed(2).replace('.', ','), outside)
        }
      })
      g.lineCap = 'butt'
      p.openings.forEach((o, j) => {
        const { a, b } = walls[o.wall],
          L = dist(a, b),
          l = mix(a, b, (o.at - o.w / 2) / L),
          r = mix(a, b, (o.at + o.w / 2) / L)
        const c = selected?.type === 'opening' && selected.i === j ? '#d57523' : blue
        line(l, r, 'white', thickness(o.wall) + 2)
        if (o.kind === 'window') line(l, r, c, 3)
        else {
          const t = Math.atan2(b[1] - a[1], b[0] - a[0])
          line(l, [l[0] - o.w * Math.sin(t), l[1] + o.w * Math.cos(t)], c, 2)
          g.beginPath()
          g.arc(...px(l), o.w * k, t, t + Math.PI / 2)
          g.strokeStyle = c
          g.lineWidth = 1
          g.stroke()
        }
        dot(l, c, 2.5)
        dot(r, c, 2.5)
      })
      p.outline.forEach((a, i) => {
        dot(a, selected?.type === 'vertex' && selected.i === i ? green : ink, 5)
        dot(a, 'white', 2.5)
      })
      for (const w of p.partitions) {
        dot(w.a, green)
        dot(w.b, green)
      }
      if (selected?.type === 'wall') {
        const { a, b } = walls[selected.i]
        for (const [q, letter] of [
          [a, 'А'],
          [b, 'Б'],
        ]) {
          dot(q, green, 9)
          const [u, v] = px(q)
          g.fillStyle = 'white'
          g.fillText(letter, u, v + 4)
        }
      }
      if (cached !== p) {
        cached = p
        labels = rooms(p)
        if (Math.abs(labels.reduce((s, r) => s + r.size, 0) - Math.abs(area(p.outline))) > 0.001) labels = []
      }
      g.fillStyle = '#54737b'
      for (const { size, center, clearance } of labels)
        if (clearance * k > 28) {
          const [u, v] = px(center)
          g.fillText(
            size.toFixed(1).replace('.', ',') + ' м²',
            u,
            v + (dist(center, [0, 0]) * k < 28 ? 20 : 4),
          )
        }
      const [ox, oz] = px([0, 0])
      g.fillStyle = '#c96936'
      g.fillRect(ox - 4, oz - 1, 8, 2)
      g.fillRect(ox - 1, oz - 4, 2, 8)
    }
    const pts = draft.points
    pts.forEach((a, i) => {
      if (i) line(pts[i - 1], a, green, 3)
      dot(a, green, i ? 4 : 7)
    })
    if (ghost) {
      const { a, b } = edges(p)[ghost.wall],
        len = dist(a, b),
        pos = mix(a, b, ghost.at / len)
      line(
        mix(a, b, (ghost.at - ghost.w / 2) / len),
        mix(a, b, (ghost.at + ghost.w / 2) / len),
        ghost.error ? '#c45336' : green,
        8,
      )
      const [gx, gy] = px(pos)
      g.fillStyle = ghost.error ? '#a44224' : '#14675c'
      const text = ghost.error ? 'Нет места' : ghost.at.toFixed(2).replace('.', ',') + ' м от угла'
      const tx = Math.max(65, Math.min(W - 65, gx)),
        ty = gy < 80 ? gy + 42 : gy - 42
      g.fillRect(tx - 56, ty - 12, 112, 23)
      g.fillStyle = 'white'
      g.fillText(text, tx, ty + 4)
    } else if (hover) {
      dot(hover, green)
      if (pts.length) {
        const a = pts.at(-1)
        line(a, hover, green, 2)
        label(a, hover, dist(a, hover).toFixed(2).replace('.', ','))
      }
    }
    g.textAlign = 'left'
    g.fillStyle = ink
    const size = k < 15 ? 5 : k > 110 ? 0.2 : 1
    g.fillRect(15, H - 16, size * k, 2)
    g.fillText(size + ' м', 15, H - 22)
  }
  return {
    tolerance: () => Math.min(0.1, 6 / k),
    coord,
    fit,
    pan,
    scale,
    draw,
    hit,
    snap,
    near: (a, b) => dist(a, b) * k < 14,
  }
}
