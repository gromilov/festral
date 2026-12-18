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
    const BUILD = 'ui-45'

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
        'hub.select':'Выбрать', 'hub.all':'Все', 'hub.selectedCount':'Выбрано',
        'hub.createMove':'Создать и перенести', 'hub.moving':'Переношу…',
        'hub.unpick':'Снять отметку', 'hub.destination':'Куда перенести?',
        'hub.move': 'Перенести',
        'hub.toObject': 'В объект',
        'hub.toNew': 'В новый объект',
        'hub.newName': 'Название нового объекта',
        'hub.newAddress': 'Адрес (необязательно)',
        'hub.cancel': 'Отмена',
        'hub.moved': 'Перенесено',
        'hub.skipped': 'Не перенесено',
        'hub.preview':'Просмотр', 'hub.transfer':'К переносу',
        'hub.markAll': 'Выбрать все',
        'hub.clear': 'Снять выбор',
        'hub.clearReport':'Скрыть отчёт',
        'hub.faceTitle': 'Я Кашлак',
        'hub.faceText': 'Здесь кадры ждут своего дома.',
        'hub.faceSign': '🖤 🐾',
        'hub.count': 'Кадров',
        'hub.open': 'Открыть хаб',
        'hub.nodeTitle': 'Кашлак · Прочесть глазами',
        'hub.nodeExternal': 'Открыть в новой вкладке',
        'hub.nodeHint': 'Узел Кашлак — база живого опыта и её интерфейс. Это страница Ткани, встроенная в панель.',
        'map.title': 'Карта объектов',
        'map.open': 'Карта объектов',
        'map.close': 'Закрыть карту',
        'map.osm': 'OpenStreetMap',
        'map.yandex': 'Яндекс Карты',
        'map.fit': 'Показать все',
        'map.loading': 'Читаю координаты объектов…',
        'map.empty': 'У объектов пока нет координат',
        'map.emptyHint': 'Координаты берутся из EXIF кадров или из поля «координаты» в объект.md.',
        'map.photos': 'фото',
        'map.openObject': 'Открыть объект',
        'map.openYandex': 'Открыть в Яндекс.Картах',
        'map.sourceCard': 'точка из карточки',
        'map.sourceExif': 'точка съёмки по EXIF',
        'map.attribution': '© OpenStreetMap contributors',
        'map.osmShort': 'OSM',
        'map.yandexShort': 'Яндекс',
        'map.objects': 'объектов',
        'map.side': 'Объекты',
        'map.focus': 'Показать на карте',
        'map.missing': 'Без координат',
        'map.loadFailed': 'Карта не загрузилась',
        'map.listEmpty': 'Объектов с координатами нет',
        'text.title': 'Текст на кадрах',
        'text.titleShort': 'Тексты кадров',
        'text.recognize': 'Распознать текст',
        'text.recognizeAll': 'Распознать все кадры',
        'text.recognizeSelected': 'Распознать отмеченные',
        'text.recognizing': 'Распознаю…',
        'text.force': 'Распознать заново',
        'text.expand': 'Показать текст',
        'text.collapse': 'Свернуть текст',
        'text.empty': 'Текста не видно',
        'text.loading': 'Распознаю текст…',
        'text.search': 'Поиск по текстам',
        'text.searchHint': 'Номер дома, улица, имя на доске, вывеска',
        'text.searchEmpty': 'Ничего не нашлось',
        'text.found': 'Найдено',
        'text.noTexts': 'Тексты ещё не распознаны',
        'text.inHub': 'в хабе',
        'text.source': 'модель',
        'text.objectFrame': 'кадр',
        'editor.open': 'Редактор кадра',
        'editor.title': 'Редактор кадра',
        'editor.plate': 'Текстовая плашка',
        'editor.draw': 'Пометки',
        'editor.svg': 'SVG-инфографика',
        'editor.text': 'Текст',
        'editor.color': 'Цвет текста',
        'editor.background': 'Цвет фона',
        'editor.border': 'Цвет обводки',
        'editor.borderWidth': 'Толщина обводки',
        'editor.fontSize': 'Размер текста',
        'editor.pen': 'Кисть',
        'editor.rect': 'Выделить',
        'editor.arrow': 'Стрелка',
        'editor.svgHint': 'Вставьте SVG-код или загрузите файл',
        'editor.addSvg': 'Добавить SVG',
        'editor.save': 'Сохранить',
        'editor.saveAs': 'Сохранить как новый',
        'editor.cancel': 'Закрыть',
        'editor.delete': 'Удалить слой',
        'editor.empty': 'Нет слоёв. Добавьте плашку или пометку.',
        'editor.select': 'Выделять',
        'editor.properties': 'Свойства',
        'editor.layers': 'Слои',
        'editor.hint': 'Выберите слой на кадре или в списке, либо добавьте новый.',
        'editor.width': 'Ширина',
        'editor.height': 'Высота',
        'editor.toolWidth': 'Толщина линии',
        'editor.svgOpen': 'SVG',
        'editor.svgCode': 'Код SVG',
        'editor.align': 'Выравнивание',
        'editor.alignLeft': 'По левому краю',
        'editor.alignCenter': 'По центру',
        'editor.alignRight': 'По правому краю',
        'editor.loading': 'Открываю редактор…',
        'editor.saved': 'Сохранено',
        'editor.close': 'Закрыть редактор',
        'chat.collapse': 'Свернуть чат',
        'chat.expand': 'Развернуть чат',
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
        'hub.select':'Select', 'hub.all':'All', 'hub.selectedCount':'Selected',
        'hub.createMove':'Create and move', 'hub.moving':'Moving…',
        'hub.unpick':'Deselect', 'hub.destination':'Move to…',
        'hub.move': 'Move',
        'hub.toObject': 'To object',
        'hub.toNew': 'To a new object',
        'hub.newName': 'New object title',
        'hub.newAddress': 'New object address',
        'hub.cancel': 'Cancel',
        'hub.moved': 'Moved',
        'hub.skipped': 'Not moved',
        'hub.preview':'Preview', 'hub.transfer':'To move',
        'hub.markAll': 'Select all',
        'hub.clear': 'Clear selection',
        'hub.clearReport':'Dismiss report',
        'hub.faceTitle': 'I am Kashlak',
        'hub.faceText': 'Photos waiting for a home.',
        'hub.faceSign': '🖤 🐾',
        'hub.count': 'Photos',
        'hub.open': 'Open hub',
        'hub.nodeTitle': 'Kashlak · Read with your eyes',
        'hub.nodeExternal': 'Open in a new tab',
        'hub.nodeHint': 'Kashlak’s node is her live experience base and interface. This is a Tkan page embedded in the panel.',
        'map.title': 'Object map',
        'map.open': 'Object map',
        'map.close': 'Close map',
        'map.osm': 'OpenStreetMap',
        'map.yandex': 'Yandex Maps',
        'map.fit': 'Fit all',
        'map.loading': 'Reading object coordinates…',
        'map.empty': 'Objects have no coordinates yet',
        'map.emptyHint': 'Coordinates come from photo EXIF or the “координаты” field in объект.md.',
        'map.photos': 'photos',
        'map.openObject': 'Open object',
        'map.openYandex': 'Open in Yandex Maps',
        'map.sourceCard': 'point from card',
        'map.sourceExif': 'shooting point from EXIF',
        'map.attribution': '© OpenStreetMap contributors',
        'map.osmShort': 'OSM',
        'map.yandexShort': 'Yandex',
        'map.objects': 'objects',
        'map.side': 'Objects',
        'map.focus': 'Show on map',
        'map.missing': 'No coordinates',
        'map.loadFailed': 'The map failed to load',
        'map.listEmpty': 'No objects with coordinates',
        'text.title': 'Text on frames',
        'text.titleShort': 'Frame texts',
        'text.recognize': 'Recognize text',
        'text.recognizeAll': 'Recognize all frames',
        'text.recognizeSelected': 'Recognize selected',
        'text.recognizing': 'Recognizing…',
        'text.force': 'Recognize again',
        'text.expand': 'Show text',
        'text.collapse': 'Hide text',
        'text.empty': 'No text visible',
        'text.loading': 'Recognizing text…',
        'text.search': 'Search texts',
        'text.searchHint': 'House number, street, name on a plaque, sign',
        'text.searchEmpty': 'Nothing found',
        'text.found': 'Found',
        'text.noTexts': 'Texts are not recognized yet',
        'text.inHub': 'in hub',
        'text.source': 'model',
        'text.objectFrame': 'frame',
        'editor.open': 'Frame editor',
        'editor.title': 'Frame editor',
        'editor.plate': 'Text plate',
        'editor.draw': 'Markup',
        'editor.svg': 'SVG infographic',
        'editor.text': 'Text',
        'editor.color': 'Text color',
        'editor.background': 'Background',
        'editor.border': 'Border color',
        'editor.borderWidth': 'Border width',
        'editor.fontSize': 'Font size',
        'editor.pen': 'Pen',
        'editor.rect': 'Highlight',
        'editor.arrow': 'Arrow',
        'editor.svgHint': 'Paste SVG code or load a file',
        'editor.addSvg': 'Add SVG',
        'editor.save': 'Save',
        'editor.saveAs': 'Save as new',
        'editor.cancel': 'Close',
        'editor.delete': 'Delete layer',
        'editor.empty': 'No layers. Add a plate or markup.',
        'editor.select': 'Select',
        'editor.properties': 'Properties',
        'editor.layers': 'Layers',
        'editor.hint': 'Pick a layer on the frame or in the list, or add a new one.',
        'editor.width': 'Width',
        'editor.height': 'Height',
        'editor.toolWidth': 'Stroke width',
        'editor.svgOpen': 'SVG',
        'editor.svgCode': 'SVG code',
        'editor.align': 'Alignment',
        'editor.alignLeft': 'Align left',
        'editor.alignCenter': 'Center',
        'editor.alignRight': 'Align right',
        'editor.loading': 'Opening editor…',
        'editor.saved': 'Saved',
        'editor.close': 'Close editor',
        'chat.collapse': 'Collapse chat',
        'chat.expand': 'Expand chat',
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
    /**
     * Иконки — lucide (lucide-static, ISC). Свои пути не рисуем, пока иконка есть в пакете.
     */
    const ICONS = {
      back: `<path d="m15 18-6-6 6-6" />`,
      upload: `<path d="M12 3v12" /><path d="m17 8-5-5-5 5" /><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />`,
      folder: `<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" />`,
      refresh: `<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" /><path d="M21 3v5h-5" /><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" /><path d="M8 16H3v5" />`,
      close: `<path d="M18 6 6 18" /><path d="m6 6 12 12" />`,
      selectAll: `<path d="M13 5h8" /><path d="M13 12h8" /><path d="M13 19h8" /><path d="m3 17 2 2 4-4" /><path d="m3 7 2 2 4-4" />`,
      folderPlus: `<path d="M12 10v6" /><path d="M9 13h6" /><path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" />`,
      moveRight: `<path d="M5 12h14" /><path d="m12 5 7 7-7 7" />`,
      emptyBox: `<rect width="18" height="18" x="3" y="3" rx="2" />`,
      check: `<path d="M20 6 9 17l-5-5" />`,
      plus: `<path d="M5 12h14" /><path d="M12 5v14" />`,
      send: `<path d="M10.03 15.76a3 3 0 0 0-1.8-1.8l-5.71-2.08a1 1 0 0 1 .1-1.8l17-7a1 1 0 0 1 1.3 1.3l-7 17a1 1 0 0 1-1.86-.04z" /><path d="M20.7 3.3 9.34 14.66" />`,
      chevronUp: `<path d="m18 15-6-6-6 6" />`,
      chevronDown: `<path d="m6 9 6 6 6-6" />`,
      edit: `<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z" /><path d="m15 5 4 4" />`,
      trash: `<path d="M10 11v6" /><path d="M14 11v6" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" /><path d="M3 6h18" /><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />`,
      original: `<rect width="18" height="18" x="3" y="3" rx="2" ry="2" /><circle cx="9" cy="9" r="2" /><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />`,
      result: `<path d="M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z" /><path d="M20 2v4" /><path d="M22 4h-4" /><circle cx="4" cy="20" r="2" />`,
      sparkle: `<path d="M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z" /><path d="M20 2v4" /><path d="M22 4h-4" /><circle cx="4" cy="20" r="2" />`,
      image: `<rect width="18" height="18" x="3" y="3" rx="2" ry="2" /><circle cx="9" cy="9" r="2" /><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />`,
      map: `<path d="M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.83A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.83A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0z" /><path d="M15 5.764v15" /><path d="M9 3.236v15" />`,
      search: `<path d="m21 21-4.34-4.34" /><circle cx="11" cy="11" r="8" />`,
      text: `<path d="M12 4v16" /><path d="M4 7V5a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v2" /><path d="M9 20h6" />`,
      pencil: `<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z" /><path d="m15 5 4 4" />`,
      collapse: `<path d="m9 18 6-6-6-6" />`,
      expand: `<path d="m15 18-6-6 6-6" />`,
      brush: `<path d="m11 10 3 3" /><path d="M6.5 21A3.5 3.5 0 1 0 3 17.5a2.62 2.62 0 0 1-.708 1.792A1 1 0 0 0 3 21z" /><path d="M9.969 17.031 21.378 5.624a1 1 0 0 0-3.002-3.002L6.967 14.031" />`,
      cursor: `<path d="M13.97 15.76a3 3 0 0 1 1.8-1.8l5.71-2.08a1 1 0 0 0-.1-1.8l-17-7a1 1 0 0 0-1.3 1.3l7 17a1 1 0 0 0 1.86-.04z" />`,
      layers: `<path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z" /><path d="M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12" /><path d="M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17" />`,
      alignLeft: `<path d="M21 5H3" /><path d="M15 12H3" /><path d="M17 19H3" />`,
      alignCenter: `<path d="M21 5H3" /><path d="M17 12H7" /><path d="M19 19H5" />`,
      alignRight: `<path d="M21 5H3" /><path d="M21 12H9" /><path d="M21 19H7" />`,
      handle: `<path d="M19 13v6h-6" /><path d="M5 11V5h6" /><path d="m5 5 14 14" />`,
      scanFace: `<path d="M3 7V5a2 2 0 0 1 2-2h2" /><path d="M17 3h2a2 2 0 0 1 2 2v2" /><path d="M21 17v2a2 2 0 0 1-2 2h-2" /><path d="M7 21H5a2 2 0 0 1-2-2v-2" /><path d="M8 14s1.5 2 4 2 4-2 4-2" /><path d="M9 9h.01" /><path d="M15 9h.01" />`,
      compare: `<rect width="18" height="18" x="3" y="3" rx="2" /><path d="M12 3v18" />`,
      money: `<rect width="20" height="12" x="2" y="6" rx="2" /><circle cx="12" cy="12" r="2" /><path d="M6 12h.01M18 12h.01" />`,
      checkSquare: `<rect width="18" height="18" x="3" y="3" rx="2" /><path d="m16 9-5.5 5.5L8 12" />`,
      square: `<rect width="18" height="18" x="3" y="3" rx="2" />`,
      wallet: `<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1" /><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4" />`,
      moveHorizontal: `<path d="m18 8 4 4-4 4" /><path d="M2 12h20" /><path d="m6 8-4 4 4 4" />`,
      gallery: `<path d="M2 3v18" /><rect width="12" height="18" x="6" y="3" rx="2" /><path d="M22 3v18" />`,
      layers2: `<path d="M13 13.74a2 2 0 0 1-2 0L2.5 8.87a1 1 0 0 1 0-1.74L11 2.26a2 2 0 0 1 2 0l8.5 4.87a1 1 0 0 1 0 1.74z" /><path d="m20 14.285 1.5.845a1 1 0 0 1 0 1.74L13 21.74a2 2 0 0 1-2 0l-8.5-4.87a1 1 0 0 1 0-1.74l1.5-.845" />`,
      sparkles: `<path d="M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z" /><path d="M20 2v4" /><path d="M22 4h-4" /><circle cx="4" cy="20" r="2" />`,
      wand: `<path d="m21.64 3.64-1.28-1.28a1.21 1.21 0 0 0-1.72 0L2.36 18.64a1.21 1.21 0 0 0 0 1.72l1.28 1.28a1.2 1.2 0 0 0 1.72 0L21.64 5.36a1.2 1.2 0 0 0 0-1.72" /><path d="m14 7 3 3" /><path d="M5 6v4" /><path d="M19 14v4" /><path d="M10 2v2" /><path d="M7 8H3" /><path d="M21 16h-4" /><path d="M11 3H9" />`,
      scan: `<path d="M3 7V5a2 2 0 0 1 2-2h2" /><path d="M17 3h2a2 2 0 0 1 2 2v2" /><path d="M21 17v2a2 2 0 0 1-2 2h-2" /><path d="M7 21H5a2 2 0 0 1-2-2v-2" /><path d="M8 14s1.5 2 4 2 4-2 4-2" /><path d="M9 9h.01" /><path d="M15 9h.01" />`,
      creditCard: `<rect width="20" height="14" x="2" y="5" rx="2" /><line x1="2" x2="22" y1="10" y2="10" /><path d="M6 14h2" />`,
      splitSquare: `<path d="M12 2v20" /><path d="M16 3h3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-3" /><path d="M8 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h3" />`,
      columns2: `<rect width="18" height="18" x="3" y="3" rx="2" /><path d="M12 3v18" />`,
      chevronRight: `<path d="m9 18 6-6-6-6" />`,
      moveDiagonal: `<path d="M19 13v6h-6" /><path d="M5 11V5h6" /><path d="m5 5 14 14" />`,
      aperture: `<circle cx="12" cy="12" r="10" /><path d="m14.31 8 5.74 9.94" /><path d="M9.69 8h11.48" /><path d="m7.38 12 5.74-9.94" /><path d="M9.69 16 3.95 6.06" /><path d="M14.31 16H2.83" /><path d="m16.62 12-5.74 9.94" />`,
      camera: `<path d="M13.997 4a2 2 0 0 1 1.76 1.05l.486.9A2 2 0 0 0 18.003 7H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1.997a2 2 0 0 0 1.759-1.048l.489-.904A2 2 0 0 1 10.004 4z" /><circle cx="12" cy="13" r="3" />`,
    }

    /**
     * Одна иконка.
     * @param props - `name`, `size`, `style`.
     * @returns элемент svg.
     */
    function Icon({ name, size = 14, style }) {
      const markup = ICONS[name]
      if (markup === undefined) return null
      return h('svg', {
        width: size, height: size, viewBox: '0 0 24 24', fill: 'none',
        stroke: 'currentColor', strokeWidth: 2,
        strokeLinecap: 'round', strokeLinejoin: 'round',
        'aria-hidden': true, focusable: false,
        style: { display: 'block', flex: 'none', ...style },
        dangerouslySetInnerHTML: { __html: markup },
      })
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
            method: version === 'hub' || version === 'hubThumb' ? 'hubPhoto' : 'photo',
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
      const tile = React.useRef(null)
      const [visible,show] = React.useState(typeof IntersectionObserver === 'undefined')
      React.useEffect(()=>{
        if(!tile.current || typeof IntersectionObserver === 'undefined')return
        const observer=new IntersectionObserver(([entry])=>show(entry.isIntersecting),{rootMargin:'300px'})
        observer.observe(tile.current)
        return ()=>observer.disconnect()
      },[])
      const { url, failed } = usePhotoUrl(sessionId, '', visible ? photo.name : '', 'hubThumb', revision)
      return h('div', { ref:tile, className: 'tile' + (selected ? ' active' : '') },
        h('button', {
          className: 'photo', title: 'Кадр ' + photo.id, 'aria-label': 'Кадр ' + photo.id,
          'aria-current': selected, onClick: () => onOpen(photo.name),
        },
        url ? h('img', { className: 'thumb', src: url, alt: 'Кадр ' + photo.id }) : h('span', { className: 'thumb' }, failed?'Нет превью':'…'),
        h('span', { className: 'foot' }, photo.id || photo.name)),
        h('button', {
          className: 'tick', title: checked ? 'Снять отметку ' + photo.id : 'Отметить кадр ' + photo.id,
          'aria-label': (checked ? 'Снять отметку ' : 'Отметить кадр ') + photo.id,
          'aria-pressed': checked, onClick: () => onToggle(photo.name),
        }, checked ? h(Icon, { name: 'check', size: 15 }) : h(Icon, { name: 'emptyBox', size: 16 })))
    }

    const lookFace = `

    .fs13 .hubhead .fsb-facelink{width:34px;height:34px}
    .fsb-face{display:block;width:100%;height:100%;object-fit:cover}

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


    .fs13 .hubside .note{font-size:11px;line-height:1.45;color:var(--muted)}
    .fs13 .hubside .warn{font-size:12px;color:#f1c27d}
    .fs13 .hubside .new{display:flex;flex-direction:column;gap:8px}
    .fs13 .hubside input{background:#141719;border-radius:9px;padding:9px 10px}
    .fs13 .hubside select{font:inherit;font-size:13px;color:var(--dsw-alias-label-primary);background:#181b1e;border:0;border-radius:9px;padding:9px 10px;outline:none;max-width:100%}
    .fs13 .hubside button{background:#2b3033;color:#e3e6e8}
    .fs13 .hubside button.primary{background:var(--mint);color:#132d26;font-weight:600}
    .fs13 .hubgrid .tile .foot{left:4px;bottom:4px;padding:2px 6px}
    .fs13 .hubbody{grid-template-columns:minmax(0,1fr) clamp(232px,34cqw,430px);grid-template-rows:minmax(0,1fr);gap:12px}
    .fs13 .hubgrid{grid-template-columns:repeat(auto-fill,minmax(min(158px,100%),1fr));gap:8px}
    .fs13 .hubgrid .thumb{height:auto;aspect-ratio:5/4;display:block}
    .fs13 .hubgrid .tile img{opacity:1}
    .fs13 .hubside{padding:0;background:transparent;border-radius:0;gap:8px;min-width:0}
    .fs13 .hubside>*{flex-shrink:0}
    .fs13 .hubside .view{position:relative;min-height:110px;flex:1 0 110px}
    .fs13 .hubside .view img{position:absolute;inset:0;width:100%;height:100%}
    .fs13 .hubside .note{font-size:12px;overflow-wrap:anywhere}
    .fs13 .hubside .bar32{display:flex;align-items:center;gap:6px;min-width:0}
    .fs13 .hubside .bar32 button{min-height:36px;padding:6px 9px;white-space:nowrap;gap:6px}
    .fs13 .hubside .pick32{flex:1;justify-content:flex-start;background:#25292c}
    .fs13 .hubside .pick32[aria-pressed=true]{color:var(--mint);background:#233b33}
    .fs13 .hubside button.plain32{background:transparent;color:#d7dcdf}
    .fs13 .hubside button.plain32:hover:not(:disabled){background:#292e31}
    .fs13 .hubside .hub-transfer{flex:none;min-width:0;color:var(--mint);font-size:13px;font-variant-numeric:tabular-nums}
    .fs13 .hubside .summary32{display:flex;align-items:center;gap:6px}
    .fs13 .hubside .summary32 span{flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .fs13 .hubside .bar32 select,.fs13 .hubside .bar32 input{flex:1;min-width:0;height:38px}
    .fs13 .hubside .new32{color:var(--mint);background:#233b33;min-width:38px}
    .fs13 .hubside .primary{min-height:40px;width:100%}
    .fs13 .hubside .feedback32{max-height:88px;overflow:auto;overflow-wrap:anywhere}
    .fs13 .hubside .feedback32 button{background:transparent;min-height:24px;padding:4px}
    .fs13 .hubside .feedback32 span{white-space:normal}
    .fs13 .hubside .new input{min-width:0}
    .fs13 .hubside .bar32 button:focus-visible{outline-offset:-2px}

    .fs13 .hubside input,.fs13 .hubside select{width:100%;box-sizing:border-box;border:0;background:#25292c;color:inherit}
    .fs13 .hubside select:focus-visible{outline:2px solid var(--mint);outline-offset:-2px}
    @container fest (max-width:720px){.fs13 .hubgrid{grid-template-columns:repeat(2,minmax(0,1fr))}}
    @container fest (max-width:389px){
      .fs13 .hubbody{grid-template-columns:1fr;grid-template-rows:minmax(96px,1fr) minmax(0,1.5fr);overflow:auto}
      .fs13 .hubgrid{grid-template-columns:repeat(3,minmax(0,1fr))}
    }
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
    /**
     * Обвязка узла в его палитре.
     *
     * Переменные `--color-*` приходят из темы страницы (SaitikLang, блок
     * «Тема»); здесь только говорим, что шапка, подпись и подложка берут их,
     * а не цвета панели. Без темы подставляются прежние значения, поэтому
     * экран выглядит как раньше.
     */
    const lookTheme = `
    .fs13.node{background:var(--color-bg,#0b0f14);color:var(--color-text,#f5f6f7)}
    .fs13.node .nodehead .title{color:var(--color-text,#f5f6f7)}
    .fs13.node .nodeopen{color:var(--color-hint,#a9afb4)}
    .fs13.node .nodeopen:hover{background:var(--color-secondary-bg,#2b3033);color:var(--color-text,#f5f6f7)}
    .fs13.node .nodeframe{background:var(--color-bg,#0b0f14)}
    `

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
      const [theme, setTheme] = React.useState(undefined)
      React.useEffect(() => {
        let live = true
        call({ method: 'nodeTheme' })
          .then(value => { if (live && value?.colors) setTheme(value.colors) })
          .catch(() => {})
        return () => { live = false }
      }, [revision])
      // Обвязка узла — в его палитру: переменные `color-*` те же, что у сайта.
      // Сама страница в iframe красится собой, а кнопки и подложка вокруг —
      // отсюда; без темы остаются цвета панели.
      const tint = theme === undefined
        ? undefined
        : Object.fromEntries(Object.entries(theme).map(([key, value]) => [`--${key}`, value]))
      return h('div', { className: 'fs13 node', style: tint },
        h('style', null, styles13 + lookNode + lookTheme),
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
        }))
    }

    /**
     * Экран хаба: только просмотр и раскладка по объектам.
     *
     * Здесь нет ни поля задания, ни модели, ни генерации, ни корзины — это
     * место сортировки, а не объект. Кадры выбираются отметками и уходят в
     * выбранный объект (или в новый), переносясь из хаба.
     */
    function HubScreen({ initialPhoto, sessionId, t, invoke, onBack, onNode, onMap, onPresence }) {
      const [state, setState] = React.useState(undefined)
      const [error, setError] = React.useState(undefined)
      const [opened, setOpened] = React.useState(initialPhoto)
      const [checked, setChecked] = React.useState(() => new Set())
      const [revision, setRevision] = React.useState(0)
      const [busy, setBusy] = React.useState(false)
      const [target, setTarget] = React.useState('')
      const [creating, setCreating] = React.useState(false)
      const [name, setName] = React.useState('')
      const [address, setAddress] = React.useState('')
      const [report, setReport] = React.useState(undefined)
  const [ocrBusy, setOcrBusy] = React.useState(false)
  const [ocrError, setOcrError] = React.useState(undefined)
  const [textOpenFor, setTextOpenFor] = React.useState(undefined)
      const alive = React.useRef(true)

      const load = React.useCallback(async () => {
        try {
          const value = await invoke('hub', { sessionId })
          if (!alive.current) return
          setState(value)
          setRevision(n=>n+1)
          setError(undefined)
          setChecked(previous => new Set([...previous].filter(item => value.photos.some(photo => photo.name === item))))
          setTarget(old=>value.objects.some(o=>o.folder===old)?old:'')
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

      const count = selected.length

      // Пульс панели: что человек видит и что отметил. Агент читает его
      // через `panel_state`; файл живёт рядом с привязкой и удаляется,
      // когда вкладка скрыта.
      React.useEffect(() => {
        if (typeof onPresence !== 'function' || state === undefined) return
        onPresence({
          screen: 'hub', kind: 'hub',
          folder: 'Хаб',
          photo: current ? (current.id || current.name) : null,
          photos: state.photos.map(photo => photo.id || photo.name),
          checked: selected.map(photo => photo.id || photo.name),
          query: '',
        })
      }, [onPresence, state, current, checked])
      const all = count > 0 && count === state?.photos.length
      const ids = selected.map(p=>p.id||p.name).join(', ')
      const newObject = creating || state?.objects.length === 0
      const clearFeedback = () => { setError(undefined); setReport(undefined) }
      const clear = () => {
        setChecked(new Set())
        setTarget('')
        setCreating(false)
        clearFeedback()
      }
      const mark = photo => {
        if (busy) return
        if (!checked.has(photo)) setOpened(photo)
        if (checked.has(photo) && count===1) { clear(); return }
        clearFeedback()
        toggle(photo)
      }
      const toggle = (name) => setChecked(previous => {
        const next = new Set(previous)
        if (next.has(name)) next.delete(name)
        else next.add(name)
        return next
      })

      const move = async () => {
        if (busy) return
        if (selected.length === 0) return
        if (newObject ? !name.trim() : !state.objects.some(o=>o.folder===target)) return

        setBusy(true)
        setError(undefined)
        setReport(undefined)
        try {
          const result = await invoke('moveHub', {
            sessionId,
            photos: selected.map(photo => photo.name),
            ...(newObject ? { name: name.trim(), address: address.trim() } : { folder: target }),
          })
          setReport({...result, destination:newObject?name.trim():state.objects.find(o=>o.folder===target)?.title})
          setChecked(new Set(result.skipped.map(item=>item.name)))
          setOpened(result.skipped[0]?.name)
          setTarget('')
          if (newObject) { setName(''); setAddress(''); setCreating(false) }

          await load()
        } catch (failure) {
          setError(failure.message)
        } finally {
          setBusy(false)
        }
      }

      /** Распознать текст на выбранных кадрах хаба или на всех. */
      const recognizeHub = async (force = false) => {
        if (ocrBusy) return
        const photos = count > 0 ? selected.map(photo => photo.name) : state.photos.map(photo => photo.name)
        if (photos.length === 0) return
        setOcrBusy(true); setOcrError(undefined)
        try {
          const result = await invoke('recognizeHub', { sessionId, photos, force })
          await load()
          if (current) setTextOpenFor(current.name)
          if (result.failed?.length) setOcrError(result.failed.map(item => item.name + ' — ' + item.message).join('; '))
        } catch (failure) {
          setOcrError(failure.message)
        } finally {
          setOcrBusy(false)
        }
      }

      if (state === undefined) {
        return h('div', { style: { padding: 24, fontSize: 13, color: T.quiet } },
          error === undefined ? t('panel.loading') : `${t('panel.error')}: ${error}`)
      }

      return h('div', { className: 'fs13 hub' },
        h('style', null, styles13 + lookHub + lookFace + lookText),
        h('div', { className: 'hubhead' },
          h(IconButton, { disabled:busy, name: 'back', label: t('panel.back'), onClick: onBack }),
          h('div', { className: 'title cut' }, t('hub.title')),
          h('div', { className: 'meta', title: state.path },
            t('hub.count') + ' · ' + state.photos.length),
          h(IconButton, { disabled:busy, name: 'refresh', label: t('panel.refresh'), onClick: load }),
          onMap === undefined ? null : h(IconButton, { name: 'map', label: t('map.open'), onClick: onMap }),
          h(IconButton, { disabled:ocrBusy, name: 'text', label: t('text.recognizeAll'), onClick: () => recognizeHub(false) }),
          h(IconButton, {
            name: 'folder', label: t('panel.openFolder'),
            onClick: async () => { try { await invoke('openFolder', { sessionId, folder: state.folder }) } catch (failure) { setError(failure.message) } },
          }), h(HubFace,{revision:0,onNode})),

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
                  onOpen:setOpened, onToggle:mark,
                }))),
          h('aside', { className: 'hubside' },
            h('div', { className: 'view' },
              current === undefined ? null

                : big.url
                  ? h('img', { src: big.url, alt: 'Кадр ' + (current.id || current.name) })
                  : h('div', { className: 'empty' }, big.failed ? t('panel.photoFailed') : t('panel.loading'))),
            current && h('div',{className:'bar32'},
              h('button',{className:'pick32',disabled:busy,'aria-pressed':checked.has(current.name),
                title:(checked.has(current.name)?t('hub.unpick'):t('hub.select'))+' '+(current.id||current.name),
                onClick:()=>mark(current.name)},
                h(Icon,{name:checked.has(current.name)?'check':'emptyBox',size:18}),
                h('span',{className:'cut'},checked.has(current.name)?current.id||current.name:t('hub.select')+' '+(current.id||current.name))),
              !all && h('button',{className:'plain32',title:t('hub.markAll'),'aria-label':t('hub.markAll'),disabled:busy,
                onClick:()=>{clearFeedback();setChecked(new Set(state.photos.map(photo=>photo.name)))}},
                h(Icon,{name:'selectAll',size:17}),t('hub.all')),
              count>0 && h('button',{className:'plain32',title:t('hub.clear'),'aria-label':t('hub.clear'),disabled:busy,onClick:clear},
                h(Icon,{name:'close',size:17}))),
            current && h('div',{className:'savedtext','aria-label':t('text.title')},
              ocrError!==undefined
                ? h('div',{role:'alert',className:'tempty'},ocrError)
                : current.text
                  ? (() => {
                      const open = textOpenFor === current.name
                      return h(React.Fragment,null,
                        h('div',{className:'shead'},
                          h('button',{type:'button',className:'stoggle','aria-expanded':open,title:open?t('text.collapse'):t('text.expand'),
                            onClick:()=>setTextOpenFor(old=>old===current.name?undefined:current.name)},
                            h(Icon,{name:open?'chevronUp':'chevronDown',size:13}),
                            h('span',{className:'grow'},t('text.title')+' · '+(current.textModel?String(current.textModel).split('/').pop():''))),
                          h(IconButton,{name:'refresh',size:13,disabled:ocrBusy||busy,label:t('text.force'),onClick:()=>recognizeHub(true)})),
                        open && h('div',{className:'tsaved'},current.text))
                    })()
                  : ocrBusy
                    ? h('div',{className:'tempty'},t('text.loading'))
                    : h('button',{type:'button',className:'fitb',disabled:busy,onClick:()=>recognizeHub(false)},t('text.recognize'))),
            count>0 && h(React.Fragment,null,
              h('div',{className:'hub-transfer summary32','aria-live':'polite',title:ids},
                h('span',null,t('hub.selectedCount')+' · '+count+(all||count===1&&checked.has(current?.name)?'': '  —  '+ids))),
              newObject
                ? h('div',{className:'new'},
                    h('div',{className:'bar32'},
                      h('input',{autoFocus:true,value:name,disabled:busy,'aria-label':t('hub.newName'),placeholder:t('hub.newName'),
                        onChange:e=>setName(e.target.value)}),
                      state.objects.length>0&&h('button',{className:'plain32',disabled:busy,title:t('hub.cancel'),'aria-label':t('hub.cancel'),
                        onClick:()=>{setCreating(false);clearFeedback()}},h(Icon,{name:'back',size:18}))),
                    h('input',{value:address,disabled:busy,'aria-label':t('hub.newAddress'),placeholder:t('hub.newAddress'),
                      onChange:e=>setAddress(e.target.value)}))
                : h('div',{className:'bar32'},
                    h('select',{value:target,disabled:busy,'aria-label':t('hub.destination'),
                      onChange:e=>{setTarget(e.target.value);clearFeedback()}},
                      h('option',{value:''},t('hub.destination')),
                      state.objects.map(o=>h('option',{key:o.folder,value:o.folder},
                        o.title+(o.address&&o.address!==o.title?' — '+o.address:'')))),
                    h('button',{className:'new32',title:t('hub.toNew'),'aria-label':t('hub.toNew'),disabled:busy,
                      onClick:()=>{setCreating(true);clearFeedback()}},h(Icon,{name:'folderPlus',size:20}))),
              (newObject||target) && h('button',{className:'primary',disabled:busy||(newObject&&!name.trim()),onClick:move},
                busy?t('hub.moving'):(newObject?t('hub.createMove'):t('hub.move'))+' · '+count,
                !busy&&h(Icon,{name:'moveRight',size:17}))),
            error && h('div',{className:'warn feedback32',role:'alert'},error),
            report && h('div',{className:'note feedback32',role:'status'},
              h('div',{className:'summary32'},h('span',null,t('hub.moved')+' '+report.moved.length+' → '+report.destination),
                h('button',{title:t('hub.clearReport'),'aria-label':t('hub.clearReport'),onClick:()=>setReport(undefined)},h(Icon,{name:'close'}))),
              report.skipped.length>0&&h('div',{className:'warn'},t('hub.skipped')+' · '+
                report.skipped.map(item=>item.name+' — '+item.reason).join(', '))))))

    }

    /**
     * Карта объектов.
     *
     * Карта — не картинка, а живой Leaflet в iframe с srcDoc. Код Leaflet
     * приходит из самого плагина (whitelist `ASSETS` через `hubFace`), чтобы
     * карта не зависела от внешнего CDN; снаружи идут только тайлы OSM.
     * Запасной путь — CDN unpkg, если ассет не отдан.
     *
     * Клик по маркеру в OSM открывает попап, откуда объект открывается в
     * панели: iframe шлёт postMessage, панель ловит его и переключает экран.
     * Яндекс встраивается виджетом: свои маркеры и попапы у него уже есть,
     * кнопка «Открыть объект» остаётся в списке рядом с картой.
     */
    const lookMap = `
    .fs13.map{display:flex;flex-direction:column;gap:10px;padding:12px 16px;overflow:hidden;height:100%;min-height:0}
    .fs13 .maphead{display:flex;align-items:center;gap:8px;flex:none;min-width:0}
    .fs13 .maphead .title{flex:none}
    .fs13 .maphead .meta{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--muted);font-size:12px}
    .fs13 .maphead .viewh{display:flex;gap:2px;background:#202326;border-radius:9px;padding:2px;flex:none}
    .fs13 .maphead .viewh button{min-height:26px;height:26px;padding:3px 9px;font-size:12px;color:#c9ced2}
    .fs13 .maphead .viewh button[aria-pressed=true]{background:#2f3a37;color:var(--mint)}
    .fs13 .mapbody{display:grid;grid-template-columns:minmax(0,1fr) clamp(200px,29cqw,300px);gap:12px;flex:1;min-height:0}
    .fs13 .mapframe{position:relative;min-height:0;border-radius:14px;overflow:hidden;background:#101214}
    .fs13 .mapframe iframe{position:absolute;inset:0;width:100%;height:100%;border:0;display:block;background:#101214}
    .fs13 .mapside{display:flex;flex-direction:column;gap:4px;overflow:auto;min-height:0;padding-right:2px}
    .fs13 .mapside .fitb{flex:none;justify-content:center;min-height:34px;background:#25292c;color:#e3e6e8;font-size:12px}
    .fs13 .mapside h4{margin:8px 2px 2px;font-size:10px;font-weight:600;color:var(--muted);text-transform:uppercase;letter-spacing:.45px}
    .fs13 .mapside .mapitem{display:flex;align-items:center;gap:2px;flex:none;min-width:0}
    .fs13 .mapside .mrow{display:flex;align-items:center;gap:8px;flex:1;min-width:0;min-height:0;justify-content:flex-start;text-align:left;padding:7px 8px;border-radius:9px;background:#1e2225}
    .fs13 .mapside .mrow:hover{background:#282d31}
    .fs13 .mapside .mrow[aria-pressed=true]{background:#233b33}
    .fs13 .mapside .dot{width:8px;height:8px;border-radius:50%;background:var(--mint);flex:none;box-shadow:0 0 0 2px rgba(13,16,18,.7)}
    .fs13 .mapside .mtxt{min-width:0;display:flex;flex-direction:column;gap:1px;flex:1}
    .fs13 .mapside .mtxt strong{font-size:12px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:100%}
    .fs13 .mapside .mtxt small{font-size:11px;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:100%}
    .fs13 .mapside .mmiss{font-size:11px;color:var(--muted);padding:3px 8px;line-height:1.4;overflow-wrap:anywhere}
    .fs13 .mapside .mnote{font-size:11px;color:var(--muted);padding:4px 4px 8px;line-height:1.45}
    .fs13 .mapside .merr{font-size:12px;color:#f1c27d;padding:4px;line-height:1.45}
    @container fest (max-width:540px){
      .fs13.map{padding:10px 12px}
      .fs13 .mapbody{grid-template-columns:1fr;grid-template-rows:minmax(180px,1fr) minmax(0,40%)}
      .fs13 .maphead .viewh button{padding:3px 7px}
    }
    `
    const LEAFLET_CDN = 'https://unpkg.com/leaflet@1.9.4/dist/'
    const MAP_CSS = `
    html,body,#map{height:100%;margin:0;background:#1a1d20}
    .leaflet-container{background:#1a1d20;font:13px/1.45 "Segoe UI",sans-serif}
    .mpop{min-width:170px;max-width:250px;font:13px/1.45 "Segoe UI",sans-serif}
    .mpop b{display:block;font-size:14px;margin-bottom:3px}
    .mpop small{display:block;font-size:11px;color:#a9afb4;margin-bottom:5px}
    .mpop p{margin:0 0 8px;font-size:12px;color:#c8cdd1;line-height:1.4}
    .mpop button{background:#a4e7cd;color:#132d26;border:0;border-radius:8px;padding:6px 10px;font:inherit;font-weight:600;cursor:pointer}
    .leaflet-popup-content-wrapper{background:#202326;color:#f5f6f7;border-radius:11px;box-shadow:0 8px 28px rgba(0,0,0,.5)}
    .leaflet-popup-content{margin:10px 12px}
    .leaflet-popup-tip{background:#202326}
    .leaflet-container a.leaflet-popup-close-button{color:#a9afb4}
    .leaflet-control-attribution{background:rgba(23,25,27,.78)!important;color:#a9afb4!important}
    .leaflet-control-attribution a{color:#cfe9e0!important}
    .leaflet-bar a{background:#202326;color:#e3e6e8}
    .leaflet-bar a:hover{background:#2b3033}
    `
    const MAP_BOOT = `
    (function(){
      var DATA = window.__FESTRAL_MAP__ || { markers: [], labels: {} };
      var map = L.map('map', { zoomControl: true, attributionControl: true });
      map.attributionControl.setPrefix(false);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap contributors'
      }).addTo(map);
      var layer = L.featureGroup().addTo(map);
      var byFolder = {};
      function popupFor(m) {
        var el = document.createElement('div');
        el.className = 'mpop';
        var b = document.createElement('b'); b.textContent = m.title; el.appendChild(b);
        if (m.address && m.address !== m.title) {
          var a = document.createElement('small'); a.textContent = m.address; el.appendChild(a);
        }
        var p = document.createElement('p');
        p.textContent = (m.photos || 0) + ' ' + DATA.labels.photos + ' · '
          + (m.source === 'card' ? DATA.labels.sourceCard : DATA.labels.sourceExif);
        el.appendChild(p);
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = DATA.labels.open;
        btn.onclick = function () {
          window.parent.postMessage({ __festralMap: true, action: 'open', folder: m.folder }, '*');
        };
        el.appendChild(btn);
        return el;
      }
      (DATA.markers || []).forEach(function (m) {
        var marker = L.circleMarker([m.lat, m.lon], {
          radius: 9, color: '#0d1012', weight: 2, fillColor: '#a4e7cd', fillOpacity: 1
        }).bindPopup(popupFor(m), { maxWidth: 270 });
        marker.addTo(layer);
        byFolder[m.folder] = marker;
      });
      function fit() {
        var list = DATA.markers || [];
        if (!list.length) { map.setView([55.787, 49.144], 13); return; }
        var bounds = L.latLngBounds(list.map(function (m) { return [m.lat, m.lon]; }));
        map.fitBounds(bounds, { padding: [34, 34], maxZoom: 18 });
      }
      fit();
      window.addEventListener('message', function (event) {
        var d = event.data || {};
        if (!d.__festralCmd) return;
        var marker = byFolder[d.folder];
        if (d.action === 'focus' && marker) {
          map.setView(marker.getLatLng(), 18);
          marker.openPopup();
        }
        if (d.action === 'fit') fit();
      });
    })();
    `
    function yandexMapUrl(markers, focusFolder) {
      // Виджет Яндекса принимает точки в порядке «долгота,широта» и
      // разделяет их `~`. Повторные `pt=` он коварно показывает одной
      // меткой — проверено на живом.
      const points = markers
        .map(m => m.lon.toFixed(6) + ',' + m.lat.toFixed(6) + ',pm2rdm')
        .join('~')
      if (markers.length === 0) return 'https://yandex.ru/map-widget/v1/?ll=49.144%2C55.787&z=13'
      const focus = markers.find(m => m.folder === focusFolder)
      if (focus) {
        return 'https://yandex.ru/map-widget/v1/?ll=' + focus.lon.toFixed(6) + '%2C' + focus.lat.toFixed(6)
          + '&z=18&pt=' + points
      }
      const lats = markers.map(m => m.lat)
      const lons = markers.map(m => m.lon)
      const lat = (Math.min(...lats) + Math.max(...lats)) / 2
      const lon = (Math.min(...lons) + Math.max(...lons)) / 2
      const span = Math.max(
        Math.max(...lats) - Math.min(...lats),
        (Math.max(...lons) - Math.min(...lons)) * Math.cos(lat * Math.PI / 180),
      )
      const zoom = span < 0.002 ? 18 : span < 0.005 ? 17 : span < 0.012 ? 16
        : span < 0.025 ? 15 : span < 0.05 ? 14 : 13
      return 'https://yandex.ru/map-widget/v1/?ll=' + lon.toFixed(6) + '%2C' + lat.toFixed(6)
        + '&z=' + zoom + '&pt=' + points
    }

    function MapScreen({ sessionId, t, invoke, onBack, onOpenObject, onPresence }) {
      const [state, setState] = React.useState(undefined)
      const [error, setError] = React.useState(undefined)
      const [view, setView] = React.useState('osm')
      const [selected, setSelected] = React.useState(undefined)
      const [yandexFocus, setYandexFocus] = React.useState(undefined)
      const [assets, setAssets] = React.useState(undefined)
      const [assetError, setAssetError] = React.useState(undefined)
      const frame = React.useRef(null)
      const alive = React.useRef(true)

      const load = React.useCallback(async () => {
        try {
          const value = await invoke('mapObjects', { sessionId })
          if (!alive.current) return
          setState(value)
          setError(undefined)
        } catch (failure) {
          if (alive.current) setError(failure.message)
        }
      }, [invoke, sessionId])

      React.useEffect(() => {
        alive.current = true
        load()
        return () => { alive.current = false }
      }, [load])

      // Leaflet — из плагина; если старый бандл не отдал ассет, берём CDN.
      React.useEffect(() => {
        let live = true
        const asset = async (name, fallback) => {
          try {
            const response = await fetch('api/festral', {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ method: 'hubFace', name }),
            })
            const type = response.headers.get('content-type') || ''
            if (response.ok && !type.includes('json')) {
              const text = await response.text()
              if (text.trim() !== '') return text
            }
          } catch { /* пробуем запасной путь */ }
          const remote = await fetch(LEAFLET_CDN + fallback)
          if (!remote.ok) throw new Error('Leaflet ' + fallback + ': HTTP ' + remote.status)
          return remote.text()
        }
        ;(async () => {
          try {
            const [css, js] = await Promise.all([
              asset('leaflet.css', 'leaflet.css'),
              asset('leaflet.js', 'leaflet.js'),
            ])
            if (live) {
              setAssets({ css, js })
              setAssetError(undefined)
            }
          } catch (failure) {
            if (live) setAssetError(failure.message)
          }
        })()
        return () => { live = false }
      }, [])

      // Если карта открыта поверх объекта или хаба — на бэкенде уже другой
      // экран; однако onOpenObject должен переключать экран в родителе.
      const openObject = React.useCallback((folder) => {
        if (typeof folder === 'string' && folder !== '') onOpenObject(folder)
      }, [onOpenObject])

      React.useEffect(() => {
        const onMessage = (event) => {
          const data = event.data
          if (data && data.__festralMap === true && data.action === 'open') {
            openObject(data.folder)
          }
        }
        window.addEventListener('message', onMessage)
        return () => window.removeEventListener('message', onMessage)
      }, [openObject])

      const markers = state?.markers ?? []
      const missing = state?.missing ?? []

      // Пульс панели: какой экран открыт. Карту агент видит по флагу `map`.
      React.useEffect(() => {
        if (typeof onPresence !== 'function') return
        onPresence({
          screen: 'map', kind: 'map',
          folder: selected ?? null, photo: null, photos: [], checked: [], query: '',
        })
      }, [onPresence, selected])

      const srcDoc = React.useMemo(() => {
        if (assets === undefined) return ''
        const data = {
          markers,
          labels: {
            photos: t('map.photos'),
            open: t('map.openObject'),
            sourceCard: t('map.sourceCard'),
            sourceExif: t('map.sourceExif'),
          },
        }
        const json = JSON.stringify(data).replace(/</g, '\\u003c')
        return [
          '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">',
          '<style>', assets.css, '\n', MAP_CSS, '</style></head><body><div id="map"></div>',
          '<script>', assets.js, '</script>',
          '<script>window.__FESTRAL_MAP__=', json, ';', MAP_BOOT, '</script></body></html>',
        ].join('')
      }, [assets, markers, t])

      const command = (message) => {
        frame.current?.contentWindow?.postMessage(message, '*')
      }
      const fit = () => {
        setSelected(undefined)
        if (view === 'yandex') {
          setYandexFocus(undefined)
        } else {
          command({ __festralCmd: true, action: 'fit' })
        }
      }
      const focus = (folder) => {
        setSelected(folder)
        if (view === 'yandex') {
          setYandexFocus(folder)
        } else {
          command({ __festralCmd: true, action: 'focus', folder })
        }
      }
      const yandexSrc = yandexMapUrl(markers, yandexFocus)

      const loading = state === undefined && error === undefined
      return h('div', { className: 'fs13 map' },
        h('style', null, styles13 + lookMap),
        h('div', { className: 'maphead' },
          h(IconButton, { name: 'back', label: t('panel.back'), onClick: onBack }),
          h('div', { className: 'title cut' }, t('map.title')),
          h('div', { className: 'meta' },
            (state === undefined ? t('map.loading') : markers.length + ' ' + t('map.objects')
              + (missing.length ? ' · ' + t('map.missing') + ': ' + missing.length : ''))
            + (state?.catalogRoot ? ' · ' + state.catalogRoot : '')),
          h('div', { className: 'viewh', role: 'group', 'aria-label': t('map.title') },
            h('button', {
              type: 'button', 'aria-pressed': view === 'osm',
              onClick: () => setView('osm'),
            }, t('map.osmShort')),
            h('button', {
              type: 'button', 'aria-pressed': view === 'yandex',
              onClick: () => setView('yandex'),
            }, t('map.yandexShort'))),
          h(IconButton, { name: 'refresh', label: t('panel.refresh'), onClick: load })),
        error === undefined ? null : h('div', { className: 'mapside merr', role: 'alert', style: { flex: 'none' } },
          t('panel.error') + ': ' + error),
        h('div', { className: 'mapbody' },
          h('div', { className: 'mapframe' },
            loading
              ? h('div', { className: 'mnote', style: { position: 'absolute', left: 12, top: 10 } }, t('map.loading'))
              : assetError !== undefined
                ? h('div', { className: 'merr', style: { position: 'absolute', left: 12, top: 10 } }, t('map.loadFailed') + ': ' + assetError)
                : view === 'yandex'
                  ? h('iframe', {
                      key: 'yandex',
                      title: t('map.yandex'),
                      src: yandexSrc,
                      allowFullScreen: true,
                    })
                  : h('iframe', {
                      key: 'osm',
                      ref: frame,
                      title: t('map.osm'),
                      srcDoc: srcDoc,
                      sandbox: 'allow-scripts allow-same-origin allow-popups',
                    })),
          h('aside', { className: 'mapside' },
            h('button', { type: 'button', className: 'fitb', onClick: fit }, t('map.fit')),
            markers.length === 0 && !loading
              ? h('div', { className: 'mnote' },
                  h('div', { style: { fontWeight: 600, marginBottom: 4 } }, t('map.empty')),
                  t('map.emptyHint'))
              : null,
            missing.length > 0 && h(React.Fragment, null,
              h('h4', null, t('map.missing') + ' · ' + missing.length),
              missing.map(item => h('div', { className: 'mmiss', key: item.folder }, item.title))),
            markers.length > 0 && h('h4', null, t('map.side') + ' · ' + markers.length),
            markers.map(m => h('div', { className: 'mapitem', key: m.folder },
              h('button', {
                type: 'button', className: 'mrow',
                'aria-pressed': selected === m.folder,
                title: m.title + (m.address ? ' — ' + m.address : ''),
                onClick: () => focus(m.folder),
              },
              h('span', { className: 'dot' }),
              h('span', { className: 'mtxt' },
                h('strong', null, m.title),
                h('small', null,
                  (m.address && m.address !== m.title ? m.address + ' · ' : '')
                  + m.photos + ' ' + t('map.photos')))),
              h(IconButton, {
                name: 'moveRight', size: 13,
                label: t('map.openObject') + ': ' + m.title,
                onClick: () => openObject(m.folder),
              }))),
            h('div', { className: 'mnote' },
              t('map.sourceCard') + ' / ' + t('map.sourceExif') + '.'))))
    }

    /**
     * Поиск по распознанным текстам.
     *
     * Ищется по всем `тексты.json` объектов и по текстам хаба; совпадение в
     * адресе или имени кадра тоже показывает кадр — чтобы можно было найти дом,
     * даже если табличку на кадре модель не прочла.
     */
    const lookText = `
    .fs13.texts{display:flex;flex-direction:column;gap:10px;padding:12px 16px;overflow:hidden;height:100%;min-height:0}
    .fs13 .theader{display:flex;align-items:center;gap:8px;flex:none;min-width:0}
    .fs13 .theader .title{flex:none}
    .fs13 .theader .meta{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--muted);font-size:12px}
    .fs13 .searchbar{display:flex;gap:8px;flex:none}
    .fs13 .searchbar input{flex:1;min-width:0;font:inherit;font-size:14px;padding:10px 12px;color:#f5f6f7;background:#202326;border:0;border-radius:10px;outline:none}
    .fs13 .searchbar input:focus-visible{outline:2px solid var(--mint);outline-offset:-2px}
    .fs13 .searchbar button{flex:none;min-height:38px;padding:6px 12px;background:#25292c;color:#e3e6e8}
    .fs13 .tresults{display:flex;flex-direction:column;gap:6px;overflow:auto;min-height:0;padding-right:2px}
    .fs13 .tresult{display:flex;flex:none;flex-direction:column;align-items:stretch;justify-content:flex-start;gap:4px;width:100%;text-align:left;background:#202326;border-radius:11px;padding:10px 12px;min-height:0;height:auto}
    .fs13 .tresult:hover{background:#282d31}
    .fs13 .tresult .thead{display:flex;align-items:center;gap:8px;min-width:0;width:100%}
    .fs13 .tresult .thead strong{font-size:13px;flex:none}
    .fs13 .tresult .thead small{color:var(--muted);font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .fs13 .tresult .ttext{font-size:13px;line-height:1.45;color:#e3e6e8;white-space:pre-wrap;overflow-wrap:anywhere}
    .fs13 .tresult .tnote{font-size:11px;color:var(--muted);padding:0}
    .fs13 .tnote{font-size:12px;line-height:1.5;color:var(--muted);padding:6px 4px}
    .fs13 .tsaved{font-size:13px;line-height:1.45;color:#e3e6e8;background:#1c2724;border-radius:10px;padding:9px 11px;white-space:pre-wrap;overflow-wrap:anywhere;max-height:180px;overflow:auto}
    .fs13 .savedtext{display:flex;flex-direction:column;gap:4px;flex:none}
    .fs13 .savedtext .shead{display:flex;align-items:center;gap:6px;min-width:0;font-size:11px;color:var(--muted)}
    .fs13 .savedtext .shead .grow{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .fs13 .savedtext .stoggle{flex:0 1 auto;min-width:0;min-height:24px;padding:2px 4px;gap:4px;justify-content:flex-start;font-size:11px;color:var(--muted)}
    .fs13 .savedtext .stoggle:hover:not(:disabled){color:#e3e6e8}
    .fs13 .tempty{font-size:12px;color:var(--muted);line-height:1.45}
    @container fest (max-width:939px){
      .fs13 .layout{grid-template-rows:auto minmax(282px,1fr) auto}
    }
    @container fest (max-width:540px){
      .fs13.texts{padding:10px 12px}
    }
    `
    function TextSearchScreen({ sessionId, t, invoke, onBack, onOpenObject, onPresence }) {
      const [query, setQuery] = React.useState('')
      const [shown, setShown] = React.useState('')
      const [result, setResult] = React.useState(undefined)
      const [error, setError] = React.useState(undefined)
      const [busy, setBusy] = React.useState(false)
      const alive = React.useRef(true)

      React.useEffect(() => {
        alive.current = true
        return () => { alive.current = false }
      }, [])

      // Пульс панели: экран поиска и последний запрос.
      React.useEffect(() => {
        if (typeof onPresence !== 'function') return
        onPresence({
          screen: 'search', kind: 'search',
          folder: null, photo: null, photos: [], checked: [], query: shown,
        })
      }, [onPresence, shown])

      const search = async (value) => {
        const clean = String(value ?? '').trim()
        if (clean === '') { setResult(undefined); setShown(''); return }
        setBusy(true); setError(undefined); setShown(clean)
        try {
          const value = await invoke('searchTexts', { sessionId, query: clean })
          if (alive.current) setResult(value)
        } catch (failure) {
          if (alive.current) setError(failure.message)
        } finally {
          if (alive.current) setBusy(false)
        }
      }

      const matches = result?.matches ?? []
      return h('div', { className: 'fs13 texts' },
        h('style', null, styles13 + lookText),
        h('div', { className: 'theader' },
          h(IconButton, { name: 'back', label: t('panel.back'), onClick: onBack }),
          h('div', { className: 'title cut' }, t('text.search')),
          h('div', { className: 'meta' },
            result === undefined ? t('text.searchHint') : `${t('text.found')}: ${matches.length}`)),
        h('div', { className: 'searchbar' },
          h('input', {
            autoFocus: true, type: 'search', value: query,
            placeholder: t('text.searchHint'),
            'aria-label': t('text.search'),
            onChange: event => setQuery(event.target.value),
            onKeyDown: event => { if (event.key === 'Enter') search(query) },
          }),
          h('button', { type: 'button', disabled: busy, onClick: () => search(query) },
            busy ? t('panel.loading') : h(Icon, { name: 'search', size: 15 }))),
        error !== undefined && h('div', { className: 'tnote', role: 'alert' }, t('panel.error') + ': ' + error),
        result === undefined
          ? h('div', { className: 'tnote' }, t('text.searchHint'))
          : matches.length === 0
            ? h('div', { className: 'tnote' }, t('text.searchEmpty') + ' — «' + shown + '»')
            : h('div', { className: 'tresults' },
                matches.map((item, index) => h('button', {
                  key: JSON.stringify([item.folder, item.id, item.photo, index]),
                  type: 'button', className: 'tresult',
                  title: (item.kind === 'hub' ? t('hub.title') : item.title) + (item.photo ? ' · ' + item.photo : ''),
                  onClick: () => onOpenObject(item.folder === 'Хаб' ? undefined : item.folder, item.photo),
                },
                h('div', { className: 'thead' },
                  h('strong', null, item.kind === 'hub' ? t('hub.title') : item.title),
                  h('small', null, [
                    item.id ? t('text.objectFrame') + ' ' + item.id : '',
                    item.photo ?? '',
                    item.model ? t('text.source') + ': ' + String(item.model).split('/').pop() : '',
                  ].filter(Boolean).join(' · '))),
                item.text !== '' && h('div', { className: 'ttext' }, item.text),
                item.text === '' && h('div', { className: 'tnote' }, 'совпадение по адресу или имени кадра'))))
      )
    }

    function StudioFrame({sessionId,item,photo,hub,onOpen}) {
      const variant=hub?null:sourceOf(photo)
      const {url,failed}=usePhotoUrl(sessionId,item.folder||'',photo.name,hub?'hubThumb':variant?'result':'original',0,variant||undefined)
      const title=(item.title||'Хаб')+' · '+(photo.id||photo.name)
      return h('button',{className:'frame30',title,'aria-label':title,onClick:()=>onOpen(photo.name)},
        url?h('img',{src:url,alt:'',decoding:'async'}):failed?'—':'…')
    }

    // Подгружаем только видимые строки и только обложку: в списке у объекта
    // одна фотография, остальные видны при открытии объекта.
    function ObjectRow({sessionId,item,invoke,onOpen,t,hub=false}) {
      const row=React.useRef(null)
      const [visible,show]=React.useState(typeof IntersectionObserver==='undefined')
      const [data,setData]=React.useState(null)
      const [stamp,setStamp]=React.useState(0)
      React.useEffect(()=>{
        if(!row.current)return
        const observer=new IntersectionObserver(([entry])=>show(entry.isIntersecting),{rootMargin:'160px'})
        observer.observe(row.current)
        return ()=>observer.disconnect()
      },[])
      React.useEffect(()=>{
        if(!visible||!item.photos||data?.item===item)return
        let live=true
        ;(hub && item.preview ? Promise.resolve({photos:item.preview}) : invoke(hub?'hub':'object',hub?{sessionId}:{sessionId,folder:item.folder}))
          .then(result=>{
            if(!live||!Array.isArray(result.photos))return
            const photos=result.photos.slice()
            const i=photos.findIndex(p=>p.name===item.cover)
            if(i>0)photos.unshift(...photos.splice(i,1))
            setData({item,photos});setStamp(n=>n+1)
          }).catch(()=>{if(live)setData({item,photos:item.cover?[{name:item.cover}]:[]})})
        return ()=>{live=false}
      },[item,sessionId,invoke,hub,visible,data])
      const photos=data?.item===item?data.photos:[]
      const title=hub?t('hub.title'):item.title
      return h('section',{className:'row30','aria-label':title},
        h('button',{className:'label30',onClick:()=>onOpen(item.cover),title:hub?t('hub.open'):title},
          h('strong',null,title),
          item.address&&item.address!==title&&h('small',{title:item.address},item.address),
          h('small',null,(item.photos??0)+' фото'+(item.cleaned?' · '+item.cleaned+' с версиями':''))),
        h('div',{ref:row,className:'strip30'},
          visible&&photos.slice(0,1).map(photo=>h(StudioFrame,{key:stamp+':'+photo.name,sessionId,item,photo,hub,onOpen})),
          !photos.length&&h('button',{className:'frame30',onClick:()=>onOpen(item.cover)},item.photos?'…':'Нет фото')))
    }
    const look17=`
    .studio30{container:studio / inline-size;color:var(--dsw-alias-label-primary);font:14px/1.4 'Segoe UI',sans-serif}
    .studio30 button{cursor:pointer}
    .studio30 .fsb-facelink{width:44px;height:44px;display:block;flex:none;border:0;border-radius:12px;overflow:hidden;padding:0;background:none}
    .studio30 .row30{display:grid;grid-template-columns:clamp(146px,20cqw,208px) minmax(0,1fr);align-items:stretch;gap:12px;min-width:0}
    .studio30 .label30,.studio30 .frame30{border:0;background:none;color:inherit;padding:0;font:inherit;min-width:0}
    .studio30 .label30{text-align:left;display:flex;flex-direction:column;justify-content:center;align-items:flex-start;gap:4px}
    .studio30 .label30 strong{font-size:clamp(16px,2cqw,20px);font-weight:600;letter-spacing:-.3px;overflow-wrap:anywhere}
    .studio30 .label30 small{font-size:12px;color:var(--dsw-alias-label-secondary);max-width:100%;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
    .studio30 .row30:hover strong{color:#a4e7cd}
    .studio30 .strip30{display:grid;gap:8px;grid-template-columns:minmax(0,1fr);min-width:0;width:clamp(132px,18cqw,176px)}
    .studio30 .strip30:before{content:'';grid-area:1/1;aspect-ratio:5/4;width:100%;pointer-events:none}
    .studio30 .frame30:first-child{grid-area:1/1}
    .studio30 .frame30{position:relative;overflow:hidden;aspect-ratio:5/4;width:100%;background:#24272a;border-radius:9px}
    .studio30 .frame30 img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transition:transform .18s}
    .studio30 .frame30:hover img{transform:scale(1.045)}
    .studio30 .frame30 span{position:absolute;bottom:7px;right:7px;color:#fff;background:#101315ca;border-radius:6px;padding:3px 7px;font-size:12px}
    .studio30 .add30{background:#a4e7cd;color:#10271e;display:flex;gap:6px;align-items:center;font:inherit;font-weight:600;border:0;padding:8px 12px;border-radius:8px}
    @container studio (max-width:490px){
      .studio30 .row30{grid-template-columns:minmax(0,1fr);gap:8px}
      .studio30 .label30{flex-direction:row;align-items:center;justify-content:space-between;gap:8px}
      .studio30 .label30 small:not(:last-child),.studio30 .add30 span{display:none}
      .studio30 .add30{padding:9px}
    }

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
.fs13 .box17{width:min(460px,94%)}
.fs13 .box17 .binrow{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.fs13 .binrow img{width:76px;height:76px;object-fit:contain;background:#151719;border-radius:7px}
.fs13 .binrow span{flex:1;min-width:90px}
@container fest (min-width:940px){.fs13 .slot22{--slot:clamp(112px,11cqw,144px)}.fs13 button.tile18{grid-template-rows:clamp(80px,12vh,118px) auto}.fs13 .desk textarea{height:clamp(150px,27vh,360px);max-height:40vh}}
@container fest (min-width:480px) and (max-width:939px){.fs13 .slot22{--slot:96px}.fs13 button.tile18{grid-template-rows:76px auto}}
.fs13 .rail .tile img{opacity:1}
.fs13 .rail .tile .thumb{height:auto;aspect-ratio:4/5;width:100%}
.fs13 .rail{gap:8px}
.fs13 .sources18{gap:8px}
.fs13 .slot22{--slot:clamp(96px,16cqw,144px)}
.fs13 button.tile18{grid-template-rows:calc(var(--slot)*.8) auto}
.fs13 .binrow img{width:100px;height:80px}
@container fest (min-width:480px){.fs13 .layout{grid-template-columns:clamp(100px,18cqw,132px) minmax(0,1fr)}}
@container fest (min-width:940px){.fs13 .layout{grid-template-columns:clamp(132px,14cqw,176px) minmax(0,1fr) clamp(264px,24cqw,324px)}}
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
.fs13 .desk.collapsed{padding:0;background:transparent;align-self:start}
.fs13 .deskstrip{display:flex;flex-direction:column;align-items:center;gap:8px;padding:4px 0}
.fs13 .deskstrip .expanddesk,.fs13 .deskstrip .submit{min-height:34px;padding:6px 8px;font-size:12px}
.fs13 .deskstrip .expanddesk{background:#202326}
.fs13 .deskstrip .submit{background:var(--mint);color:#132d26;font-weight:600}
@container fest (min-width:940px){.fs13 .layout.desk-collapsed{grid-template-columns:124px minmax(0,1fr) 54px}.fs13 .desk.collapsed{grid-column:3;justify-self:stretch}}
@container fest (max-width:939px){.fs13 .desk.collapsed{grid-column:1/-1}.fs13 .deskstrip{flex-direction:row;justify-content:space-between;padding:2px 0}}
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
.fs13 .frame .edit26{position:absolute;right:58px;bottom:12px;z-index:2;width:38px;height:38px;padding:0;border-radius:10px;background:#101316db;color:white;box-shadow:0 2px 8px #0003}
.fs13 .frame .edit26:hover{background:#34393e}
.fs13 .frame .edit26:focus-visible{outline:2px solid white;outline-offset:2px}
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
        const n = /-(v|ред)(\d+)\.[^.]+$/i.exec(name)
        const kind=n?n[1].toLowerCase():null
        const base=n ? (kind==='ред'?'ред':'v')+n[2] : 'Без номера'
        const same=current?.variants.filter(v=>{
          const match=/-((v|ред)(\d+))\.[^.]+$/i.exec(v.name)
          return match && n && match[2].toLowerCase()===kind && match[3]===n[2]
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
        h('button',{className:'tick',disabled:busy,title,'aria-label':title,'aria-pressed':checked,onClick:()=>onToggle(photo.name)},h(Icon,{name:checked?'check':'emptyBox',size:15})))
    }

    function SourceTile({sessionId,folder,photo,revision,name,caption,picked,pick,busy,remove}) {
      const {url}=usePhotoUrl(sessionId,folder,photo.name,name?'result':'original',revision,name||undefined)
      const title='В обработку · '+caption
      return h('div',{className:'slot22'},h('button',{className:'tile18',title,'aria-label':title,'aria-pressed':picked,disabled:busy,onClick:pick},
        h('span',{className:'preview18'},url&&h('img',{src:url,alt:''})),
        h('span',{className:'pick18'},picked?h(React.Fragment,null,h(Icon,{name:'check',size:12}),' '+caption):caption)),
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

    /**
     * Собрать SVG-слой правок в координатах предпросмотра.
     *
     * Те же правила, что у сервера в `overlaySvg`: слои хранятся в долях
     * ширины кадра, поэтому предпросмотр и сохранённая копия совпадают.
     */
    function overlaySvg(layers, width, height) {
      const num = (value, fallback) => { const n = Number(value); return Number.isFinite(n) ? n : fallback }
      const esc = (value) => String(value ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
      const parts = []
      for (const layer of Array.isArray(layers) ? layers : []) {
        if (!layer || typeof layer !== 'object') continue
        if (layer.type === 'plate') {
          const x = num(layer.x, 0.1) * width
          const y = num(layer.y, 0.1) * width
          const w = Math.max(2, num(layer.w, 0.3) * width)
          const h = Math.max(2, num(layer.h, 0.12) * width)
          const fontSize = Math.max(1, num(layer.fontSize, 0.045) * width)
          const bg = layer.background || '#000000'
          const bgOpacity = Math.min(1, Math.max(0, num(layer.backgroundOpacity, 0.82)))
          const border = layer.border || '#ffd700'
          const borderWidth = Math.max(0, num(layer.borderWidth, 0.008) * width)
          const radius = Math.max(0, num(layer.radius, 0.02) * width)
          const pad = fontSize * 0.35
          const lineHeight = fontSize * 1.22
          const lines = String(layer.text ?? '').split(/\r?\n/u)
          const blockHeight = lines.length * lineHeight
          const firstBaseline = y + (h - blockHeight) / 2 + (lineHeight - fontSize) / 2 + fontSize * 0.82
          const align = ['left', 'center', 'right'].includes(layer.align) ? layer.align : 'left'
          const anchorX = align === 'center' ? x + w / 2 : align === 'right' ? x + w - pad : x + pad
          const anchor = align === 'center' ? 'middle' : align === 'right' ? 'end' : 'start'
          parts.push(`<g><rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="${radius.toFixed(1)}" fill="${bg}" fill-opacity="${bgOpacity.toFixed(3)}"${borderWidth > 0 ? ` stroke="${border}" stroke-width="${borderWidth.toFixed(1)}"` : ''}/>`)
          lines.forEach((line, index) => {
            if (line === '') return
            const inner = Math.max(w - pad * 2, 1)
            const estimate = Math.max(1, line.length) * fontSize * 0.62
            const fit = estimate > inner ? inner / estimate : 1
            parts.push(`<text x="${anchorX.toFixed(1)}" y="${(firstBaseline + index * lineHeight).toFixed(1)}" text-anchor="${anchor}" font-family="Segoe UI, Arial, sans-serif" font-size="${(fontSize * fit).toFixed(2)}" font-weight="600" fill="${layer.color || '#ffffff'}">${esc(line)}</text>`)
          })
          parts.push('</g>')
        } else if (layer.type === 'draw') {
          const color = layer.color || '#ff3b30'
          const strokeWidth = Math.max(0.5, num(layer.width, 0.006) * width)
          const points = (Array.isArray(layer.points) ? layer.points : []).filter(p => Array.isArray(p) && p.length >= 2).map(p => [num(p[0], 0) * width, num(p[1], 0) * width])
          if (layer.tool === 'rect' && points.length >= 2) {
            const x1 = Math.min(points[0][0], points[1][0]), y1 = Math.min(points[0][1], points[1][1])
            const x2 = Math.max(points[0][0], points[1][0]), y2 = Math.max(points[0][1], points[1][1])
            parts.push(`<rect x="${x1.toFixed(1)}" y="${y1.toFixed(1)}" width="${Math.max(1, x2 - x1).toFixed(1)}" height="${Math.max(1, y2 - y1).toFixed(1)}" fill="none" stroke="${color}" stroke-width="${strokeWidth.toFixed(1)}" rx="${(strokeWidth * 1.5).toFixed(1)}"/>`)
          } else if (layer.tool === 'arrow' && points.length >= 2) {
            const [x1, y1] = points[0]; const [x2, y2] = points[points.length - 1]
            const angle = Math.atan2(y2 - y1, x2 - x1); const head = Math.max(strokeWidth * 4, 8)
            const left = [x2 - head * Math.cos(angle - 0.5), y2 - head * Math.sin(angle - 0.5)]
            const right = [x2 - head * Math.cos(angle + 0.5), y2 - head * Math.sin(angle + 0.5)]
            parts.push(`<g><line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${color}" stroke-width="${strokeWidth.toFixed(1)}" stroke-linecap="round"/><polygon points="${x2.toFixed(1)},${y2.toFixed(1)} ${left[0].toFixed(1)},${left[1].toFixed(1)} ${right[0].toFixed(1)},${right[1].toFixed(1)}" fill="${color}"/></g>`)
          } else if (points.length >= 2) {
            parts.push(`<polyline points="${points.map(p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')}" fill="none" stroke="${color}" stroke-width="${strokeWidth.toFixed(1)}" stroke-linecap="round" stroke-linejoin="round"/>`)
          }
        } else if (layer.type === 'svg') {
          const x = num(layer.x, 0.1) * width
          const y = num(layer.y, 0.1) * width
          const w = Math.max(1, num(layer.w, 0.3) * width)
          const h = Math.max(1, num(layer.h, 0.2) * width)
          const clean = String(layer.svg ?? '')
          const open = /<svg\b([^>]*)>/iu.exec(clean)
          if (open === null) {
            parts.push(`<svg x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">${clean}</svg>`)
          } else {
            const attrs = open[1].replace(/\s(?:x|y|width|height)\s*=\s*"[^"]*"/giu, '')
            parts.push(`<svg x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}"${attrs}>${clean.slice(open.index + open[0].length)}`)
          }
        }
      }
      return `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">${parts.join('')}</svg>`
    }

    /**
     * Редактор кадра: плашка с текстом, пометки и SVG-инфографика.
     *
     * Слои хранятся в долях ширины кадра, поэтому масштаб предпросмотра не
     * влияет на результат. Кнопка «Сохранить» пересобирает копию редактора,
     * «Сохранить как новый» создаёт новую копию. Оригинал не перезаписывается.
     */
    function FrameEditor({ sessionId, folder, photo, variant, t, invoke, onClose, onSaved }) {
      const [state, setState] = React.useState(undefined)
      const [error, setError] = React.useState(undefined)
      const [busy, setBusy] = React.useState(false)
      const [layers, setLayers] = React.useState([])
      const [selected, setSelected] = React.useState(undefined)
      const [tool, setTool] = React.useState('select')
      const [toolColor, setToolColor] = React.useState('#ff3b30')
      const [toolWidth, setToolWidth] = React.useState(0.006)
      const [svgCode, setSvgCode] = React.useState('')
      const [source, setSource] = React.useState(null)
      const [target, setTarget] = React.useState(null)
      const [revision] = React.useState(0)
      const area = React.useRef(null)
      const canvas = React.useRef(null)
      const drag = React.useRef(null)
      const [box, setBox] = React.useState({ w: 0, h: 0 })

      React.useEffect(() => {
        let live = true
        invoke('editorState', { sessionId, folder, photo, variant })
          .then(value => {
            if (!live) return
            setState(value)
            setLayers(Array.isArray(value.layers) ? value.layers : [])
            setSource(value.source ?? null)
            setTarget(value.target ?? null)
          })
          .catch(failure => { if (live) setError(failure.message) })
        return () => { live = false }
      }, [invoke, sessionId, folder, photo, variant])

      const sourceVersion = source === null ? 'original' : 'result'
      const bg = usePhotoUrl(sessionId, folder, photo, sourceVersion, revision, source || undefined)
      const [size, setSize] = React.useState({ w: 1, h: 1 })
      // Размер области рисования: подгоняем сцену под доступное место, чтобы
      // кадр целиком влезал в окно и слой правок совпадал с ним по размеру.
      React.useEffect(() => {
        const el = canvas.current
        if (el === null) return
        const measure = () => setBox({ w: el.clientWidth, h: el.clientHeight })
        measure()
        if (typeof ResizeObserver === 'undefined') return
        const observer = new ResizeObserver(measure)
        observer.observe(el)
        return () => observer.disconnect()
      }, [state !== undefined])
      const ratio = Math.max(1, size.w) / Math.max(1, size.h)
      const availW = Math.max(1, box.w - 12)
      const availH = Math.max(1, box.h - 12)
      let stageW = availW
      let stageH = stageW / ratio
      if (stageH > availH) { stageH = availH; stageW = stageH * ratio }
      // Высота кадра в единицах ширины: Y слоёв тоже в долях ширины.
      const maxY = Math.max(1, size.h) / Math.max(1, size.w)
      const selectedLayer = layers.find(layer => layer.id === selected)

      const update = (id, patch) => setLayers(previous => previous.map(layer => layer.id === id ? { ...layer, ...patch } : layer))
      const remove = (id) => { setLayers(previous => previous.filter(layer => layer.id !== id)); if (selected === id) setSelected(undefined) }

      const addPlate = () => {
        const layer = {
          id: 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
          type: 'plate', text: 'Текст',
          x: 0.08, y: 0.08, w: 0.42, h: 0.16,
          fontSize: 0.05, color: '#ffffff', background: '#000000',
          backgroundOpacity: 0.82, border: '#ffd700', borderWidth: 0.008, radius: 0.02,
        }
        setLayers(previous => [...previous, layer]); setSelected(layer.id); setTool('select')
      }

      const addSvg = () => {
        const markup = svgCode.trim()
        if (markup === '') return
        const layer = {
          id: 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
          type: 'svg', svg: markup, x: 0.08, y: 0.08, w: 0.32, h: 0.24,
        }
        setLayers(previous => [...previous, layer]); setSelected(layer.id); setSvgCode(''); setTool('select')
      }

      const loadSvgFile = (event) => {
        const file = event.target.files?.[0]
        if (!file) return
        const reader = new FileReader()
        reader.onload = () => setSvgCode(String(reader.result ?? ''))
        reader.readAsText(file)
        event.target.value = ''
      }

      const point = (event) => {
        const rect = area.current.getBoundingClientRect()
        // Обе координаты — доли ШИРИНЫ кадра: так слои хранятся и на сервере,
        // иначе на вытянутом кадре пометка уезжала бы по вертикали.
        return [
          Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width)),
          Math.min(maxY, Math.max(0, (event.clientY - rect.top) / rect.width)),
        ]
      }

      const onDown = (event) => {
        if (tool === 'select' || event.button !== 0) return
        event.preventDefault(); event.stopPropagation()
        const [x, y] = point(event)
        const draw = {
          id: 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
          type: 'draw', tool, color: toolColor, width: toolWidth,
          points: tool === 'pen' ? [[x, y]] : [[x, y], [x, y]],
        }
        setLayers(previous => [...previous, draw])
        setSelected(draw.id)
        drag.current = { mode: 'draw', id: draw.id, start: [x, y] }
        area.current?.setPointerCapture?.(event.pointerId)
      }

      const onMove = (event) => {
        const active = drag.current
        if (!active) return
        const [x, y] = point(event)
        if (active.mode === 'draw') {
          const { id, start } = active
          setLayers(previous => previous.map(layer => {
            if (layer.id !== id) return layer
            if (layer.tool === 'pen') return { ...layer, points: [...layer.points, [x, y]] }
            return { ...layer, points: [start, [x, y]] }
          }))
          return
        }
        if (active.mode === 'move') {
          update(active.id, {
            x: Math.min(1, Math.max(0, active.lx + x - active.start[0])),
            y: Math.min(maxY, Math.max(0, active.ly + y - active.start[1])),
          })
          return
        }
        if (active.mode === 'resize') {
          update(active.id, {
            w: Math.min(1, Math.max(0.02, active.w + x - active.start[0])),
            h: Math.min(maxY, Math.max(0.02, active.h + y - active.start[1])),
          })
        }
      }

      const onUp = () => {
        drag.current = null
        // Инструмент остаётся выбранным: после одного мазка можно сразу
        // рисовать следующий, не возвращаясь к кисти каждый раз.
      }

      const onLayerDown = (event, layer) => {
        if (tool !== 'select') return
        event.stopPropagation(); event.preventDefault()
        setSelected(layer.id)
        const [x, y] = point(event)
        drag.current = { mode: 'move', id: layer.id, start: [x, y], lx: layer.x ?? 0, ly: layer.y ?? 0 }
        area.current?.setPointerCapture?.(event.pointerId)
      }

      const onHandleDown = (event, layer) => {
        if (tool !== 'select') return
        event.stopPropagation(); event.preventDefault()
        const [x, y] = point(event)
        drag.current = {
          mode: 'resize', id: layer.id, start: [x, y],
          w: layer.w ?? 0.2, h: layer.h ?? 0.1,
        }
        area.current?.setPointerCapture?.(event.pointerId)
      }

      const save = async (mode) => {
        if (busy) return
        setBusy(true); setError(undefined)
        try {
          const result = await invoke('saveEditor', {
            sessionId, folder, photo, variant: source,
            target: mode === 'as' ? undefined : (target ?? undefined),
            layers,
          })
          setTarget(result.outputName)
          setState(previous => previous ? { ...previous, target: result.outputName } : previous)
          if (typeof onSaved === 'function') onSaved(result)
        } catch (failure) {
          setError(failure.message)
        } finally {
          setBusy(false)
        }
      }

      React.useEffect(() => {
        if (state === undefined || busy) return
        const timer = setTimeout(() => {
          invoke('saveEditorDraft', { sessionId, folder, photo, source, target, layers }).catch(() => {})
        }, 500)
        return () => clearTimeout(timer)
      }, [invoke, sessionId, folder, photo, source, target, layers, state, busy])

      const overlay = React.useMemo(() => overlaySvg(layers, 1000, Math.max(1, Math.round(1000 * (size.h / Math.max(1, size.w)))), layers), [layers, size])

      if (error !== undefined && state === undefined) {
        return h('div', { style: { padding: 24, fontSize: 13, color: T.quiet } }, t('panel.error') + ': ' + error)
      }
      if (state === undefined) {
        return h('div', { style: { padding: 24, fontSize: 13, color: T.quiet } }, t('editor.loading'))
      }

      const boxes = layers.filter(layer => layer.type === 'plate' || layer.type === 'svg').map(layer => h('div', {
        key: layer.id,
        className: 'edbox' + (selected === layer.id ? ' sel' : ''),
        style: {
          left: (layer.x * 100) + '%',
          top: (layer.y * size.w / Math.max(1, size.h) * 100) + '%',
          width: (layer.w * 100) + '%',
          height: (layer.h * size.w / Math.max(1, size.h) * 100) + '%',
        },
        onPointerDown: e => onLayerDown(e, layer),
        onClick: e => { e.stopPropagation(); setSelected(layer.id) },
        }, selected === layer.id && h('span', { className: 'edhandle', onPointerDown: e => onHandleDown(e, layer) }, h(Icon, { name: 'moveDiagonal', size: 14 }))))

      const stage = h('div', {
        ref: area, className: 'edstage',
        style: box.w > 0 && box.h > 0 ? { width: stageW, height: stageH } : { maxWidth: '100%', maxHeight: '100%' },
        onPointerDown: onDown, onPointerMove: onMove, onPointerUp: onUp, onPointerCancel: onUp,
      },
      bg.url
        ? h('img', { src: bg.url, alt: photo, onLoad: e => setSize({ w: e.target.naturalWidth, h: e.target.naturalHeight }), draggable: false })
        : h('span', null, bg.failed ? t('panel.photoFailed') : t('panel.loading')),
      h('img', { className: 'edoverlay', src: 'data:image/svg+xml;utf8,' + encodeURIComponent(overlay), alt: '' }),
      boxes)

      const chip = (value) => h('span', { className: 'edchip', style: { background: value } })
      const colorField = (label, value, onChange) => h('label', { className: 'edcol' },
        h('span', null, label),
        h('span', { className: 'edcolor' }, h('input', { type: 'color', value, onChange: e => onChange(e.target.value) }), h('code', null, String(value).toUpperCase())))

      const tools = h('div', { className: 'edtools' },
        h('div', { className: 'edtoolrow' },
          h('button', { type: 'button', className: 'edpick', 'aria-pressed': tool === 'select', title: t('editor.select'), onClick: () => setTool('select') }, h(Icon, { name: 'cursor', size: 15 }), t('editor.select')),
          h('button', { type: 'button', 'aria-pressed': tool === 'pen', title: t('editor.pen'), onClick: () => setTool(tool === 'pen' ? 'select' : 'pen') }, h(Icon, { name: 'brush', size: 15 })),
          h('button', { type: 'button', 'aria-pressed': tool === 'rect', title: t('editor.rect'), onClick: () => setTool(tool === 'rect' ? 'select' : 'rect') }, h(Icon, { name: 'emptyBox', size: 15 })),
          h('button', { type: 'button', 'aria-pressed': tool === 'arrow', title: t('editor.arrow'), onClick: () => setTool(tool === 'arrow' ? 'select' : 'arrow') }, h(Icon, { name: 'moveRight', size: 15 }))),
        h('div', { className: 'edrow' },
          colorField('Цвет пометки', toolColor, setToolColor),
          h('label', { className: 'edcol' }, h('span', null, t('editor.toolWidth')),
            h('input', { type: 'range', min: 0.002, max: 0.03, step: 0.001, value: toolWidth, onChange: e => setToolWidth(Number(e.target.value)) }))))

      const platePanel = selectedLayer && selectedLayer.type === 'plate'
        ? h('div', { className: 'edpanel' },
            h('label', { className: 'edwide' }, h('span', null, t('editor.text')), h('textarea', { rows: 3, value: selectedLayer.text, onChange: e => update(selectedLayer.id, { text: e.target.value }) })),
            h('div', { className: 'edalign' },
              h('span', { className: 'edalignlabel' }, t('editor.align')),
              h('div', { className: 'edalignrow' },
                [['left', 'alignLeft', t('editor.alignLeft')], ['center', 'alignCenter', t('editor.alignCenter')], ['right', 'alignRight', t('editor.alignRight')]].map(([value, icon, label]) =>
                  h('button', { key: value, type: 'button', className: 'edalignbtn', 'aria-pressed': (selectedLayer.align ?? 'left') === value, title: label, 'aria-label': label,
                    onClick: () => update(selectedLayer.id, { align: value }) }, h(Icon, { name: icon, size: 15 }))))),
            h('div', { className: 'edgrid' },
              colorField(t('editor.color'), selectedLayer.color, v => update(selectedLayer.id, { color: v })),
              colorField(t('editor.background'), selectedLayer.background, v => update(selectedLayer.id, { background: v })),
              colorField(t('editor.border'), selectedLayer.border, v => update(selectedLayer.id, { border: v }))),
            h('label', { className: 'edwide' }, h('span', null, t('editor.borderWidth')),
              h('span', { className: 'edslider' }, h('input', { type: 'range', min: 0, max: 0.04, step: 0.002, value: selectedLayer.borderWidth, onChange: e => update(selectedLayer.id, { borderWidth: Number(e.target.value) }) }), h('output', null, Math.round((selectedLayer.borderWidth ?? 0) * 1000)))),
            h('label', { className: 'edwide' }, h('span', null, t('editor.fontSize')),
              h('span', { className: 'edslider' }, h('input', { type: 'range', min: 0.02, max: 0.12, step: 0.005, value: selectedLayer.fontSize, onChange: e => update(selectedLayer.id, { fontSize: Number(e.target.value) }) }), h('output', null, Math.round((selectedLayer.fontSize ?? 0) * 1000)))),
            h('div', { className: 'edgrid' },
              h('label', null, h('span', null, t('editor.width')), h('input', { type: 'range', min: 0.05, max: 0.9, step: 0.02, value: selectedLayer.w, onChange: e => update(selectedLayer.id, { w: Number(e.target.value) }) })),
              h('label', null, h('span', null, t('editor.height')), h('input', { type: 'range', min: 0.04, max: 0.6, step: 0.02, value: selectedLayer.h, onChange: e => update(selectedLayer.id, { h: Number(e.target.value) }) }))),
            h('button', { type: 'button', className: 'eddanger', onClick: () => remove(selectedLayer.id) }, h(Icon, { name: 'trash', size: 14 }), t('editor.delete')))
        : null

      const svgPanel = h('div', { className: 'edpanel' },
        h('label', { className: 'edwide' }, h('span', null, t('editor.svgCode')), h('textarea', { rows: 3, value: svgCode, placeholder: t('editor.svgHint'), onChange: e => setSvgCode(e.target.value) })),
        h('div', { className: 'edrow' },
          h('button', { type: 'button', className: 'edadd2', disabled: busy || svgCode.trim() === '', onClick: addSvg }, t('editor.addSvg')),
          h('label', { className: 'edfile' }, 'Файл', h('input', { type: 'file', accept: '.svg,image/svg+xml', onChange: loadSvgFile }))))

      const layerList = h('div', { className: 'edlayers' },
        layers.length === 0
          ? h('div', { className: 'edempty' }, t('editor.empty'))
          : layers.map(layer => h('div', {
              key: layer.id,
              className: 'edlayer' + (selected === layer.id ? ' sel' : ''),
              role: 'button', tabIndex: 0,
              onClick: () => setSelected(layer.id),
              onKeyDown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelected(layer.id) } },
            },
            h('span', { className: 'edlicon' }, h(Icon, { name: layer.type === 'plate' ? 'text' : layer.type === 'svg' ? 'image' : layer.tool === 'arrow' ? 'moveRight' : layer.tool === 'rect' ? 'emptyBox' : 'brush', size: 14 })),
            h('span', { className: 'edlname' }, layer.type === 'plate' ? String(layer.text || 'Плашка').slice(0, 26) : layer.type === 'svg' ? 'SVG' : 'Пометка: ' + layer.tool),
            h('button', {
              type: 'button', className: 'edlremove', title: t('editor.delete'), 'aria-label': t('editor.delete') + ': ' + (layer.type === 'plate' ? 'плашка' : layer.tool),
              onClick: e => { e.stopPropagation(); remove(layer.id) },
            }, h(Icon, { name: 'trash', size: 13 })))))

      const head = h('div', { className: 'edhead' },
        h('button', { type: 'button', onClick: onClose, className: 'edclose', 'aria-label': t('editor.close') }, h(Icon, { name: 'close', size: 16 })),
        h('div', { className: 'edtitle' },
          h('strong', null, t('editor.title')),
          h('span', null, photo || '')),
        h('span', { className: 'edmeta' }, target ? target : 'новый кадр'),
        h('button', { type: 'button', disabled: busy, className: 'edadd', onClick: addPlate }, h(Icon, { name: 'plus', size: 14 }), t('editor.plate')))

      const foot = h('div', { className: 'edfoot' },
        h('span', { className: 'ednote' }, target ? 'Копия: ' + target : 'Сохранение создаст копию; оригинал не трогается'),
        h('button', { type: 'button', disabled: busy, onClick: onClose }, t('editor.cancel')),
        h('button', { type: 'button', className: 'edghost', disabled: busy || layers.length === 0, onClick: () => save('save') }, busy ? t('panel.sending') : t('editor.save')),
        h('button', { type: 'button', disabled: busy || layers.length === 0, onClick: () => save('as'), className: 'edprimary' }, t('editor.saveAs')))

      return h('div', { className: 'veil17', style: { position: 'fixed' }, onKeyDown: e => { if (e.key === 'Escape' && !busy) onClose() } },
        h('div', {
          role: 'dialog', 'aria-modal': true, 'aria-label': t('editor.title'),
          className: 'fs13 edwin',
          style: { width: 'min(1180px,96vw)', height: 'min(780px,92vh)', display: 'flex', flexDirection: 'column', background: '#17191b', borderRadius: 16, overflow: 'hidden', position: 'relative' },
        },
        h('style', null, styles13 + look17 + lookEditor),
        head,
        h('div', { className: 'edbody' },
          h('div', { className: 'edcanvas', ref: canvas }, stage),
          h('aside', { className: 'edside' },
            h('div', { className: 'edsection' }, h('div', { className: 'edlabel' }, 'Инструменты'), tools),
            platePanel && h('div', { className: 'edsection' }, h('div', { className: 'edlabel' }, t('editor.properties')), platePanel),
            h('div', { className: 'edsection' }, h('div', { className: 'edlabel' }, t('editor.layers')), layerList),
            h('div', { className: 'edsection' }, h('div', { className: 'edlabel' }, t('editor.svg')), svgPanel))),
        foot))
    }


    const lookEditor = `
    .fs13 .edwin{color:#f2f4f5;background:#141618!important;box-shadow:0 32px 90px #000b}
    .fs13 .edwin button{min-height:30px;border-radius:8px}
    .fs13 .edwin button:hover:not(:disabled){background:#ffffff14}
    .fs13 .edwin button[aria-pressed=true]{color:#0f2a21!important;background:var(--mint)!important}
    .fs13 .edwin button:focus-visible,.fs13 .edwin input:focus-visible,.fs13 .edwin textarea:focus-visible{outline:2px solid var(--mint);outline-offset:1px}
    .fs13 .edhead{display:flex;align-items:center;gap:12px;padding:12px 16px;flex-wrap:nowrap;background:#1b1f21;min-height:58px}
    .fs13 .edhead .edclose{width:32px;height:32px;padding:0;background:#ffffff0d;color:#f2f4f5}
    .fs13 .edtitle{display:flex;flex-direction:column;min-width:0;flex:1;gap:1px}
    .fs13 .edtitle strong{font-size:14px;font-weight:600;letter-spacing:-.2px;line-height:1.25}
    .fs13 .edtitle span{font-size:11px;color:#8f969b;font-family:'Cascadia Mono','Consolas',monospace;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:100%}
    .fs13 .edmeta{flex:none;max-width:30%;text-align:right;color:#8f969b;font-size:11px;font-family:'Cascadia Mono','Consolas',monospace;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .fs13 .edadd{flex:none;font-size:12px;font-weight:600;padding:7px 12px;background:#2a2f32;color:#f2f4f5}
    .fs13 .edbody{flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,1fr) 320px;grid-template-rows:minmax(0,1fr);gap:0;padding:0;overflow:hidden}
    .fs13 .edcanvas{min-width:0;min-height:0;position:relative;display:flex;align-items:center;justify-content:center;background:radial-gradient(120% 120% at 50% 0%,#1d2023 0%,#101214 70%);overflow:hidden;padding:18px}
    .fs13 .edstage{position:relative;max-width:100%;max-height:100%;line-height:0;touch-action:none;user-select:none;box-shadow:0 10px 40px #0009;border-radius:2px}
    .fs13 .edstage>img:first-child{width:100%;height:100%;display:block;pointer-events:none}
    .fs13 .edoverlay{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
    .fs13 .edbox{position:absolute;cursor:move;touch-action:none}
    .fs13 .edbox.sel{background:#a4e7cd14}
    .fs13 .edhandle{position:absolute;right:-10px;bottom:-10px;width:22px;height:22px;display:grid;place-items:center;background:var(--mint);color:#10271e;border-radius:50%;font-size:12px;line-height:1;cursor:nwse-resize;box-shadow:0 2px 8px #0008}
    .fs13 .edside{display:flex;flex-direction:column;overflow:auto;min-height:0;background:#181b1d}
    .fs13 .edsection{padding:14px 14px 4px;display:flex;flex-direction:column;gap:9px}
    .fs13 .edsection+.edsection{margin-top:10px;padding-top:14px;box-shadow:0 -10px 0 -9px #1b1f21}
    .fs13 .edlabel{font-size:10px;font-weight:600;letter-spacing:1.1px;text-transform:uppercase;color:#8f969b}
    .fs13 .edtools,.fs13 .edpanel{display:flex;flex-direction:column;gap:9px}
    .fs13 .edtoolrow{display:flex;gap:4px;padding:3px;background:#101214;border-radius:10px}
    .fs13 .edtoolrow button{flex:1;min-height:34px;padding:5px 6px;color:#c9cdd0;border-radius:7px}
    .fs13 .edtoolrow button:hover:not(:disabled){background:#ffffff12}
    .fs13 .edtoolrow .edpick{flex:1.6;gap:6px;font-size:12px}
    .fs13 .edrow{display:flex;gap:10px;align-items:flex-end;flex-wrap:wrap}
    .fs13 .edgrid{display:grid;grid-template-columns:1fr 1fr;gap:9px}
    .fs13 .edgrid label,.fs13 .edwide{display:flex;flex-direction:column;gap:4px;min-width:0;font-size:11px;color:#8f969b}
    .fs13 .edcol{display:flex;flex-direction:column;gap:4px;min-width:0}
    .fs13 .edcolor{display:flex;align-items:center;gap:7px;background:#101214;border-radius:8px;padding:4px 7px}
    .fs13 .edcolor input[type=color]{width:22px;height:22px;padding:0;border:0;border-radius:5px;background:none;cursor:pointer}
    .fs13 .edcolor code{font-size:10.5px;color:#a9b0b4;font-family:'Cascadia Mono','Consolas',monospace}
    .fs13 .edpanel textarea{width:100%;background:#101214;border:0;border-radius:8px;padding:8px 9px;min-height:64px;color:#f2f4f5;font:12px/1.45 inherit;resize:vertical}
    .fs13 .edslider{display:flex;align-items:center;gap:9px}
    .fs13 .edslider input[type=range]{flex:1;accent-color:var(--mint)}
    .fs13 .edslider output{flex:none;min-width:30px;text-align:right;font-size:10.5px;color:#a9b0b4;font-family:'Cascadia Mono','Consolas',monospace}
    .fs13 .edpanel input[type=range],.fs13 .edtools input[type=range],.fs13 .frame input[type=range]{-webkit-appearance:none;appearance:none;width:100%;height:22px;background:transparent;cursor:pointer;accent-color:var(--mint)}
    .fs13 .edwin input[type=range]::-webkit-slider-runnable-track{height:4px;border-radius:2px;background:#2c3236}
    .fs13 .edwin input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;appearance:none;width:14px;height:14px;margin-top:-5px;border-radius:50%;background:var(--mint);box-shadow:0 1px 4px #0008;transition:transform .12s ease}
    .fs13 .edwin input[type=range]:hover::-webkit-slider-thumb{transform:scale(1.15)}
    .fs13 .edwin input[type=range]::-moz-range-track{height:4px;border-radius:2px;background:#2c3236}
    .fs13 .edwin input[type=range]::-moz-range-thumb{width:14px;height:14px;border:0;border-radius:50%;background:var(--mint);box-shadow:0 1px 4px #0008}
    .fs13 .edwin input[type=color]{-webkit-appearance:none;appearance:none;width:26px;height:26px;padding:0;border:0;border-radius:7px;background:transparent;cursor:pointer}
    .fs13 .edwin input[type=color]::-webkit-color-swatch-wrapper{padding:0}
    .fs13 .edwin input[type=color]::-webkit-color-swatch{border:0;border-radius:6px}
    .fs13 .edwin input[type=color]::-moz-color-swatch{border:0;border-radius:6px}
    .fs13 .frame input[type=range]{position:absolute;left:0;right:0;bottom:8px;margin:0 auto;width:60%;height:18px}
    .fs13 .frame input[type=range]::-webkit-slider-runnable-track{height:4px;border-radius:2px;background:#ffffff55}
    .fs13 .frame input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;appearance:none;width:14px;height:14px;margin-top:-5px;border-radius:50%;background:#fff;box-shadow:0 1px 4px #0008}
    .fs13 .edadd2{font-size:12px;padding:6px 11px;background:#2a2f32}
    .fs13 .edfile{font-size:11px;color:#8f969b;display:flex;flex-direction:column;gap:4px;min-width:0;flex:1}
    .fs13 .edfile input[type=file]{font-size:11px;color:#a9b0b4}
    .fs13 .edlayers{display:flex;flex-direction:column;gap:3px}
    .fs13 .edempty{padding:14px;text-align:center;border-radius:10px;background:#ffffff08;color:#8f969b;font-size:12px}
    .fs13 .edlayer{display:flex;align-items:center;gap:8px;min-height:34px;padding:5px 6px 5px 9px;border-radius:8px;cursor:pointer;color:#dfe3e5}
    .fs13 .edlayer:hover{background:#ffffff0c}
    .fs13 .edlayer.sel{background:#1e3a32;color:var(--mint)}
    .fs13 .edlicon{display:grid;place-items:center;width:22px;height:22px;flex:none;border-radius:6px;background:#ffffff0d;color:#b9bfc3}
    .fs13 .edlayer.sel .edlicon{background:#a4e7cd22;color:var(--mint)}
    .fs13 .edlname{flex:1;min-width:0;font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .fs13 .edlremove{flex:none;width:26px;height:26px;min-height:26px;padding:0;background:transparent;color:#8f969b;border-radius:6px}
    .fs13 .edlremove:hover:not(:disabled){background:#4a2626!important;color:#ffb4ac}
    .fs13 .eddanger{display:flex;align-items:center;justify-content:center;gap:7px;background:#3a2324;color:#ffb4ac;font-size:12px;padding:7px 12px;margin-bottom:8px}
    .fs13 .eddanger:hover:not(:disabled){background:#4a2626!important;color:#ffd0c9}
    .fs13 .ederr{color:#ffb4ac;font-size:12px;margin:6px 14px 12px}
    .fs13 .edfoot{display:flex;align-items:center;justify-content:flex-end;gap:9px;padding:12px 16px;flex-wrap:wrap;background:#1b1f21}
    .fs13 .ednote{flex:1;min-width:130px;color:#8f969b;font-size:11px;font-family:'Cascadia Mono','Consolas',monospace;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .fs13 .edfoot button{font-size:12px;font-weight:600;padding:7px 14px;background:#2a2f32;border:0}
    .fs13 .edfoot .edghost{background:#ffffff0a}
    .fs13 .edfoot .edprimary{background:var(--mint);color:#132d26;border-color:transparent}
    .fs13 .edfoot .edprimary:hover:not(:disabled){background:#b8f2db!important;filter:none}
    .fs13 .edalign{display:flex;flex-direction:column;gap:4px}
    .fs13 .edalignlabel{font-size:11px;color:#8f969b}
    .fs13 .edalignrow{display:flex;gap:4px;background:#101214;border-radius:9px;padding:3px}
    .fs13 .edalignbtn{flex:1;min-height:30px;padding:4px 6px;color:#c9cdd0;border-radius:6px}
    .fs13 .edalignbtn[aria-pressed=true]{color:#0f2a21!important;background:var(--mint)!important}
    @container fest (max-width:780px){.fs13 .edbody{grid-template-columns:1fr;grid-template-rows:minmax(200px,1fr) minmax(120px,42%)}}
    `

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
    function ObjectBody({ initialPhoto, detail, sessionId, folder, t, invoke, onBack, load, model, setModel, setError: setTopError, onPresence }) {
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
      const [ocrBusy, setOcrBusy] = React.useState(false)
      const [ocrError, setOcrError] = React.useState(undefined)
      const [textOpenFor, setTextOpenFor] = React.useState(undefined)
      const [editorOpen, setEditorOpen] = React.useState(false)
      const [deskOpen, setDeskOpen] = React.useState(true)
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
      const queue=batch?ordered.filter(p=>checked.has(p.name)):[]
      const targets=queue.map(p=>p.name)
      const sources=queue.map(p=>({photo:p.name,base:sourceOf(p)?'result':'original',sourceName:sourceOf(p)||p.name}))
      const base=version
      const input=big
      const tag=name=>formatSource(current,name)
      const sourceLabel=sourceName?tag(sourceName):'Оригинал'
      const locked=!batch||!targets.length||checked.size!==targets.length
      const ids=current?.id
      const field=React.useRef(null)
      const label = batch ? 'Отправить · '+targets.length : 'Отправить'
      const needsTask=!task.trim()
      const buttonText=busy?'В работе…':!targets.length?'Отметьте кадры':locked?'Проверьте отметки':needsTask?'Задать правку':label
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

      /** Распознать текст на отмеченных кадрах или на текущем. */
      const recognize = async (force = false) => {
        if (ocrBusy) return
        const photos = batch ? targets : current ? [current.name] : []
        if (photos.length === 0) return
        setOcrBusy(true); setOcrError(undefined)
        try {
          const result = await invoke('recognizeText', { sessionId, folder, photos, force })
          await load()
          if (current) setTextOpenFor(current.name)
          if (result.failed?.length) setOcrError(result.failed.map(item => item.name + ' — ' + item.message).join('; '))
        } catch (failure) {
          setOcrError(failure.message)
        } finally {
          setOcrBusy(false)
        }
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
      // Пульс панели: открытый объект, текущий кадр и отметки.
      const checkedIds = ordered.filter(p => checked.has(p.name)).map(p => p.id || p.name)
      React.useEffect(() => {
        if (typeof onPresence !== 'function') return
        onPresence({
          screen: 'object', kind: 'object',
          folder,
          photo: current ? (current.id || current.name) : null,
          photos: ordered.map(p => p.id || p.name),
          checked: checkedIds,
        })
      }, [onPresence, folder, current, ordered, checked])
      const frame=h('div',{className:'frame'},
        !current?t('panel.noPhotos'):big.failed?'Не удалось открыть фото':!big.url?t('panel.loading'):
          h(React.Fragment,null,h('img',{src:big.url,alt:'Фото '+current.id}),
            current&&h('button',{className:'edit26',type:'button','aria-label':t('editor.open'),title:t('editor.open'),onClick:()=>setEditorOpen(true)},
              h(Icon,{name:'pencil',size:18})),
            sourceName&&h('button',{className:'compare26',type:'button',role:'switch','aria-checked':comparing,
              'aria-label':'Сравнить с оригиналом',title:'Сравнить с оригиналом',onClick:()=>setCompare(value=>!value)},
              h(Icon,{name:'splitSquare',size:22})),

            comparing&&(before.failed?'':before.url&&h(React.Fragment,null,
              h('img',{src:before.url,alt:'Оригинал',style:{clipPath:'inset(0 '+(100-pos)+'% 0 0)'}}),
              h('span',{className:'badge',style:{left:12}},'До'),h('span',{className:'badge',style:{right:12}},'После'),
              h('div',{className:'split',style:{left:pos+'%'}},h('span',null,h(Icon,{name:'moveHorizontal',size:16}))),
              h('input',{type:'range',min:0,max:100,value:pos,'aria-label':'Граница сравнения',onChange:e=>setPos(Number(e.target.value))}))),
            comparing&&!before.url&&h('span',{className:'badge'},before.failed?'Оригинал недоступен':t('panel.loading'))))
      return h('div',{className:'fs13',style:{position:'relative'}},
        h('style',null,styles13+look17+sources18+lookText),
        bin&&h('div',{className:'veil17',onKeyDown:e=>{if(e.key==='Escape'&&!busy)setBin(null)}},
          h('div',{className:'box17',role:'dialog','aria-modal':true,'aria-label':'Корзина'},
            h('div',{className:'line spread'},h('strong',null,bin==='list'?'Корзина':'Удалить кадр '+bin.id+'?'),
              h('button',{autoFocus:true,disabled:busy,onClick:()=>setBin(null)},bin==='list'?'Закрыть':'Отмена')),
            bin==='list'?trash.map(p=>h('p',{key:JSON.stringify([p.name,p.variant]),className:'binrow'},h(BinPreview,{sessionId,folder,p,revision,enabled:detail.trashPreview}),h('span',{title:p.variant},'Кадр '+p.id+(p.variant?' · '+formatSource(null,p.variant)+' · '+p.variant.split('.').pop().toUpperCase():'')),h('button',{disabled:busy,onClick:()=>p.variant?moveVariant(p,p.variant,true):movePhoto(p,true)},'Восстановить'))):
            h(React.Fragment,null,h('p',null,'Оригинал и все версии переместятся в корзину объекта. Файлы останутся на диске.'),
              h('button',{className:'danger17',disabled:busy,onClick:()=>movePhoto(bin,false)},'В корзину')))),
        h('div',{className:'layout'+(deskOpen?'':' desk-collapsed'),inert:bin?'':undefined},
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
          h('section',{className:'desk'+(deskOpen?'':' collapsed')},
            !deskOpen
              ? h('div',{className:'deskstrip'},
                  h('button',{type:'button',className:'expanddesk',title:t('chat.expand'),'aria-label':t('chat.expand'),onClick:()=>setDeskOpen(true)},h(Icon,{name:'collapse',size:16})),
                  h('button',{type:'button',className:'submit',title:buttonText,disabled:busy||locked,onClick:needsTask?()=>{setDeskOpen(true);field.current?.focus()}:send},busy?'…':(targets.length?t('panel.send')+' · '+targets.length:t('panel.send'))))
              : h(React.Fragment,null,
            h('div',{className:'line spread',role:'status'},
              h('button',{type:'button',className:'collapsedesk',title:t('chat.collapse'),'aria-label':t('chat.collapse'),onClick:()=>setDeskOpen(false)},h(Icon,{name:'expand',size:16})),
              batch?h('div',{className:'target'},'В обработку · '+targets.length):
                current?h('div',{className:'grow'},
                  h('div',{className:'target'},ids+' · '+sourceLabel),
                  input.failed&&h('small',null,'Не удалось загрузить источник')):h('div',null,'Добавьте фото'),
              batch?control('Снять отметки',()=>setChecked(new Set())):
                h('div',{className:'line'},
                  h(IconButton,{name:'text',label:t('text.recognize'),disabled:ocrBusy||!current,onClick:()=>recognize(false)}),
                  h(IconButton,{name:'edit',label:t('panel.actionsTitle'),onClick:()=>setEditingActions(true)}),
                  current&&h(IconButton,{name:'trash',disabled:busy,label:'Удалить кадр '+current.id,onClick:()=>setBin(current)}))),
            batch&&h('div',{className:'queue19','aria-live':'polite'},queue.map(p=>h('span',{key:p.name},p.id+' · '+formatSource(p,sourceOf(p))))),
            batch&&h('div',{className:'line'},
              h('button',{type:'button',disabled:ocrBusy||busy,title:t('text.recognizeSelected'),onClick:()=>recognize(false)},ocrBusy?t('text.recognizing'):t('text.recognizeSelected')+' · '+targets.length),
              current?.text&&h('button',{type:'button',disabled:ocrBusy||busy,title:t('text.force'),onClick:()=>recognize(true)},t('text.force'))),
            !batch&&current&&h('div',{className:'savedtext','aria-label':t('text.title')},
              ocrError!==undefined
                ? h('div',{role:'alert',className:'tempty'},ocrError)
                : current.text
                  ? (() => {
                      const open = textOpenFor === current.name
                      return h(React.Fragment,null,
                        h('div',{className:'shead'},
                          h('button',{type:'button',className:'stoggle','aria-expanded':open,title:open?t('text.collapse'):t('text.expand'),
                            onClick:()=>setTextOpenFor(old=>old===current.name?undefined:current.name)},
                            h(Icon,{name:open?'chevronUp':'chevronDown',size:13}),
                            h('span',{className:'grow'},
                              t('text.title')+' · '+(current.textModel?String(current.textModel).split('/').pop():''))),
                          h(IconButton,{name:'refresh',size:13,disabled:ocrBusy||busy,label:t('text.force'),onClick:()=>recognize(true)})),
                        open && h('div',{className:'tsaved'},current.text))
                    })()
                  : ocrBusy
                    ? h('div',{className:'tempty'},t('text.loading'))
                    : null),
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
        editingActions&&h(ActionsEditor,{actions,t,onSave:saveActions,onClose:()=>setEditingActions(false)}),
        editorOpen&&current&&h(FrameEditor,{sessionId,folder,photo:current.name,variant:sourceName||null,t,invoke,
          onClose:()=>setEditorOpen(false),
          onSaved:async()=>{await load();setRevision(x=>x+1)}})))
    }

    /** Экран объекта с загрузкой. */
    function BinPreview({sessionId,folder,p,revision,enabled}){
      const {url}=usePhotoUrl(sessionId,folder,enabled?p.name:'','trash',revision,p.variant)
      return url?h('img',{src:url,alt:''}):null
    }
    function ObjectScreen({ initialPhoto, sessionId, folder, t, invoke, onBack, onPresence }) {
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
        model, setModel: pickModel, setError, onPresence,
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

    /**
     * Обёртка вкладки: следит, видна ли панель на экране.
     *
     * Если человек свернул правую панель или закрыл вкладку, компонент может
     * остаться смонтированным. Наблюдатель по пересечению с экраном снимает
     * снимок присутствия, чтобы агент не принимал старые отметки за текущие.
     */
    function FestralPanel(props) {
      const rootRef = React.useRef(null)
      const { sessionId, call: invoke } = props
      React.useEffect(() => {
        const el = rootRef.current
        if (typeof IntersectionObserver === 'undefined' || el === null) return
        const hide = () => { invoke('reportPresence', { sessionId, hidden: true }).catch(() => {}) }
        const observer = new IntersectionObserver(([entry]) => {
          if (!entry.isIntersecting) { hide(); return }
          window.dispatchEvent(new Event('festral:panel-visible'))
        })
        observer.observe(el)
        return () => observer.disconnect()
      }, [invoke, sessionId])
      return h('div', { ref: rootRef, style: { height: '100%', minHeight: 0 } },
        h(FestralPanelBody, props))
    }

    /** Тело вкладки: список объектов или один объект. */
    function FestralPanelBody({ sessionId, t, call: invoke }) {
      const [state, setState] = React.useState({ phase: 'loading' })
      const [opened, setOpened] = React.useState(undefined)
      const [hub, setHub] = React.useState(false)
      const [mapOpen, setMapOpen] = React.useState(false)
      const [searchOpen, setSearchOpen] = React.useState(false)
      const [node, setNode] = React.useState(false)
      const [creating, setCreating] = React.useState(false)
      const [name, setName] = React.useState('')
      const [address, setAddress] = React.useState('')
      const [error, setError] = React.useState(undefined)
      const alive = React.useRef(true)
      const presence = React.useRef(undefined)

      // Пульс панели: снимок уходит на Host при каждой смене экрана/кадра/
      // отметок, раз в 15 с подтверждает свежесть, а при скрытой вкладке и
      // при закрытии удаляется — агент читает `panel_state` и видит только
      // то, что человек реально смотрит сейчас.
      const sendPresence = React.useCallback((state) => {
        presence.current = state
        // Скрыт документ или нет видимости самого окна (окно приложения
        // свёрнуто/за другим окном) — снимок снимаем, а не только не пишем.
        if (typeof document !== 'undefined' && document.hidden) return
        invoke('reportPresence', { sessionId, ...state }).catch(() => {})
      }, [invoke, sessionId])
      const onPresence = React.useCallback((patch) => {
        sendPresence({ ...patch, node })
      }, [sendPresence, node])

      React.useEffect(() => {
        const hide = () => { invoke('reportPresence', { sessionId, hidden: true }).catch(() => {}) }
        const again = () => {
          if (presence.current !== undefined && !document.hidden) {
            invoke('reportPresence', { sessionId, ...presence.current }).catch(() => {})
          }
        }
        const onVisibility = () => {
          if (document.hidden) { hide(); return }
          again()
        }
        // Фокус/размытие окна: приложение может быть видно, но не в фокусе —
        // это не скрытая вкладка. Учитываем только document.hidden.
        const tick = () => {
          if (document.hidden || presence.current === undefined) return
          invoke('reportPresence', { sessionId, ...presence.current }).catch(() => {})
        }
        document.addEventListener('visibilitychange', onVisibility)
        window.addEventListener('pagehide', hide)
        window.addEventListener('beforeunload', hide)
        window.addEventListener('festral:panel-visible', again)
        const timer = setInterval(tick, 15000)
        return () => {
          clearInterval(timer)
          document.removeEventListener('visibilitychange', onVisibility)
          window.removeEventListener('pagehide', hide)
          window.removeEventListener('beforeunload', hide)
          window.removeEventListener('festral:panel-visible', again)
          hide()
        }
      }, [invoke, sessionId])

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

      // Экран списка: когда не открыт ни объект, ни хаб, ни карта, ни поиск.
      React.useEffect(() => {
        if (state.phase !== 'ready' || !state.value.bound) return
        if (mapOpen || searchOpen || hub || opened !== undefined) return
        onPresence({
          screen: 'list', kind: 'list', folder: null, photo: null,
          photos: state.value.objects.map(item => item.folder),
          checked: [], query: '',
        })
      }, [onPresence, state, mapOpen, searchOpen, hub, opened])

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
      const listBody = h('div', { className:'studio30',style: { display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 } },
        h('div', {
          style: {
            flex: 'none', display: 'flex', alignItems: 'center', gap: 8, padding: '10px 16px',
          },
        },
        h('style',null,lookFace+look17),
        h(HubFace,{revision:0,onNode:()=>setNode(true)}),
        h('span',{style:{fontSize:19,letterSpacing:'-.5px',fontWeight:600,flex:1}},'Фотостудия'),
        !creating&&h('button',{className:'add30',title:t('panel.create'),'aria-label':t('panel.create'),onClick:()=>setCreating(true)},
          h(Icon,{name:'plus',size:15}),h('span',null,t('panel.create'))),


        h(IconButton, { name: 'refresh', label: t('panel.refresh'), onClick: load }),
        h(IconButton, { name: 'map', label: t('map.open'), onClick: () => setMapOpen(true) }),
        h(IconButton, { name: 'search', label: t('text.search'), onClick: () => setSearchOpen(true) }),
        h(IconButton, {
          name: 'close',
          label: t('panel.unbind'),
          onClick: async () => { await invoke('unbind', { sessionId }); await load() },
        })),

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
          : null,

        error === undefined ? null : h('div', { style: { padding: '0 16px 8px', fontSize: 12, color: T.faint } }, error),

        h('div', {
          style: {
            flex: 1, minHeight: 0, overflowY: 'auto', padding: '4px 16px 16px',
            display:'grid',gridTemplateColumns:'minmax(0,1fr)',gap:16,alignContent:'start',scrollbarWidth:'thin',
          },
        },
        value.hub?.exists&&h(ObjectRow,{item:value.hub,sessionId,invoke,t,hub:true,onOpen:photo=>setHub({photo})}),
        value.objects.length === 0
          ? h('div', { style: { padding: '12px 4px', fontSize: 12, lineHeight: 1.5, color: T.quiet } },
              h('div', { style: { fontWeight: 600, marginBottom: 4 } }, t('panel.empty')),
              t('panel.emptyHint'))
          : value.objects.map(item => h(ObjectRow, {
              key: item.folder, item, t,
              sessionId,invoke,onOpen:photo=>setOpened({folder:item.folder,photo}),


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

      if (mapOpen) {
        return withNode(h(MapScreen, {
          sessionId, t, invoke, onPresence,
          onBack: () => { setMapOpen(false); load() },
          onOpenObject: folder => {
            setMapOpen(false); setHub(false); setOpened({ folder }); load()
          },
        }))
      }
      if (searchOpen) {
        return withNode(h(TextSearchScreen, {
          sessionId, t, invoke, onPresence,
          onBack: () => setSearchOpen(false),
          onOpenObject: (folder, photo) => {
            setSearchOpen(false)
            if (folder === undefined) {
              setHub(photo ? { photo } : true)
            } else {
              setHub(false); setOpened({ folder, photo })
            }
            load()
          },
        }))
      }
      if (hub) {
        return withNode(h(HubScreen, {
          sessionId, t, invoke, initialPhoto:hub.photo, onPresence,
          onBack: () => { setHub(false); load() },
          onNode: () => setNode(true),
          onMap: () => setMapOpen(true),
        }))
      }
      if (opened !== undefined) {
        return withNode(h(ObjectScreen, {
          sessionId, folder:opened.folder, t, invoke, initialPhoto:opened.photo, onPresence,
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
      h(Icon, { name: 'creditCard', size: 22 })),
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
      isBound ? h(Icon, { name: 'chevronRight', size: 14, style: { color: T.faint } }) : null)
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
