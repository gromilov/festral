/**
 * Browser-половина «Фестрала».
 *
 * Экран объекта повторяет привычный мессенджер: слева крупный кадр, справа
 * галерея с собственной прокруткой, снизу закреплённое поле задания. Кнопки —
 * это выбор заготовки, а не отправка: нажал, дополнил словами, отправил.
 *
 * Данные приходят из Host-службы через маршрут `api/festral`; панель не читает
 * диск сама.
 */

window.__ModuleLoader__.load({
  id: 'festral',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    const NS = 'festral'
    const KIND = 'festral'
    const ID = 'festral'

    /**
     * Метка сборки.
     *
     * Видна в шапке панели: если у человека на экране другая метка, значит
     * браузер держит старый бандл и лечится жёстким обновлением, а не кодом.
     * Без этой метки «у меня пусто» невозможно отличить от «у меня старый файл».
     */
    const BUILD = 'ui-35'

    /**
     * Ловушка ошибок.
     *
     * Слот, который падает, оболочка просто оставляет пустым — поэтому человек
     * видит пустоту вместо причины. Здесь ошибка остаётся на экране текстом.
     */
    class ErrorBoundary extends React.Component {
      constructor(props) {
        super(props)
        this.state = { error: undefined }
      }

      static getDerivedStateFromError(error) {
        return { error }
      }

      render() {
        if (this.state.error === undefined) return this.props.children
        const message = String(this.state.error?.message ?? this.state.error)
        return h('div', {
          style: {
            padding: 16, display: 'flex', flexDirection: 'column', gap: 8,
            fontSize: 12, color: 'var(--dsw-alias-label-secondary)',
          },
        },
        h('div', { style: { fontWeight: 600, color: 'var(--dsw-alias-label-primary)' } },
          'Фестрал: ошибка отрисовки этого экрана'),
        h('div', { style: { fontFamily: 'monospace', fontSize: 11, lineHeight: 1.5, wordBreak: 'break-word' } }, message),
        h('div', { style: { fontSize: 11, opacity: 0.7 } }, `сборка ${BUILD}`),
        h('button', {
          type: 'button',
          onClick: () => this.setState({ error: undefined }),
          style: {
            alignSelf: 'flex-start', font: 'inherit', fontSize: 12, padding: '6px 12px',
            cursor: 'pointer', color: 'var(--dsw-alias-bg-layer-1)',
            background: 'var(--dsw-alias-label-primary)', border: 'none', borderRadius: 8,
          },
        }, 'Попробовать снова'))
      }
    }

    /** Словари страницы: файлы `locale/*.json` читает только менеджер плагинов. */
    const DICTIONARIES = {
      ru: {
        'type.label': 'Фестрал',
        'guide.title': 'Объекты Фестрал',
        'guide.description': 'Каталог объектов недвижимости рабочей области',
        'guide.objects': 'Список объектов',
        'guide.entry': 'Привязать Фестрал к рабочей области',
        'guide.bindHint': 'Рабочая область ещё не привязана к Фестралу',
        'bind.action': 'Привязать Фестрал к рабочей области',
        'bind.bindHint': 'Привяжите Фестрал к этой рабочей области, чтобы работать с объектами',
        'bind.unboundHint': 'Эта рабочая область не привязана к Фестралу',
        'bind.binding': 'Привязываю…',
        'panel.loading': 'Читаю каталог…',
        'panel.empty': 'Объектов пока нет',
        'panel.emptyHint': 'Создайте первый объект: название и адрес появятся папкой в каталоге рабочей области',
        'panel.error': 'Не удалось прочитать каталог',
        'panel.photos': 'Фото',
        'panel.finished': 'готово',
        'panel.address': 'Адрес объекта',
        'panel.create': 'Создать объект',
        'panel.createHint': 'Например: Волкова-42',
        'panel.cancel': 'Отмена',
        'panel.submit': 'Создать',
        'panel.refresh': 'Обновить',
        'panel.unbind': 'Отвязать',
        'panel.generations': 'ген.',
        'panel.noPhotos': 'В объекте нет кадров',
        'panel.photoFailed': 'Кадр не открылся',
        'panel.original': 'Оригинал',
        'panel.result': 'Результат',
        'panel.model': 'Модель',
        'panel.noModel': 'не выбрана',
        'panel.perShot': 'кадр',
        'panel.back': 'К списку',
        'panel.logClean': 'Убрал вещи владельца',
        'panel.logWatermark': 'Нанесена надпись',
        'panel.pickVariant': 'клик — посмотреть',
        'panel.frame': 'кадр',
        'panel.addPhotos': 'Добавить фото',
        'panel.uploading': 'Загружаю',
        'panel.openFolder': 'Открыть папку',
        'panel.noPhotosShort': 'нет',
        'panel.task': 'Напишите задание для модели',
        'panel.send': 'Отправить',
        'panel.addAction': 'Своё действие',
        'panel.actionsTitle': 'Быстрые действия',
        'panel.actionLabel': 'Название кнопки',
        'panel.actionPrompt': 'Что должна сделать модель',
        'panel.save': 'Сохранить',
        'panel.delete': 'Удалить',
        'panel.moveUp': 'Выше',
        'panel.moveDown': 'Ниже',
        'panel.selected': 'выбрано',
        'panel.sending': 'Отправляю…',
        'panel.doneTitle': 'Готово',
        'panel.failedTitle': 'Не вышло',
        'hub.title': 'Хаб',
        'hub.hint': 'Место сортировки: здесь только смотрят и раскладывают кадры по объектам',
        'hub.empty': 'В хабе нет кадров',
        'hub.emptyHint': 'Положите фотографии в папку «Хаб/исходники» — они появятся здесь',
        'hub.select': 'Выберите кадры, чтобы разложить их по объектам',
        'hub.move': 'Разложить',
        'hub.toObject': 'В объект',
        'hub.toNew': 'В новый объект',
        'hub.newName': 'Название нового объекта',
        'hub.newAddress': 'Адрес нового объекта',
        'hub.cancel': 'Отмена',
        'hub.moved': 'Перенесено',
        'hub.skipped': 'Не перенесено',
        'hub.readonly': 'Хаб нельзя редактировать: только просмотр и раскладка',
        'hub.markAll': 'Выбрать все',
        'hub.clear': 'Снять выбор',
        'hub.selected': 'выбрано',
        'hub.faceTitle': 'Я Кашлак',
        'hub.faceText': 'Здесь кадры ждут своего дома. Смотри, отмечай галочками и раскладывай по объектам. Если объект ещё не заведён — выбери кадры и создай новый прямо отсюда. А редактировать хаб нельзя: это место сортировки.',
        'hub.faceSign': '🖤 🐾',
        'hub.count': 'Кадров',
        'hub.open': 'Открыть хаб',
        'hub.nodeTitle': 'Кашлак · Прочесть глазами',
        'hub.nodeExternal': 'Открыть в новой вкладке',
        'hub.nodeHint': 'Узел Кашлак — база живого опыта и её интерфейс. Это страница Ткани, встроенная в панель.',
      },
      en: {
        'type.label': 'Festral',
        'guide.title': 'Festral objects',
        'guide.description': 'The property catalog of this workspace',
        'guide.objects': 'Object list',
        'guide.entry': 'Bind Festral to this workspace',
        'guide.bindHint': 'This workspace is not bound to Festral yet',
        'bind.action': 'Bind Festral to this workspace',
        'bind.bindHint': 'Bind Festral to this workspace to work with its objects',
        'bind.unboundHint': 'This workspace is not bound to Festral',
        'bind.binding': 'Binding…',
        'panel.loading': 'Reading the catalog…',
        'panel.empty': 'No objects yet',
        'panel.emptyHint': 'Create the first object: a title and address become a folder in the workspace catalog',
        'panel.error': 'The catalog could not be read',
        'panel.photos': 'Photos',
        'panel.finished': 'finished',
        'panel.address': 'Object address',
        'panel.create': 'Create an object',
        'panel.createHint': 'For example: Volkova-42',
        'panel.cancel': 'Cancel',
        'panel.submit': 'Create',
        'panel.refresh': 'Refresh',
        'panel.unbind': 'Unbind',
        'panel.generations': 'gen.',
        'panel.noPhotos': 'This object has no photos',
        'panel.photoFailed': 'The photo did not open',
        'panel.original': 'Original',
        'panel.result': 'Result',
        'panel.model': 'Model',
        'panel.noModel': 'none selected',
        'panel.perShot': 'shot',
        'panel.back': 'Back to list',
        'panel.logClean': 'Removed the owner’s belongings',
        'panel.logWatermark': 'Lettering applied',
        'panel.pickVariant': 'double-click to choose a variant',
        'panel.frame': 'frame',
        'panel.addPhotos': 'Add photos',
        'panel.uploading': 'Uploading',
        'panel.openFolder': 'Open folder',
        'panel.noPhotosShort': 'none',
        'panel.task': 'Write a task for the model',
        'panel.send': 'Send',
        'panel.addAction': 'Custom action',
        'panel.actionsTitle': 'Quick actions',
        'panel.actionLabel': 'Button title',
        'panel.actionPrompt': 'What the model should do',
        'panel.save': 'Save',
        'panel.delete': 'Delete',
        'panel.moveUp': 'Up',
        'panel.moveDown': 'Down',
        'panel.selected': 'selected',
        'panel.sending': 'Sending…',
        'panel.doneTitle': 'Done',
        'panel.failedTitle': 'Failed',
        'hub.title': 'Hub',
        'hub.hint': 'Sorting place: view photos and move them into objects',
        'hub.empty': 'The hub has no photos',
        'hub.emptyHint': 'Put photos into the Hub/source folder — they will appear here',
        'hub.select': 'Select photos to sort them into objects',
        'hub.move': 'Sort out',
        'hub.toObject': 'To object',
        'hub.toNew': 'To a new object',
        'hub.newName': 'New object title',
        'hub.newAddress': 'New object address',
        'hub.cancel': 'Cancel',
        'hub.moved': 'Moved',
        'hub.skipped': 'Not moved',
        'hub.readonly': 'The hub is read-only: view and sort only',
        'hub.markAll': 'Select all',
        'hub.clear': 'Clear selection',
        'hub.selected': 'selected',
        'hub.faceTitle': 'I am Kashlak',
        'hub.faceText': 'Photos wait here for their home. Look, tick them and sort them into objects. If an object does not exist yet, select photos and create one right here. Editing the hub is not allowed: this is a sorting place.',
        'hub.faceSign': '🖤 🐾',
        'hub.count': 'Photos',
        'hub.open': 'Open hub',
        'hub.nodeTitle': 'Kashlak · Read with your eyes',
        'hub.nodeExternal': 'Open in a new tab',
        'hub.nodeHint': 'Kashlak’s node is her live experience base and interface. This is a Tkan page embedded in the panel.',
      },
    }

    /** Токены темы. Обводка — только у выбранного кадра, больше нигде. */
    const T = {
      bg: 'transparent',
      surface: 'var(--dsw-alias-bg-layer-1)',
      hover: 'var(--dsw-alias-interactive-bg-hover)',
      text: 'var(--dsw-alias-label-primary)',
      quiet: 'var(--dsw-alias-label-secondary)',
      faint: 'var(--dsw-alias-label-tertiary)',
      radius: 10,
    }

    /**
     * Иконки: один штрих 1.5, скруглённые концы, наследование цвета.
     *
     * Все рисуются одним размером и одним стилем, чтобы строка кнопок не
     * расползалась. Цвет берётся из `currentColor`, поэтому иконка сама гаснет
     * и подсвечивается вместе со своей кнопкой.
     */
    const ICONS = {
      back: 'M15 18l-6-6 6-6',
      upload: 'M12 16V4M7 9l5-5 5 5M4 20h16',
      folder: 'M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V7z',
      refresh: 'M20 12a8 8 0 11-2.34-5.66M20 4v5h-5',
      close: 'M18 6L6 18M6 6l12 12',
      check: 'M20 6L9 17l-5-5',
      plus: 'M12 5v14M5 12h14',
      send: 'M12 20V4M6 10l6-6 6 6',
      chevronUp: 'M18 15l-6-6-6 6',
      chevronDown: 'M6 9l6 6 6-6',
      edit: 'M4 20h4l10-10-4-4L4 16v4zM14 6l4 4',
      trash: 'M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14',
      original: 'M4 5h16v14H4zM9 12l2 2 4-4',
      result: 'M4 5h16v14H4zM4 15l4-4 3 3 3-3 6 6',
      sparkle: 'M12 3v6M12 15v6M3 12h6M15 12h6',
      image: 'M4 5h16v14H4zM4 15l4-4 3 3 3-3 6 6',
    }

    /**
     * Одна иконка.
     * @param props - `name`, `size`, `style`.
     * @returns элемент svg.
     */
    function Icon({ name, size = 14, style }) {
      const path = ICONS[name]
      if (path === undefined) return null
      return h('svg', {
        width: size, height: size, viewBox: '0 0 24 24', fill: 'none',
        stroke: 'currentColor', strokeWidth: 1.75,
        strokeLinecap: 'round', strokeLinejoin: 'round',
        'aria-hidden': true, focusable: false,
        style: { display: 'block', flex: 'none', ...style },
      }, h('path', { d: path }))
    }

    /**
     * Кнопка-иконка вместо надписи.
     *
     * Подпись остаётся в `title` и `aria-label`: человек видит значок, а
     * наведение и чтение с экрана дают слово. Там, где слово важнее значка —
     * главное действие и пустые состояния — остаётся текст.
     * @param props - `name`, `label`, `onClick`, `disabled`, `active`, `size`.
     * @returns кнопка.
     */
    function IconButton({ name, label, onClick, disabled, active, size = 15, style }) {
      const { hover, props } = useHover()
      return h('button', {
        type: 'button',
        ...props,
        onClick,
        disabled,
        title: label,
        'aria-label': label,
        style: {
          display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
          width: 26, height: 26, padding: 0, cursor: disabled ? 'default' : 'pointer',
          color: active || hover ? T.text : T.quiet,
          background: hover && !disabled ? T.hover : 'transparent',
          border: 'none', borderRadius: 7,
          opacity: disabled ? 0.4 : 1,
          transition: 'background 120ms ease, color 120ms ease',
          flex: 'none',
          ...style,
        },
      }, h(Icon, { name, size }))
    }

    /** Вызов Host-службы. */
    async function call(payload, signal) {
      const response = await fetch('api/festral', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
        ...signal === undefined ? {} : { signal },
      })
      if (!response.ok) throw new Error(`Фестрал: HTTP ${response.status}`)
      const envelope = await response.json()
      if (envelope.ok !== true) {
        throw new Error(envelope.error === undefined ? 'Фестрал не ответил' : envelope.error.message)
      }
      return envelope.value
    }

    /** Кнопка без обводки: обводка остаётся только выбранному кадру. */
    function ghost(extra) {
      return {
        font: 'inherit', fontSize: 12, padding: '6px 10px', cursor: 'pointer',
        color: T.text, background: 'transparent',
        border: 'none', borderRadius: T.radius,
        transition: 'background 120ms ease',
        ...extra,
      }
    }

    /** Кнопка-заливка для главного действия. */
    function solid(extra) {
      return {
        font: 'inherit', fontSize: 12, fontWeight: 600, padding: '8px 14px', cursor: 'pointer',
        color: 'var(--dsw-alias-bg-layer-1)', background: T.text,
        border: 'none', borderRadius: T.radius, textAlign: 'center',
        ...extra,
      }
    }

    /** Наведение для кнопок без своего состояния. */
    function useHover() {
      const [hover, setHover] = React.useState(false)
      return {
        hover,
        props: {
          onMouseEnter: () => setHover(true),
          onMouseLeave: () => setHover(false),
        },
      }
    }

    /**
     * Адрес кадра для `<img>`.
     *
     * Маршрут отдаёт байты по POST, а `<img>` умеет только GET. Картинку тянет
     * `fetch` и превращает в blob-URL; копия живёт до размонтирования.
     */
    function usePhotoUrl(sessionId, folder, photo, version, revision, variant) {
      const key=JSON.stringify([sessionId,folder,photo,version,revision,variant])
      const [loaded,setUrl]=React.useState(undefined)
      const url=loaded?.key===key?loaded?.url:undefined
      const [failed, setFailed] = React.useState(false)
      React.useEffect(() => {
        if (photo === undefined || photo === '') return undefined
        let live = true
        let created
        setFailed(false)
        setUrl(undefined)
        fetch('api/festral', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            method: version === 'hub' ? 'hubPhoto' : 'photo',
            sessionId, folder, photo, version,
            ...variant === undefined ? {} : { variant },
          }),
        })
          .then(response => {
            if (!response.ok) throw new Error(String(response.status))
            return response.blob()
          })
          .then(blob => {
            if (!live) return
            created = URL.createObjectURL(blob)
            setUrl({key,url:created})
          })
          .catch(() => { if (live) setFailed(true) })
        return () => {
          live = false
          if (created !== undefined) URL.revokeObjectURL(created)
        }
      }, [sessionId, folder, photo, version, revision, variant])
      return { url, failed }
    }

    /**
     * Кадр хаба: миниатюра, id, отметка выбора.
     *
     * Хаб — только просмотр и выбор: здесь нет ни модели, ни корзины, ни
     * вариантов. Отметка нужна, чтобы одним действием разложить кадры по
     * объектам.
     */
    function HubTile({ sessionId, photo, selected, checked, onOpen, onToggle, revision }) {
      const { url } = usePhotoUrl(sessionId, '', photo.name, 'hub', revision)
      return h('div', { className: 'tile' + (selected ? ' active' : '') },
        h('button', {
          className: 'photo', title: 'Кадр ' + photo.id, 'aria-label': 'Кадр ' + photo.id,
          'aria-current': selected, onClick: () => onOpen(photo.name),
        },
        url ? h('img', { className: 'thumb', src: url, alt: 'Кадр ' + photo.id }) : h('span', { className: 'thumb' }),
        h('span', { className: 'foot' }, photo.id || photo.name)),
        h('button', {
          className: 'tick', title: checked ? 'Снять отметку ' + photo.id : 'Отметить кадр ' + photo.id,
          'aria-label': (checked ? 'Снять отметку ' : 'Отметить кадр ') + photo.id,
          'aria-pressed': checked, onClick: () => onToggle(photo.name),
        }, checked ? '✓' : h('svg', { width: 16, height: 16, viewBox: '0 0 16 16' },
          h('rect', { x: 2, y: 2, width: 12, height: 12, rx: 3, fill: 'none', stroke: 'currentColor', strokeWidth: 1.5 }))))
    }

    const lookFace = `
    .fsb-wrap{container:fsb / inline-size;flex:none}
    .fsb{display:grid;grid-template-columns:clamp(148px,28cqw,224px) minmax(0,1fr);gap:18px;align-items:start;background:#1d2124;border-radius:16px;padding:14px 18px 14px 14px;min-height:0;width:100%;border:0;font:inherit;color:inherit;text-align:left}
    .fsb-facebox{position:relative;width:100%;aspect-ratio:1/1;border-radius:12px;overflow:hidden;background:#101214;display:block}
    .fsb-face{width:100%;height:100%;object-fit:cover;display:block}
    .fsb-facelink{display:block;border-radius:12px;overflow:hidden}
    .fsb-facelink:focus-visible{outline:2px solid var(--mint);outline-offset:2px}
    .fsb-textbtn{padding:0;border:0;background:none;cursor:pointer;display:block;text-align:left;font:inherit;color:inherit;border-radius:8px}
    .fsb-textbtn:focus-visible{outline:2px solid var(--mint);outline-offset:2px}
    .fsb-openbtn{font:inherit;font-size:12px;color:var(--mint);background:none;border:0;padding:0;cursor:pointer;text-align:left;align-self:flex-start;border-radius:6px}
    .fsb-openbtn:hover{filter:brightness(1.15)}
    .fsb-openbtn:focus-visible{outline:2px solid var(--mint);outline-offset:2px}
    .fsb-poet{display:flex;flex-direction:column;gap:5px;min-width:0}
    .fsb-title{font-size:16px;font-weight:600;color:var(--mint);letter-spacing:-.2px}
    .fsb-text{font-size:12px;line-height:1.5;color:#d7dbdd}
    .fsb-gallery{display:flex;gap:6px;margin-top:2px;align-self:flex-start;border-radius:8px}
    .fsb-gallery img{width:46px;height:46px;object-fit:cover;border-radius:8px;display:block;opacity:.86;transition:opacity 120ms ease,transform 120ms ease}
    .fsb-gallery:hover img{opacity:1}
    .fsb-gallery img:hover{transform:translateY(-1px)}
    .fsb-gallery:focus-visible{outline:2px solid var(--mint);outline-offset:2px}
    .fsb-sign{font-size:12px;color:#a9afb4}
    .fsb-open{color:var(--mint)}
    @container fsb (max-width:560px){.fsb{grid-template-columns:96px minmax(0,1fr);gap:12px;padding:10px}.fsb-title{font-size:14px}.fsb-text{font-size:11px;line-height:1.45}.fsb-gallery img{width:36px;height:36px;border-radius:6px}}
    @container fsb (max-width:440px){.fsb{grid-template-columns:76px minmax(0,1fr)}.fsb-sign{display:none}}
    `

    const lookHub = `
    .fs13.hub{display:flex;flex-direction:column;gap:12px;padding:16px 18px;overflow:hidden;height:100%;min-height:0}
    .fs13 .hubhead{display:flex;align-items:center;gap:10px;flex:none;min-width:0}
    .fs13 .hubhead .title{flex:none}
    .fs13 .hubhead .meta{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .fs13 .hubbody{display:grid;grid-template-columns:minmax(0,1fr) clamp(230px,25cqw,320px);gap:16px;flex:1;min-height:0}
    .fs13 .hubgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(118px,1fr));grid-auto-rows:max-content;gap:10px;align-content:start;overflow:auto;min-height:0;padding-right:2px}
    .fs13 .hubgrid .thumb{height:108px;width:100%;object-fit:cover}
    .fs13 .hubside{display:flex;flex-direction:column;gap:10px;overflow:auto;min-height:0;background:#202326;border-radius:14px;padding:14px}
    .fs13 .hubside .view{width:100%;min-height:0;flex:1;display:grid;place-items:center;background:#101214;border-radius:10px;overflow:hidden}
    .fs13 .hubside .view img{max-width:100%;max-height:100%;object-fit:contain;display:block}
    .fs13 .hubside .view .empty{font-size:12px;color:var(--muted);padding:18px;text-align:center}
    .fs13 .hubside textarea{min-height:0}
    .fs13 .hubside .hublist{display:flex;gap:6px;flex-wrap:wrap}
    .fs13 .hubside .note{font-size:11px;line-height:1.45;color:var(--muted)}
    .fs13 .hubside .warn{font-size:12px;color:#f1c27d}
    .fs13 .hubside .new{display:flex;flex-direction:column;gap:8px}
    .fs13 .hubside input{background:#141719;border-radius:9px;padding:9px 10px}
    .fs13 .hubside select{font:inherit;font-size:13px;color:var(--dsw-alias-label-primary);background:#181b1e;border:0;border-radius:9px;padding:9px 10px;outline:none;max-width:100%}
    .fs13 .hubside button{background:#2b3033;color:#e3e6e8}
    .fs13 .hubside button.primary{background:var(--mint);color:#132d26;font-weight:600}
    .fs13 .hubgrid .tile .foot{left:4px;bottom:4px;padding:2px 6px}
    @container fest (max-width:560px){.fs13 .hubbody{grid-template-columns:minmax(0,1fr)}.fs13 .hubside{order:-1;max-height:46%;flex:none}.fs13 .hubgrid{grid-template-columns:repeat(auto-fill,minmax(96px,1fr))}.fs13 .hubgrid .thumb{height:84px}}
    `

    /**
     * Лицо хаба: оживший портрет Кашлак.
     *
     * Видео тянется POST-запросом к службе и превращается в blob-URL: `<video>`
     * умеет только GET. Звук выключен, автозапуск и зацикливание — это фон
     * баннера, а не ролик, который смотрят. Пока видео грузится, на его месте
     * стоит постер, поэтому баннер не мигает пустотой.
     *
     * Клик по фото открывает её узел «Кашлак · Прочесть глазами» внутри
     * плагина — в iframe, а не в новой вкладке. Узел — это и есть её память:
     * живой опыт и интерфейс. Внешняя ссылка остаётся запасным выходом.
     */
    const KASHLAK_NODE = 'https://syndicate.su/lYoXUbKl2'

    function HubFace({ revision, onNode }) {
      const [video, setVideo] = React.useState(undefined)
      const [poster, setPoster] = React.useState(undefined)
      React.useEffect(() => {
        let live = true
        const created = []
        const load = async (name) => {
          const response = await fetch('api/festral', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ method: 'hubFace', name }),
          })
          if (!response.ok) return undefined
          const blob = await response.blob()
          if (!live) return undefined
          const url = URL.createObjectURL(blob)
          created.push(url)
          return url
        }
        load('kashlak.mp4').then(url => { if (live && url !== undefined) setVideo(url) }).catch(() => {})
        load('kashlak-poster.webp').then(url => { if (live && url !== undefined) setPoster(url) }).catch(() => {})
        return () => {
          live = false
          for (const url of created) URL.revokeObjectURL(url)
        }
      }, [revision])
      const picture = h('video', {
        className: 'fsb-face',
        src: video,
        poster,
        autoPlay: true,
        loop: true,
        muted: true,
        playsInline: true,
        preload: 'auto',
        'aria-label': 'Кашлак в мастерской у чашки',
      })
      if (onNode === undefined) return picture
      return h('button', {
        type: 'button',
        className: 'fsb-facelink',
        onClick: onNode,
        'aria-label': 'Открыть узел Кашлак',
        title: 'Открыть узел Кашлак · Прочесть глазами',
      }, picture)
    }

    /**
     * Мини-галерея портретов Кашлак под её текстом.
     *
     * Три её портрета из того же узла Ткани, что и лицо в баннере. Каждый
     * кадр — ссылка на «Кашлак · Прочесть глазами»: клик уводит к ней, а не
     * открывает картинку крупнее. Ссылка, а не кнопка: это переход в другое
     * место, и браузер должен уметь открыть его в новой вкладке.
     */
    // Три её кадра: улыбается у чашки (постер видео), держит нити, смотрит на
    // отпечаток. Робота Кортекса из того же узла сюда не берём — это не она.
    const KASHLAK_FACES = ['kashlak-poster.webp', 'kashlak-2.jpg', 'kashlak-3.jpg']

    function HubGallery({ onNode }) {
      const [faces, setFaces] = React.useState([])
      React.useEffect(() => {
        let live = true
        const created = []
        const load = async (name) => {
          const response = await fetch('api/festral', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ method: 'hubFace', name }),
          })
          if (!response.ok) return undefined
          const blob = await response.blob()
          if (!live) return undefined
          const url = URL.createObjectURL(blob)
          created.push(url)
          return url
        }
        Promise.all(KASHLAK_FACES.map(load))
          .then(urls => {
            if (!live) return
            setFaces(urls.map((url, index) => ({ name: KASHLAK_FACES[index], url })).filter(item => item.url !== undefined))
          })
          .catch(() => {})
        return () => {
          live = false
          for (const url of created) URL.revokeObjectURL(url)
        }
      }, [])
      if (faces.length === 0) return null
      const images = faces.map(item => h('img', {
        key: item.name,
        src: item.url,
        alt: 'Кашлак',
        loading: 'lazy',
      }))
      if (onNode !== undefined) {
        return h('div', { className: 'fsb-gallery' }, faces.map((item, index) => h('button', {
          key: item.name,
          type: 'button',
          className: 'fsb-gallerybtn',
          onClick: onNode,
          'aria-label': 'Открыть узел Кашлак',
          title: 'Кашлак · Прочесть глазами',
        }, images[index])))
      }
      return h('a', {
        className: 'fsb-gallery',
        href: KASHLAK_NODE,
        target: '_blank',
        rel: 'noopener noreferrer',
        'aria-label': 'Кашлак · Прочесть глазами',
        title: 'Кашлак · Прочесть глазами',
      }, images)
    }

    /**
     * Баннер с лицом хаба: оживший портрет Кашлак и её короткий текст.
     *
     * Один компонент на два экрана — сам хаб и список объектов: лицо одно, и
     * текст должен быть один, иначе две версии разойдутся. В списке баннер
     * кликабелен и ведёт в хаб; в хабе он просто шапка.
     */
    function HubBanner({ t, onClick, onNode, count }) {
      // Вся карточка не может быть кнопкой: внутри мини-галерея — ссылка на
      // узел Кашлак, а ссылка в кнопке недопустима. Поэтому в списке нажимаются
      // отдельно текст (открывает хаб) и портреты/галерея (ведут на её узел).
      const face = h('div', { className: 'fsb-facebox' }, h(HubFace, { revision: 0, onNode }))
      const title = h('div', { className: 'fsb-title' }, t('hub.faceTitle'))
      const text = h('div', { className: 'fsb-text' }, t('hub.faceText'))
      const tail = h('div', { className: 'fsb-sign' },
        t('hub.faceSign'),
        count === undefined
          ? null
          : ' · ' + t('hub.count') + ' ' + count,
        onClick === undefined ? null : h('span', { className: 'fsb-open' }, ' · ' + t('hub.open')))

      return h('div', { className: 'fsb-wrap' }, h('style', null, lookFace),
        h('div', { className: 'fsb' },
          face,
          h('div', { className: 'fsb-poet' },
            onClick === undefined
              ? title
              : h('button', {
                  type: 'button', className: 'fsb-textbtn', onClick,
                  'aria-label': t('hub.open'), title: t('hub.open'),
                }, title),
            text,
            onClick === undefined
              ? null
              : h('button', {
                  type: 'button', className: 'fsb-openbtn', onClick,
                  'aria-label': t('hub.open'), title: t('hub.open'),
                }, '→ ' + t('hub.open')),
            h(HubGallery, { onNode }),
            tail)))
    }

    /**
     * Раскладка панели с узлом Кашлак.
     *
     * Если панель широкая, узел открывается сбоку от текущего экрана (список,
     * хаб или объект) — видно и то, и другое. Если узкая — узел занимает всё
     * место, а под ним остаётся прежний экран. Порог — 760px по контейнеру
     * панели, а не по окну: важна ширина самой панели.
     */
    const lookPanel = `
    .fsp-wrap{container:fsp / inline-size;height:100%;min-height:0}
    .fsp{position:relative;display:flex;flex-direction:column;height:100%;min-height:0}
    .fsp-main{flex:1;min-width:0;min-height:0;display:flex;flex-direction:column;overflow:hidden}
    .fsp-main>*{height:100%;min-height:0}
    .fsp-node{position:absolute;inset:0;z-index:20;background:#0b0f14;min-height:0}
    .fsp-node>*{height:100%;min-height:0}
    .fsp.has-node .fsp-main{pointer-events:none}
    @container fsp (min-width:760px){
      .fsp{flex-direction:row}
      .fsp-main{flex:1 1 56%}
      .fsp-node{position:relative;inset:auto;z-index:auto;flex:0 0 44%;min-width:0}
      .fsp.has-node .fsp-main{pointer-events:auto}
    }
    `

    /**
     * Узел Кашлак внутри плагина.
     *
     * iframe грузит её страницу Ткани как есть: это база живого опыта и её
     * интерфейс, а не пересказ. У сайта нет запрета на встраивание
     * (`X-Frame-Options` и `frame-ancestors` не приходят), поэтому окно
     * открывается в панели. Если сайт всё же откажется — остаётся кнопка
     * «Открыть в новой вкладке».
     */
    const lookNode = `
    .fs13.node{display:flex;flex-direction:column;gap:0;padding:0;overflow:hidden;height:100%;min-height:0}
    .fs13 .nodehead{flex:none;display:flex;align-items:center;gap:8px;padding:8px 12px;min-width:0}
    .fs13 .nodehead .title{flex:1;min-width:0}
    .fs13 .nodeopen{display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:7px;color:var(--muted);text-decoration:none;flex:none}
    .fs13 .nodeopen:hover{color:#f5f6f7;background:#2b3033}
    .fs13 .nodeopen:focus-visible{outline:2px solid var(--mint);outline-offset:2px}
    .fs13 .nodeframe{flex:1;min-height:0;width:100%;border:0;background:#0b0f14;display:block}
    .fs13 .nodehint{flex:none;font-size:11px;line-height:1.4;color:var(--muted);padding:6px 14px 8px}
    `

    function HubNode({ t, onBack, embedded }) {
      const [revision, setRevision] = React.useState(0)
      return h('div', { className: 'fs13 node' },
        h('style', null, styles13 + lookNode),
        h('div', { className: 'nodehead' },
          embedded ? null : h(IconButton, { name: 'back', label: t('panel.back'), onClick: onBack }),
          h('div', { className: 'title cut' }, t('hub.nodeTitle')),
          h(IconButton, { name: 'refresh', label: t('panel.refresh'), onClick: () => setRevision(value => value + 1) }),
          embedded ? null : h('a', {
            className: 'nodeopen',
            href: KASHLAK_NODE,
            target: '_blank',
            rel: 'noopener noreferrer',
            title: t('hub.nodeExternal'),
            'aria-label': t('hub.nodeExternal'),
          }, h(Icon, { name: 'folder', size: 14 })),
          embedded ? h(IconButton, { name: 'close', label: t('panel.cancel'), onClick: onBack }) : null),
        h('iframe', {
          key: revision,
          className: 'nodeframe',
          src: KASHLAK_NODE,
          title: t('hub.nodeTitle'),
          referrerPolicy: 'no-referrer',
          allow: 'fullscreen',
        }),
        h('div', { className: 'nodehint' }, t('hub.nodeHint')))
    }

    /**
     * Экран хаба: только просмотр и раскладка по объектам.
     *
     * Здесь нет ни поля задания, ни модели, ни генерации, ни корзины — это
     * место сортировки, а не объект. Кадры выбираются отметками и уходят в
     * выбранный объект (или в новый), переносясь из хаба.
     */
    function HubScreen({ sessionId, t, invoke, onBack, onNode }) {
      const [state, setState] = React.useState(undefined)
      const [error, setError] = React.useState(undefined)
      const [opened, setOpened] = React.useState(undefined)
      const [checked, setChecked] = React.useState(() => new Set())
      const [revision, setRevision] = React.useState(0)
      const [busy, setBusy] = React.useState(false)
      const [target, setTarget] = React.useState('')
      const [creating, setCreating] = React.useState(false)
      const [name, setName] = React.useState('')
      const [address, setAddress] = React.useState('')
      const [report, setReport] = React.useState(undefined)
      const alive = React.useRef(true)

      const load = React.useCallback(async () => {
        try {
          const value = await invoke('hub', { sessionId })
          if (!alive.current) return
          setState(value)
          setError(undefined)
          setChecked(previous => new Set([...previous].filter(item => value.photos.some(photo => photo.name === item))))
        } catch (failure) {
          if (alive.current) setError(failure.message)
        }
      }, [invoke, sessionId])

      React.useEffect(() => {
        alive.current = true
        load()
        return () => { alive.current = false }
      }, [load])

      const current = state?.photos.find(photo => photo.name === opened) ?? state?.photos[0]
      const big = usePhotoUrl(sessionId, '', current?.name ?? '', 'hub', revision)
      const selected = [...checked].map(name => state?.photos.find(photo => photo.name === name)).filter(Boolean)

      const toggle = (name) => setChecked(previous => {
        const next = new Set(previous)
        if (next.has(name)) next.delete(name)
        else next.add(name)
        return next
      })

      const move = async () => {
        if (busy) return
        if (selected.length === 0) return
        if (!creating && target === '') return
        if (creating && name.trim() === '') return
        setBusy(true)
        setError(undefined)
        setReport(undefined)
        try {
          const result = await invoke('moveHub', {
            sessionId,
            photos: selected.map(photo => photo.name),
            ...(creating ? { name: name.trim(), address: address.trim() } : { folder: target }),
          })
          setReport(result)
          setChecked(new Set())
          setOpened(undefined)
          if (creating) { setName(''); setAddress(''); setCreating(false) }
          await load()
          setRevision(value => value + 1)
        } catch (failure) {
          setError(failure.message)
        } finally {
          setBusy(false)
        }
      }

      if (state === undefined) {
        return h('div', { style: { padding: 24, fontSize: 13, color: T.quiet } },
          error === undefined ? t('panel.loading') : `${t('panel.error')}: ${error}`)
      }

      return h('div', { className: 'fs13 hub' },
        h('style', null, styles13 + lookHub),
        h('div', { className: 'hubhead' },
          h(IconButton, { name: 'back', label: t('panel.back'), onClick: onBack }),
          h('div', { className: 'title cut' }, t('hub.title')),
          h('div', { className: 'meta', title: state.path },
            selected.length > 0 ? selected.length + ' ' + t('hub.selected') : t('hub.hint')),
          h(IconButton, { name: 'refresh', label: t('panel.refresh'), onClick: load }),
          h(IconButton, {
            name: 'folder', label: t('panel.openFolder'),
            onClick: async () => { try { await invoke('openFolder', { sessionId, folder: state.folder }) } catch (failure) { setError(failure.message) } },
          })),
        h(HubBanner, { t, onNode }),
        h('div', { className: 'hubbody' },
          h('div', { className: 'hubgrid' },
            state.photos.length === 0
              ? h('div', { className: 'note', style: { gridColumn: '1/-1', padding: '12px 4px' } },
                  h('div', { style: { fontWeight: 600, marginBottom: 4 } }, t('hub.empty')),
                  t('hub.emptyHint'))
              : state.photos.map(photo => h(HubTile, {
                  key: photo.name, sessionId, photo, revision,
                  selected: current?.name === photo.name,
                  checked: checked.has(photo.name),
                  onOpen: setOpened, onToggle: toggle,
                }))),
          h('aside', { className: 'hubside' },
            h('div', { className: 'view' },
              current === undefined
                ? h('div', { className: 'empty' }, t('hub.select'))
                : big.url
                  ? h('img', { src: big.url, alt: 'Кадр ' + (current.id || current.name) })
                  : h('div', { className: 'empty' }, big.failed ? t('panel.photoFailed') : t('panel.loading'))),
            current === undefined ? null : h('div', { className: 'note' },
              h('strong', null, current.id || '—'), ' · ', current.title),
            selected.length === 0
              ? h('div', { className: 'note' }, t('hub.select'))
              : h('div', { className: 'note' }, t('hub.selected') + ': ' + selected.length),
            h('div', { className: 'hublist' },
              h('button', {
                type: 'button', disabled: busy || state.photos.length === 0,
                onClick: () => setChecked(new Set(state.photos.map(photo => photo.name))),
              }, t('hub.markAll')),
              h('button', {
                type: 'button', disabled: busy || checked.size === 0,
                onClick: () => setChecked(new Set()),
              }, t('hub.clear'))),
            creating
              ? h('div', { className: 'new' },
                  h('input', {
                    value: name, placeholder: t('hub.newName'), autoFocus: true,
                    onChange: event => setName(event.target.value),
                  }),
                  h('input', {
                    value: address, placeholder: t('hub.newAddress'),
                    onChange: event => setAddress(event.target.value),
                  }),
                  h('div', { className: 'hublist' },
                    h('button', {
                      type: 'button', style: solid({ background: 'var(--mint)', color: '#132d26', fontWeight: 600, opacity: busy || selected.length === 0 || name.trim() === '' ? 0.55 : 1 }),
                      disabled: busy || selected.length === 0 || name.trim() === '',
                      onClick: move,
                    }, busy ? t('panel.sending') : t('hub.toNew')),
                    h('button', {
                      type: 'button', disabled: busy,
                      onClick: () => { setCreating(false); setError(undefined) },
                    }, t('hub.cancel'))))
              : h(React.Fragment, null,
                  state.objects.length === 0
                    ? h('div', { className: 'note' }, t('panel.emptyHint'))
                    : h('div', { className: 'new' },
                        h('select', {
                          value: target, style: inputStyle,
                          'aria-label': t('hub.toObject'),
                          onChange: event => setTarget(event.target.value),
                        },
                        h('option', { value: '' }, t('hub.toObject') + '…'),
                        state.objects.map(item => h('option', { key: item.folder, value: item.folder },
                          item.title + (item.address && item.address !== item.title ? ' — ' + item.address : '')))),
                        h('div', { className: 'hublist' },
                          h('button', {
                            type: 'button',
                            style: solid({ background: 'var(--mint)', color: '#132d26', fontWeight: 600, opacity: busy || selected.length === 0 || target === '' ? 0.55 : 1 }),
                            disabled: busy || selected.length === 0 || target === '',
                            onClick: move,
                          }, busy ? t('panel.sending') : t('hub.move')),
                          h('button', {
                            type: 'button', disabled: busy,
                            onClick: () => { setCreating(true); setTarget(''); setError(undefined) },
                          }, t('hub.toNew'))))),
            h('div', { className: 'note' }, t('hub.readonly')),
            error === undefined ? null : h('div', { className: 'warn' }, error),
            report === undefined ? null : h('div', { className: 'note' },
              h('strong', null, t('hub.moved') + ': '), report.moved.length,
              report.skipped.length === 0
                ? null
                : h('div', null, t('hub.skipped') + ': ' +
                    report.skipped.map(item => item.name + ' — ' + item.reason).join('; '))),
            report === undefined ? null : h('div', { className: 'note' },
              report.moved.map(item => item.to).join(', ')))))
    }

    /** Строка объекта в списке: миниатюра первого кадра и данные. */
    function ObjectRow({sessionId,item,onSelect,t}) {
      const cover=usePhotoUrl(sessionId,item.folder,item.cover??'','original',0)
      return h('button',{className:'apt17',onClick:()=>onSelect(item.folder)},
        cover.url?h('img',{src:cover.url,alt:''}):h('span',null,item.cover?'…':'Нет фото'),
        h('span',{className:'info28'},
          h('strong',{title:item.title},item.title),
          item.address&&item.address!==item.title&&h('small',{title:item.address},item.address)),
        h('small',{className:'count28'},'Фото · '+item.photos+'   /   С вариантами · '+item.cleaned))
    }
    const look17=`
    .apt17{display:grid;grid-template-columns:74px minmax(0,1fr) auto;align-items:center;gap:14px;width:100%;border:0;border-radius:10px;padding:8px;background:transparent;color:var(--dsw-alias-label-primary);cursor:pointer;text-align:left;font:inherit}
    .apt17:hover,.apt17:focus-visible{background:var(--dsw-alias-bg-layer-1)}
    .apt17>img,.apt17>span:first-child{width:74px;height:54px;display:grid;place-items:center;background:var(--dsw-alias-bg-layer-2);font-size:11px;object-fit:cover;border-radius:7px}
    .apt17 .info28{display:grid;gap:2px;min-width:0}
    .apt17 strong,.apt17 small{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .apt17 strong{font-size:15px;font-weight:600}
    .apt17 small{font-size:12px;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums}
    .apt17 .count28{color:var(--dsw-alias-label-tertiary)}
    @container catalog28 (max-width:530px){
      .apt17{grid-template-columns:62px minmax(0,1fr);gap:2px 10px;padding:7px 4px}
      .apt17>img,.apt17>span:first-child{grid-row:1/3;width:62px;height:54px}
      .apt17 .info28{align-self:end}.apt17 .count28{grid-column:2;align-self:start}}
    .fs13 .desk{gap:8px;padding:12px}
    .fs13 .desk .target{font-size:13px;font-weight:600}
    .fs13 .desk .tasks{display:flex;flex-flow:row wrap;gap:4px;max-height:106px;overflow:auto;align-items:center}
    .fs13 .desk .tasks button{font-size:12px;line-height:1.25;min-height:29px;height:auto;max-width:100%;overflow-wrap:anywhere;justify-content:center;padding:5px 8px;background:#ffffff09;color:#dce1e4}
    .fs13 .desk .tasks button:hover:not(:disabled),.fs13 .desk .tasks button.on{color:var(--mint);background:#29423b}
    @container fest (max-width:620px){.fs13 .desk{gap:5px;padding:8px}.fs13 .desk .tasks button{font-size:12px;padding:5px 8px}}

    .fs13 .viewer .versions button{flex-direction:column;position:relative;padding:4px 4px 6px;gap:4px;min-width:76px}
    .fs13 .viewer .versions img{display:block;width:clamp(72px,9cqw,114px);height:clamp(58px,9vh,100px);border-radius:6px}
    .fs13 .viewer .versions .chosen{position:absolute;top:8px;right:8px;background:#15191dde;color:white;border-radius:50%;width:21px}
    .fs13 .veil17{position:absolute;inset:0;background:#0009;display:grid;place-items:center;z-index:90}
    .fs13 .box17{width:min(360px,92%);padding:20px;background:#25292c;border-radius:16px;max-height:85%;overflow:auto}
    .fs13 .box17 button{background:#383d41}
    .fs13 .box17 .danger17{background:#f8bbb4;color:#421310}
    .fs13 .rail .trash17{flex:none;top:0;z-index:2;color:#c6cbcd;font-size:12px;position:sticky;background:#272b2e}
    @container fest (max-width:620px){.fs13 .viewer .versions img{width:62px;height:53px}.fs13 .viewer .versions button{min-width:66px;font-size:11px}.fs13 .layout{min-height:685px}}
    `
    const sources18=`








.fs13 .rail .tile .foot{max-width:calc(100% - 8px);left:4px;bottom:4px;padding:3px 5px;display:flex;flex-wrap:wrap;gap:0 5px;font-size:11px;line-height:14px}
.fs13 .source19{font-size:10px;overflow-wrap:anywhere}
.fs13 .queue19{display:flex;gap:5px 12px;flex-wrap:wrap;max-height:88px;overflow:auto;color:#d4dadd;font-size:12px}
.fs13 .queue19 span{white-space:nowrap}
@container fest (max-width:620px){.fs13 .rail .thumb{height:84px}.fs13 .rail .tile .foot{flex-direction:column;align-items:start;padding:2px 3px}.fs13 .rail .source19{font-size:9px}}

.fs13 .sources18{display:flex;gap:8px;overflow-x:auto;flex:none;padding:2px 0}
.fs13 .slot22{position:relative;flex:0 0 var(--slot);width:var(--slot);min-width:0;--slot:clamp(100px,9cqw,136px)}
.fs13 .slot22 .remove22{position:absolute;top:4px;right:4px;width:24px;min-height:24px;height:24px;padding:0;border-radius:50%;background:#101315cf;color:white}
.fs13 .slot22 .remove22:hover{background:#863d3d}
.fs13 button.tile18{width:100%;min-width:0;display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:clamp(60px,10vh,108px) auto;gap:0;padding:0;overflow:hidden;background:#272b2e;color:#c5cace}
.fs13 .tile18 .preview18{background:#101214;overflow:hidden;position:relative;width:100%;height:100%}
.fs13 .preview18 img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}
.fs13 .tile18 .pick18{padding:5px 4px;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fs13 .tile18:hover{background:#34383a}
.fs13 .tile18[aria-pressed=true]{color:var(--mint);background:#294b40}



@container fest (max-width:939px){.fs13 .slot22{--slot:86px}.fs13 button.tile18{grid-template-rows:64px auto}.fs13 .tile18 .pick18{font-size:11px;padding:5px 3px}.fs13 .sources18{gap:5px}}
`
    const styles13 = `.fs13{--mint:#a4e7cd;--base:#17191b;--panel:#222528;--muted:#a9afb4;--soft:#303539;color:#f5f6f7;background:var(--base);height:100%;container:fest / inline-size;font:13px/1.45 "Segoe UI",sans-serif;font-variant-numeric:tabular-nums;overflow:auto;scrollbar-width:thin}
.fs13 *{box-sizing:border-box;scrollbar-width:thin;scrollbar-color:#555b60 transparent}
.fs13 button{font:inherit;cursor:pointer;background:transparent;color:inherit;border:0;border-radius:8px;display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:32px;padding:6px 10px}
.fs13 button:hover:not(:disabled){filter:brightness(1.13)}
.fs13 button:disabled{opacity:.52;cursor:default}
.fs13 button:focus-visible,.fs13 input:focus-visible{outline:2px solid var(--mint);outline-offset:-2px}
.fs13 .layout{display:grid;grid-template-rows:auto minmax(0,1fr) auto;grid-template-columns:104px minmax(0,1fr);gap:12px 16px;padding:14px 18px;height:100%;min-height:595px}
.fs13 .line{display:flex;align-items:center;gap:8px;min-width:0}
.fs13 .spread{justify-content:space-between}
.fs13 .top{grid-column:1/-1}
.fs13 .grow{flex:1;min-width:0}
.fs13 .cut{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fs13 .title{font-size:18px;font-weight:600;letter-spacing:-.4px}
.fs13 small,.fs13 .meta{font-size:12px;color:var(--muted)}
.fs13 .top button{width:32px;padding:0;background:#ffffff07!important}
.fs13 .rail{display:flex;flex-direction:column;gap:10px;overflow:auto;padding-right:2px;min-height:0}
.fs13 .caption{color:var(--muted);font-size:11px;text-transform:uppercase;letter-spacing:1.35px;font-weight:600}
.fs13 .tile{position:relative;flex:none;border-radius:10px;overflow:hidden;background:var(--panel)}
.fs13 .tile button.photo{display:block;width:100%;padding:0;text-align:left;border-radius:0}
.fs13 .tile img{display:block;width:100%;object-fit:cover}
.fs13 .thumb{height:110px;display:block;background:#101113}
.fs13 .tile .foot{display:flex;align-items:center;gap:6px;padding:7px 8px;line-height:16px;font-size:12px}
.fs13 .tile.active .foot{color:var(--mint);background:#29423b}
.fs13 .tile .tick{padding:0;position:absolute;left:6px;top:6px;min-height:25px;width:25px;background:#121518b8;color:#fff;border-radius:6px}
.fs13 .tile .tick[aria-pressed=true]{color:#102b25;background:var(--mint)}
.fs13 .viewer{min-width:0;min-height:0;display:flex;flex-direction:column;gap:10px}


.fs13 button.on{background:#383d41;color:white}
.fs13 .frame{position:relative;overflow:hidden;flex:1;display:grid;place-items:center;min-height:145px;background:#0d0f11;border-radius:12px;isolation:isolate}
.fs13 .frame img{position:absolute;height:100%;width:100%;inset:0;object-fit:contain;user-select:none}
.fs13 .split{position:absolute;top:0;bottom:0;background:white;width:2px;box-shadow:0 0 6px #0006;pointer-events:none}
.fs13 .split span{display:grid;place-items:center;position:absolute;top:50%;width:34px;height:34px;background:white;color:#1b2225;transform:translate(-50%,-50%);border-radius:50%;box-shadow:0 2px 12px #0005}
.fs13 .frame input{position:absolute;inset:0;width:100%;height:100%;opacity:0;margin:0;cursor:ew-resize}
.fs13 .badge{position:absolute;top:12px;background:#111b;color:white;padding:5px 10px;border-radius:6px;font-size:11px;pointer-events:none}
.fs13 .versions{overflow-x:auto;gap:6px;flex:none;padding-bottom:2px}
.fs13 .versions button{background:var(--panel);padding:4px 9px 4px 4px;flex:none;color:#c1c7cb;font-size:12px}
.fs13 .versions button.active{background:#29423b;color:var(--mint)}
.fs13 .versions img{width:32px;height:36px;border-radius:5px;object-fit:cover}
.fs13 .desk{grid-column:1/-1;min-width:0;background:#202326;border-radius:14px;padding:14px;display:flex;flex-direction:column;gap:10px}
.fs13 .tasks{display:flex;align-items:center;gap:6px;overflow-x:auto}
.fs13 .tasks button{flex:none;background:#303438;color:#e3e6e8;font-size:12px}
.fs13 .tasks button.on{background:#324a41;color:var(--mint)}
.fs13 .prompt{background:#141719;border-radius:10px;padding:9px 11px}
.fs13 .prompt:focus-within{box-shadow:0 0 0 1px #89d3b9}
.fs13 textarea{width:100%;font:inherit;font-size:14px;line-height:1.5;color:white;resize:vertical;min-height:38px;max-height:140px;padding:1px;background:none;border:0;outline:none}
.fs13 textarea::placeholder{color:#939ca2}
.fs13 .submit{background:var(--mint);color:#132d26;font-weight:600;min-height:36px;padding:8px 15px;white-space:nowrap}
.fs13 .target{font-size:13px;font-weight:600;overflow-wrap:anywhere;max-height:64px;overflow:auto}
.fs13 .desk .accent{color:var(--mint)}
.fs13 .wide{display:none}
.fs13 .frame:has(input:focus-visible) .split span{outline:3px solid var(--mint)}.fs13 .pop{position:absolute;right:0;top:42px;width:min(330px,85cqw);z-index:5;max-height:250px;overflow:auto;background:#292d31;box-shadow:0 12px 40px #0007;border-radius:12px;padding:14px}
@container fest (min-width:940px){.fs13 .layout{grid-template-columns:124px minmax(0,1fr) clamp(285px,26cqw,350px);grid-template-rows:auto minmax(0,1fr);gap:20px 24px;padding:20px 26px}.fs13 .desk{grid-column:3;gap:16px;align-self:start;padding:19px;max-height:100%;overflow:auto}.fs13 .tasks{flex-direction:column;align-items:stretch;overflow:visible}.fs13 .tasks button{justify-content:start;padding:11px 12px;font-size:13px}.fs13 .wide{display:block}.fs13 .sendline{flex-wrap:wrap;gap:14px}.fs13 .sendline>.grow{flex-basis:100%}.fs13 .sendline .submit{width:100%}.fs13 textarea{min-height:120px;max-height:210px}.fs13 .thumb{height:128px}.fs13 .desk .prompt{padding:12px}.fs13 .versions img{width:44px;height:48px}}
@container fest (max-width:620px){.fs13 .layout{grid-template-columns:74px minmax(0,1fr);padding:10px;gap:10px}.fs13 .thumb{height:72px}.fs13 .tile .foot{padding:4px 6px}.fs13 .tile .name,.fs13 .optional{display:none}.fs13 .desk{padding:10px;gap:7px}.fs13 .versions img{width:24px;height:28px}.fs13 .versions button{gap:4px;padding-right:5px}.fs13 .title{font-size:16px}.fs13 .top .line{gap:3px}.fs13 .viewer{gap:7px}.fs13 .sendline .submit{padding:6px 10px}.fs13 .versions{gap:4px}.fs13 .prompt{padding:7px}.fs13 .top .meta{font-size:11px}}
@container fest (max-width:440px){.fs13 .layout{grid-template-columns:58px minmax(0,1fr);gap:7px;padding:8px}.fs13 .thumb{height:58px}.fs13 .rail{gap:7px}.fs13 .tile .foot{font-size:10px}.fs13 .caption{font-size:10px}.fs13 .versions img{display:none}.fs13 .versions button{padding:4px 7px}.fs13 .line{gap:4px}.fs13 .submit svg{display:none}.fs13 .desk{gap:6px}.fs13 .sendline .grow{max-width:calc(100% - 112px)}.fs13 .top .meta{max-width:45cqw}.fs13 .viewer .meta{display:none}}
.fs13 .top{position:relative;gap:12px;z-index:3;justify-content:flex-start}
.fs13 .top>.line:last-child{margin-left:auto}
.fs13 .identity{gap:14px}
.fs13 .stats{flex:none;color:var(--muted);font-size:12px}
.fs13 summary{list-style:none;cursor:pointer;padding:6px 0}
.fs13 summary:hover,.fs13 .stats[open] summary{color:white}
.fs13 .summary{position:absolute;top:38px;left:36px;background:#303438;color:white;border-radius:8px;padding:10px 15px;box-shadow:0 6px 25px #0005}


.fs13 .tile .foot{position:absolute;bottom:6px;left:6px;border-radius:5px;padding:3px 7px;background:#0d1013bd;color:white;font-size:11px}
.fs13 .tile.active .foot{background:var(--mint);color:#102d22;font-weight:600}
.fs13 .tile .tick{left:auto;right:5px;top:5px}
.fs13 .tile:not(.active) img{opacity:.78}
.fs13 .tile:hover img{opacity:1}
.fs13 .versions button.active{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary);font-weight:600}
.fs13 .chosen{color:var(--dsw-alias-label-primary);font-size:15px;font-weight:700}
.fs13 .tasks button{background:#2b3033;font-size:12px}
.fs13 .tasks button:hover:not(:disabled),.fs13 .versions button:hover:not(:disabled){background:#373e42}
.fs13 .desk{background:#1e2123}
.fs13 .split span{width:28px;height:28px}
.fs13 .target{font-size:14px}
.fs13 .frame{background:#101214}
.fs13 .frame .compare26{position:absolute;right:12px;bottom:12px;z-index:2;width:38px;height:38px;padding:0;border-radius:10px;background:#101316db;color:white;box-shadow:0 2px 8px #0003}
.fs13 .frame .compare26:hover{background:#34393e}
.fs13 .frame .compare26[aria-checked=true]{background:var(--mint);color:#112d26}
.fs13 .frame .compare26:focus-visible{outline:2px solid white;outline-offset:2px}
@container fest (min-width:940px){.fs13 .layout{grid-template-columns:104px minmax(0,1fr) clamp(264px,24cqw,324px);padding:16px 22px;gap:16px 20px}.fs13 .desk{padding:16px;gap:12px}.fs13 .thumb{height:clamp(90px,16vh,142px)}.fs13 .tasks button{font-size:13px;padding:10px 12px}.fs13 .versions img{height:38px;width:34px}}
@container fest (max-width:719px){.fs13 .top{flex-wrap:wrap;gap:6px}.fs13 .top .identity{max-width:none;gap:10px}.fs13 .tasks{display:grid;grid-template-columns:1fr 1fr;gap:5px;max-height:110px}.fs13 .tasks button{padding:6px;font-size:12px;line-height:1.24;height:100%}.fs13 .versions button{font-size:12px}.fs13 .desk{gap:6px}.fs13 .layout{min-height:640px}}
@container fest (max-width:440px){.fs13 .tile .foot{font-size:10px;bottom:3px;left:3px;padding:1px 5px}.fs13 .tile .tick{right:2px;top:2px;min-height:22px;width:22px}.fs13 .title{font-size:14px}.fs13 .top{gap:4px}.fs13 .target{font-size:13px}.fs13 .tasks button{font-size:11px}.fs13 .versions img{display:block;width:21px;height:26px}.fs13 .versions button{padding:3px 6px;gap:4px}}
`
    function sourceOf(photo){return photo?.sourceOriginal?null:(photo?.chosen??null)}
      function formatSource(current,name) {
        if(!name)return 'Оригинал'
        const n = /-v(\d+)\.[^.]+$/i.exec(name)
        const base=n?'v'+n[1]:'Без номера'
        const same=current?.variants.filter(v=>{
          const match=/-v(\d+)\.[^.]+$/i.exec(v.name)
          return match?.[1]===n?.[1]
        })||[]
        return same.length>1 ? base+' · '+name.split('.').pop().toUpperCase() : base
      }
    function Thumb({sessionId,folder,photo,selected,checked,onSelect,onToggle,revision,busy}) {
      const source=sourceOf(photo)
      const caption=formatSource(photo,source)
      const {url}=usePhotoUrl(sessionId,folder,photo.name,source?'result':'original',revision,source||undefined)
      const title=(checked?'Снять отметку ':'Отметить кадр ')+photo.id
      return h('div',{className:'tile'+(selected?' active':'')},
        h('button',{className:'photo',disabled:busy,title:'Кадр '+photo.id+' · '+caption,'aria-label':'Кадр '+photo.id,'aria-current':selected,onClick:()=>onSelect(photo.name)},
          url?h('img',{className:'thumb',src:url,alt:'Кадр '+photo.id}):h('span',{className:'thumb'}),
          h('span',{className:'foot'},photo.id,h('span',{className:'source19'},caption))),
        h('button',{className:'tick',disabled:busy,title,'aria-label':title,'aria-pressed':checked,onClick:()=>onToggle(photo.name)},checked?'✓':h('svg',{width:16,height:16,viewBox:'0 0 16 16'},h('rect',{x:2,y:2,width:12,height:12,rx:3,fill:'none',stroke:'currentColor',strokeWidth:1.5}))))
    }

    function SourceTile({sessionId,folder,photo,revision,name,caption,picked,pick,busy,remove}) {
      const {url}=usePhotoUrl(sessionId,folder,photo.name,name?'result':'original',revision,name||undefined)
      const title='В обработку · '+caption
      return h('div',{className:'slot22'},h('button',{className:'tile18',title,'aria-label':title,'aria-pressed':picked,disabled:busy,onClick:pick},
        h('span',{className:'preview18'},url&&h('img',{src:url,alt:''})),
        h('span',{className:'pick18'},picked?'✓ '+caption:caption)),
        name&&h('button',{type:'button',className:'remove22',disabled:busy,title:'Удалить версию '+caption,'aria-label':'Удалить версию '+caption,onClick:remove},h(Icon,{name:'close',size:14})))
    }

    function ModelPicker({ value, t, invoke, onPicked }) {
      const [models, setModels] = React.useState([])
      const [open, setOpen] = React.useState(false)
      const { hover, props } = useHover()
      React.useEffect(() => {
        let live = true
        invoke('models', {}).then(list => { if (live) setModels(list) }).catch(() => {})
        return () => { live = false }
      }, [invoke])
      const current = models.find(model => model.id === value)
      // Показываем короткое имя: длинное «Google: Nano Banana (Gemini 2.5 Flash Image)»
      // не влезает в строку и превращается в многоточие.
      const short = (model) => (model === undefined ? undefined : String(model.name).split(':').pop().trim())

      return h('div', { style: { position: 'relative', alignSelf: 'flex-start' } },
        h('button', {
          type: 'button',
          ...props,
          onClick: () => setOpen(state => !state),
          title: current?.name ?? value ?? '',
          style: {
            font: 'inherit', fontSize: 11, padding: '2px 0', cursor: 'pointer',
            color: hover || open ? T.text : T.faint,
            background: 'transparent', border: 'none',
            display: 'inline-flex', alignItems: 'center', gap: 4,
            maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
          },
        },
        h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } },
          short(current) ?? value ?? t('panel.noModel')),
        h(Icon, { name: open ? 'chevronUp' : 'chevronDown', size: 12 })),
        open
          ? h('div', {
              style: {
                position: 'absolute', zIndex: 40, bottom: '100%', left: 0, marginBottom: 6,
                width: 'min(285px, 80cqw)', maxHeight: 210, overflowY: 'auto',
                background: 'var(--dsw-alias-bg-layer-2, var(--dsw-alias-bg-layer-1))',
                borderRadius: 12, boxShadow: '0 12px 32px rgba(0,0,0,0.45)', padding: 4,
              },
            },
            models.length === 0
              ? h('div', { style: { padding: 10, fontSize: 12, color: T.faint } }, t('panel.loading'))
              : models.map(model => h('button', {
                  key: model.id,
                  type: 'button',
                  onClick: () => { setOpen(false); onPicked(model.id) },
                  style: {
                    display: 'flex', justifyContent: 'space-between', gap: 10,
                    width: '100%', textAlign: 'left', font: 'inherit', fontSize: 12,
                    padding: '7px 10px', cursor: 'pointer', border: 'none', borderRadius: 8,
                    color: T.text,
                    background: model.id === value ? T.hover : 'transparent',
                  },
                  onMouseEnter: (event) => { event.currentTarget.style.background = T.hover },
                  onMouseLeave: (event) => {
                    event.currentTarget.style.background = model.id === value ? T.hover : 'transparent'
                  },
                },
                h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, model.name),
                h('span', { style: { fontSize: 11, color: T.faint, flex: 'none' } },
                  `${Number(model.perShot).toFixed(2)} ₽`))))
          : null)
    }

    /** Окно правки быстрых действий. */
    function ActionsEditor({ actions, t, onSave, onClose }) {
      const [list, setList] = React.useState(actions.map(action => ({ ...action })))
      const [editing, setEditing] = React.useState(undefined)
      const [label, setLabel] = React.useState('')
      const [prompt, setPrompt] = React.useState('')

      const begin = (index) => {
        const action = list[index]
        setEditing(index === undefined ? -1 : index)
        setLabel(action?.label ?? '')
        setPrompt(action?.prompt ?? '')
      }
      const commit = () => {
        if (label.trim() === '' || prompt.trim() === '') return
        const next = [...list]
        const entry = {
          id: editing === -1 ? `custom-${Date.now()}` : next[editing].id,
          label: label.trim(),
          hint: '',
          prompt: prompt.trim(),
          builtin: editing === -1 ? false : next[editing].builtin,
        }
        if (editing === -1) next.push(entry)
        else next[editing] = entry
        setList(next)
        setEditing(undefined)
      }
      const move = (index, delta) => {
        const target = index + delta
        if (target < 0 || target >= list.length) return
        const next = [...list]
        const [item] = next.splice(index, 1)
        next.splice(target, 0, item)
        setList(next)
      }

      return h('div', {
        style: {
          position: 'fixed', inset: 0, zIndex: 60, display: 'flex',
          alignItems: 'center', justifyContent: 'center',
          background: 'rgba(0,0,0,0.55)',
        },
        onClick: onClose,
      },
      h('div', {
        onClick: (event) => event.stopPropagation(),
        style: {
          width: 460, maxWidth: '92vw', maxHeight: '82vh', overflowY: 'auto',
          background: 'var(--dsw-alias-bg-layer-2, var(--dsw-alias-bg-layer-1))',
          borderRadius: 16, padding: 18, display: 'flex', flexDirection: 'column', gap: 10,
        },
      },
      h('div', { style: { fontSize: 14, fontWeight: 600, color: T.text } }, t('panel.actionsTitle')),
      list.map((action, index) => h('div', {
        key: action.id,
        style: {
          display: 'flex', alignItems: 'center', gap: 6,
          padding: '7px 10px', borderRadius: 10, background: T.surface,
        },
      },
      h('span', { style: { flex: 1, fontSize: 12, color: T.text } }, action.label),
      h(IconButton, { name: 'chevronUp', size: 13, label: t('panel.moveUp'), style: { width: 22, height: 22 }, onClick: () => move(index, -1) }),
      h(IconButton, { name: 'chevronDown', size: 13, label: t('panel.moveDown'), style: { width: 22, height: 22 }, onClick: () => move(index, 1) }),
      h(IconButton, { name: 'edit', size: 13, label: t('panel.save'), style: { width: 22, height: 22 }, onClick: () => begin(index) }),
      h(IconButton, { name: 'trash', size: 13, label: t('panel.delete'), style: { width: 22, height: 22 }, onClick: () => setList(list.filter((_, position) => position !== index)) }))),
      editing === undefined
        ? h('button', {
            type: 'button',
            style: { ...solid({ alignSelf: 'flex-start' }), display: 'inline-flex', alignItems: 'center', gap: 6 },
            onClick: () => begin(-1),
          }, h(Icon, { name: 'plus', size: 14 }), t('panel.addAction'))
        : h('div', { style: { display: 'flex', flexDirection: 'column', gap: 8 } },
            h('input', {
              value: label, autoFocus: true, placeholder: t('panel.actionLabel'),
              onChange: (event) => setLabel(event.target.value),
              style: inputStyle,
            }),
            h('textarea', {
              value: prompt, placeholder: t('panel.actionPrompt'), rows: 5,
              onChange: (event) => setPrompt(event.target.value),
              style: { ...inputStyle, resize: 'vertical', fontFamily: 'inherit' },
            }),
            h('div', { style: { display: 'flex', gap: 8 } },
              h('button', { type: 'button', style: solid(), onClick: commit }, t('panel.save')),
              h('button', { type: 'button', style: ghost({ color: T.quiet }), onClick: () => setEditing(undefined) }, t('panel.cancel')))),
      h('div', { style: { display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 } },
        h('button', { type: 'button', style: ghost({ color: T.quiet }), onClick: onClose }, t('panel.cancel')),
        h('button', {
          type: 'button',
          style: solid(),
          onClick: () => { onSave(list); onClose() },
        }, t('panel.save')))))
    }

    const inputStyle = {
      font: 'inherit', fontSize: 13, padding: '9px 11px', boxSizing: 'border-box', width: '100%',
      color: T.text, background: T.surface,
      border: 'none', outline: 'none', borderRadius: 10,
    }

    // Совместимость с уже запущенной службой. Платные запросы не повторяем.
    async function runBatch(invoke,payload,sources,supportsRunSources){
      if(sources.every(src=>src.base==='original')){
        return invoke('run',{...payload,base:'original'})
      }
      if(supportsRunSources)return invoke('runSources',{...payload,sources})
      const report={done:[],failed:[],count:sources.length,total:0}
      for(const [i,src] of sources.entries()){
        try{
          const state=await invoke('object',{sessionId:payload.sessionId,folder:payload.folder})
          const photo=state.photos.find(p=>p.name===src.photo)
          if(!photo||(src.base==='result'?
            photo.sourceOriginal||photo.chosen!==src.sourceName:src.sourceName!==photo.name)){
            report.failed.push({photo:src.photo,message:'Выбор изменился. Проверьте кадр.'})
            continue
          }
          const part=await invoke('run',{...payload,photos:[src.photo],base:src.base,sourceName:src.sourceName})
          report.done.push(...part.done)
          report.failed.push(...part.failed)
          report.total+=Number(part.total||0)
        }catch(e){
          report.failed.push({photo:src.photo,message:e.message+' Проверьте журнал перед повтором.'})
          for(const rest of sources.slice(i+1))report.failed.push({photo:rest.photo,message:'Не отправлен'})
          break
        }
      }
      return report
    }

    const shortAction27=new Map([
      ['Сделать пустым и убранным','Убрать вещи'],['Больше света','Свет'],['Выровнять перспективу','Перспектива'],
      ['Освободить столешницу','Столешница'],['Убрать вещи с пола','Пол'],['Освободить полки','Полки'],['Убрать флаконы и полотенца','Флаконы и полотенца']
    ])
    function ObjectBody({ initialPhoto, detail, sessionId, folder, t, invoke, onBack, load, model, setModel, setError: setTopError }) {
      // В старой службе choose принимает только имя результата.
      // Указание base:original при отправке поддерживают обе версии.
      const [originals,setOriginals]=React.useState(()=>new Set())
      const useOriginal=(name,enabled)=>setOriginals(previous=>{
        const next=new Set(previous)
        if(enabled)next.add(name)
        else next.delete(name)
        return next
      })
      const ordered=React.useMemo(()=>detail.photos.map(p=>originals.has(p.name)?{...p,sourceOriginal:true}:p).sort((a,b)=>String(a.id).localeCompare(String(b.id),'ru',{numeric:true})),[detail.photos,originals])
      const [requested, setSelected] = React.useState(initialPhoto)
      const selected=ordered.find(p=>p.name===requested)?.name??ordered[0]?.name
      React.useEffect(()=>{if(!requested&&selected)setSelected(selected)},[requested,selected])
      const [checked, setChecked] = React.useState(() => new Set())
      const [revision, setRevision] = React.useState(0)
      const [busy, setBusy] = React.useState(false)
      const [task, setTask] = React.useState('')
      const [actions, setActions] = React.useState([])
      const [editingActions, setEditingActions] = React.useState(false)
      const [report, setReport] = React.useState(undefined)
      // Своя ошибка экрана: загрузка и открытие папки сообщают сюда, а не
      // всплывают в консоль, которую человек не видит.
      const [error, setError] = React.useState(undefined)

      React.useEffect(() => {
        let live = true
        invoke('actions', { sessionId })
          .then(list => { if (live) setActions(Array.isArray(list) ? list.map(a=>({...a,label:({"Кухня · столешница":"Освободить столешницу","Комната · пол":"Убрать вещи с пола","Полки · мелкие вещи":"Освободить полки","Санузел · поверхности":"Убрать флаконы и полотенца"})[a.label]??a.label})) : []) })
          .catch(() => { if (live) setActions([]) })
        return () => { live = false }
      }, [invoke, sessionId])

      const current = ordered.find(photo => photo.name === selected)
      const sourceName=sourceOf(current)
      const version=sourceName?'result':'original'
      const big=usePhotoUrl(sessionId,folder,selected??'',version,revision,sourceName||undefined)
      const [compare,setCompare]=React.useState(false)
      // Отмеченные кадры образуют отдельную очередь даже при одной галочке.
      const batch = checked.size > 0
      const queue=batch?ordered.filter(p=>checked.has(p.name)):current?[current]:[]
      const targets=queue.map(p=>p.name)
      const sources=queue.map(p=>({photo:p.name,base:sourceOf(p)?'result':'original',sourceName:sourceOf(p)||p.name}))
      const base=version
      const input=big
      const tag=name=>formatSource(current,name)
      const sourceLabel=sourceName?tag(sourceName):'Оригинал'
      const locked=!targets.length||(batch?checked.size!==targets.length:!input.url||input.failed)
      const ids=current?.id
      const field=React.useRef(null)
      const label = batch ? 'Отправить × '+targets.length : 'Отправить'
      const needsTask=!task.trim()
      const buttonText=busy?'В работе…':!targets.length?'Выберите кадр':locked?(batch?'Проверьте отметки':input.failed?'Фото недоступно':'Загрузка…'):needsTask?'Задать правку':label
      const compact = {fontSize:12, padding:'6px 10px',borderRadius:8}
      const control = (text, click, active=false) => h('button',{type:'button', disabled:busy, onClick:click,
        style:ghost({...compact,background:active?T.text:T.surface,color:active?T.surface:T.text})},text)

      const toggle = (name) => !busy && setChecked(previous => {
        const next = new Set(previous)
        if (next.has(name)) next.delete(name)
        else next.add(name)
        return next
      })

      const chooseVariant = async (variant) => {
        if(busy||!current)return
        if(variant===sourceName)return
        setBusy(true);setError(undefined)
        try {
          if(variant===null&&!detail.supportsChooseOriginal){
            useOriginal(selected,true)
          }else{
            await invoke('choose',{sessionId,folder,photo:selected,
              ...(variant===null?{base:'original'}:{base:'result',variant})})
            await load(true)
            useOriginal(selected,false)
          }
          if(!variant)setCompare(false)
          setReport(undefined)
        } catch(e){setError(e.message)} finally {setBusy(false)}
      }

      const send = async () => {
        if (busy || locked || task.trim() === '' || targets.length === 0) return
        setBusy(true)
        setReport(undefined)
        try {
          const payload={sessionId,folder,photos:targets,task:task.trim(),model}
          const result=batch
            ?await runBatch(invoke,payload,sources,detail.supportsRunSources===true&&!targets.some(n=>originals.has(n)))
            :await invoke('run',{...payload,base,sourceName:sourceName||selected})
          setReport(result)
          await load()
          setOriginals(previous=>{
            const next=new Set(previous)
            for(const item of result.done??[])next.delete(typeof item==='string'?item:item.photo)
            return next
          })
          setRevision(value => value + 1)
          setChecked(new Set(batch?result.failed.map(f=>f.photo).filter(n=>targets.includes(n)):[]))
          setCompare(false)
        } catch (failure) {
          setReport({ failed: [{ photo: '', message: failure.message }], done: [], total: 0, count: targets.length })
        } finally {
          setBusy(false)
        }
      }

      const saveActions = async (list) => {
        try {
          const saved = await invoke('saveActions', { sessionId, actions: list })
          setActions(saved)
        } catch { /* окно само не покажет ошибку */ }
      }

      const [bin,setBin]=React.useState(null)
      const trash=detail.trash??[]
      const moveVariant=async(p,variant,restore=false)=>{
        if(busy)return
        setBusy(true);setError(undefined)
        try{
          await invoke(restore?'restoreVariant':'trashVariant',{sessionId,folder,photo:p.name,variant})
          if(!restore&&sourceName===variant)setCompare(false)
          await load(true)
          setReport(undefined)
        }catch(e){setError(e.message)}finally{setBusy(false);setBin(null)}
      }
      const movePhoto=async(p,restore)=>{
        if(busy)return
        setBusy(true);setError(undefined)
        try{
          await invoke(restore?'restorePhoto':'trashPhoto',{sessionId,folder,photo:p.name})
          const i=ordered.indexOf(p)
          setSelected(restore?p.name:(ordered[i+1]??ordered[i-1])?.name)
          setCompare(false);setReport(undefined)
          await load();setRevision(n=>n+1)
        }catch(e){setError(e.message)}finally{setBusy(false);setBin(null)}
      }
      const [pos,setPos]=React.useState(48)
      const comparing=compare&&version==='result'
      const before=usePhotoUrl(sessionId,folder,comparing?selected:'','original',revision)
      const frame=h('div',{className:'frame'},
        !current?t('panel.noPhotos'):big.failed?'Не удалось открыть фото':!big.url?t('panel.loading'):
          h(React.Fragment,null,h('img',{src:big.url,alt:'Фото '+current.id}),
            sourceName&&h('button',{className:'compare26',type:'button',role:'switch','aria-checked':comparing,
              'aria-label':'Сравнить с оригиналом',title:'Сравнить с оригиналом',onClick:()=>setCompare(value=>!value)},
              h('svg',{width:22,height:22,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:1.7,strokeLinecap:'round','aria-hidden':true},
                h('rect',{x:3,y:5,width:18,height:14,rx:3}),
                h('path',{d:'M12 2v20'}),
                h('path',{d:'M5 8a1 1 0 0 1 1-1h4v10H6a1 1 0 0 1-1-1Z',fill:'currentColor',stroke:'none'}))),

            comparing&&(before.failed?'':before.url&&h(React.Fragment,null,
              h('img',{src:before.url,alt:'Оригинал',style:{clipPath:'inset(0 '+(100-pos)+'% 0 0)'}}),
              h('span',{className:'badge',style:{left:12}},'До'),h('span',{className:'badge',style:{right:12}},'После'),
              h('div',{className:'split',style:{left:pos+'%'}},h('span',null,'↔')),
              h('input',{type:'range',min:0,max:100,value:pos,'aria-label':'Граница сравнения',onChange:e=>setPos(Number(e.target.value))}))),
            comparing&&!before.url&&h('span',{className:'badge'},before.failed?'Оригинал недоступен':t('panel.loading'))))
      return h('div',{className:'fs13',style:{position:'relative'}},
        h('style',null,styles13+look17+sources18),
        bin&&h('div',{className:'veil17',onKeyDown:e=>{if(e.key==='Escape'&&!busy)setBin(null)}},
          h('div',{className:'box17',role:'dialog','aria-modal':true,'aria-label':'Корзина'},
            h('div',{className:'line spread'},h('strong',null,bin==='list'?'Корзина':'Удалить кадр '+bin.id+'?'),
              h('button',{autoFocus:true,disabled:busy,onClick:()=>setBin(null)},bin==='list'?'Закрыть':'Отмена')),
            bin==='list'?trash.map(p=>h('p',{key:JSON.stringify([p.name,p.variant]),className:'line spread'},h('span',{title:p.variant},'Кадр '+p.id+(p.variant?' · '+formatSource(null,p.variant)+' · '+p.variant.split('.').pop().toUpperCase():'')),h('button',{disabled:busy,onClick:()=>p.variant?moveVariant(p,p.variant,true):movePhoto(p,true)},'Восстановить'))):
            h(React.Fragment,null,h('p',null,'Оригинал и все версии переместятся в корзину объекта. Файлы останутся на диске.'),
              h('button',{className:'danger17',disabled:busy,onClick:()=>movePhoto(bin,false)},'В корзину')))),
        h('div',{className:'layout',inert:bin?'':undefined},
          h('div',{className:'top line spread'},
            h(IconButton,{name:'back',label:t('panel.back'),onClick:onBack}),
            h('div',{className:'identity grow line'},
              h('div',{className:'title cut'},detail.title),
              h('details',{className:'stats'},h('summary',{title:'Расходы по объекту'},Number(detail.tally['стоимость']).toFixed(2).replace('.',',')+' ₽'),
                h('div',{className:'summary'},
                  h('div',null,'Оригиналы · '+(detail.counts?.originals??ordered.length)),
                  h('div',null,'С вариантами · '+(detail.counts?.withVariants??ordered.filter(p=>p.variants.length).length)),
                  h('div',null,'Генерации · '+detail.tally['генераций']),
                  detail.price&&h('div',null,'Принято · '+detail.price.accepted),
                  detail.price&&h('div',null,'За принятый кадр · '+(detail.price.pricePerAccepted==null?'—':Number(detail.price.pricePerAccepted).toFixed(2).replace('.',',')+' ₽'))))),
            h('div',{className:'line'},
              h(PhotoUploader,{sessionId,folder,t,invoke,busy,setBusy,setError,onUploaded:async()=>{await load();setRevision(x=>x+1)}}),
              h(IconButton,{name:'folder',label:t('panel.openFolder'),onClick:async()=>{try{await invoke('openFolder',{sessionId,folder})}catch(e){setError(e.message)}}}),
              h(IconButton,{name:'refresh',label:t('panel.refresh'),onClick:load}))),
          h('aside',{className:'rail','aria-label':'Кадры'},trash.length>0&&h('button',{className:'trash17',title:'Корзина',disabled:busy||batch,onClick:()=>setBin('list')},h(Icon,{name:'trash'}),trash.length),
            
            ordered.map(photo=>h(Thumb,{key:photo.name,sessionId,folder,revision,photo,busy,selected:selected===photo.name,
              checked:checked.has(photo.name),onToggle:toggle,onSelect:name=>{if(!sourceOf(ordered.find(p=>p.name===name)))setCompare(false);setSelected(name);setReport(undefined);setError(undefined)}}))),
          h('section',{className:'viewer'},
            frame,
            current&&h('div',{className:'sources18',key:current.name,'aria-label':'Источник обработки'},
              [null,...current.variants.map(v=>v.name)].map(name=>h(SourceTile,{
                key:name||'original',sessionId,folder,photo:current,revision,name,busy,
                caption:name?tag(name):'Оригинал',picked:name===sourceName,
                remove:()=>moveVariant(current,name),pick:()=>chooseVariant(name)})))),
          h('section',{className:'desk'},
            h('div',{className:'line spread',role:'status'},
              batch?h('div',{className:'target'},'В обработку · '+targets.length):
                current?h('div',{className:'grow'},
                  h('div',{className:'target'},ids+' · '+sourceLabel),
                  input.failed&&h('small',null,'Не удалось загрузить источник')):h('div',null,'Добавьте фото'),
              batch?control('Снять отметки',()=>setChecked(new Set())):
                h('div',{className:'line'},h(IconButton,{name:'edit',label:t('panel.actionsTitle'),onClick:()=>setEditingActions(true)}),current&&h(IconButton,{name:'trash',disabled:busy,label:'Удалить кадр '+current.id,onClick:()=>setBin(current)}))),
            batch&&h('div',{className:'queue19','aria-live':'polite'},queue.map(p=>h('span',{key:p.name},p.id+' · '+formatSource(p,sourceOf(p))))),
            h('div',{className:'tasks'},actions.map(a=>h('button',{key:a.id,title:a.hint?a.label+' — '+a.hint:a.label,'aria-label':a.label,'aria-pressed':task===a.prompt,disabled:busy,
              className:task===a.prompt?'on':'',onClick:()=>setTask(a.prompt)},shortAction27.get(a.label)??a.label))),
            h('div',{className:'prompt'},
              h('textarea',{ref:field,rows:2,'aria-label':'Задание',value:task,disabled:busy,placeholder:'Выберите действие выше или опишите правку',
                onChange:e=>setTask(e.target.value),onKeyDown:e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();send()}}}),
              h('div',{className:'line sendline'},
                h('div',{className:'grow'},h(ModelPicker,{value:model,t,invoke,onPicked:setModel})),
                h('button',{type:'button',className:'submit',title:buttonText,disabled:busy||locked,onClick:needsTask?()=>field.current?.focus():send},buttonText))),
            error&&h('div',{role:'alert'},error),
            report&&h('div',{role:'status'},'Готово '+ (report.done?.length??0) +' из '+report.count+' · '+Number(report.total||0).toFixed(2)+' ₽',
              (report.failed||[]).map((item,i)=>h('div',{key:i,role:'alert'},item.photo+' '+item.message))),
          )),
        editingActions&&h(ActionsEditor,{actions,t,onSave:saveActions,onClose:()=>setEditingActions(false)}))
    }

    /** Экран объекта с загрузкой. */
    function ObjectScreen({ initialPhoto, sessionId, folder, t, invoke, onBack }) {
      const [detail, setDetail] = React.useState(undefined)
      const [error, setError] = React.useState(undefined)
      const [model, setModel] = React.useState(undefined)
      const alive = React.useRef(true)

      const load = React.useCallback(async (verify=false) => {
        try {
          const value = await invoke('object', { sessionId, folder })
          if (!alive.current) return
          setDetail(value)
          setModel(value.model)
          setError(undefined)
        } catch (failure) {
          if (alive.current) setError(failure.message)
          if(verify===true)throw failure
        }
      }, [invoke, sessionId, folder])

      React.useEffect(() => {
        alive.current = true
        load()
        return () => { alive.current = false }
      }, [load])

      const pickModel = React.useCallback(async (id) => {
        setModel(id)
        try { await invoke('setModel', { sessionId, folder, model: id }) } catch { /* показан прежний */ }
      }, [invoke, sessionId, folder])

      if (error !== undefined && detail === undefined) {
        return h('div', { style: { padding: 24, fontSize: 13, color: T.quiet } }, `${t('panel.error')}: ${error}`)
      }
      if (detail === undefined) {
        return h('div', { style: { padding: 24, fontSize: 13, color: T.quiet } }, t('panel.loading'))
      }
      return h(ObjectBody, {
        key: folder,
        initialPhoto, detail, sessionId, folder, t, invoke, onBack, load,
        model, setModel: pickModel, setError,
      })
    }

    /**
     * Чтение выбранных файлов и отправка их в службу по одному.
     *
     * Браузер не отдаёт путь к файлу, поэтому байты читаются здесь и уходят
     * содержимым. Файлы не отправляем пачкой в одном запросе: тело запроса
     * ограничено, а по одному видно, какой кадр уже лёг на диск.
     */
    function PhotoUploader({ sessionId, folder, t, invoke, onUploaded, busy, setBusy, setError }) {
      const input = React.useRef(null)
      const [progress, setProgress] = React.useState(undefined)

      const readOne = (file) => new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result ?? ''))
        reader.onerror = () => reject(new Error(`не прочитан: ${file.name}`))
        reader.readAsDataURL(file)
      })

      const handle = async (files) => {
        const list = [...(files ?? [])]
        if (list.length === 0) return
        setBusy(true)
        setError(undefined)
        let saved = 0
        try {
          for (let index = 0; index < list.length; index += 1) {
            const file = list[index]
            setProgress(`${index + 1} / ${list.length}`)
            const dataUrl = await readOne(file)
            // data:image/png;base64,XXXX → только полезная часть.
            const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1)
            try {
              await invoke('upload', { sessionId, folder, name: file.name, base64 })
              saved += 1
            } catch (failure) {
              setError(`${file.name}: ${failure.message}`)
            }
          }
          if (saved > 0) await onUploaded()
        } finally {
          setProgress(undefined)
          setBusy(false)
          if (input.current !== null) input.current.value = ''
        }
      }

      return h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: 4 } },
        h('input', {
          ref: input,
          type: 'file',
          accept: 'image/*',
          multiple: true,
          style: { display: 'none' },
          onChange: (event) => { handle(event.target.files) },
        }),
        h(IconButton, {
          name: 'upload',
          label: t('panel.addPhotos'),
          disabled: busy,
          onClick: () => { if (input.current !== null) input.current.click() },
        }),
        progress === undefined
          ? null
          : h('span', { style: { fontSize: 10, color: T.faint, fontVariantNumeric: 'tabular-nums' } }, progress))
    }

    /** Экран непривязанной области. */
    function BindScreen({ t, onBind, root }) {
      const [busy, setBusy] = React.useState(false)
      return h('div', { style: { padding: 24, display: 'flex', flexDirection: 'column', gap: 12, maxWidth: 420 } },
        h('div', { style: { fontSize: 14, fontWeight: 600, color: T.text } }, t('bind.unboundHint')),
        h('div', { style: { fontSize: 12, lineHeight: 1.45, color: T.quiet } }, t('bind.bindHint')),
        h('button', {
          type: 'button', disabled: busy, style: solid({ opacity: busy ? 0.6 : 1, alignSelf: 'flex-start' }),
          onClick: async () => { setBusy(true); try { await onBind() } finally { setBusy(false) } },
        }, busy ? t('bind.binding') : t('bind.action')),
        root === undefined ? null : h('div', { style: { fontSize: 11, color: T.faint } }, root))
    }

    /** Тело вкладки: список объектов или один объект. */
