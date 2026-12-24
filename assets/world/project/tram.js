import { railLine } from './rail.js'
export function tram(T, root, model) {
  const line = railLine(model.geo, model.ground)
  const car = new T.Group(),
    street = new T.Group()
  root.add(car, street)
  const steel = 0x485058,
    red = 0xb52e24,
    cream = 0xffe6b9,
    black = 0x202830,
    gold = 0xd4a15b
  const cube = new T.BoxGeometry(),
    cylinder = new T.CylinderGeometry(1, 1, 1, 24)
  const batches = new Map(),
    tmp = new T.Object3D()
  let parent = street
  function add(x, y, z, w, h, d, color, ry = 0, rx = 0, rz = 0, type = 'solid', geom = cube) {
    const id = parent.id + '-' + type + '-' + geom.id
    if (!batches.has(id)) batches.set(id, { parent, type, geom, list: [] })
    tmp.position.set(x, y, z)
    tmp.rotation.set(rx, ry, rz, 'YXZ')
    tmp.scale.set(w, h, d)
    tmp.updateMatrix()
    batches.get(id).list.push([tmp.matrix.clone(), new T.Color(color)])
  }
  function link(a, b, w, h, color, type) {
    const v = new T.Vector3(...b).sub(new T.Vector3(...a))
    add(
      ...a.map((x, i) => (x + b[i]) / 2),
      w,
      h,
      v.length() + 0.007,
      color,
      Math.atan2(v.x, v.z),
      -Math.atan2(v.y, Math.hypot(v.x, v.z)),
      0,
      type,
    )
  }
  function offset(o, l, h) {
    return [o.p[0] + l * o.v, o.p[1] + h, o.p[2] - l * o.u]
  }
  const textures = []
  function sign(text, w, h, x, y, z, angle, bg = '#17282e', fg = '#ffebc1') {
    const canvas = document.createElement('canvas')
    canvas.width = 512
    canvas.height = Math.round((512 * h) / w)
    const c = canvas.getContext('2d')
    c.fillStyle = bg
    c.fillRect(0, 0, 512, canvas.height)
    c.fillStyle = fg
    c.font = 'bold ' + Math.round(canvas.height * 0.83) + 'px Arial'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText(text, 256, canvas.height * 0.54, 476)
    const map = new T.CanvasTexture(canvas)
    map.colorSpace = T.SRGBColorSpace
    textures.push(map)
    const mesh = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map }))
    mesh.position.set(x, y, z)
    mesh.rotation.y = angle
    parent.add(mesh)
  }
  for (const [j, r] of line.paths.entries()) {
    const count = Math.ceil(r.length / 0.81)
    for (let i = 0; i < count; i++) {
      const a = r.pose((i * r.length) / count),
        b = r.pose(((i + 1) * r.length) / count)
      for (const k of [-0.76, 0.76]) {
        link(offset(a, k, -0.016), offset(b, k, -0.016), 0.132, 0.039, 0x353a41)
        link(offset(a, k, 0.009), offset(b, k, 0.009), 0.069, 0.023, 0xb7bec0)
      }
      link(offset(a, 0, 5.48), offset(b, 0, 5.48), 0.033, 0.036, 0x312f30)
    }
    if (j === 0 || j === 3) {
      for (let t = 7; t < r.length; t += j ? 51 : 21) {
        const o = r.pose(t),
          k = j ? 1 : Math.round(t / 21) % 2 ? 1 : -1
        const a = offset(o, k * 5.25, 0),
          b = offset(o, k * 5.25, 6.43)
        a[1] = model.ground(a[0], a[2]) - 0.45
        link(a, b, 0.137, 0.137, steel)
        link(offset(o, k * 5.25, 5.74), offset(o, -k * 0.32, 5.74), 0.076, 0.071, steel)
        link(offset(o, k * 5.25, 6.28), offset(o, k * 0.36, 5.74), 0.027, 0.03, steel)
        link(offset(o, 0, 5.74), offset(o, 0, 5.48), 0.045, 0.047, black)
        add(...offset(o, k * 4.25, 5.56), 0.62, 0.16, 0.47, steel)
        add(...offset(o, k * 4.25, 5.43), 0.48, 0.124, 0.372, 0xffdb89, 0, 0, 0, 'lit')
      }
    }
  }
  const stop = line.paths[0].pose(65)
  for (const k of [-1, 1]) {
    const p = offset(stop, k * 4.87, 0)
    add(p[0], p[1] + 1.46, p[2], 0.062, 3.55, 0.062, steel)
    for (const flip of [0, Math.PI])
      sign('Т   2', 1.09, 0.55, p[0], p[1] + 3.05, p[2], flip, '#17415c', '#fff4da')
  }
  parent = car
  // Local +Z points towards the cab.
  add(0, 0.69, 0, 2.18, 0.43, 10.64, black)
  add(0, 0.96, 0, 2.43, 0.17, 11.38, 0x71503c)
  add(0, 3.32, 0, 2.51, 0.169, 11.51, cream)
  add(0, 3.465, 0, 2.29, 0.135, 11.18, 0xcac1a9)
  add(0, 3.585, -2.62, 1.31, 0.155, 2.23, steel)
  for (const k of [-1, 1]) {
    const x = k * 1.186
    add(x, 1.34, 0, 0.099, 1.068, 11.39, red)
    add(x, 1.785, 0, 0.115, 0.091, 11.422, cream)
    add(x, 3.094, 0, 0.116, 0.317, 11.377, cream)
    add(x, 0.878, 0, 0.125, 0.11, 11.366, 0xf2bc76)
    for (let i = 0; i < 10; i++) {
      const z = (i - 4.5) * 1.12,
        door = k === -1 && (i === 0 || i === 9)
      add(x, 2.416, z, 0.031, 1.073, 1.074, 0x8db7bd, 0, 0, 0, 'glass')
      add(x, 2.4, z - 0.56, 0.127, 1.23, 0.084, cream)
      add(x, 2.721, z, 0.091, 0.044, 1.12, steel)
      if (door) {
        add(x - 0.074, 1.33, z, 0.067, 1.023, 1.1, cream)
        add(x - 0.077, 1.915, z, 0.076, 2.177, 0.066, black)
      }
      if (i > 0 && i < 9) {
        add(k * 0.808, 1.219, z, 0.082, 0.39, 0.082, black)
        add(k * 0.808, 1.48, z, 0.62, 0.146, 0.543, 0x7d3824)
        add(k * 0.808, 1.804, z - 0.242, 0.626, 0.655, 0.105, 0x9b4726, 0, -0.106)
        if (i % 2 === 0) add(k * 0.427, 2.126, z - 0.24, 0.035, 2.18, 0.035, gold)
      }
    }
    add(x, 2.39, 5.6, 0.14, 1.29, 0.136, cream)
    add(k * 0.471, 3.059, 0, 0.044, 0.044, 10.33, gold)
    for (const z of [-3.88, -2.02, 2.02, 3.88]) {
      add(k * 0.76, 0.362, z, 0.35, 0.163, 0.35, black, 0, 0, Math.PI / 2, 'solid', cylinder)
      add(k * 0.867, 0.362, z, 0.211, 0.049, 0.211, steel, 0, 0, Math.PI / 2, 'solid', cylinder)
    }
    const z = k * 5.65
    add(0, 1.332, z, 2.434, 1.058, 0.132, red)
    add(0, 1.784, z, 2.46, 0.11, 0.162, cream)
    add(0, 0.798, z, 2.56, 0.214, 0.317, black)
    add(0, 2.408, z, 2.34, 1.134, 0.043, 0xa0c1c5, 0, 0, 0, 'glass')
    for (const x of [-1.144, 0, 1.144]) add(x, 2.43, z, 0.082, 1.194, 0.127, cream)
    add(0, 3.104, z, 2.46, 0.419, 0.171, cream)
    sign(k === 1 ? '2   ВОЛКОВА' : '2   КРЕМЛЬ', 1.892, 0.368, 0, 3.094, k * 5.748, k === 1 ? 0 : Math.PI)
    for (const side of [-1, 1]) {
      add(
        0.832 * side,
        1.253,
        z + k * 0.099,
        0.146,
        0.095,
        0.146,
        black,
        0,
        Math.PI / 2,
        0,
        'solid',
        cylinder,
      )
      add(
        0.832 * side,
        1.253,
        z + k * 0.154,
        0.109,
        0.038,
        0.109,
        k > 0 ? 0xffe087 : 0xff352a,
        0,
        Math.PI / 2,
        0,
        'lit',
        cylinder,
      )
    }
    for (let i = -2; i <= 2; i++) add(0, 1.275 + i * 0.074, z + k * 0.094, 0.64, 0.029, 0.052, 0xf4ca94)
  }
  for (const x of [-0.49, 0.49]) {
    link([x, 3.54, 0.18], [x, 4.52, -0.712], 0.066, 0.054, steel)
    link([x, 4.52, -0.712], [x, 5.455, 0.18], 0.066, 0.054, steel)
    link([x, 3.54, 0.18], [x, 4.52, 0.977], 0.066, 0.054, steel)
    link([x, 4.52, 0.977], [x, 5.455, 0.18], 0.066, 0.054, steel)
  }
  add(0, 5.455, 0.18, 1.896, 0.066, 0.136, black)
  for (let i = -2; i <= 2; i++) add(0, 3.205, i * 2, 0.294, 0.046, 1.283, 0xffde9a, 0, 0, 0, 'lit')
  add(0, 1.63, 5.284, 2.204, 0.311, 0.564, steel)
  for (let i = 0; i < 8; i++) add(-0.68 + i * 0.185, 1.804, 5.108, 0.088, 0.045, 0.089, i % 2 ? gold : black)

  sign('2    АЙВАЗОВСКОГО', 1.825, 0.284, 0, 3.073, 5.55, Math.PI)
  let panes
  for (const z of [-3, 0, 3]) {
    const lamp = new T.PointLight(0xffb965, 4, 4.7)
    lamp.position.set(0, 2.86, z)
    car.add(lamp)
  }
  for (const { parent, type, geom, list } of batches.values()) {
    const mat =
      type === 'lit'
        ? new T.MeshBasicMaterial()
        : new T.MeshStandardMaterial(
            type === 'glass'
              ? { transparent: true, opacity: 0.18, depthWrite: false, side: T.DoubleSide }
              : { roughness: 0.82 },
          )
    if (type === 'glass') panes = mat
    const mesh = new T.InstancedMesh(geom, mat, list.length)
    list.forEach(([matrix, color], i) => {
      mesh.setMatrixAt(i, matrix)
      mesh.setColorAt(i, color)
    })
    parent.add(mesh)
  }
  function move(o) {
    car.position.set(...o.p)
    car.rotation.set(-Math.atan(o.slope), Math.atan2(o.u, o.v), 0, 'YXZ')
  }
  move(line.sample(0))
  return {
    line,
    move,
    update(light, walking) {
      car.visible = !walking
      panes.emissive.setHex(0xff9d3e)
      panes.emissiveIntensity = 1 - light
      panes.opacity = 0.16 + (1 - light) * 0.21
    },
    dispose() {
      textures.forEach((t) => t.dispose())
      car.traverse((o) => {
        if (o.isInstancedMesh) o.dispose()
      })
      street.traverse((o) => {
        if (o.isInstancedMesh) o.dispose()
      })
    },
  }
}
