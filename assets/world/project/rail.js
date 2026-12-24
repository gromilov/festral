// Metres relative to the Volкова 42 marker. The two turnouts are interpretive.
export function railLine(geo, ground) {
  const [x, z] = geo.xy({ lat: 55.784834, lon: 49.140304 })
  const junction = [106, -90]
  const along = (t) => [106 + 0.814 * t, -90 - 0.581 * t],
    cross = (t) => [106 + 0.56 * t, -90 + 0.8285 * t]
  function curve(a, b, c, n = 32) {
    return Array.from({ length: n + 1 }, (_, i) =>
      a.map((v, k) => v * (1 - i / n) ** 2 + ((2 * b[k] * i) / n) * (1 - i / n) + c[k] * (i / n) ** 2),
    )
  }
  const main = [
    [217, -281],
    [217, -234],
    ...curve([217.8, -194], [219, -172], [201, -160]),
    [194, -154],
    [132, -108],
    along(17),
  ]
  function track(points) {
    const ps = points.map(([u, v]) => [x + u, z + v]),
      ds = [0]
    for (let i = 1; i < ps.length; i++)
      ds.push(ds.at(-1) + Math.hypot(ps[i][0] - ps[i - 1][0], ps[i][1] - ps[i - 1][1]))
    const length = ds.at(-1)
    function pos(s) {
      let lo = 0,
        hi = ps.length - 1
      while (hi - lo > 1) {
        let i = (lo + hi) >> 1
        if (ds[i] <= s) lo = i
        else hi = i
      }
      const t = (s - ds[lo]) / (ds[hi] - ds[lo])
      const X = ps[lo][0] + t * (ps[hi][0] - ps[lo][0]),
        Z = ps[lo][1] + t * (ps[hi][1] - ps[lo][1])
      return [X, ground(X, Z) + 0.183, Z]
    }
    function pose(s, base = 0.18) {
      const a = pos(s - base),
        b = pos(s + base)
      const dx = b[0] - a[0],
        dz = b[2] - a[2],
        d = Math.hypot(dx, dz)
      return { p: a.map((v, i) => (v + b[i]) / 2), u: dx / d, v: dz / d, slope: (b[1] - a[1]) / d }
    }
    return { length, pos, pose }
  }
  const first = curve(along(17), junction, cross(-17)),
    last = curve(cross(17), junction, along(17))
  const paths = [track(main), track(first), track(last), track([cross(-33), cross(33)])]
  const runs = [
    track([...main, ...first.slice(1), cross(-33)]),
    paths[3],
    track([cross(33), ...last, ...main.slice(0, -1).reverse()]),
  ]
  const legs = runs.map((r, i) => {
    const start = i === 0 ? 65 : 7,
      end = r.length - (i === 2 ? 13 : 7),
      len = end - start
    const speed = i === 1 ? 3.5 : 6.25,
      ramp = 4,
      travel = len / speed + ramp
    return { r, start, len, speed, travel, ramp, duration: travel + 3 }
  })
  const duration = legs.reduce((s, l) => s + l.duration, 0)
  function sample(time) {
    let i = 0,
      t = Math.min(time, duration)
    while (i < 2 && t >= legs[i].duration) t -= legs[i++].duration
    const { r, start, len, speed, travel, ramp } = legs[i]
    const q = Math.max(0, Math.min(t - 3, travel))
    const dist =
      q < ramp
        ? (speed * q * q) / (2 * ramp)
        : q > travel - ramp
          ? len - (speed * (travel - q) ** 2) / (2 * ramp)
          : speed * (q - ramp / 2)
    const s = start + dist,
      o = r.pose(s, 2.95)
    if (i === 1) {
      o.u *= -1
      o.v *= -1
      o.slope *= -1
    }
    return {
      ...o,
      leg: i,
      speed: Math.max(0, speed * Math.min(1, q / ramp, (travel - q) / ramp)),
      distance: dist,
      wait: t < 3,
      done: time >= duration,
    }
  }
  return { paths, duration, sample }
}
