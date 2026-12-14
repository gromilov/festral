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
    const BUILD = 'ui-16'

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
        'panel.history': 'Что делали',
        'panel.noHistory': 'С кадром ещё ничего не делали',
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
        'panel.history': 'What was done',
        'panel.noHistory': 'Nothing has been done to this frame yet',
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
      const [url, setUrl] = React.useState(undefined)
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
            method: 'photo',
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
            setUrl(created)
          })
          .catch(() => { if (live) setFailed(true) })
        return () => {
          live = false
          if (created !== undefined) URL.revokeObjectURL(created)
        }
      }, [sessionId, folder, photo, version, revision, variant])
      return { url, failed }
    }

    /** Строка объекта в списке: миниатюра первого кадра и данные. */
    function ObjectRow({ sessionId, item, onSelect, t }) {
      const { hover, props } = useHover()
      // Обложка — оригинал первого кадра; если кадров нет, рисуем пустое место.
      const cover = usePhotoUrl(sessionId, item.folder, item.cover ?? '', 'original', 0)
      return h('button', {
        type: 'button',
        onClick: () => onSelect(item.folder),
        ...props,
        style: {
          display: 'flex', gap: 12, alignItems: 'center',
          width: '100%', boxSizing: 'border-box', padding: 8, textAlign: 'left',
          font: 'inherit', cursor: 'pointer', color: T.text,
          background: hover ? T.hover : T.surface,
          border: 'none', borderRadius: 12,
        },
      },
      h('span', {
        style: {
          flex: 'none', width: 64, height: 48, borderRadius: 8, overflow: 'hidden',
          background: 'var(--dsw-alias-bg-layer-2, rgba(128,128,128,0.12))',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        },
      },
      cover.url === undefined
        ? h('span', { style: { fontSize: 10, color: T.faint } },
            item.photos === 0 ? t('panel.noPhotosShort') : '…')
        : h('img', {
            src: cover.url, alt: item.title, draggable: false,
            style: { width: '100%', height: '100%', objectFit: 'cover', display: 'block' },
          })),
      h('span', { style: { display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0, flex: 1 } },
        h('span', {
          style: {
            fontSize: 14, fontWeight: 600, overflow: 'hidden',
            textOverflow: 'ellipsis', whiteSpace: 'nowrap',
          },
        }, item.title),
        h('span', {
          style: {
            fontSize: 12, color: T.quiet, overflow: 'hidden',
            textOverflow: 'ellipsis', whiteSpace: 'nowrap',
          },
        }, item.address === '' ? '—' : item.address),
        h('span', { style: { fontSize: 11, color: T.faint } },
          `${t('panel.photos')}: ${item.photos} · ${t('panel.finished')}: ${item.cleaned}`)))
    }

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
.fs13 .top button:not(.switch button){width:32px;padding:0;background:#ffffff07!important}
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
.fs13 .switch{background:#101214;padding:3px;border-radius:10px;gap:2px}
.fs13 .switch button{min-height:28px;font-size:12px;padding:4px 11px;color:#bec4c7}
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
.fs13 .frame:focus-within .split span{outline:3px solid var(--mint)}.fs13 .pop{position:absolute;right:0;top:42px;width:min(330px,85cqw);z-index:5;max-height:250px;overflow:auto;background:#292d31;box-shadow:0 12px 40px #0007;border-radius:12px;padding:14px}
@container fest (min-width:940px){.fs13 .layout{grid-template-columns:124px minmax(0,1fr) clamp(285px,26cqw,350px);grid-template-rows:auto minmax(0,1fr);gap:20px 24px;padding:20px 26px}.fs13 .desk{grid-column:3;gap:16px;align-self:start;padding:19px;max-height:100%;overflow:auto}.fs13 .tasks{flex-direction:column;align-items:stretch;overflow:visible}.fs13 .tasks button{justify-content:start;padding:11px 12px;font-size:13px}.fs13 .wide{display:block}.fs13 .sendline{flex-wrap:wrap;gap:14px}.fs13 .sendline>.grow{flex-basis:100%}.fs13 .sendline .submit{width:100%}.fs13 textarea{min-height:120px;max-height:210px}.fs13 .thumb{height:128px}.fs13 .desk .prompt{padding:12px}.fs13 .versions img{width:44px;height:48px}}
@container fest (max-width:620px){.fs13 .layout{grid-template-columns:74px minmax(0,1fr);padding:10px;gap:10px}.fs13 .thumb{height:72px}.fs13 .tile .foot{padding:4px 6px}.fs13 .tile .name,.fs13 .optional{display:none}.fs13 .switch button{padding:4px 7px}.fs13 .desk{padding:10px;gap:7px}.fs13 .versions img{width:24px;height:28px}.fs13 .versions button{gap:4px;padding-right:5px}.fs13 .title{font-size:16px}.fs13 .top .line{gap:3px}.fs13 .viewer{gap:7px}.fs13 .sendline .submit{padding:6px 10px}.fs13 .versions{gap:4px}.fs13 .prompt{padding:7px}.fs13 .top .meta{font-size:11px}}
@container fest (max-width:440px){.fs13 .layout{grid-template-columns:58px minmax(0,1fr);gap:7px;padding:8px}.fs13 .thumb{height:58px}.fs13 .rail{gap:7px}.fs13 .tile .foot{font-size:10px}.fs13 .caption{font-size:10px}.fs13 .versions img{display:none}.fs13 .versions button{padding:4px 7px}.fs13 .switch button{padding:4px 6px;font-size:11px}.fs13 .line{gap:4px}.fs13 .submit svg{display:none}.fs13 .desk{gap:6px}.fs13 .sendline .grow{max-width:calc(100% - 112px)}.fs13 .top .meta{max-width:45cqw}.fs13 .viewer .meta{display:none}}
.fs13 .top{position:relative;gap:12px;z-index:3;justify-content:flex-start}
.fs13 .top>.line:last-child{margin-left:auto}
.fs13 .identity{gap:14px}
.fs13 .stats{flex:none;color:var(--muted);font-size:12px}
.fs13 summary{list-style:none;cursor:pointer;padding:6px 0}
.fs13 summary:hover,.fs13 .stats[open] summary{color:white}
.fs13 .summary{position:absolute;top:38px;left:36px;background:#303438;color:white;border-radius:8px;padding:10px 15px;box-shadow:0 6px 25px #0005}
.fs13 .switch{position:absolute;left:50%;transform:translateX(-50%)}
.fs13 .identity{max-width:calc(50% - 180px)}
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
@container fest (min-width:940px){.fs13 .layout{grid-template-columns:104px minmax(0,1fr) clamp(264px,24cqw,324px);padding:16px 22px;gap:16px 20px}.fs13 .desk{padding:16px;gap:12px}.fs13 .thumb{height:clamp(90px,16vh,142px)}.fs13 .tasks button{font-size:13px;padding:10px 12px}.fs13 .versions img{height:38px;width:34px}}
@container fest (max-width:719px){.fs13 .top{flex-wrap:wrap;gap:6px}.fs13 .switch{position:static;transform:none;order:4;margin:2px auto 0;flex-basis:100%;justify-content:center;background:transparent}.fs13 .switch button{flex:1}.fs13 .top .identity{max-width:none;gap:10px}.fs13 .tasks{display:grid;grid-template-columns:1fr 1fr;gap:5px;max-height:110px}.fs13 .tasks button{padding:6px;font-size:12px;line-height:1.24;height:100%}.fs13 .versions button{font-size:12px}.fs13 .desk{gap:6px}.fs13 .layout{min-height:640px}}
@container fest (max-width:440px){.fs13 .tile .foot{font-size:10px;bottom:3px;left:3px;padding:1px 5px}.fs13 .tile .tick{right:2px;top:2px;min-height:22px;width:22px}.fs13 .title{font-size:14px}.fs13 .top{gap:4px}.fs13 .target{font-size:13px}.fs13 .tasks button{font-size:11px}.fs13 .versions img{display:block;width:21px;height:26px}.fs13 .versions button{padding:3px 6px;gap:4px}}
`
    function Thumb({sessionId,folder,photo,selected,checked,onSelect,onToggle,revision,busy}) {
      const {url}=usePhotoUrl(sessionId,folder,photo.name,'original',revision)
      const title=(checked?'Снять отметку ':'Отметить оригинал ')+photo.id
      return h('div',{className:'tile'+(selected?' active':'')},
        h('button',{className:'photo',disabled:busy,title:'Кадр '+photo.id,'aria-label':'Кадр '+photo.id,'aria-current':selected,onClick:()=>onSelect(photo.name)},
          url?h('img',{className:'thumb',src:url,alt:'Кадр '+photo.id}):h('span',{className:'thumb'}),
          h('span',{className:'foot'},photo.id)),
        h('button',{className:'tick',disabled:busy,title,'aria-label':title,'aria-pressed':checked,onClick:()=>onToggle(photo.name)},checked?'✓':h('svg',{width:16,height:16,viewBox:'0 0 16 16'},h('rect',{x:2,y:2,width:12,height:12,rx:3,fill:'none',stroke:'currentColor',strokeWidth:1.5}))))
    }

    function VariantChip({sessionId,folder,photo,variant,revision,active,onClick,busy,caption}) {
      const {url}=usePhotoUrl(sessionId,folder,photo.name,'result',revision,variant.name)
      return h('button',{className:active?'active':'',title:variant.name+(variant.chosen?' · выбран':''),
        'aria-pressed':active,disabled:busy,onClick},
        url&&h('img',{src:url,alt:''}),caption,variant.chosen?h('span',{className:'chosen','aria-label':'Выбрано'},'✓'):null)
    }


    /** Свёрнутая история кадра. */
    function History({ detail, selected, t }) {
      const [open, setOpen] = React.useState(false)
      const entries = (detail.log ?? []).filter(entry =>
        selected !== undefined && (entry.файл === selected || entry.результат === selected))
      if (entries.length === 0) {
        return h('div', { style: { fontSize: 11, color: T.faint } }, t('panel.noHistory'))
      }
      return h('div', { style: { display: 'flex', flexDirection: 'column', gap: 6 } },
        h('button', {
          type: 'button',
          onClick: () => setOpen(value => !value),
          style: ghost({ alignSelf: 'flex-start', fontSize: 11, color: T.quiet, padding: '2px 0' }),
        }, `${open ? '▾' : '▸'} ${t('panel.history')} · ${entries.length}`),
        open
          ? h('div', { style: { display: 'flex', flexDirection: 'column', gap: 4 } },
              entries.map((entry, index) => {
                const when = new Date(entry.когда)
                const time = Number.isNaN(when.getTime())
                  ? ''
                  : when.toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
                const what = entry.операция === 'надпись'
                  ? `${t('panel.logWatermark')} «${entry.текст ?? ''}»`
                  : (entry.действие === undefined || entry.действие === ''
                      ? t('panel.logClean')
                      : entry.действие)
                const cost = Number(entry.стоимость ?? 0)
                return h('div', {
                  key: `${entry.когда}-${index}`,
                  style: {
                    display: 'flex', alignItems: 'baseline', gap: 8,
                    padding: '5px 9px', borderRadius: 8, background: T.surface,
                    fontSize: 11,
                  },
                },
                h('span', { style: { flex: 'none', color: T.faint, fontVariantNumeric: 'tabular-nums' } }, time),
                h('span', { style: { flex: 1, color: T.text } }, what),
                entry.модель === undefined
                  ? null
                  : h('span', {
                      style: {
                        flex: 'none', maxWidth: 110, overflow: 'hidden', textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap', color: T.faint,
                      },
                      title: entry.модель,
                    }, String(entry.модель).split('/').pop()),
                h('span', {
                  style: { flex: 'none', color: T.quiet, fontVariantNumeric: 'tabular-nums' },
                }, cost === 0 ? '' : `${cost.toFixed(2)} ₽`))
              }))
          : null)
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

    function ObjectBody({ initialPhoto, detail, sessionId, folder, t, invoke, onBack, load, model, setModel, setError: setTopError }) {
      const ordered=React.useMemo(()=>[...detail.photos].sort((a,b)=>String(a.id).localeCompare(String(b.id),'ru',{numeric:true})),[detail.photos])
      const [requested, setSelected] = React.useState(initialPhoto)
      const selected=ordered.find(p=>p.name===requested)?.name??ordered[0]?.name
      React.useEffect(()=>{if(!requested&&selected)setSelected(selected)},[requested,selected])
      const [checked, setChecked] = React.useState(() => new Set())
      const [showOriginal, setShowOriginal] = React.useState(false)
      const [preview, setPreview] = React.useState(undefined)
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
      const canShowOriginal = current !== undefined && current.variants.length > 0
      // Что показываем крупно: конкретный вариант, выбранный, либо оригинал.
      const shownVariant = current?.variants.find(v=>v.name===preview)?.name ?? current?.chosen ?? undefined
      const version = showOriginal || !canShowOriginal || !shownVariant ? 'original' : 'result'
      const big = usePhotoUrl(sessionId, folder, selected ?? '', version, revision, shownVariant)
      // Отмеченные кадры образуют отдельную очередь даже при одной галочке.
      const batch = checked.size > 0
      const targets = batch ? ordered.filter(p=>checked.has(p.name)).map(p=>p.name) : current ? [current.name] : []
      const base = batch || version === 'original' ? 'original' : 'result'
      const tag = name => {
        if(!name)return 'оригинал'
        const n = /-v(\d+)\.[^.]+$/i.exec(name)
        const base=n?'v'+n[1]:'Без номера'
        const same=current?.variants.filter(v=>{
          const match=/-v(\d+)\.[^.]+$/i.exec(v.name)
          return match?.[1]===n?.[1]
        })||[]
        return same.length>1 ? base+' · '+name.split('.').pop().toUpperCase() : base
      }
      const viewed = version==='original' ? 'оригинал' : tag(shownVariant)
      const pending = !batch && base==='result' && shownVariant!==current?.chosen
      const locked = !targets.length || pending || (batch ? checked.size!==targets.length : !big.url || big.failed)
      const ids = ordered.filter(p=>targets.includes(p.name)).map(p=>p.id).join(', ')
      const label = batch ? 'Отправить × '+targets.length : 'Отправить'
      const compact = {fontSize:12, padding:'6px 10px',borderRadius:8}
      const control = (text, click, active=false) => h('button',{type:'button', disabled:busy, onClick:click,
        style:ghost({...compact,background:active?T.text:T.surface,color:active?T.surface:T.text})},text)

      const toggle = (name) => !busy && setChecked(previous => {
        const next = new Set(previous)
        if (next.has(name)) next.delete(name)
        else next.add(name)
        return next
      })

      const chooseVariant = React.useCallback(async (variant) => {
        if(busy || batch)return
        setBusy(true);setError(undefined)
        try {
          await invoke('choose', { sessionId, folder, photo: selected, variant })
          await load()
          setPreview(variant)
          setRevision(value => value + 1)
        } catch(e){setError(e.message)} finally {setBusy(false)}
      }, [invoke, sessionId, folder, selected, load, batch, busy])

      const send = async () => {
        if (busy || locked || task.trim() === '' || targets.length === 0) return
        setBusy(true)
        setReport(undefined)
        try {
          const result = await invoke('run', {
            sessionId, folder, photos: targets, task: task.trim(), model,
            base,
          })
          setReport(result)
          await load()
          setRevision(value => value + 1)
          setChecked(new Set())
          setShowOriginal(false)
          setPreview(undefined)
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

      const [compare,setCompare]=React.useState(true)
      const [pos,setPos]=React.useState(48)
      const comparing=compare&&version==='result'
      const before=usePhotoUrl(sessionId,folder,comparing?selected:'','original',revision)
      const mode=(text,active,original,split)=>h('button',{className:active?'on':'','aria-pressed':active,
        disabled:busy,onClick:()=>{if(!original&&!shownVariant)setPreview(current.variants[0].name);setShowOriginal(original);setCompare(split)}},text)
      const frame=h('div',{className:'frame'},
        !current?t('panel.noPhotos'):big.failed?'Не удалось открыть фото':!big.url?t('panel.loading'):
          h(React.Fragment,null,h('img',{src:big.url,alt:'Фото '+current.id}),
            comparing&&(before.failed?'':before.url&&h(React.Fragment,null,
              h('img',{src:before.url,alt:'Оригинал',style:{clipPath:'inset(0 '+(100-pos)+'% 0 0)'}}),
              h('span',{className:'badge',style:{left:12}},'До'),h('span',{className:'badge',style:{right:12}},'После'),
              h('div',{className:'split',style:{left:pos+'%'}},h('span',null,'↔')),
              h('input',{type:'range',min:0,max:100,value:pos,'aria-label':'Граница сравнения',onChange:e=>setPos(Number(e.target.value))}))),
            comparing&&!before.url&&h('span',{className:'badge'},before.failed?'Оригинал недоступен':t('panel.loading'))))
      return h('div',{className:'fs13'},
        h('style',null,styles13),
        h('div',{className:'layout'},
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
            canShowOriginal&&h('div',{className:'switch line'},
              mode('Оригинал',version==='original',true,false),mode('Сравнить',comparing,false,true),
              mode('Результат',version==='result'&&!compare,false,false)),
            h('div',{className:'line'},
              h(PhotoUploader,{sessionId,folder,t,invoke,busy,setBusy,setError,onUploaded:async()=>{await load();setRevision(x=>x+1)}}),
              h(IconButton,{name:'folder',label:t('panel.openFolder'),onClick:async()=>{try{await invoke('openFolder',{sessionId,folder})}catch(e){setError(e.message)}}}),
              h(IconButton,{name:'refresh',label:t('panel.refresh'),onClick:load}))),
          h('aside',{className:'rail','aria-label':'Кадры'},
            
            ordered.map(photo=>h(Thumb,{key:photo.name,sessionId,folder,revision,photo,busy,selected:selected===photo.name,
              checked:checked.has(photo.name),onToggle:toggle,onSelect:name=>{setPreview(undefined);setShowOriginal(false);setSelected(name);setReport(undefined);setError(undefined)}}))),
          h('section',{className:'viewer'},
            frame,
            canShowOriginal&&h('div',{className:'versions line','aria-label':'Версии'},
              current.variants.map(variant=>h(VariantChip,{key:variant.name,sessionId,folder,photo:current,revision,variant,busy,
                caption:tag(variant.name),active:version==='result'&&variant.name===shownVariant,
                onClick:()=>{setPreview(variant.name);setShowOriginal(false);setReport(undefined)}})))),
          h('section',{className:'desk'},
            h('div',{className:'line spread',role:'status'},
              h('div',{className:'target'},batch?'Оригиналы × '+targets.length+' · '+ids:pending?'Просмотр '+ids+' · '+viewed:current?'Кадр '+ids+' · '+viewed:'Добавьте фото'),
              batch?control('Снять отметки',()=>setChecked(new Set())):
                h(IconButton,{name:'edit',label:t('panel.actionsTitle'),onClick:()=>setEditingActions(true)})),
            pending&&h('div',{className:'line'},control('Выбрать '+tag(shownVariant),()=>chooseVariant(shownVariant),true),control(current.chosen?'К основе':'К оригиналу',()=>setPreview(undefined))),
            h('div',{className:'tasks'},actions.map(a=>h('button',{key:a.id,title:a.hint,disabled:busy,
              className:task===a.prompt?'on':'',onClick:()=>setTask(a.prompt)},a.label))),
            h('div',{className:'prompt'},
              h('textarea',{rows:2,'aria-label':'Задание',value:task,disabled:busy,placeholder:'Что изменить на фото?',
                onChange:e=>setTask(e.target.value),onKeyDown:e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();send()}}}),
              h('div',{className:'line sendline'},
                h('div',{className:'grow'},h(ModelPicker,{value:model,t,invoke,onPicked:setModel})),
                h('button',{className:'submit',title:label,disabled:busy||locked||!task.trim(),onClick:send},busy?'В работе…':label))),
            error&&h('div',{role:'alert'},error),
            report&&h('div',{role:'status'},'Готово '+ (report.done?.length??0) +' из '+report.count+' · '+Number(report.total||0).toFixed(2)+' ₽',
              (report.failed||[]).map((item,i)=>h('div',{key:i,role:'alert'},item.photo+' '+item.message))),
            current&&detail.log?.some(e=>e.файл===selected||e.результат===selected)&&h('div',{style:{maxHeight:100,overflow:'auto'}},h(History,{key:selected,detail,selected,t})))),
        editingActions&&h(ActionsEditor,{actions,t,onSave:saveActions,onClose:()=>setEditingActions(false)}))
    }

    /** Экран объекта с загрузкой. */
    function ObjectScreen({ initialPhoto, sessionId, folder, t, invoke, onBack }) {
      const [detail, setDetail] = React.useState(undefined)
      const [error, setError] = React.useState(undefined)
      const [model, setModel] = React.useState(undefined)
      const alive = React.useRef(true)

      const load = React.useCallback(async () => {
        try {
          const value = await invoke('object', { sessionId, folder })
          if (!alive.current) return
          setDetail(value)
          setModel(value.model)
          setError(undefined)
        } catch (failure) {
          if (alive.current) setError(failure.message)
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
    function FestralPanel({ sessionId, t, call: invoke }) {
      const [state, setState] = React.useState({ phase: 'loading' })
      const [opened, setOpened] = React.useState(undefined)
      const [creating, setCreating] = React.useState(false)
      const [name, setName] = React.useState('')
      const [address, setAddress] = React.useState('')
      const [error, setError] = React.useState(undefined)
      const alive = React.useRef(true)

      const load = React.useCallback(async () => {
        try {
          const value = await invoke('status', { sessionId })
          if (!alive.current) return
          setState({ phase: 'ready', value })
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
      if (opened !== undefined) {
        return h(ErrorBoundary, null,
          h(ObjectScreen, {
            sessionId, folder: opened, t, invoke,
            onBack: () => { setOpened(undefined); load() },
          }))
      }

      return h(ErrorBoundary, null,
        h('div', { style: { display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 } },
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

        creating
          ? h('div', { style: { padding: 16, display: 'flex', flexDirection: 'column', gap: 8 } },
              h('input', {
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
            display: 'flex', flexDirection: 'column', gap: 6,
          },
        },
        value.objects.length === 0
          ? h('div', { style: { padding: '12px 4px', fontSize: 12, lineHeight: 1.5, color: T.quiet } },
              h('div', { style: { fontWeight: 600, marginBottom: 4 } }, t('panel.empty')),
              t('panel.emptyHint'))
          : value.objects.map(item => h(ObjectRow, {
              key: item.folder, item, t,
              // Сессия обязательна: без неё обложка молча остаётся серой.
              sessionId,
              onSelect: (folder) => setOpened(folder),
            })))))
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

