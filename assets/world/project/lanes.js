// Gates follow gaps on the same side of the street, never span a crossroads.
export function streetscape({ sites, ground, land }) {
  const at = (m, side) => {
    const p = m.model,
      a = (p.yaw * Math.PI) / 180
    const x = p.plan
      ? side > 0
        ? Math.max(...p.plan.outline.map((q) => q[0]))
        : Math.min(...p.plan.outline.map((q) => q[0]))
      : (side * p.w) / 2
    const z = p.plan ? Math.max(...p.plan.outline.filter((q) => q[0] === x).map((q) => q[1])) : p.d / 2
    return [m.x + Math.cos(a) * x + Math.sin(a) * z, m.z - Math.sin(a) * x + Math.cos(a) * z]
  }
  const gates = []
  for (const m of sites) {
    const [x, z] = at(m, 1),
      a = (m.model.yaw * Math.PI) / 180
    const next = sites
      .filter((n) => n !== m && Math.cos(a - (n.model.yaw * Math.PI) / 180) > 0.925)
      .map((n) => {
        const [u, v] = at(n, -1),
          dx = u - x,
          dz = v - z
        return { u, v, len: Math.hypot(dx, dz), across: dx * Math.cos(a) - dz * Math.sin(a) }
      })
      .filter((q) => q.len < 26 && q.across > q.len * 0.68)
      .sort((a, b) => a.len - b.len)[0]
    if (!next || next.len < 1) continue
    const { u, v, len } = next
    let clear = true
    for (let j = 0; j <= len; j++) {
      const X = x + ((u - x) * j) / len,
        Z = z + ((v - z) * j) / len
      for (const [A, B, C, D, w] of land?.roads || []) {
        const dx = C - A,
          dz = D - B,
          t = Math.min(1, Math.max(0, ((X - A) * dx + (Z - B) * dz) / (dx * dx + dz * dz || 1)))
        if (Math.hypot(X - A - t * dx, Z - B - t * dz) < w / 2 + 0.24) clear = false
      }
    }
    if (clear) gates.push([x, z, u, v, len, ground(x, z), ground(u, v)])
  }
  return { id: 'street-fences', position: [0, 0, 0], type: 'yards', params: { gates } }
}
export function yards({ gates }, box) {
  for (const [x, z, u, v, len, Y, H] of gates) {
    const a = Math.atan2(z - v, u - x),
      count = Math.ceil(len / 0.185)
    function put(t, y, w, h, d, c, rot = 0) {
      box(
        x + ((u - x) * t) / len,
        Y + ((H - Y) * t) / len + y,
        z + ((v - z) * t) / len,
        w,
        h,
        d,
        c,
        0,
        rot,
        null,
        false,
        a,
      )
    }
    for (let i = 0; i < count; i++) {
      const t = ((i + 0.5) * len) / count,
        door = len > 4 && Math.abs(t - len / 2) < 1.72
      put(
        t,
        door ? 0.995 : 0.783,
        len / count - 0.009,
        door ? 2.36 : 1.946,
        0.118,
        door ? '#633c2b' : i % 3 ? '#86553a' : '#905e40',
      )
    }
    const n = Math.ceil(len / 2.5)
    for (let i = 0; i <= n; i++) {
      const t = (i * len) / n
      if (len > 4 && Math.abs(t - len / 2) < 1.84) continue
      put(t, 0.86, 0.206, 2.13, 0.207, '#52372d')
      put(t, 1.94, 0.271, 0.106, 0.271, '#ebdfce')
    }
    if (len > 4) {
      for (const k of [-1, 1]) {
        put(len / 2 + k * 1.72, 1.08, 0.22, 2.5, 0.216, '#50342a')
        put(len / 2 + k * 0.885, 2.34, 1.96, 0.144, 0.461, '#473930', -k * 0.131)
        put(len / 2 + k * 0.86, 1.055, 1.72, 0.079, 0.159, '#b8814e', k * 0.621)
      }
      put(len / 2, 1.014, 0.055, 2.29, 0.165, '#37261d')
    }
  }
}
