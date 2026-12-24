import { views } from './evening.js'
import { names } from './furniture.js'
import { roofParts } from './heritage.js'
import { shiftWall, resizeWall, splitWall, moveJoint } from './wall-edit.js'
import { elementMenu } from './element-menu.js'
import { controls } from './controls.js'
import css from './planner.css'
import { sheet } from './drawing.js'
import { preview } from './preview.js'
import { systems } from './systems.js'
import {
  normalizePlanModel,
  starter,
  bounds,
  area,
  edges,
  nearest,
  projectPoint,
  dist,
  extend,
} from './plan.js'

const tools = {
  select: ['Выбор', 'Тяните стену или угол. Двойной щелчок по стене добавит точку, правый откроет меню.'],
  outline: ['Контур', 'Укажите углы и замкните контур по первой точке. Новый контур заменит стены и проёмы.'],
  annex: ['Пристройка', 'Укажите центр на наружной стене. Проёмы этой части переедут на новый фасад.'],
  partition: ['Перегородка', 'Укажите начало и конец стены. Концы притягиваются к стенам.'],
  window: ['Окно', 'Ставьте окна по одному. Для изменения размеров нажмите «Выбор» и укажите окно.'],
  door: ['Дверь', 'Укажите проходы. Для изменения размеров нажмите «Выбор» и укажите дверь.'],
}
export function planner(parent, item, api) {
  let model = item?.model?.plan ? normalizePlanModel(item.model) : starter(item?.model)
  const el = document.createElement('div')
  el.className = 'atelier'
  el.innerHTML = '<style>' + css + '</style>' + controls(tools, systems)
  const background = [...parent.children]
  background.forEach((child) => (child.inert = true))
  parent.append(el)
  el.tabIndex = -1
  el.focus({ preventScroll: true })
  const $ = (s) => el.querySelector(s),
    id = (s) => $('#' + s),
    canvas = $('canvas'),
    board = sheet(canvas)
  const menu = elementMenu(el)
  const msg = (s, bad = false) => {
    if (bad) menu.error(s)
    $('.msg').textContent = s
    $('.msg').classList.toggle('bad', bad)
  }
  let objectIndex = 0,
    volume
  try {
    volume = preview(
      $('section+section canvas'),
      (sel) => {
        if (draft.points.length)
          return msg('Завершите построение на плане или отмените его клавишей Esc.', true)
        choose('select', sel)
      },
      () => {
        id('visit').value = ''
        for (const key of ['cat', 'work']) id(key).setAttribute('aria-pressed', 'false')
        if (front) {
          front = false
          id('front').setAttribute('aria-pressed', 'false')
          $('[data-mode=whole]').setAttribute('aria-pressed', 'true')
        }
      },
      context,
    )
  } catch (e) {
    $('section+section').textContent = '3D недоступно · ' + e.message
  }
  let mode =
      ['heritage', 'merchant', 'classic'].includes(model.plan.finish) && model.plan.type === 'house'
        ? 'whole'
        : 'cut',
    tool = 'select',
    selection,
    hover,
    drag,
    busy = false,
    draft = { points: [] },
    history = [],
    future = [],
    annex = { width: 3, depth: 2 }
  const initial = JSON.stringify(model)
  id('title').value = item?.title || ''
  id('title').disabled = !!item
  id('pin').hidden = !!item?.id
  board.fit(model.plan)
  let ghost = null
  let compact = el.clientWidth < 736,
    layout = compact ? 'plan' : 'both',
    front = false
  function display(next) {
    layout = next
    el.dataset.view = layout
    el.classList.toggle('compact', compact)
    for (const b of el.querySelectorAll('[data-layout]'))
      b.setAttribute('aria-pressed', String(b.dataset.layout === layout))
  }
  display(layout)
  const aside = $('aside'),
    dialog = $('dialog')
  function settings(show) {
    aside.hidden = !show
    id('options').setAttribute('aria-expanded', String(show))
  }
  id('options').onclick = () => settings(aside.hidden)
  id('closeOptions').onclick = () => settings(false)
  el.addEventListener('pointerdown', (e) => {
    if (!e.target.closest('aside,#options,dialog')) settings(false)
  })
  function confirmAction(title, text, label, action) {
    dialog.querySelector('strong').textContent = title
    dialog.querySelector('p').textContent = text
    id('stay').onclick = () => dialog.close()
    id('agree').textContent = label
    id('agree').onclick = () => {
      dialog.close()
      action()
    }
    const r = el.getBoundingClientRect()
    dialog.style.left = r.x + r.width / 2 + 'px'
    dialog.style.top = r.y + r.height / 2 + 'px'
    dialog.style.width = Math.max(200, Math.min(r.width - 24, 340)) + 'px'
    dialog.showModal()
  }
  for (const b of el.querySelectorAll('[data-layout]'))
    b.onclick = () => {
      display(b.dataset.layout)
      refresh()
    }
  const previewCanvas = $('section+section canvas')
  function proposal(p, r, kind = tool) {
    const door = kind === 'door',
      wood = !!p.finish
    return {
      wall: r.wall,
      at: Math.round(r.at * 20) / 20,
      kind,
      w: door ? 0.95 : wood ? 1.05 : 1.2,
      h: door ? 2.1 : wood ? Math.min(1.65, model.h - 1.25) : 1.3,
      sill: door ? 0 : 0.85,
    }
  }
  function draw(p = model.plan) {
    if (canvas.clientWidth) board.draw(p, selection, draft, hover, ghost)
  }
  function render() {
    draw()
    try {
      if (previewCanvas?.clientWidth) volume?.show(model, mode, selection)
    } catch (e) {
      msg(e.message, true)
    }
  }
  function apply(next, sel = selection) {
    try {
      const clean = normalizePlanModel(next)
      if (JSON.stringify(clean) !== JSON.stringify(model)) {
        history.push(model)
        if (history.length > 80) history.shift()
        future = []
        model = clean
      }
      selection = sel
      refresh()
      return true
    } catch (e) {
      draw()
      msg(e.message, true)
      return false
    }
  }
  function change(fn, sel = selection) {
    const next = structuredClone(model)
    try {
      fn(next.plan, next)
      return apply(next, sel)
    } catch (e) {
      msg(e.message, true)
      return false
    }
  }
  function choose(key, sel) {
    ghost = null
    tool = key
    selection = sel
    draft = { points: [], redraw: key === 'outline' }
    hover = null
    drag = null
    refresh()
  }
  function field(row, label, value, fn, type = 'number') {
    const wrap = document.createElement('label'),
      input = document.createElement('input')
    wrap.textContent = label
    input.type = type
    input.step = '.01'
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') input.blur()
    })
    input.value = type === 'number' ? +value.toFixed(3) : value
    input.onchange = () => {
      if (type === 'number' && input.value && +input.value === +value.toFixed(3)) return
      if (!input.value || fn(type === 'number' ? +input.value : input.value) === false) input.value = value
    }
    wrap.append(input)
    row.append(wrap)
  }
  function remove() {
    const { type, i } = selection || {}
    if (type === 'opening') change((p) => p.openings.splice(i, 1), null)
    if (type === 'wall' || type === 'end') {
      const wall = type === 'end' ? model.plan.outline.length + i : i
      if (wall < model.plan.outline.length) return
      change((p) => {
        p.partitions.splice(wall - p.outline.length, 1)
        p.openings = p.openings.filter((o) => o.wall !== wall)
        for (const o of p.openings) if (o.wall > wall) o.wall--
      }, null)
    }
  }
  function refresh() {
    const p = model.plan,
      n = p.outline.length,
      sys = systems[p.system],
      flat = p.type === 'flat'
    if (mode === 'upper' && model.levels < 2) mode = 'cut'
    if (flat && mode === 'whole') {
      mode = 'cut'
      front = false
      volume?.reset()
    }
    el.dataset.tool = tool
    id('front').setAttribute('aria-pressed', String(front))
    id('finish').value = p.finish || ''
    id('front').hidden = flat
    for (const kind of ['work', 'cat']) {
      const f = p.furniture?.find((v) => v.kind === kind && v.floor < model.levels)
      id(kind).setAttribute('aria-pressed', 'false')
      id(kind).hidden = !f
      id(kind).onclick = () => {
        front = false
        mode = 'whole'
        refresh()
        volume?.visit(f)
        el.querySelector('[data-mode=whole]').setAttribute('aria-pressed', 'false')
        id(kind).setAttribute('aria-pressed', 'true')
      }
    }
    const visit = id('visit')
    visit.replaceChildren(new Option('Заглянуть…', ''))
    p.furniture?.forEach((f, i) => {
      if (Object.hasOwn(views, f.kind) && f.floor < model.levels) visit.add(new Option(views[f.kind][0], i))
    })
    visit.hidden = visit.length === 1
    visit.onchange = () => {
      if (!visit.value) return id('isometric').click()
      const i = +visit.value
      front = false
      mode = 'whole'
      refresh()
      visit.value = i
      volume?.visit(p.furniture[i])
      el.querySelector('[data-mode=whole]').setAttribute('aria-pressed', 'false')
    }
    id('clearOpenings').disabled = !p.openings.length
    id('system').value = p.system
    id('system').parentElement.hidden = p.finish === 'merchant'
    id('type').value = p.type
    id('undo').disabled = !history.length && !draft.points.length
    id('redo').disabled = !future.length
    for (const b of el.querySelectorAll('[data-tool]'))
      b.setAttribute('aria-pressed', b.dataset.tool === tool)
    for (const b of el.querySelectorAll('[data-mode]')) {
      b.hidden = (flat && b.dataset.mode === 'whole') || (b.dataset.mode === 'upper' && model.levels < 2)
      if (b.dataset.mode === 'cut') b.textContent = model.levels > 1 ? '1 этаж' : 'Срез'
      b.setAttribute('aria-pressed', !front && b.dataset.mode === mode)
    }
    const row = $('.props'),
      params = $('.params')
    row.replaceChildren()
    row.className = 'props'
    params.replaceChildren()
    const { type, i } = selection || {}
    let removable = false
    if (tool === 'annex') {
      for (const [key, name] of [
        ['width', 'Ширина, м'],
        ['depth', 'Вылет, м'],
      ])
        field(row, name, annex[key], (v) => {
          annex[key] = v
        })
    } else if (type === 'opening') {
      const o = p.openings[i]
      row.textContent = o.kind === 'door' ? 'Дверь' : 'Окно'
      for (const [k, label] of Object.entries({
        w: 'Ширина, м',
        h: 'Высота, м',
        at: 'От угла, м',
        sill: 'Подоконник, м',
      })) {
        if (k === 'sill' && o.kind === 'door') continue
        field(row, label, o[k], (v) => change((q) => (q.openings[i][k] = v)))
      }
      if (o.kind === 'window' && o.wall < n && p.finish === 'merchant') {
        const button = document.createElement('button')
        button.textContent = o.upperPlain ? 'Верх · цельное' : 'Верх · со створками'
        button.onclick = () => change((q) => (q.openings[i].upperPlain = !o.upperPlain))
        row.append(button)
      }
      removable = true
    } else if (type === 'vertex' || type === 'end') {
      const q = type === 'vertex' ? p.outline[i] : p.partitions[i][selection.key]
      row.textContent = type === 'vertex' ? 'Угол ' + (i + 1) : 'Конец стены'
      for (const k of [0, 1])
        field(row, k ? 'Z, м' : 'X, м', q[k], (v) =>
          change((s) =>
            move(
              s,
              selection,
              q.map((a, j) => (j === k ? v : a)),
            ),
          ),
        )
      removable = type === 'end'
    } else if (type === 'wall') {
      const { a, b } = edges(p)[i]
      row.classList.add('wall')
      const title = document.createElement('b')
      title.textContent =
        (i < n ? 'Стена' : 'Перегородка') + ' · ' + Math.round((i < n ? sys.outer : sys.inner) * 1000) + ' мм'
      row.append(title)
      field(row, 'Длина, м', dist(a, b), (v) => change((s) => resizeWall(s, i, v)))
      removable = i >= n
    } else {
      row.classList.add('summary')
      const fmt = (n) => n.toLocaleString('ru-RU', { maximumFractionDigits: 2 })
      for (const [i, t] of [
        fmt(Math.abs(area(p.outline))) + ' м² по осям',
        fmt(model.w) + ' × ' + fmt(model.d) + ' м',
        'Перегородки · ' + p.partitions.length,
        'Проёмы · ' + p.openings.length,
      ].entries()) {
        const node = document.createElement(i ? 'span' : 'b')
        node.textContent = t
        row.append(node)
      }
    }
    if (['opening', 'vertex', 'end'].includes(type)) {
      row.classList.add('detail')
      const name = document.createElement('b')
      name.textContent = row.firstChild.textContent
      row.firstChild.replaceWith(name)
    }
    if (type === 'wall')
      row.title =
        'При вводе длины точка А остаётся на месте. Закрепить Б можно в меню стены «Точные размеры».'
    if (removable) {
      const b = document.createElement('button')
      b.textContent = type === 'opening' ? 'Удалить' : 'Удалить стену'
      b.className = 'remove'
      b.onclick = remove
      row.append(b)
    }
    for (const [key, label] of Object.entries({
      levels: 'Этажей',
      h: 'Высота этажа, м',
      yaw: 'Поворот, °',
      paint: 'Цвет',
    })) {
      if (flat && key === 'levels') continue
      field(
        params,
        label,
        model[key],
        (v) => change((p, m) => (m[key] = v)),
        key === 'paint' ? 'color' : 'number',
      )
    }
    const interior = $('.indoor')
    interior.replaceChildren()
    field(interior, 'Свет в комнатах, %', p.lighting ?? 0, (v) => change((q) => (q.lighting = v)))
    const lightButton = document.createElement('button')
    lightButton.textContent = p.lampOnly ? 'Включить потолочный свет' : 'Оставить только лампы'
    lightButton.onclick = () => change((q) => (q.lampOnly = !q.lampOnly))
    interior.append(lightButton)
    const group = document.createElement('div')
    group.className = 'objects'
    interior.append(group)
    const list = p.furniture || []
    objectIndex = Math.max(0, Math.min(objectIndex, list.length - 1))
    const select = document.createElement('select')
    select.setAttribute('aria-label', 'Мебель')
    list.forEach((v, i) =>
      select.add(new Option(v.floor + 1 + ' эт. · ' + names[v.kind] + ' · ' + (i + 1), i)),
    )
    select.value = objectIndex
    select.onchange = () => {
      objectIndex = Number(select.value)
      refresh()
    }
    function action(text, fn) {
      const b = document.createElement('button')
      b.textContent = text
      b.onclick = fn
      group.append(b)
    }
    const obj = list[objectIndex]
    if (obj) {
      group.append(select)
      for (const key of ['x', 'z'])
        field(group, key.toUpperCase() + ', м', obj[key], (v) =>
          change((q) => (q.furniture[objectIndex][key] = v)),
        )
      action('Повернуть ↻', () => change((q) => (q.furniture[objectIndex].turn = (obj.turn + 1) % 4)))
      if (model.levels > 1)
        action('Сменить этаж', () =>
          change((q) => (q.furniture[objectIndex].floor = (obj.floor + 1) % model.levels)),
        )
      action('Убрать', () => change((q) => q.furniture.splice(objectIndex, 1)))
    }
    const add = document.createElement('select')
    add.setAttribute('aria-label', 'Новый предмет')
    for (const [k, v] of Object.entries(names)) add.add(new Option(v, k))
    group.append(add)
    action('+ Мебель', () => {
      objectIndex = list.length
      change((q) =>
        (q.furniture ??= []).push({ kind: add.value, x: 0, z: 0, floor: mode === 'upper' ? 1 : 0, turn: 0 }),
      )
    })
    id('stairs').hidden = model.levels < 2
    id('stairs').textContent = p.stair ? 'Убрать лестницу' : 'Добавить лестницу'
    if (p.stair)
      for (const [k, name] of Object.entries({
        x: 'Ось лестницы X, м',
        z: 'Начало Z, м',
        w: 'Ширина марша, м',
        run: 'Длина марша, м',
      }))
        field(interior, name, p.stair[k], (v) => change((q) => (q.stair[k] = v)))
    const decor = $('.decor')
    decor.replaceChildren()
    if (p.finish === 'classic') {
      for (const [key, label] of Object.entries({
        trim: 'Наличники',
        accent: 'Нижние рамы',
        base: 'Цоколь',
        number: '№ дома · 0 выкл.',
        transom: 'Доля фрамуги',
      }))
        field(
          decor,
          label,
          p.decor[key],
          (v) => change((q) => (q.decor[key] = v)),
          ['number', 'transom'].includes(key) ? 'number' : 'color',
        )
    }
    if (p.finish === 'merchant') {
      decor.append('1 этаж · кирпич 380 мм. Выше · деревянный каркас 200 мм.')
      for (const [key, label] of Object.entries({
        brick: 'Кирпич',
        trim: 'Наличники',
        accent: 'Резьба и рамы',
        roof: 'Кровля',
        rise: 'Подъём крыши, м',
        transom: 'Доля фрамуги',
      })) {
        field(
          decor,
          label,
          p.decor[key],
          (v) => change((q) => (q.decor[key] = v)),
          ['rise', 'transom'].includes(key) ? 'number' : 'color',
        )
      }
      const roof = roofParts(p)
      if (!roof || roof.wing || roof.r - roof.l < 4)
        decor.append('Для слухового окна нужен прямоугольный контур шириной от 4 м.')
    }
    if (p.finish === 'heritage') {
      for (const [key, label] of Object.entries({
        trim: 'Дерево отделки',
        roof: 'Кровля',
        rise: 'Подъём крыши, м',
        archWidth: 'Доля ширины арки',
        transom: 'Доля фрамуги',
        spire: 'Шпиль, м · 0 выкл.',
        teeth: 'Шаг резьбы, м',
        number: '№ дома · 0 выкл.',
      })) {
        field(
          decor,
          label,
          p.decor[key],
          (v) => change((q) => (q.decor[key] = v)),
          ['trim', 'roof'].includes(key) ? 'color' : 'number',
        )
      }
      if (!roofParts(p))
        decor.append(
          'Для фронтона нужен прямоугольник или контур с вырезом сзади слева. Сейчас крыша плоская.',
        )
    }
    $('.foot').textContent =
      (p.finish === 'merchant' ? 'Над широким входом два окна' : sys.note) +
      '. Эскиз без расчёта нагрузок' +
      (model.levels > 1 ? '. На этажах один план. Над входом — окно.' : '')
    msg(
      layout === 'model'
        ? 'Нажмите на стену или окно для выбора. Потяните модель, чтобы повернуть.'
        : tool === 'select' && selection
          ? 'Тяните за выбранный элемент. Правая кнопка открывает параметры.'
          : tool === 'partition' && draft.points.length
            ? 'Укажите конец перегородки. Esc отменяет построение.'
            : tools[tool][1],
    )
    render()
  }
  function move(p, s, q) {
    if (s.type === 'vertex') moveJoint(p, p.outline[s.i], q)
    else if (s.type === 'end') moveJoint(p, p.partitions[s.i][s.key], q)
    else if (s.type === 'opening') {
      const o = p.openings[s.i]
      o.at = projectPoint(edges(p)[o.wall], q).at
    }
  }
  function snap(q) {
    if (drag?.sel?.type === 'end') {
      const p = model.plan
      return board.snap(q, {
        ...p,
        partitions: p.partitions.filter((w) => {
          const joint = p.partitions[drag.sel.i][drag.sel.key]
          return dist(w.a, joint) > 1e-6 && dist(w.b, joint) > 1e-6
        }),
      })
    }
    const first = draft.points.at(-1)
    if (first && ['partition', 'outline'].includes(tool)) {
      const dx = Math.abs(q[0] - first[0]),
        dz = Math.abs(q[1] - first[1])
      if (dx < 0.2 && dz > 0.4) q = [first[0], q[1]]
      if (dz < 0.2 && dx > 0.4) q = [q[0], first[1]]
    }
    return board.snap(q, model.plan, tool !== 'partition')
  }
  function split(i, q) {
    const n = model.plan.outline.length
    const ok = change(
      (p) => splitWall(p, i, q),
      i < n ? { type: 'vertex', i: i + 1 } : { type: 'end', key: 'b', i: i - n },
    )
    if (ok) msg('Точка добавлена. Потяните её, чтобы изменить форму стены.')
    return ok
  }
  function context(e, sel, q) {
    menu.close()
    if (draft.points.length) return msg('Завершите построение или нажмите Esc.', true)
    if (sel?.type === 'furniture') {
      objectIndex = sel.i
      choose('select', null)
      settings(true)
      $('.objects').scrollIntoView({ block: 'nearest' })
      return
    }
    choose('select', sel)
    if (!sel) return
    menu.show(e, model.plan, sel, q, {
      change,
      remove,
      split,
      pick: (s) => choose('select', s),
      insert: (kind, r, dims) =>
        change((p) => p.openings.push({ ...proposal(p, r, kind), ...dims }), {
          type: 'opening',
          i: model.plan.openings.length,
        }),
    })
  }
  canvas.oncontextmenu = (e) => {
    e.preventDefault()
    const q = board.coord(e)
    context(e, board.hit(q, model.plan), q)
  }
  canvas.ondblclick = (e) => {
    menu.close()
    if (tool !== 'select' || e.button !== 0) return
    const q = board.coord(e),
      sel = board.hit(q, model.plan)
    if (sel?.type === 'wall') split(sel.i, q)
  }
  canvas.onpointerdown = (e) => {
    if (e.button !== 0 && e.button !== 1) return
    const q = board.coord(e),
      p = model.plan,
      r = nearest(p, q),
      a = snap(q)
    canvas.setPointerCapture(e.pointerId)
    if (e.shiftKey || e.button === 1) {
      drag = { pan: e }
      return
    }
    if (tool === 'select') {
      selection = board.hit(q, p)
      if (!selection) drag = { pan: e }
      if (selection) drag = { sel: selection, start: e, from: q }
      refresh()
      return
    }
    const pts = draft.points
    if (tool === 'outline') {
      if (pts.length >= 3 && board.near(pts[0], q)) {
        if (
          change((s) => {
            s.outline = pts
            s.openings = []
            s.partitions = []
            delete s.stair
          }, null)
        ) {
          board.fit(model.plan)
          choose('select')
        }
      } else {
        pts.push(a)
        refresh()
      }
      return
    }
    if (tool === 'partition') {
      if (!pts.length) {
        pts.push(a)
        refresh()
      } else if (change((s) => s.partitions.push({ a: pts[0], b: a }), null)) {
        draft.points = []
        draw()
      }
      return
    }
    if (!board.near(r.point, q)) return msg('Нажмите ближе к стене', true)
    if (tool === 'annex') {
      r.at = Math.round(r.at * 10) / 10
      if (change((s) => extend(s, r, annex.width, annex.depth), null)) {
        board.fit(model.plan)
        choose('select')
      }
      return
    }
    if (change((s) => s.openings.push(proposal(s, r)), null)) choose(tool)
  }
  canvas.onpointermove = (e) => {
    const q = board.coord(e)
    if (!drag && tool === 'select') {
      const hit = board.hit(q, model.plan)
      canvas.style.cursor = hit?.type === 'wall' ? 'move' : hit ? 'grab' : 'default'
    } else canvas.style.cursor = drag ? 'grabbing' : 'crosshair'
    if (drag?.pan) {
      board.pan(e.clientX - drag.pan.clientX, e.clientY - drag.pan.clientY)
      drag.pan = e
      draw()
      return
    }
    if (drag) {
      if (Math.hypot(e.clientX - drag.start.clientX, e.clientY - drag.start.clientY) < 3) return
      const candidate = structuredClone(model)
      try {
        let report
        if (drag.sel.type === 'wall') {
          const r = shiftWall(candidate.plan, drag.sel.i, drag.from, q, board.tolerance())
          report =
            'Сдвиг ' +
            r.amount.toFixed(2).replace('.', ',') +
            ' м · Длина ' +
            r.length.toFixed(2).replace('.', ',') +
            ' м' +
            (r.snapped ? ' · По соседней стене' : '')
        } else move(candidate.plan, drag.sel, snap(q))
        drag.next = normalizePlanModel(candidate)
        draw(drag.next.plan)
        if (report) msg(report)
        else msg('Отпустите для применения · Esc для отмены')
      } catch (error) {
        drag.next = null
        draw()
        msg(error.message, true)
      }
      return
    }
    if (tool !== 'select') {
      const r = nearest(model.plan, q)
      hover = ['partition', 'outline'].includes(tool) ? snap(q) : board.near(r.point, q) ? r.point : null
      ghost = null
      if (hover && ['door', 'window'].includes(tool)) {
        ghost = proposal(model.plan, r)
        try {
          normalizePlanModel({
            ...model,
            plan: { ...model.plan, openings: [...model.plan.openings, ghost] },
          })
        } catch {
          ghost.error = true
        }
      }
      draw()
    }
  }
  canvas.onpointerleave = () => {
    if (!drag) {
      ghost = null
      hover = null
      draw()
    }
  }
  id('evening').onclick = () => {
    const evening = id('evening').getAttribute('aria-pressed') !== 'true'
    id('evening').setAttribute('aria-pressed', String(evening))
    id('evening').textContent = evening ? 'День' : 'Сумерки'
    volume?.daylight(evening ? 0.13 : 1)
  }
  id('front').onclick = () => {
    front = true
    mode = 'whole'
    refresh()
    volume?.front()
  }
  id('isometric').onclick = () => {
    front = false
    volume?.reset()
    refresh()
  }

  canvas.onpointerup = (e) => {
    const sel = drag?.sel
    const clicked =
      sel && !drag.next && Math.hypot(e.clientX - drag.start.clientX, e.clientY - drag.start.clientY) < 3
    if (drag?.next) apply(drag.next)
    drag = null
    if (clicked) context(e, sel, board.coord(e))
  }
  canvas.onpointercancel = () => {
    drag = null
    draw()
  }
  canvas.onwheel = (e) => {
    e.preventDefault()
    board.scale(Math.exp(-e.deltaY * 0.001))
    draw()
  }
  id('fit').onclick = () => {
    board.fit(model.plan)
    draw()
  }
  id('in').onclick = () => {
    board.scale(1.25)
    draw()
  }
  id('out').onclick = () => {
    board.scale(0.8)
    draw()
  }
  for (const b of el.querySelectorAll('[data-tool]'))
    b.onclick = () => {
      if (layout === 'model') display(compact ? 'plan' : 'both')
      choose(b.dataset.tool)
    }
  for (const b of el.querySelectorAll('[data-mode]'))
    b.onclick = () => {
      if (front) volume?.reset()
      front = false
      mode = b.dataset.mode
      refresh()
    }
  id('stairs').onclick = () => {
    if (model.plan.stair) return change((p) => delete p.stair)
    const { l, r, t, b } = bounds(model.plan.outline)
    const run = Math.max(1.45 * model.h, 4)
    for (let x = l + 1; x < r - 0.8; x += 0.5)
      for (let z = b - 1; z > t + run + 0.8; z -= 0.5) {
        const next = structuredClone(model)
        next.plan.stair = { x, z, w: 1.2, run }
        try {
          normalizePlanModel(next)
        } catch {
          continue
        }
        return apply(next)
      }
    msg('Для прямого марша нет свободного места вдоль оси Z', true)
  }
  id('finish').onchange = (e) => {
    if (['heritage', 'merchant', 'classic'].includes(e.target.value) && model.plan.type === 'house')
      mode = 'whole'
    change((p) => {
      if (p.finish !== e.target.value) delete p.decor
      p.finish = e.target.value
    })
  }
  id('type').onchange = (e) => change((p) => (p.type = e.target.value))
  id('system').onchange = (e) => change((p) => (p.system = e.target.value))
  function restoreHistory(from, to) {
    if (from.length) {
      to.push(model)
      model = from.pop()
      board.fit(model.plan)
      choose('select')
    }
  }
  id('clearOpenings').onclick = () =>
    confirmAction(
      'Убрать все окна и двери?',
      'Стены и перегородки останутся. Действие можно отменить.',
      'Убрать всё',
      () => {
        settings(false)
        choose('select')
        change((p) => (p.openings = []), null)
        msg('Проёмы убраны. Нажмите ↶, чтобы вернуть их.')
      },
    )
  id('undo').onclick = () => {
    if (draft.points.length) {
      draft.points.pop()
      refresh()
    } else restoreHistory(history, future)
  }
  id('redo').onclick = () => restoreHistory(future, history)
  id('leave').onclick = () => {
    if ((!item && id('title').value) || draft.points.length || JSON.stringify(model) !== initial)
      return confirmAction(
        'Выйти без сохранения?',
        'Изменения в плане будут потеряны.',
        'Выйти без сохранения',
        api.quit,
      )
    api.quit()
  }
  let pending = null,
    restored = false
  try {
    pending = localStorage.getItem(api.draftKey)
  } catch {}
  id('restorePlan').hidden = !pending
  function restore(value, name, local) {
    const next = normalizePlanModel(value)
    const size = [next.w, next.d].map((n) => Number(n.toFixed(3))).join(' × ')
    confirmAction(
      'Открыть план ' + size + ' м?',
      'В редакторе появится выбранный вариант. Файл объекта изменится только после сохранения.',
      'Открыть',
      () => {
        settings(false)
        choose('select')
        if (apply(next, null)) {
          if (!item && name) id('title').value = name
          restored = local
          msg('План открыт. Чтобы вернуться к предыдущему, нажмите Ctrl+Z.')
        }
      },
    )
  }
  id('restorePlan').onclick = () => {
    try {
      const data = JSON.parse(pending)
      restore(data.model, data.name, true)
    } catch (e) {
      msg('Ошибка черновика. ' + e.message, true)
    }
  }
  id('exportPlan').onclick = () => {
    const a = document.createElement('a')
    a.download = (id('title').value.trim() || 'План') + '.json'
    a.href = URL.createObjectURL(new Blob([JSON.stringify(model, null, 2)], { type: 'application/json' }))
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 30000)
  }
  id('importPlan').onclick = () => id('planFile').click()
  id('planFile').onchange = async (e) => {
    const f = e.target.files[0]
    if (!f) return
    e.target.value = ''
    try {
      if (f.size > 2000000) throw Error('Файл больше 2 МБ')
      const data = JSON.parse(await f.text())
      if (el.isConnected && !busy) restore(data, '', false)
    } catch (e) {
      settings(false)
      msg('Не удалось открыть план. ' + e.message, true)
    }
  }

  for (const key of ['persist', 'pin'])
    id(key).onclick = async () => {
      if (busy) return
      if (draft.points.length) return msg('Завершите построение или нажмите «Выбор» для отмены.', true)
      const name = id('title').value.trim()
      if (!item && !name) {
        id('title').focus()
        return msg('Дайте объекту название', true)
      }
      busy = true
      el.inert = true
      try {
        await api.save(name, model, key === 'pin')
        try {
          if (localStorage.getItem(api.draftKey) === pending && restored)
            localStorage.removeItem(api.draftKey)
        } catch {}
      } catch (e) {
        try {
          const raw = JSON.stringify({ name, model })
          if (localStorage.getItem(api.draftKey) !== pending || (pending && !restored)) throw Error()
          localStorage.setItem(api.draftKey, raw)
          pending = raw
          restored = true
          id('restorePlan').hidden = false
          msg(
            e.message +
              ' Черновик сохранён на устройстве. После перезапуска DeepSeek Harness откройте «Параметры → Открыть черновик».',
            true,
          )
        } catch {
          msg(e.message + ' План не сохранён. Выберите «Параметры → Скачать план JSON».', true)
        }
      } finally {
        busy = false
        el.inert = false
      }
    }
  const abort = new AbortController()
  window.addEventListener(
    'keydown',
    (e) => {
      if (dialog.open) return
      if (menu.open) {
        if (e.key === 'Escape') {
          e.preventDefault()
          menu.close()
          return
        }
        if (e.composedPath()[0]?.matches?.('input,select')) return
        if (e.key === 'Delete' || e.ctrlKey) menu.close()
      }
      if (!aside.hidden) {
        if (e.key === 'Escape') settings(false)
        return
      }
      if (busy || e.composedPath()[0]?.matches?.('input,select')) return
      if (e.key === 'Escape') choose('select')
      else if (e.key === 'Delete') remove()
      else if (e.ctrlKey && e.code === 'KeyZ') {
        e.preventDefault()
        id(e.shiftKey ? 'redo' : 'undo').click()
      }
    },
    { signal: abort.signal },
  )
  const ro = new ResizeObserver(() => {
    const small = el.clientWidth < 736
    if (small !== compact) {
      compact = small
      display(small ? (layout === 'both' ? 'plan' : layout) : 'both')
      refresh()
    } else render()
  })
  ro.observe(el)
  if (previewCanvas) ro.observe(previewCanvas)
  ro.observe(canvas)
  refresh()
  if (item && !item.model?.plan) msg('Создан эскиз по габаритам. Сохранение заменит прежнюю модель.', true)
  if (!api.compatible)
    msg(
      'Сервер не подтвердил поддержку планов. Доступен локальный черновик. Для записи в проект перезапустите DeepSeek Harness.',
      true,
    )
  if (pending) msg('Есть локальный черновик. Откройте его в параметрах здания.')
  return () => {
    abort.abort()
    ro.disconnect()
    volume?.dispose()
    el.remove()
    background.forEach((child) => (child.inert = false))
  }
}