﻿    function FestralPanel({ sessionId, t, call: invoke }) {
      const [state, setState] = React.useState({ phase: 'loading' })
      const [opened, setOpened] = React.useState(undefined)
      const [hub, setHub] = React.useState(false)
      const [node, setNode] = React.useState(false)
      const [creating, setCreating] = React.useState(false)
      const [name, setName] = React.useState('')
      const [address, setAddress] = React.useState('')
      const [error, setError] = React.useState(undefined)
      const alive = React.useRef(true)

      const load = React.useCallback(async () => {
        try {
          const value = await invoke('status', { sessionId })
          if (!alive.current) return
          const objects=[...(value.objects??[])]
          // Совместимость с версией службы без даты в списке.
          const missing=objects.filter(o=>o.created===undefined)
          await Promise.all(Array.from({length:Math.min(3,missing.length)},async()=>{
            while(alive.current&&missing.length){
              const item=missing.pop()
              try{item.created=(await invoke('object',{sessionId,folder:item.folder})).created}
              catch{item.created=null}
            }
          }))
          if(!alive.current)return
          objects.sort((a,b)=>(Date.parse(b.created)||0)-(Date.parse(a.created)||0)||a.folder.localeCompare(b.folder,'ru',{numeric:true}))
          setState({phase:'ready',value:{...value,objects}})
          setError(undefined)
        } catch (failure) {
          if (alive.current) setState({ phase: 'error', message: failure.message })
        }
      }, [invoke, sessionId])

      React.useEffect(() => {
        alive.current = true
        load()
        return () => { alive.current = false }
      }, [load])

      if (state.phase === 'loading') {
        return h('div', { style: { padding: 24, fontSize: 13, color: T.quiet } }, t('panel.loading'))
      }
      if (state.phase === 'error') {
        return h('div', { style: { padding: 24, fontSize: 13, color: T.quiet } },
          `${t('panel.error')}: ${state.message}`,
          h('div', { style: { marginTop: 12 } },
            h('button', { type: 'button', style: solid(), onClick: load }, t('panel.refresh'))))
      }
      const value = state.value
      if (!value.bound) {
        return h(BindScreen, {
          t, root: value.root,
          onBind: async () => { await invoke('bind', { sessionId }); await load() },
        })
      }

      // Список объектов — тот же экран, что и раньше, но теперь может жить
      // рядом с узлом Кашлак: на широкой панели узел открывается сбоку, а не
      // вместо списка.
      const listBody = h('div', { style: { display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 } },
        h('div', {
          style: {
            flex: 'none', display: 'flex', alignItems: 'center', gap: 8, padding: '10px 16px',
          },
        },
        h('span', { style: { fontSize: 13, fontWeight: 600, color: T.text, flex: 'none' } }, t('guide.title')),
        h('span', {
          style: {
            fontSize: 11, color: T.faint, flex: 1, overflow: 'hidden',
            textOverflow: 'ellipsis', whiteSpace: 'nowrap',
          },
          title: value.root,
        }, value.root),
        h(IconButton, { name: 'refresh', label: t('panel.refresh'), onClick: load }),
        h(IconButton, {
          name: 'close',
          label: t('panel.unbind'),
          onClick: async () => { await invoke('unbind', { sessionId }); await load() },
        })),

        value.hub?.exists
          ? h('div', { style: { padding: '0 16px 10px' } },
              h(HubBanner, { t, count: value.hub.photos, onClick: () => setHub(true), onNode: () => setNode(true) }))
          : null,

        creating
          ? h('div', { style: { padding: 16, display: 'flex', flexDirection: 'column', gap: 8 } },              h('input', {
                value: name, placeholder: t('panel.createHint'), autoFocus: true,
                onChange: (event) => setName(event.target.value), style: inputStyle,
              }),
              h('input', {
                value: address, placeholder: t('panel.address'),
                onChange: (event) => setAddress(event.target.value), style: inputStyle,
              }),
              h('div', { style: { display: 'flex', gap: 8 } },
                h(IconButton, {
                  name: 'check',
                  label: t('panel.submit'),
                  onClick: async () => {
                    try {
                      await invoke('create', { sessionId, name, address })
                      setName(''); setAddress(''); setCreating(false); await load()
                    } catch (failure) { setError(failure.message) }
                  },
                }),
                h(IconButton, {
                  name: 'close',
                  label: t('panel.cancel'),
                  onClick: () => { setCreating(false); setError(undefined) },
                })))
          : h('div', { style: { padding: '0 16px 8px' } },
              h('button', {
                type: 'button',
                style: { ...solid(), display: 'inline-flex', alignItems: 'center', gap: 6 },
                onClick: () => setCreating(true),
              }, h(Icon, { name: 'plus', size: 14 }), t('panel.create'))),

        error === undefined ? null : h('div', { style: { padding: '0 16px 8px', fontSize: 12, color: T.faint } }, error),

        h('div', {
          style: {
            flex: 1, minHeight: 0, overflowY: 'auto', padding: '4px 16px 16px',
            display:'grid',gridTemplateColumns:'minmax(0,1fr)',gap:2,alignContent:'start',container:'catalog28 / inline-size',
          },
        },h('style',null,look17),
        value.objects.length === 0
          ? h('div', { style: { padding: '12px 4px', fontSize: 12, lineHeight: 1.5, color: T.quiet } },
              h('div', { style: { fontWeight: 600, marginBottom: 4 } }, t('panel.empty')),
              t('panel.emptyHint'))
          : value.objects.map(item => h(ObjectRow, {
              key: item.folder, item, t,
              // Сессия обязательна: без неё обложка молча остаётся серой.
              sessionId,
              onSelect: (folder) => setOpened(folder),
            }))))

      // Узел Кашлак всегда живёт в общей рамке: широко — колонкой сбоку от
      // текущего экрана, узко — поверх него (см. lookPanel).
      const withNode = (main) => h(ErrorBoundary, null,
        h('div', { className: 'fsp-wrap' }, h('style', null, lookPanel),
          h('div', { className: 'fsp' + (node ? ' has-node' : '') },
            h('div', { className: 'fsp-main' }, main),
            node
              ? h('div', { className: 'fsp-node' },
                  h(ErrorBoundary, null, h(HubNode, { t, onBack: () => setNode(false), embedded: true })))
              : null)))

      if (hub) {
        return withNode(h(HubScreen, { sessionId, t, invoke, onBack: () => { setHub(false); load() }, onNode: () => setNode(true) }))
      }
      if (opened !== undefined) {
        return withNode(h(ObjectScreen, {
          sessionId, folder: opened, t, invoke, initialPhoto:value.objects.find(item=>item.folder===opened)?.cover,
          onBack: () => { setOpened(undefined); load() },
        }))
      }
      return withNode(listBody)
    }

    /** Карточка на стартовой странице: привязка либо вход в список. */
    function FestralCard({ sessionId, t, call: invoke, open }) {
      const [bound, setBound] = React.useState(undefined)
      const [busy, setBusy] = React.useState(false)
      const { hover, props } = useHover()

      React.useEffect(() => {
        let live = true
        invoke('status', { sessionId })
          .then(value => { if (live) setBound(value.bound === true) })
          .catch(() => { if (live) setBound(false) })
        return () => { live = false }
      }, [invoke, sessionId])

      const isBound = bound === true
      const label = bound === undefined
        ? t('guide.entry')
        : isBound ? t('guide.objects') : t('guide.entry')
      const hint = bound === undefined ? '' : isBound ? t('guide.description') : t('guide.bindHint')

      const activate = async () => {
        if (busy) return
        if (isBound) { open(); return }
        setBusy(true)
        try { await invoke('bind', { sessionId }); setBound(true) }
        catch { setBound(false) }
        finally { setBusy(false) }
      }

      return h('button', {
        type: 'button',
        onClick: activate,
        disabled: busy,
        ...props,
        style: {
          display: 'flex', gap: 14, alignItems: 'center', boxSizing: 'border-box',
          width: 380, maxWidth: '100%', minHeight: 56, padding: '14px 20px',
          color: T.text, font: 'inherit', textAlign: 'left',
          background: hover ? T.hover : T.surface,
          border: 'none', borderRadius: 16,
          cursor: busy ? 'default' : 'pointer', opacity: busy ? 0.6 : 1,
        },
      },
      h('span', {
        style: {
          display: 'flex', flex: 'none', alignItems: 'center', justifyContent: 'center',
          width: 26, height: 26, color: T.quiet,
        },
      },
      h('svg', { width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': true },
        h('rect', { x: 3, y: 6, width: 18, height: 14, rx: 2, stroke: 'currentColor', strokeWidth: 1.5 }),
        h('path', { d: 'M3 10h18', stroke: 'currentColor', strokeWidth: 1.5 }),
        h('circle', { cx: 7.5, cy: 14.5, r: 1.4, fill: 'currentColor' }))),
      h('span', { style: { display: 'flex', flex: 1, flexDirection: 'column', gap: 3, minWidth: 0 } },
        h('span', {
          style: {
            fontSize: 14, lineHeight: 1.4, whiteSpace: 'nowrap',
            overflow: 'hidden', textOverflow: 'ellipsis',
          },
        }, label),
        hint === '' ? null : h('span', {
          style: { fontSize: 12, lineHeight: 1.35, color: T.quiet },
        }, hint)),
      isBound ? h('span', { style: { fontSize: 12, color: T.faint } }, '›') : null)
    }

    /** Заголовок вкладки. */
    function FestralTitle() {
      return h('span', { style: { fontSize: 13, fontWeight: 600 } }, 'ФЕСТРАЛ')
    }

    return {
      inject: ['slots', 'locale', 'sidebarRightTabs'],

      apply(ctx) {
        const t = ctx.locale.bind(NS)
        const invoke = (method, payload, signal) => call({ method, ...payload }, signal)

        ctx.effect(() => ctx.locale.register(NS, DICTIONARIES), 'festral: словари')

        ctx.effect(() => ctx.sidebarRightTabs.register({
          id: ID,
          kind: KIND,
          priority: 'extension',
          title: () => t('type.label'),
          guide: [{
            id: 'festral',
            order: 20,
            title: () => t('guide.title'),
            description: () => t('guide.description'),
          }],
        }), 'festral: тип вкладки')

        ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register({
          name: 'sidebar.right.pane.tab',
          key: ID,
          locale: NS,
          inject: () => ({ call: invoke }),
        }, function FestralBody(props) {
          return h(ErrorBoundary, null,
            h(FestralPanel, { sessionId: props.sessionId, t: props.t, call: props.call }))
        })), 'festral: тело вкладки')

        ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab.title', () => ctx.slots.register({
          name: 'sidebar.right.pane.tab.title',
          key: ID,
          locale: NS,
        }, FestralTitle)), 'festral: заголовок')

        ctx.effect(() => ctx.slots.inject('sidebar.right.tab.guide.entry', () => ctx.slots.register({
          name: 'sidebar.right.tab.guide.entry',
          key: ID,
          locale: NS,
          inject: () => ({ call: invoke }),
        }, function FestralGuideEntry(props) {
          const { useTabInfo } = props
          const info = useTabInfo()
          return h(FestralCard, {
            sessionId: props.sessionId,
            t: props.t,
            call: props.call,
            open: () => {
              info.tab.actions.openTab(KIND, { replaceTab: true })
              info.tab.actions.close()
            },
          })
        })), 'festral: карточка в гайде')
      },
    }
  },
})

