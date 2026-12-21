# Тема Сайтика в Фестрале

В Фестрале реализована сторона родителя. Пока Ткань не отправляет сообщения, при открытии панели используется блок «Тема» из https://syndicate.su/ai/YYWAMTqIW. Кэш сервера действует 60 секунд. Закрытие панели возвращает исходное оформление.

## Код для приложения Ткани

Вызвать один раз в **наружном окне Сайтика**, непосредственно вложенном в Фестрал. Если содержимое рисуется ещё в одном iframe, его внутренние сообщения напрямую плагин не принимает. При смене узла вызвать update с новой палитрой. При размонтировании вызвать dispose.

```js
function connectFestral(initialColors) {
  const parent = window.parent
  if (parent === window) return
  const channel = 'festral.theme'
  const version = 1
  let token, target, colors = initialColors
  function update(next) {
    colors = next
    if (!token || !colors) return
    const palette = {}
    for (const key of ['bg','text','secondary-bg','hint','link','button','button-text']) {
      const field = 'color-' + key
      if (typeof colors[field] === 'string') palette[field] = colors[field]
    }
    parent.postMessage({channel, version, type:'theme', token, colors:palette}, target)
  }
  function receive(e) {
    const m = e.data
    if (e.source !== parent || m?.channel !== channel || m.version !== version) return
    if (m.type !== 'ready' || !Array.isArray(m.capabilities) ||
        !m.capabilities.includes('theme') || typeof m.token !== 'string') return
    target = e.origin === 'null' ? '*' : e.origin
    token = m.token
    update(colors)
  }
  window.addEventListener('message', receive)
  parent.postMessage({channel, version, type:'hello'}, '*')
  return {update, dispose:()=>window.removeEventListener('message',receive)}
}
```

Передаются только публичные цвета. Приветствие не содержит данных узла. Ответ ready не подтверждает личность родителя и не даёт ему доступа к аккаунту. Не передавать адреса, файлы, ключи или команды. При отсутствии ответа страница работает автономно.

Родитель проверяет origin https://syndicate.su и окно открытого iframe. Каждое hello заменяет предыдущий token. Ответ на theme с актуальным token — applied или rejected. Формат цветов #RRGGBB. Обязательны color-bg и color-text с контрастом от 4,5 к 1. Некорректные дополнительные цвета заменяются читаемыми. Тема из сообщения имеет приоритет над ответом сервера.
