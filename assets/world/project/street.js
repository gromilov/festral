import map from './volkova.json' with { type: 'json' }

// Approximate centres in metres east/south of #42. PastVu IDs denote
// camera views, never the coordinates of the building itself.
// number, x, z, yaw, frontage, depth, storeys, primary view
const archive = [
  [30, -101, 73, -146, 12, 12, 2, 2219550],
  [32, -74, 54, -146, 14, 12, 2, 745814],
  [41, -42, -3, 35, 10, 12, 2, 710034],
  [44, 16, -12, -145, 8, 11, 1, 710031],
  [50, 126.5, -79, -145, 10, 19, 1, 711150],
  [58, 231, -131, -90, 10, 13, 1, 710051],
  [60, 232, -177, -90, 11, 14, 1, 710054],
  [61, 203, -196, 90, 8, 13, 1, 710052],
  [62, 231, -198, -90, 8, 12, 1, 710063],
  [63, 204, -216, 90, 9, 11, 1, 710066],
  ['64/12', 232, -219, -90, 14, 14, 2, 710068],
  ['66А', 231, -263, -90, 8, 13, 2, 710076],
  [69, 201, -302, 89, 8, 12, 1, 710845],
  ['70, флигель', 228, -301, -92, 8, 10, 1, 710842],
  [70, 229, -322, -92, 12, 14, 2, 710847],
  [71, 200, -320, 88, 12, 13, 2, 710846],
  [73, 199, -336, 88, 17, 14, 2, 710848],
  [75, 197, -399, 88, 14, 13, 2, 710857],
].map(([address,x,z,yaw,w,d,levels,view],i)=>({
  address,x,z,yaw,w,d,levels,view,
  paint:['#796052','#59746e','#956444','#8b7861','#795241'][i%5],
}))
const views = {39:710034,42:711148,43:710032,45:710032,46:710031,
  47:710034,49:710034,53:2570656,56:745805,66:710074,68:710843}
// Unidentified scenery is opt-in and separate from the photographic study.
const studies = [
  [36, -59, 35],
  [52, -70, 35],
  [76, -45, -145],
  [93, -57, -145],
  [142, -100, -145],
  [122, -119, 35],
  [141, -131, 35],
  [160, -146, 35],
  [179, -160, 35],
  [195, -174, 35],
  [187, -247, 0],
  [165, -248, 0],
].map(([x, z, yaw], i) => ({
  x,
  z,
  yaw,
  w: 10 + (i % 3) * 1.1,
  d: 9 + (i % 4),
  levels: i % 3 === 0 ? 1 : 2,
  brick: i === 5 || i === 13,
  paint: ['#587574', '#8e5839', '#934336', '#66674f', '#ae8051', '#43616c'][i % 6],
}))
export function eligible(data) {
  return data.markers.some(
    (m) =>
      Math.abs(m.lat - map.origin.lat) < 0.00025 &&
      Math.abs(m.lon - map.origin.lon) < 0.0004 &&
      /Волкова[ -]+42$/i.test(m.folder),
  )
}
export function streetData(data, extras, projection) {
  const geo = projection(map.origin)
  const markers = [...map.houses, ...archive, ...(extras ? studies : [])].map((h, i) => {
    const n = h.address,
      key = n === '19Л' ? 'Лесгафта 19' : 'Волкова ' + n
    const original =
      n && data.markers.find((m) => m.folder.replaceAll('-', ' ').toLowerCase() === key.toLowerCase())
    const full = original?.model?.plan
    const title = n ? key : 'Эскиз ' + (i - map.houses.length - archive.length + 1)
    // Leave space for the lost 66А frontage between the two surviving houses.
    const adjusted = n === 68 ? {z:-273.5} : {}
    const model = full
      ? original.model
      : { kind: 'house', ...h, h: h.levels === 1 ? 3.9 : 3.37, facade: true }
    return {
      ...(original || {}),
      ...(!full ? geo.ll(h.x, adjusted.z ?? h.z) : {}),
      folder: original?.folder || 'street-' + i,
      title,
      model,
      virtual: !original,
      approx: !n,
      historical: !!h.view && !full,
      view: h.view || views[n],
      sourceId: h.id,
    }
  })
  return { ...data, markers, missing: [] }
}
export function pathFor(geo) {
  const [x, z] = geo.xy(map.origin)
  const points = [
    [-74, 37],
    [-29, 6],
    [1, -15],
    [61, -57],
    [106, -90],
    [132, -108],
    [194, -154],
    [212, -168],
    [218, -177],
    [217, -224],
    [218, -232],
    [227, -234],
    [254, -233],
  ].map(([u, v]) => [x + u, z + v])
  const lengths = [0]
  for (let i = 1; i < points.length; i++)
    lengths.push(
      lengths[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]),
    )
  const total = lengths.at(-1)
  function pos(t) {
    const i = Math.max(
      1,
      lengths.findIndex((l) => l >= Math.min(t, total)),
    )
    return points[i - 1].map(
      (p, j) =>
        p +
        ((points[i][j] - p) * (Math.min(total, Math.max(0, t)) - lengths[i - 1])) /
          (lengths[i] - lengths[i - 1]),
    )
  }
  return {
    total,
    pos,
    sample(t) {
      const [X, Z] = pos(t),
        [u, v] = pos(t + 10),
        [a, b] = pos(t - 3)
      let yaw = (Math.atan2(u - a, b - v) * 180) / Math.PI
      const pan = (at, r) => Math.max(0, 1 - Math.abs(at - t) / r)
      yaw += 50 * pan(73, 24) - 32 * pan(135, 25) - 45 * pan(total - 38, 16) - 90 * pan(total, 23)
      return { x: X, z: Z, yaw, pitch: 6 }
    },
  }
}

