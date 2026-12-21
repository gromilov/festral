import { createWorld } from '../src/core.js'
import { construct } from './construction.js'
import { bounds } from './plan.js'
export function preview(canvas, onPick, onRotate, onContext) {
  const engine = createWorld({ canvas, builders: { construct }, shadows: false }),
    run = engine.dispatch
  let yaw = 26,
    pitch = 49,
    zoom = 1,
    m,
    drag,
    start,
    moved
  function view() {
    const { cx, cz, w, d } = bounds(m.plan.outline),
      h = m.h * (m.cut ? 1 : m.levels)
    const ratio = canvas.clientWidth / Math.max(1, canvas.clientHeight)
    return {
      mode: 'orbit',
      yaw,
      pitch,
      target: [cx, h / 2, cz],
      span: ((Math.hypot(w, d) + h * 0.65) * 1.13 * zoom) / Math.max(0.05, Math.min(1, ratio)),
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
    const hit = /^(opening|wall)-(\d+)$/.exec(part)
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
    show(model, mode, selected) {
      m = {
        ...model,
        preview: true,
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
        world: { version: 1, objects: [{ id: 'house', type: 'construct', params: m }], camera: view() },
      })
    },
    front() {
      yaw = 0
      pitch = 4
      zoom = 0.85
      orbit()
    },
    reset() {
      yaw = 26
      pitch = 49
      zoom = 1
      orbit()
    },
    dispose: () => engine.dispose(),
  }
}
