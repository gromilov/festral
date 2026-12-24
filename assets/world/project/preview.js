import { views } from './evening.js'
import { createWorld } from '../src/core.js'
import { construct } from './construction.js'
import { bounds } from './plan.js'
export function preview(canvas, onPick, onRotate, onContext) {
  const engine = createWorld({ canvas, builders: { construct }, shadows: false }),
    run = engine.dispatch
  let yaw = 26,
    pitch = 49,
    zoom = 1,
    daylight = 1,
    m,
    drag,
    start,
    moved
  function view() {
    const { cx, cz, w, d } = bounds(m.plan.outline),
      h = m.h * (m.cut ? 1 : m.levels)
    const ratio = canvas.clientWidth / Math.max(1, canvas.clientHeight)
    const carved = !m.cut && !!m.plan.decor
    const total =
      h + (carved ? (m.plan.decor.rise ?? Math.min(w, d) * 0.19) + (m.plan.decor.spire ?? 0.5) + 0.55 : 0)
    const a = (yaw * Math.PI) / 180,
      e = (pitch * Math.PI) / 180
    const width = Math.abs(Math.cos(a)) * w + Math.abs(Math.sin(a)) * d
    const depth = Math.abs(Math.sin(a)) * w + Math.abs(Math.cos(a)) * d
    return {
      mode: 'orbit',
      yaw,
      pitch,
      target: [cx, carved ? total / 2 - 0.42 : h / 2, cz],
      span: carved
        ? Math.max((width + 1.6) / Math.max(0.05, ratio), total * Math.cos(e) + depth * Math.sin(e) + 1.85) *
          zoom
        : ((Math.hypot(w, d) + h * 0.65) * 1.13 * zoom) / Math.max(0.05, Math.min(1, ratio)),
    }
  }
  function orbit() {
    run({ op: 'camera', view: view() })
  }
  canvas.onpointerdown = (e) => {
    if (e.button !== 0) return
    start = drag = e
    moved = false
    canvas.setPointerCapture(e.pointerId)
  }
  canvas.onpointermove = (e) => {
    if (drag) {
      if (!moved) {
        if (Math.hypot(e.clientX - start.clientX, e.clientY - start.clientY) < 4) return
        moved = true
        onRotate()
      }
      yaw -= (e.clientX - drag.clientX) * 0.5
      pitch = Math.max(2, Math.min(89, pitch + (e.clientY - drag.clientY) * 0.45))
      drag = e
      orbit()
    }
  }
  canvas.onpointerup = (e) => {
    if (!drag || moved || e.button !== 0) return
    pick(e, false)
  }
  canvas.oncontextmenu = (e) => {
    e.preventDefault()
    pick(e, true)
  }
  function pick(e, context) {
    const r = canvas.getBoundingClientRect(),
      x = (e.clientX - r.left) / r.width,
      y = (e.clientY - r.top) / r.height
    if (x < 0 || x > 1 || y < 0 || y > 1) return
    const result = run({ op: 'pick', x, y }),
      part = result?.part
    const hit = /^(opening|wall|furniture)-(\d+)$/.exec(part)
    const selected = hit ? { type: hit[1], i: Number(hit[2]) } : null
    if (context || selected) onContext(e, selected, result && [result.point[0], result.point[2]])
    else onPick(selected)
  }
  canvas.onlostpointercapture = () => (drag = null)
  canvas.onwheel = (e) => {
    e.preventDefault()
    zoom = Math.min(4, Math.max(0.2, zoom * Math.exp(e.deltaY * 0.001)))
    orbit()
  }
  return {
    daylight(value) {
      daylight = value
      canvas.parentElement.style.background = value < 0.5 ? 'linear-gradient(155deg,#253347,#665143)' : ''
      run({ op: 'light', value })
    },
    show(model, mode, selected) {
      if (!m && model.plan.decor) {
        yaw = ['classic', 'merchant'].includes(model.plan.finish) ? -18 : 21
        pitch = 12
      }
      if (mode !== 'whole' && (!m || !m.cut)) {
        pitch = 66
        yaw = 10
        zoom = 0.8
      }
      if (mode === 'whole' && m?.cut) {
        pitch = 12
        yaw = ['classic', 'merchant'].includes(model.plan.finish) ? -18 : 21
        zoom = 1
      }
      m = {
        ...model,
        preview: true,
        upper: mode === 'upper',
        selected,
        cut: mode !== 'whole' || model.plan.type === 'flat',
        structure: mode === 'structure',
      }
      run({
        op: 'resize',
        width: canvas.clientWidth || 1,
        height: canvas.clientHeight || 1,
        pixelRatio: Math.min(devicePixelRatio, 1.8),
      })
      run({
        op: 'load',
        world: {
          version: 1,
          light: daylight,
          objects: [{ id: 'house', type: 'construct', params: m }],
          camera: view(),
        },
      })
    },
    visit(f) {
      const cat = f.kind === 'cat',
        a = (f.turn * Math.PI) / 2
      if (Object.hasOwn(views, f.kind)) {
        const [, x, z, h, yaw, pitch, fov] = views[f.kind]
        run({
          op: 'camera',
          view: {
            mode: 'walk',
            target: [
              f.x + x * Math.cos(a) - z * Math.sin(a),
              (f.floor + (f.kind === 'loft' ? 1 : 0)) * m.h + h,
              f.z + x * Math.sin(a) + z * Math.cos(a),
            ],
            span: 5,
            pitch,
            yaw: yaw + f.turn * 90,
            fov,
          },
        })
        return
      }
      const x = cat ? -0.58 : -1.55,
        z = cat ? -1.42 : -2.42
      run({
        op: 'camera',
        view: {
          mode: 'walk',
          target: [
            f.x + x * Math.cos(a) - z * Math.sin(a),
            f.floor * m.h + (cat ? 1.52 : 1.66),
            f.z + x * Math.sin(a) + z * Math.cos(a),
          ],
          span: 5,
          pitch: cat ? -11 : -17,
          yaw: 180 - (cat ? 20 : 30) + f.turn * 90,
          fov: cat ? 44 : 62,
        },
      })
    },
    front() {
      yaw = 0
      pitch = m.plan.decor ? 0 : 4
      zoom = m.plan.decor ? 1 : 0.85
      orbit()
    },
    reset() {
      yaw = m?.plan.decor ? (['classic', 'merchant'].includes(m.plan.finish) ? -18 : 21) : 26
      pitch = m?.plan.decor ? 12 : 49
      zoom = 1
      orbit()
    },
    dispose: () => engine.dispose(),
  }
}
