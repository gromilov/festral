import { edges, dist, projectPoint } from './plan.js'
import { resizeWall, moveJoint } from './wall-edit.js'
import { icon } from './controls.js'

// Dimensions in metres. Only geometry is stored in the plan.
const sizes = {
  door: [
    ['Входная', 0.9, 2.1],
    ['Широкая входная', 1.4, 2.1],
    ['Санузел', 0.6, 2],
    ['Межкомнатная', 0.8, 2],
    ['Широкая межкомнатная', 0.9, 2.1],
    ['Двойной проём', 1.4, 2],
  ],
  window: [
    ['Малое', 0.6, 0.6, 1.4],
    ['Узкое', 0.8, 1.3, 0.85],
    ['Высокое', 1.05, 1.65, 0.85],
    ['Стандартное', 1.2, 1.3, 0.85],
    ['Широкое', 1.5, 1.35, 0.85],
    ['Панорамное', 2.4, 1.8, 0.4],
  ],
}
const fmt = (v) => v.toFixed(2).replace('.', ',')
export function elementMenu(host) {
  const dock = document.createElement('div')
  dock.className = 'element-menu'
  dock.hidden = true
  dock.innerHTML = '<div class="strip" role="toolbar"></div><form hidden></form>'
  host.append(dock)
  const bar = dock.firstChild,
    form = dock.lastChild
  function close() {
    dock.hidden = true
    form.hidden = true
  }
  host.addEventListener(
    'pointerdown',
    (e) => {
      if (!e.composedPath().includes(dock)) close()
    },
    true,
  )
  host.addEventListener(
    'wheel',
    (e) => {
      if (!e.composedPath().includes(dock)) close()
    },
    true,
  )
  dock.oncontextmenu = (e) => e.preventDefault()
  function show(e, p, sel, q, api) {
    close()
    const { type, i } = sel,
      n = p.outline.length,
      wall = type === 'wall' ? edges(p)[i] : null
    const opening = type === 'opening' ? p.openings[i] : null
    const joint = type === 'vertex' ? p.outline[i] : type === 'end' ? p.partitions[i][sel.key] : null
    const title = wall
      ? i < n
        ? 'Наружная стена'
        : 'Перегородка'
      : opening
        ? opening.kind === 'door'
          ? 'Дверь'
          : 'Окно'
        : 'Точка стены'
    const hit = wall ? { ...projectPoint(wall, q), wall: i } : null
    bar.replaceChildren()
    bar.setAttribute('aria-label', title)
    let current
    function position() {
      const r = host.getBoundingClientRect(),
        width = bar.offsetWidth,
        h = bar.offsetHeight
      const x = e.clientX - r.left,
        y = e.clientY - r.top
      const left = Math.max(6, Math.min(x - width / 2, r.width - width - 6))
      const below = y < r.height / 2
      const top = below ? y + 22 : y - h - 22
      dock.style.left = left + 'px'
      dock.style.top = top + host.scrollTop + 'px'
      if (form.hidden) return
      const down = r.height - top - h - 12,
        up = top - 12
      const expandDown = down >= up
      form.style.width = Math.min(298, r.width - 12) + 'px'
      form.style.maxHeight = Math.max(85, expandDown ? down : up) + 'px'
      form.style.top = expandDown ? 'calc(100% + 6px)' : 'auto'
      form.style.bottom = expandDown ? 'auto' : 'calc(100% + 6px)'
      const center = current ? current.offsetLeft + current.offsetWidth / 2 : width / 2
      form.style.left =
        Math.max(
          6 - left,
          Math.min(center - form.offsetWidth / 2, r.width - 6 - left - form.offsetWidth),
        ) + 'px'
    }
    function action(k, text, fn, red = false) {
      const b = document.createElement('button')
      b.type = 'button'
      b.innerHTML = icon(k)
      b.setAttribute('aria-label', text)
      b.dataset.tip = text
      if (red) b.className = 'danger'
      b.onclick = () => fn(b)
      bar.append(b)
      return b
    }
    function finish(ok) {
      if (ok !== false) close()
    }
    function panel(b, heading) {
      if (current) current.setAttribute('aria-expanded', 'false')
      if (current === b && !form.hidden) {
        current = null
        form.hidden = true
        return false
      }
      current = b
      b.setAttribute('aria-expanded', 'true')
      form.innerHTML =
        '<strong></strong><div class="edit-fields"></div><div class="edit-error" role="alert"></div>'
      form.querySelector('strong').textContent = heading
      form.hidden = false
      form.scrollTop = 0
      form.onsubmit = (event) => event.preventDefault()
      position()
      return true
    }
    function field(name, text, v) {
      const l = document.createElement('label')
      l.textContent = text
      const input = document.createElement('input')
      input.type = 'number'
      input.name = name
      input.value = +v.toFixed(3)
      input.step = 'any'
      input.required = true
      l.append(input)
      form.querySelector('.edit-fields').append(l)
    }
    function submit(fn) {
      const b = document.createElement('button')
      b.className = 'apply'
      b.type = 'submit'
      b.textContent = 'Применить'
      form.append(b)
      form.onsubmit = (event) => {
        event.preventDefault()
        finish(fn(Object.fromEntries(new FormData(form))))
      }
      const input = form.querySelector('input')
      input.focus({ preventScroll: true })
      input.select()
    }
    function dimensions(b) {
      if (!panel(b, title + ' · размеры')) return
      if (wall) {
        field('length', 'Длина, м', dist(wall.a, wall.b))
        form
          .querySelector('.edit-fields')
          .insertAdjacentHTML(
            'beforeend',
            '<label>Закрепить<select name="anchor"><option value="a">Точку А</option><option value="b">Точку Б</option></select></label>',
          )
      } else if (opening) {
        field('w', 'Ширина, м', opening.w)
        field('h', 'Высота, м', opening.h)
        field('at', 'Центр от начала, м', opening.at)
        if (opening.kind === 'window') field('sill', 'Подоконник, м', opening.sill)
      } else if (joint) {
        field('x', 'Координата X, м', joint[0])
        field('z', 'Координата Z, м', joint[1])
      }
      submit((v) =>
        api.change((s) => {
          if (wall) {
            if (+v.length !== +dist(wall.a, wall.b).toFixed(3)) resizeWall(s, i, +v.length, v.anchor)
          } else if (opening) {
            for (const k of Object.keys(v))
              if (+v[k] !== +opening[k].toFixed(3)) s.openings[i][k] = +v[k]
          } else
            moveJoint(
              s,
              joint,
              [+v.x, +v.z].map((x, i) => (x === +joint[i].toFixed(3) ? joint[i] : x)),
            )
        }),
      )
    }
    function catalog(b, kind) {
      const window = kind === 'window'
      if (!panel(b, opening ? 'Изменить размер' : window ? 'Добавить окно' : 'Добавить дверь')) return
      const list = form.querySelector('.edit-fields')
      list.classList.add('catalog')
      function insert(v) {
        return opening ? api.change((s) => Object.assign(s.openings[i], v)) : api.insert(kind, hit, v)
      }
      for (const [name, w, h, sill = 0] of sizes[kind]) {
        const opt = document.createElement('button')
        opt.type = 'button'
        opt.innerHTML =
          icon(kind) + '<span>' + name + '</span><small>' + fmt(w) + ' × ' + fmt(h) + '</small>'
        opt.title = window ? 'Подоконник ' + fmt(sill) + ' м' : 'Ширина × высота, м'
        opt.onclick = () => finish(insert({ w, h, sill }))
        list.append(opt)
      }
      const custom = document.createElement('button')
      custom.type = 'button'
      custom.innerHTML = icon('settings') + 'Свои размеры…'
      custom.onclick = () => {
        if (opening) return dimensions(settingsButton)
        list.replaceChildren()
        list.classList.remove('catalog')
        field('w', 'Ширина, м', window ? 1.2 : 0.9)
        field('h', 'Высота, м', window ? 1.3 : 2.1)
        if (window) field('sill', 'Подоконник, м', 0.85)
        submit((v) => insert({ w: +v.w, h: +v.h, sill: +v.sill || 0 }))
      }
      list.append(custom)
    }
    if (wall) {
      action('window', 'Добавить окно', (b) => catalog(b, 'window'))
      action('door', 'Добавить дверь', (b) => catalog(b, 'door'))
      action('split', 'Добавить точку', (b) => {
        if (api.split(i, hit.point)) close()
        else {
          if (panel(b, 'Разделение стены')) error(host.querySelector('.msg').textContent)
        }
      })
    } else if (opening) {
      action(opening.kind, 'Типовые размеры', (b) => catalog(b, opening.kind))
      action('partition', 'Выбрать стену', () => {
        close()
        api.pick({ type: 'wall', i: opening.wall })
      })
    }
    const settingsButton = action('settings', 'Точные размеры', dimensions)
    if (opening || (wall && i >= n))
      action(
        'trash',
        opening ? 'Удалить проём' : 'Удалить перегородку',
        (b) => {
          if (!panel(b, opening ? 'Удалить проём?' : 'Удалить перегородку с проёмами?')) return
          const remove = document.createElement('button')
          remove.type = 'button'
          remove.className = 'apply danger'
          remove.textContent = 'Удалить'
          remove.onclick = () => finish(api.remove())
          form.append(remove)
        },
        true,
      )
    action('close', 'Снять выбор', () => {
      close()
      api.pick(null)
    })
    dock.hidden = false
    position()
  }
  function error(text) {
    if (dock.hidden || form.hidden) return
    const alert = form.querySelector('.edit-error')
    alert.textContent = text
    form.scrollTop = form.scrollHeight
  }
  return {
    show,
    close,
    get open() {
      return !dock.hidden
    },
    error,
  }
}
