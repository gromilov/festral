const paths = {
  split: 'M2 12h7m6 0h7M9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0M12 2v5M9.5 4.5h5',
  trash: 'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
  select: 'M5 3l15 10-7 1-3 7Z',
  outline: 'M4 4h16v9h-7v7H4Z M4 4v4M17 4h3',
  annex: 'M3 19V5h11v14H3Zm11-9h7v9h-7M7 12h4M9 10v4',
  partition: 'M3 5h18M3 19h18M10 5v14M14 5v14',
  window: 'M4 4h16v15H4ZM12 4v15M4 9h16M2 21h20',
  door: 'M4 21V4h15v17M4 4l10-2v20L4 20m6-8h1',
  settings: 'M3 7h4m4 0h10M3 17h10m4 0h4M7 5h4v4H7zm6 10h4v4h-4z',
  undo: 'M9 5l-6 6 6 6M4 11h10q7 0 7 8',
  redo: 'M15 5l6 6-6 6m5-6H10q-7 0-7 8',
  back: 'M11 5l-7 7 7 7M4 12h16',
  close: 'M6 6l12 12M6 18L18 6',
  fit: 'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
  minus: 'M5 12h14',
  plus: 'M5 12h14M12 5v14',
  reset: 'M4 4v6h6M4 10a8.5 8.5 0 1 1 1 7',
}
export const icon = (k) =>
  '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
  paths[k] +
  '"/></svg>'
const btn = (id, k, title) =>
  '<button id="' + id + '" aria-label="' + title + '" title="' + title + '">' + icon(k) + '</button>'
export function controls(tools, systems) {
  return `<header class="bar">
 ${btn('leave', 'back', 'Назад к проекту')}
 <input id="title" placeholder="Название объекта" aria-label="Название объекта">
 <button id="options" aria-label="Параметры здания" aria-expanded="false" title="Параметры здания">${icon('settings')}<span>Параметры</span></button>
 <button id="pin" title="Сохранить и разместить">На карту</button><button id="persist" class="save">Сохранить</button>
 </header>
 <nav class="bar">
 <div class="switch" aria-label="Вид редактора"><button data-layout="plan">План</button><button data-layout="both">Рядом</button><button data-layout="model">3D</button></div>
 <div class="tools">${Object.entries(tools)
   .map(
     ([k, [name]]) =>
       '<button data-tool="' +
       k +
       '" title="' +
       name +
       '" aria-label="' +
       name +
       '">' +
       icon(k) +
       '<span>' +
       (k === 'partition' ? 'Стена' : name) +
       '</span></button>',
   )
   .join('')}</div>
 <div class="history">${btn('undo', 'undo', 'Отменить (Ctrl+Z)')}${btn('redo', 'redo', 'Повторить (Ctrl+Shift+Z)')}</div>
 </nav>
 <div class="views">
 <section><canvas aria-label="План в метрах"></canvas><div class="float">${btn('out', 'minus', 'Отдалить план')}${btn('in', 'plus', 'Приблизить план')}${btn('fit', 'fit', 'Вписать план')}</div></section>
 <section><canvas aria-label="Объёмная модель"></canvas><div class="float"><button data-mode="cut">Срез</button><button data-mode="upper" hidden>2 этаж</button><button data-mode="whole">Дом</button><button id="front">Фасад</button><button data-mode="structure">Конструкция</button><button id="work" hidden>За столом</button><button id="cat" hidden>У окна</button><select id="visit" aria-label="Заглянуть" hidden></select><button id="evening" aria-pressed="false">Сумерки</button>${btn('isometric', 'reset', 'Вернуть ракурс')}</div></section>
 </div>
 <footer><div class="props"></div><div class="msg" role="status"></div></footer>
 <aside hidden aria-label="Параметры здания"><div class="bar"><strong>Параметры здания</strong>${btn('closeOptions', 'close', 'Закрыть параметры')}</div>
 <label>Тип объекта<select id="type"><option value="house">Дом</option><option value="flat">Квартира</option></select></label>
 <div class="params"></div>
 <label>Стены<select id="system">${Object.entries(systems)
   .map(([id, s]) => '<option value="' + id + '">' + s.name + '</option>')
   .join('')}</select></label>
 <label>Фасад<select id="finish"><option value="">Гладкий фасад</option><option value="timber">Доска и наличники</option><option value="heritage">Резной фронтон</option><option value="classic">Доска и фигурные наличники</option><option value="merchant">Кирпич и дерево</option></select></label>
 <div class="decor"></div><div class="indoor"></div><button id="stairs">Добавить лестницу</button><div class="foot"></div>
<button id="restorePlan" hidden>Открыть черновик</button>
<button id="importPlan">Открыть план из файла</button><input hidden type="file" id="planFile" accept=".json,application/json">
<button id="exportPlan">Скачать план JSON</button><button id="clearOpenings">Убрать все окна и двери</button></aside>
 <dialog><strong></strong><p></p><div class="bar"><button id="stay">Отмена</button><button id="agree"></button></div></dialog>`
}
