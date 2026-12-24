/**
 * Host-половина «Фестрала»: служба рабочего стола.
 *
 * Здесь всё, что требует диска и сети: привязка рабочей области, каталог
 * объектов, карточка `объект.md`, вызов модели для очистки кадра, нанесение
 * надписи кодом и учёт генераций. Панель и инструменты агента зовут **эти же**
 * методы — не свои копии. Это и есть правило «один сервис, две оболочки».
 *
 * Диск — источник правды. Состояние восстанавливается из `объект.md` и
 * содержимого папок, поэтому переустановка плагина ничего не теряет.
 */

import { createHash, randomUUID } from 'node:crypto'
import { readFile, writeFile, mkdir, readdir, stat, copyFile, rm, appendFile, rename, open } from 'node:fs/promises'
import { dirname, join, resolve, sep, basename, extname, isAbsolute } from 'node:path'
import { homedir } from 'node:os'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

/** Имя папки привязки внутри рабочей области. */
const BIND_DIR = '.фестрал'
/** Файл привязки: существует — значит рабочая область привязана. */
const BIND_FILE = 'привязка.json'
/** Стандартная папка сортировки: только просмотр и раскладка по объектам. */
const HUB_DIR = 'Хаб'
/** Распознанный текст кадров объекта: карта id → { файл, текст, модель… }. */
const TEXTS_FILE = 'тексты.json'
/** Тексты кадров хаба лежат рядом с привязкой, а не в папке хаба. */
const HUB_TEXTS_FILE = 'тексты-хаба.json'
/** Состояние редактора кадра: слои правок по вариантам и черновики. */
const EDITS_FILE = 'правки.json'
/** Снимок того, что человек видит в панели сейчас (пишет клиент, читает агент). */
const PRESENCE_FILE = 'присутствие.json'
/** Через сколько секунд без пульса снимок панели считается устаревшим. */
const PRESENCE_STALE_MS = 45000
/**
 * Настройки подписки Codex для картинок.
 *
 * На разных машинах Codex лежит по-разному (Windows — WindowsApps, macOS —
 * ~/.codex или приложение). Поэтому путь к auth.json и адрес API — это не
 * константы, а настройки: их можно поменять в строке плагина, в привязке
 * рабочей области или в окружении, не трогая код.
 */
const CODEX_CLI_CLIENT_ID = 'app_EMoamEEZ73f0CkXaXp7hrann'
const CODEX_AUTH_FILE = 'auth.json'
/** Картинная модель подписки Codex. */
const CODEX_IMAGE_MODEL = 'gpt-image-2'
/** Адрес картинной ручки ChatGPT backend, через которую работает Codex. */
const CODEX_IMAGE_BASE = 'https://chatgpt.com/backend-api/codex'
/** Адрес обновления OAuth-токена Codex. */
const CODEX_REFRESH_URL = 'https://auth.openai.com/oauth/token'
/** Файл настроек рабочей области для подписки. */
const SETTINGS_FILE = 'настройки.json'
/** Промпт распознавания текста на кадре. Только текст, без описаний. */
const OCR_PROMPT = [
  'Ты — OCR для фотографий домов. Внимательно рассмотри всё изображение,',
  'включая мелкие детали по краям.',
  'Выпиши дословно весь читаемый текст: номер дома на табличке, название улицы,',
  'мемориальные и информационные доски, вывески, номера машин, объявления.',
  'Особое внимание адресным табличкам: они часто маленькие, тёмные или синие,',
  'и стоят у входа или на углу.',
  'По одной надписи в строке, в порядке сверху вниз.',
  'Не описывай фотографию, не добавляй пояснений, не переводи и не угадывай.',
  'Если читаемого текста нет — верни пустую строку.',
].join(' ')
/** Лицо хаба: оживший портрет Кашлак, его постер и мини-галерея. */
const ASSET_DIR = fileURLToPath(new URL('./assets/', import.meta.url))
/**
 * Демо-объект для новой рабочей области.
 *
 * Показывается один раз — при первой привязке пустого каталога. Мир и план
 * Лесгафта 19 уже собраны, поэтому новый человек видит трёхмерную сцену и
 * план без ручной подготовки данных.
 */
const DEMO_OBJECT = {
  folder: 'Лесгафта 19',
  address: 'Казань, улица Лесгафта, 19',
  lat: 55.787095,
  lon: 49.144361,
  model: 'demo/lesgafta-model.json',
}
const ASSETS = new Map([
  ['kashlak.mp4', { file: 'kashlak.mp4', type: 'video/mp4' }],
  ['kashlak-poster.webp', { file: 'kashlak-poster.webp', type: 'image/webp' }],
  ['kashlak-2.jpg', { file: 'kashlak-2.jpg', type: 'image/jpeg' }],
  ['kashlak-3.jpg', { file: 'kashlak-3.jpg', type: 'image/jpeg' }],
  // Leaflet лежит рядом с плагином: карта не зависит от внешней сети для
  // собственного кода, только тайлы карт идут с OSM или Яндекса.
  ['world-core', { file:'world/dist/world.js', type:'text/javascript; charset=utf-8' }],
  ...['walk','example'].map(mode=>['world-'+mode, {file:'world/dist/'+mode+'.html',type:'text/plain; charset=utf-8'}]),
  ['leaflet.js', { file: 'leaflet/leaflet.js', type: 'text/javascript; charset=utf-8' }],
  ['leaflet.css', { file: 'leaflet/leaflet.css', type: 'text/css; charset=utf-8' }],
  ['leaflet-LICENSE', { file: 'leaflet/LICENSE', type: 'text/plain; charset=utf-8' }],
])
/**
 * Тема узла Кашлак из SaitikLang.
 *
 * Цвета лежат в самом тексте страницы блоком `Действие: Тема` — за ним идёт
 * строка `---`, а следующей строкой JSON с цветами. Это единственный способ
 * узнать палитру чужого узла: его скрипты в iframe недоступны (другой origin),
 * а postMessage он не слушает.
 *
 * Ищем именно этот блок, а не «первый JSON»: в тексте много другого.
 * @param source - текст SaitikLang страницы.
 * @returns цвета `color-*` или `undefined`.
 */
function themeFromSaitikLang(source) {
  const match = /Действие:\s*Тема\s*\r?\n---\s*\r?\n([^\r\n]+)/u.exec(String(source ?? ''))
  if (match === null) return undefined
  try {
    const parsed = JSON.parse(match[1])
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return undefined
    const colors = {}
    for (const [key, value] of Object.entries(parsed)) {
      // Только строки вида color-*: чужой JSON — не повод лить произвольные
      // ключи в CSS-переменные.
      if (/^color-[a-z-]+$/u.test(key) && typeof value === 'string' && value.length <= 80) {
        colors[key] = value
      }
    }
    return Object.keys(colors).length === 0 ? undefined : colors
  } catch {
    return undefined
  }
}

/** Число из слоя редактора; мусор заменяется значением по умолчанию. */
function layerNumber(value, fallback) {
  const number = Number(value)
  return Number.isFinite(number) ? number : fallback
}

/** Цвет только в виде #rgb/#rrggbb/#rrggbbaa: остальное не попадает в SVG. */
function layerColor(value, fallback) {
  return typeof value === 'string' && /^#[0-9a-fA-F]{3,8}$/u.test(value) ? value : fallback
}

/** Экранирование текста для SVG. */
function xmlEscape(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;').replaceAll("'", '&#39;')
}

/**
 * Очистить произвольную SVG-инфографику перед вставкой в кадр.
 *
 * Плагин рисует в рабочей области человека, но SVG — чужой текст: скрипты,
 * обработчики событий и внешние ссылки в него попасть не должны.
 */
function cleanSvgMarkup(markup) {
  return String(markup ?? '')
    .replace(/<script[\s\S]*?<\/script\s*>/giu, '')
    .replace(/<foreignObject[\s\S]*?<\/foreignObject\s*>/giu, '')
    .replace(/<(?:iframe|object|embed)\b[\s\S]*?<\/(?:iframe|object|embed)\s*>/giu, '')
    .replace(/\son[a-z]+\s*=\s*"(?:[^"]*)"/giu, '')
    .replace(/\son[a-z]+\s*=\s*'(?:[^']*)'/giu, '')
    .replace(/\s(?:href|xlink:href)\s*=\s*"(?!(?:#|data:))[^"]*"/giu, '')
    .replace(/\s(?:href|xlink:href)\s*=\s*'(?!(?:#|data:))[^']*'/giu, '')
    .replace(/javascript:/giu, '')
}

/** Вставить SVG-картинку как вложенный элемент в нужном месте кадра. */
function embeddedSvg(markup, x, y, width, height) {
  const clean = cleanSvgMarkup(markup).trim()
  if (clean === '') return ''
  const open = /<svg\b([^>]*)>/iu.exec(clean)
  if (open === null) {
    return `<svg x="${x}" y="${y}" width="${width}" height="${height}" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">${clean}</svg>`
  }
  const attributes = open[1].replace(/\s(?:x|y|width|height)\s*=\s*"[^"]*"/giu, '')
  const inner = clean.slice(open.index + open[0].length)
  return `<svg x="${x}" y="${y}" width="${width}" height="${height}"${attributes}>${inner}`
}

/**
 * Собрать SVG-слой правок в пикселях кадра.
 *
 * Клиент строит тот же слой для предпросмотра по тем же правилам, поэтому
 * сохранённый кадр совпадает с тем, что человек видел. Все координаты слоёв
 * хранятся в долях ширины кадра — это переживает смену размера превью.
 */
function overlaySvg(layers, width, height) {
  const parts = []
  for (const layer of Array.isArray(layers) ? layers : []) {
    if (layer === null || typeof layer !== 'object') continue
    if (layer.type === 'plate') {
      const x = layerNumber(layer.x, 0.1) * width
      const y = layerNumber(layer.y, 0.1) * width
      const w = Math.max(2, layerNumber(layer.w, 0.3) * width)
      const h = Math.max(2, layerNumber(layer.h, 0.12) * width)
      const fontSize = Math.max(1, layerNumber(layer.fontSize, 0.045) * width)
      const color = layerColor(layer.color, '#ffffff')
      const background = layerColor(layer.background, '#000000')
      const backgroundOpacity = Math.min(1, Math.max(0, layerNumber(layer.backgroundOpacity, 0.82)))
      const border = layerColor(layer.border, '#ffd700')
      const borderWidth = Math.max(0, layerNumber(layer.borderWidth, 0.008) * width)
      const radius = Math.max(0, layerNumber(layer.radius, 0.02) * width)
      const pad = fontSize * 0.35
      const lineHeight = fontSize * 1.22
      const lines = String(layer.text ?? '').split(/\r?\n/u)
      const blockHeight = lines.length * lineHeight
      const firstBaseline = y + (h - blockHeight) / 2 + (lineHeight - fontSize) / 2 + fontSize * 0.82
      const align = ['left', 'center', 'right'].includes(layer.align) ? layer.align : 'left'
      const anchorX = align === 'center' ? x + w / 2 : align === 'right' ? x + w - pad : x + pad
      const anchor = align === 'center' ? 'middle' : align === 'right' ? 'end' : 'start'
      parts.push(`<g><rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="${radius.toFixed(1)}" fill="${background}" fill-opacity="${backgroundOpacity.toFixed(3)}"${borderWidth > 0 ? ` stroke="${border}" stroke-width="${borderWidth.toFixed(1)}"` : ''}/>`)
      lines.forEach((line, index) => {
        if (line === '') return
        const inner = Math.max(w - pad * 2, 1)
        const estimate = Math.max(1, line.length) * fontSize * 0.62
        const fit = estimate > inner ? inner / estimate : 1
        parts.push(`<text x="${anchorX.toFixed(1)}" y="${(firstBaseline + index * lineHeight).toFixed(1)}" text-anchor="${anchor}" font-family="Segoe UI, Arial, sans-serif" font-size="${(fontSize * fit).toFixed(2)}" font-weight="600" fill="${color}">${xmlEscape(line)}</text>`)
      })
      parts.push('</g>')
    } else if (layer.type === 'draw') {
      const color = layerColor(layer.color, '#ff3b30')
      const strokeWidth = Math.max(0.5, layerNumber(layer.width, 0.006) * width)
      const points = (Array.isArray(layer.points) ? layer.points : [])
        .filter(point => Array.isArray(point) && point.length >= 2)
        .map(point => [layerNumber(point[0], 0) * width, layerNumber(point[1], 0) * width])
      if (layer.tool === 'rect' && points.length >= 2) {
        const x1 = Math.min(points[0][0], points[1][0])
        const y1 = Math.min(points[0][1], points[1][1])
        const x2 = Math.max(points[0][0], points[1][0])
        const y2 = Math.max(points[0][1], points[1][1])
        parts.push(`<rect x="${x1.toFixed(1)}" y="${y1.toFixed(1)}" width="${Math.max(1, x2 - x1).toFixed(1)}" height="${Math.max(1, y2 - y1).toFixed(1)}" fill="none" stroke="${color}" stroke-width="${strokeWidth.toFixed(1)}" rx="${(strokeWidth * 1.5).toFixed(1)}"/>`)
      } else if (layer.tool === 'arrow' && points.length >= 2) {
        const [x1, y1] = points[0]
        const [x2, y2] = points[points.length - 1]
        const angle = Math.atan2(y2 - y1, x2 - x1)
        const head = Math.max(strokeWidth * 4, 8)
        const left = [x2 - head * Math.cos(angle - 0.5), y2 - head * Math.sin(angle - 0.5)]
        const right = [x2 - head * Math.cos(angle + 0.5), y2 - head * Math.sin(angle + 0.5)]
        parts.push(`<g><line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${color}" stroke-width="${strokeWidth.toFixed(1)}" stroke-linecap="round"/><polygon points="${x2.toFixed(1)},${y2.toFixed(1)} ${left[0].toFixed(1)},${left[1].toFixed(1)} ${right[0].toFixed(1)},${right[1].toFixed(1)}" fill="${color}"/></g>`)
      } else if (points.length >= 2) {
        parts.push(`<polyline points="${points.map(p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')}" fill="none" stroke="${color}" stroke-width="${strokeWidth.toFixed(1)}" stroke-linecap="round" stroke-linejoin="round"/>`)
      }
    } else if (layer.type === 'svg') {
      const x = layerNumber(layer.x, 0.1) * width
      const y = layerNumber(layer.y, 0.1) * width
      const w = Math.max(1, layerNumber(layer.w, 0.3) * width)
      const h = Math.max(1, layerNumber(layer.h, 0.2) * width)
      const markup = embeddedSvg(layer.svg, x.toFixed(1), y.toFixed(1), w.toFixed(1), h.toFixed(1))
      if (markup !== '') parts.push(markup)
    }
  }
  return `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">${parts.join('')}</svg>`
}

/** Привести слои редактора к предсказуемой форме перед записью и отрисовкой. */
function cleanEditorLayers(layers) {
  const list = Array.isArray(layers) ? layers.slice(0, 300) : []
  const out = []
  for (const raw of list) {
    if (raw === null || typeof raw !== 'object') continue
    const type = String(raw.type ?? '')
    if (type === 'plate') {
      out.push({
        id: String(raw.id ?? randomUUID()),
        type,
        text: String(raw.text ?? '').slice(0, 4000),
        x: layerNumber(raw.x, 0.1), y: layerNumber(raw.y, 0.1),
        w: Math.max(0.005, layerNumber(raw.w, 0.3)), h: Math.max(0.005, layerNumber(raw.h, 0.1)),
        fontSize: Math.max(0.003, layerNumber(raw.fontSize, 0.045)),
        align: ['left', 'center', 'right'].includes(raw.align) ? raw.align : 'left',
        color: layerColor(raw.color, '#ffffff'),
        background: layerColor(raw.background, '#000000'),
        backgroundOpacity: Math.min(1, Math.max(0, layerNumber(raw.backgroundOpacity, 0.82))),
        border: layerColor(raw.border, '#ffd700'),
        borderWidth: Math.max(0, Math.min(0.2, layerNumber(raw.borderWidth, 0.008))),
        radius: Math.max(0, Math.min(0.5, layerNumber(raw.radius, 0.02))),
      })
    } else if (type === 'draw') {
      const tool = ['pen', 'rect', 'arrow'].includes(raw.tool) ? raw.tool : 'pen'
      const points = (Array.isArray(raw.points) ? raw.points.slice(0, 3000) : [])
        .filter(point => Array.isArray(point) && point.length >= 2)
        .map(point => [layerNumber(point[0], 0), layerNumber(point[1], 0)])
      out.push({
        id: String(raw.id ?? randomUUID()),
        type, tool, points,
        color: layerColor(raw.color, '#ff3b30'),
        width: Math.max(0.001, Math.min(0.1, layerNumber(raw.width, 0.006))),
      })
    } else if (type === 'svg') {
      out.push({
        id: String(raw.id ?? randomUUID()),
        type,
        svg: cleanSvgMarkup(raw.svg).slice(0, 200000),
        x: layerNumber(raw.x, 0.1), y: layerNumber(raw.y, 0.1),
        w: Math.max(0.005, layerNumber(raw.w, 0.3)), h: Math.max(0.005, layerNumber(raw.h, 0.2)),
      })
    }
  }
  return out
}

/**
 * Достать GPS-координаты из JPEG.
 *
 * Читаем APP1 Exif → TIFF → IFD0 → GPS IFD теми же шагами, что описаны в
 * навыке `festral-geophoto`. Своих библиотек не нужно: EXIF у телефонов
 * простой, а `sharp` сюда тащить ради одних координат незачем.
 * @param bytes - содержимое файла.
 * @returns `{ lat, lon }` или `undefined`, если метки нет.
 */
function gpsFromJpeg(bytes) {
  if (bytes.length < 4 || bytes[0] !== 0xFF || bytes[1] !== 0xD8) return undefined
  let offset = 2
  while (offset + 4 < bytes.length) {
    if (bytes[offset] !== 0xFF) { offset++; continue }
    const marker = bytes[offset + 1]
    if (marker === 0xDA) break
    const length = bytes.readUInt16BE(offset + 2)
    if (marker === 0xE1 && bytes.subarray(offset + 4, offset + 10).toString('latin1') === 'Exif\0\0') {
      const tiff = bytes.subarray(offset + 10, offset + 2 + length)
      if (tiff.length < 8) break
      const little = tiff.toString('latin1', 0, 2) === 'II'
      const u16 = (at) => (little ? tiff.readUInt16LE(at) : tiff.readUInt16BE(at))
      const u32 = (at) => (little ? tiff.readUInt32LE(at) : tiff.readUInt32BE(at))
      if (u16(2) !== 42) break
      const ifd0 = u32(4)
      if (ifd0 + 2 > tiff.length) break
      let gps = 0
      const count = u16(ifd0)
      for (let i = 0; i < count; i++) {
        const entry = ifd0 + 2 + i * 12
        if (entry + 12 > tiff.length) break
        if (u16(entry) === 0x8825) { gps = u32(entry + 8); break }
      }
      if (gps === 0 || gps + 2 > tiff.length) break
      const values = {}
      const total = u16(gps)
      for (let i = 0; i < total; i++) {
        const entry = gps + 2 + i * 12
        if (entry + 12 > tiff.length) break
        const tag = u16(entry)
        if (tag === 1 || tag === 2 || tag === 3 || tag === 4) {
          if (tag === 2 || tag === 4) {
            const rationals = u32(entry + 4)
            const pointer = u32(entry + 8)
            if (rationals < 1 || pointer + rationals * 8 > tiff.length) continue
            const parts = []
            for (let j = 0; j < rationals; j++) {
              const numerator = u32(pointer + j * 8)
              const denominator = u32(pointer + j * 8 + 4)
              parts.push(denominator === 0 ? 0 : numerator / denominator)
            }
            values[tag] = parts
          } else {
            values[tag] = String.fromCharCode(tiff.readUInt8(entry + 8))
          }
        }
      }
      const degrees = (parts) => parts[0] + (parts[1] ?? 0) / 60 + (parts[2] ?? 0) / 3600
      if (Array.isArray(values[2]) && Array.isArray(values[4])) {
        let lat = degrees(values[2])
        let lon = degrees(values[4])
        if (values[1] === 'S') lat = -lat
        if (values[3] === 'W') lon = -lon
        if (Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180) {
          return { lat, lon }
        }
      }
    }
    if (length < 2) break
    offset += 2 + length
  }
  return undefined
}

/**
 * Координаты из поля карточки «координаты» («широта, долгота»).
 * @param raw - значение поля карточки.
 * @returns `{ lat, lon }` или `undefined`.
 */
function parseCoords(raw) {
  if (raw === null || raw === undefined) return undefined
  const parts = String(raw).split(/[,;\s]+/u).map(Number).filter(Number.isFinite)
  if (parts.length < 2) return undefined
  const [lat, lon] = parts
  if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return undefined
  return { lat, lon }
}

/** Координаты в строку карточки. */
function formatCoords(lat, lon) {
  return `${Number(lat).toFixed(6)}, ${Number(lon).toFixed(6)}`
}

/**
 * Прочитать GPS из файла, не таща в память весь многомегабайтный кадр.
 *
 * EXIF лежит в первых килобайтах JPEG; читаем только начало файла. Если
 * файл больше лимита, a EXIF за его пределами — метки не будет; для
 * телефонных кадров такого не случалось.
 * @param file - путь к файлу.
 * @returns `{ lat, lon }` или `undefined`.
 */
async function gpsFromFile(file) {
  const handle = await open(file, 'r')
  try {
    const buffer = Buffer.alloc(512 * 1024)
    const { bytesRead } = await handle.read(buffer, 0, buffer.length, 0)
    return gpsFromJpeg(buffer.subarray(0, bytesRead))
  } finally {
    await handle.close()
  }
}

/** Расстояние по гаверсинусу между двумя точками, метры. */
function distanceMeters(a, b) {
  const R = 6371000
  const toRad = (value) => (value * Math.PI) / 180
  const dLat = toRad(a.lat - b.lat)
  const dLon = toRad(a.lon - b.lon)
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(x))
}

/** Расстояние от точки до многоугольника (внутри — 0), метры. */
function distanceToOutline(point, geometry) {
  const toRad = (value) => (value * Math.PI) / 180
  const lat0 = toRad(point.lat)
  let inside = false
  for (let i = 0, j = geometry.length - 1; i < geometry.length; j = i++) {
    const xi = geometry[i].lon, yi = geometry[i].lat
    const xj = geometry[j].lon, yj = geometry[j].lat
    if (((yi > point.lat) !== (yj > point.lat))
      && (point.lon < ((xj - xi) * (point.lat - yi)) / (yj - yi) + xi)) inside = !inside
  }
  if (inside) return 0
  let best = Infinity
  for (let i = 0; i < geometry.length - 1; i++) {
    const a = geometry[i], b = geometry[i + 1]
    const ax = (a.lon - point.lon) * Math.cos(lat0) * 111320
    const ay = (a.lat - point.lat) * 110540
    const bx = (b.lon - point.lon) * Math.cos(lat0) * 111320
    const by = (b.lat - point.lat) * 110540
    const dx = bx - ax, dy = by - ay
    const len2 = dx * dx + dy * dy
    let t = len2 === 0 ? 0 : -(ax * dx + ay * dy) / len2
    t = Math.max(0, Math.min(1, t))
    const x = ax + t * dx, y = ay + t * dy
    best = Math.min(best, Math.sqrt(x * x + y * y))
  }
  return best
}

/** Центр многоугольника здания. */
function polygonCenter(geometry) {
  let area = 0, cx = 0, cy = 0
  for (let i = 0; i < geometry.length - 1; i++) {
    const [x1, y1] = [geometry[i].lon, geometry[i].lat]
    const [x2, y2] = [geometry[i + 1].lon, geometry[i + 1].lat]
    const f = x1 * y2 - x2 * y1
    area += f
    cx += (x1 + x2) * f
    cy += (y1 + y2) * f
  }
  if (Math.abs(area) < 1e-12) {
    return {
      lat: geometry.reduce((sum, point) => sum + point.lat, 0) / geometry.length,
      lon: geometry.reduce((sum, point) => sum + point.lon, 0) / geometry.length,
    }
  }
  area /= 2
  return { lat: cy / (6 * area), lon: cx / (6 * area) }
}

/** Короткое название дома для папки: «Лесгафта 19». */
function houseTitle(street, house) {
  const clean = String(street ?? '')
    .replace(/^улица\s+/iu, '')
    .replace(/\s+улица$/iu, '')
    .replace(/^переулок\s+/iu, '')
    .trim()
  return `${clean} ${house}`.replace(/[\\/:*?"<>|]/gu, '-').trim()
}

/** Полный адрес дома для карточки. */
function houseAddress(street, house) {
  return ['Казань', String(street ?? '').trim(), String(house ?? '').trim()].filter(Boolean).join(', ')
}

/** Запрос к Overpass с повторами: публичный сервер иногда занят. */
async function overpass(query) {
  // Публичные зеркала Overpass то и дело заняты (502 за секунду). Держим
  // жёсткий таймаут на попытку, иначе раскладка хаба висит у человека
  // вместо честной ошибки «OSM не ответил».
  const mirrors = [
    'https://overpass.openstreetmap.fr/api/interpreter',
    'https://overpass-api.de/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter',
    'https://overpass.private.coffee/api/interpreter',
  ]
  let lastError
  for (let attempt = 1; attempt <= 2; attempt++) {
    for (const mirror of mirrors) {
      try {
        const response = await fetch(mirror, {
          method: 'POST',
          headers: {
            'content-type': 'application/x-www-form-urlencoded',
            'user-agent': 'festral/1.0 (home sorting)',
          },
          body: 'data=' + encodeURIComponent(query),
          signal: AbortSignal.timeout(20000),
        })
        if (!response.ok) {
          lastError = new Error(`HTTP ${response.status}`)
          continue
        }
        const text = await response.text()
        // Занятое зеркало отвечает HTML-ошибкой с кодом 200 — это не данные.
        if (!text.trimStart().startsWith('{')) {
          lastError = new Error('Overpass ответил не JSON')
          continue
        }
        return JSON.parse(text)
      } catch (error) {
        lastError = error
      }
    }
    await new Promise(resolve => setTimeout(resolve, 1500 * attempt))
  }
  throw new FestralError('festral/overpass-failed', `OSM не ответил: ${lastError?.message ?? lastError}`)
}

/**
 * Узел Кашлак: его SaitikLang-страница и адрес. Тема узла лежит в этом тексте
 * блоком `Действие: Тема`; читаем её оттуда, потому что скрипты чужого iframe
 * недоступны, а postMessage он не слушает.
 */
const KASHLAK_LANG_URL = 'https://syndicate.su/ai/YYWAMTqIW'
/** Сколько секунд держать прочитанную тему, прежде чем перечитать. */
const NODE_THEME_TTL = 60_000

/** Карточка объекта. */
const CARD_FILE = 'объект.md'
/** Папка оригиналов. */
const SRC_DIR = 'исходники'
/** Папка готовых кадров. */
const OUT_DIR = 'готовые'
/** Журнал операций: что и с каким кадром делали, когда и за сколько. */
const LOG_FILE = 'журнал.jsonl'

/** Расширения, которые считаем кадрами. */
const IMAGE_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp', '.bmp', '.tif', '.tiff'])

/**
 * Промпт очистки. Жёстко запрещает менять геометрию — это и есть боль клиента.
 *
 * Перечисление вещей сделано подробным намеренно: на живом кадре общий список
 * «убери личные вещи» модель поняла как «тронь только мусор» и оставила на
 * столе бутылки, банки со специями и посуду. Кухня — худший случай, потому что
 * там почти всё выглядит «обстановкой», поэтому названы именно предметы.
 */
const CLEAN_PROMPT = [
  'Задача: подготовить фотографию помещения для продажи недвижимости.',
  'Сделай комнату пустой и убранной, как перед показом покупателю.',
  'Убери ВСЕ предметы, которые не являются частью самой комнаты:',
  'бутылки, банки, специи и приправы, посуду, кружки, чайники, кастрюли, сковородки,',
  'продукты, упаковки, коробки, пакеты, ведро, бытовую химию, полотенца, коврики,',
  'одежду, обувь, личные вещи, вазы, статуэтки, сувениры, комнатные растения в горшках,',
  'детские игрушки, книги, бумаги, провода, зарядки, всё мелкое на столешницах и полках.',
  'Пустые столешницы, подоконники и полки — это правильно и хорошо.',
  'Оставь на месте только встроенное и крупное: шкафы, плиту, вытяжку, раковину,',
  'мебель, сантехнику, окна, двери, стены, пол, потолок.',
  'СТРОГО: не меняй стены, окна, двери, потолок, пол, перспективу, ракурс, освещение',
  'и пропорции. Не добавляй новых предметов. Не двигай мебель. Не меняй цвета.',
  'Результат — тот же самый кадр, только без вещей.',
].join(' ')

/** Ошибка с кодом — панель показывает её человеку, агент читает как результат. */
class FestralError extends Error {
  constructor(code, message) {
    super(message)
    this.name = 'FestralError'
    this.code = code
  }
}

/** Является ли имя файла кадром по расширению. */
function isImage(name) {
  return IMAGE_EXT.has(extname(name).toLowerCase())
}

/** Короткий id кадра — первые три цифры имени. */
function idOf(name) {
  const match = /^(\d{3})-/u.exec(name)
  return match === null ? undefined : match[1]
}

/** Человеческое название кадра: имя без id и расширения. */
function titleOf(name) {
  return basename(name, extname(name)).replace(/^\d{3}-/u, '')
}

/** Разложить байты в имя файла безопасно для Windows. */
function safeStem(title) {
  const clean = String(title ?? '')
    .replace(/[\\/:*?"<>|]/gu, '')
    .replace(/\s+/gu, ' ')
    .trim()
  return clean === '' ? 'кадр' : clean.slice(0, 60)
}

/**
 * Привести значение карточки к строке.
 *
 * Карточку правит человек, и поле может оказаться чем угодно: пустым узлом,
 * числом, списком. Панель рисует строку, поэтому приведение — здесь, а не в
 * компоненте: иначе один пустой ключ роняет весь экран.
 * @param value - значение из карточки.
 * @param fallback - что вернуть, если значения нет.
 * @returns строка.
 */
function text(value, fallback) {
  if (value === null || value === undefined) return fallback
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  // Объект или список — это не подпись; отдаём запасное значение, а не мусор.
  return fallback
}

// Один файл на кадр и ревизию. В имени кэша нет пользовательских путей.
const thumbQueue = []
const thumbJobs = new Map()
let thumbActive = 0

function pumpThumbs() {
  while (thumbActive < 2 && thumbQueue.length) {
    const job = thumbQueue.shift()
    thumbActive++
    makeHubThumb(job.source, job.dest).then(job.resolve, job.reject).finally(() => {
      thumbJobs.delete(job.dest)
      thumbActive--
      pumpThumbs()
    })
  }
}

async function makeHubThumb(source, dest) {
  const sharp = await loadSharp()
  const bytes = await sharp(await readFile(source)).rotate()
    .resize({ width: 480, height: 480, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 81 }).toBuffer()
  await mkdir(dirname(dest), { recursive: true })
  const tmp = dest + '.' + randomUUID() + '.tmp'
  try {
    await writeFile(tmp, bytes, {flag:'wx'})
    await rename(tmp, dest)
  } finally {
    await rm(tmp, {force:true}).catch(()=>{})
  }
  return dest
}

async function hubThumb(source, priority = false) {
  const info = await stat(source,{bigint:true})
  const key = createHash('sha256').update(JSON.stringify([
    'v1', basename(source), String(info.size), String(info.mtimeNs), String(info.ctimeNs)
  ])).digest('hex')
  const dest = join(dirname(dirname(source)), '.миниатюры', key + '.webp')
  try {
    if ((await stat(dest)).size > 0) return dest
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
  const pending = thumbJobs.get(dest)
  if (pending) {
    if (priority) {
      const i = thumbQueue.indexOf(pending)
      if (i > 0) thumbQueue.unshift(...thumbQueue.splice(i,1))
    }
    return pending.promise
  }
  const job = {source, dest}
  job.promise = new Promise((resolve,reject) => Object.assign(job,{resolve,reject}))
  thumbJobs.set(dest, job)
  if (priority) thumbQueue.unshift(job)
  else thumbQueue.push(job)
  pumpThumbs()
  return job.promise
}




/**
 * Загрузить `sharp` из установки DSH.
 *
 * Плагин — не часть дерева зависимостей сборки, поэтому прямой `import 'sharp'`
 * не разрешается. Зато пакет DSH лежит рядом со `sharp`, и `createRequire` от
 * его манифеста достаёт модуль так же, как это делает сам DSH. Ищем по
 * `DSH_INSTALL_DIR`, а если его нет — от собственного файла.
 * @returns конструктор sharp.
 */
let sharpPromise
function loadSharp() {
  if (sharpPromise !== undefined) return sharpPromise
  sharpPromise = (async () => {
    // `sharp` — зависимость DSH, а не плагина: прямой `import 'sharp'` из плагина
    // не разрешается, потому что плагин живёт junction-ссылкой в профиле.
    // Зато процесс знает, где лежит установка (`process.resourcesPath`), и там
    // же лежат её зависимости. Путь строим только от этих фактов.
    const roots = []
    if (process.resourcesPath !== undefined) {
      roots.push(join(process.resourcesPath, 'app.asar', 'dsh', 'node_modules'))
      roots.push(join(process.resourcesPath, 'app.asar.unpacked', 'dsh', 'node_modules'))
    }
    if (process.env.DSH_INSTALL_DIR !== undefined) {
      roots.push(join(process.env.DSH_INSTALL_DIR, '..', '..', '..'))
    }
    let lastError
    // 1. Разрешение через дерево зависимостей установки.
    for (const root of roots) {
      try {
        const require = createRequire(join(root, 'package.json'))
        return require('sharp')
      } catch (error) {
        lastError = error
      }
    }
    // 2. Прямая загрузка файла модуля: `require` внутри ASAR умеет это лучше,
    // чем `import` по file-URL.
    for (const root of roots) {
      try {
        const require = createRequire(join(root, 'package.json'))
        const entry = require.resolve('sharp')
        return require(entry)
      } catch (error) {
        lastError = error
      }
    }
    throw new FestralError('festral/no-sharp', `Модуль sharp недоступен: ${lastError?.message ?? 'не найден'}`)
  })()
  return sharpPromise
}

/**
 * Проверить, что путь лежит внутри корня.
 * @param root - разрешённый корень рабочей области.
 * @param candidate - проверяемый абсолютный путь.
 * @returns тот же путь.
 * @throws FestralError, если путь выходит за корень.
 */
function inside(root, candidate) {
  const base = resolve(root)
  const target = resolve(candidate)
  if (target !== base && !target.startsWith(base + sep)) {
    throw new FestralError('festral/outside-workspace', `Путь вне рабочей области: ${target}`)
  }
  return target
}

/**
 * Разобрать плоский YAML-фронтматтер карточки.
 *
 * Понимает `ключ: значение`, вложенные отображения по отступу и списки `- `.
 * Стек отступов, а не эвристика: вложенность восстанавливается точно, иначе
 * испорченная карточка молча теряет поля.
 * @param text - содержимое `объект.md`.
 * @returns разобранные данные и тело заметок.
 */
function parseCard(text) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/u.exec(text)
  if (match === null) return { data: {}, body: text }
  const [, front, body] = match
  const data = {}
  // Стек: [отступ, узел]. Корень открыт на отступе -1.
  const stack = [[-1, data]]
  // Ключ с пустым значением: вид узла решает следующая значимая строка.
  let pending
  const lines = front.split(/\r?\n/u)

  /** Первая значимая строка после номера, или undefined. */
  const nextMeaningful = (from) => {
    for (let index = from; index < lines.length; index += 1) {
      const candidate = lines[index]
      if (candidate.trim() === '' || candidate.trimStart().startsWith('#')) continue
      return candidate
    }
    return undefined
  }

  for (let index = 0; index < lines.length; index += 1) {
    const rawLine = lines[index]
    if (rawLine.trim() === '' || rawLine.trimStart().startsWith('#')) continue
    const indent = rawLine.length - rawLine.trimStart().length
    const line = rawLine.trim()

    // Элемент списка закрывает ожидание, превращая объявленный узел в массив.
    if (line.startsWith('- ')) {
      if (pending !== undefined && indent >= pending.indent) {
        const list = []
        pending.parent[pending.key] = list
        stack.push([pending.indent, list])
        pending = undefined
      }
      const owner = stack[stack.length - 1][1]
      if (Array.isArray(owner)) owner.push(scalar(line.slice(2).trim()))
      continue
    }

    const colon = line.indexOf(':')
    if (colon === -1) continue
    const key = line.slice(0, colon).trim()
    const rawValue = line.slice(colon + 1).trim()

    // Закрываем узлы, чей отступ не меньше текущего.
    while (stack.length > 1 && stack[stack.length - 1][0] >= indent) stack.pop()
    const parent = stack[stack.length - 1][1]

    if (rawValue === '') {
      // Пустое значение — либо начало вложенного узла, либо пустая строка.
      // Решает следующая строка: глубже по отступу — узел, иначе пустота.
      const next = nextMeaningful(index + 1)
      const nextIndent = next === undefined ? -1 : next.length - next.trimStart().length
      if (next === undefined || nextIndent <= indent) {
        // Пустое значение: человек написал ключ и не заполнил его.
        parent[key] = ''
        pending = undefined
        continue
      }
      pending = { parent, key, indent }
      parent[key] = {}
      stack.push([indent, parent[key]])
      continue
    }
    parent[key] = scalar(rawValue)
    pending = undefined
  }

  return { data, body: body.trim() }
}

/**
 * Вычистить мусор, оставшийся от прежней записи карточки.
 *
 * Старый `buildCard` писал вложенные объекты как строку `[object Object]`.
 * Такая строка уже лежит в файле и сама не исчезнет: при чтении выбрасываем её
 * вместе с полем, чтобы человек не видел мусор и не путался.
 * @param data - разобранные данные.
 * @returns данные без испорченных полей.
 */
function dropCorrupted(data) {
  const junk = '[object Object]'
  const walk = (node) => {
    if (node === null || typeof node !== 'object') return node
    if (Array.isArray(node)) return node.filter(item => item !== junk).map(walk)
    const clean = {}
    for (const [key, value] of Object.entries(node)) {
      if (value === junk) continue
      clean[key] = walk(value)
    }
    return clean
  }
  return walk(data)
}

/** Преобразовать скаляр из текста в значение. */
function scalar(raw) {
  if (raw === 'null' || raw === '~') return null
  if (raw === 'true') return true
  if (raw === 'false') return false
  if (raw === '{}') return {}
  if (raw === '[]') return []
  if (/^-?\d+$/u.test(raw)) return Number(raw)
  if (/^-?\d+\.\d+$/u.test(raw)) return Number(raw)
  if (raw.startsWith('"') && raw.endsWith('"') && raw.length > 1) {
    return raw.slice(1, -1).replaceAll('\\"', '"').replaceAll('\\\\', '\\')
  }
  if (raw.startsWith("'") && raw.endsWith("'") && raw.length > 1) return raw.slice(1, -1)
  return raw
}

/**
 * Собрать карточку обратно в текст.
 *
 * Рекурсивно: вложенность пишется отступом, а не `String(объект)`. Раньше
 * вложенный словарь превращался в `[object Object]` — так молча терялся выбор
 * варианта, и человек не понимал, почему его решение исчезло после перезапуска.
 * @param data - данные фронтматтера.
 * @param body - заметки.
 * @returns текст `объект.md`.
 */
function buildCard(data, body = '') {
  const lines = ['---']
  for (const [key, value] of Object.entries(data)) {
    if (value === undefined) continue
    writeNode(lines, key, value, 0)
  }
  lines.push('---')
  if (body !== '') lines.push('', body)
  return lines.join('\n')
}

/**
 * Записать один узел карточки.
 * @param lines - строки, куда пишем.
 * @param key - имя поля.
 * @param value - значение.
 * @param depth - уровень вложенности.
 */
function writeNode(lines, key, value, depth) {
  const pad = '  '.repeat(depth)
  if (Array.isArray(value)) {
    if (value.length === 0) {
      lines.push(`${pad}${key}: []`)
      return
    }
    lines.push(`${pad}${key}:`)
    for (const item of value) {
      // Элемент-словарь пишется блоком, скаляр — одной строкой.
      if (item !== null && typeof item === 'object' && !Array.isArray(item)) {
        const entries = Object.entries(item).filter(([, itemValue]) => itemValue !== undefined)
        if (entries.length === 0) {
          lines.push(`${pad}  - {}`)
          continue
        }
        const [firstKey, firstValue] = entries[0]
        if (firstValue === null || typeof firstValue !== 'object') {
          lines.push(`${pad}  - ${firstKey}: ${formatScalar(firstValue)}`)
          for (const [restKey, restValue] of entries.slice(1)) {
            writeNode(lines, restKey, restValue, depth + 2)
          }
        } else {
          lines.push(`${pad}  -`)
          for (const [itemKey, itemValue] of entries) writeNode(lines, itemKey, itemValue, depth + 2)
        }
        continue
      }
      lines.push(`${pad}  - ${formatScalar(item)}`)
    }
    return
  }
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value).filter(([, childValue]) => childValue !== undefined)
    if (entries.length === 0) {
      lines.push(`${pad}${key}: {}`)
      return
    }
    lines.push(`${pad}${key}:`)
    for (const [childKey, childValue] of entries) writeNode(lines, childKey, childValue, depth + 1)
    return
  }
  lines.push(`${pad}${key}: ${formatScalar(value)}`)
}

/**
 * Записать скаляр так, чтобы он читался обратно тем же значением.
 *
 * Строка с двоеточием, решёткой или кавычкой ломает разбор, поэтому такие
 * значения берутся в кавычки и экранируются.
 * @param value - значение.
 * @returns текст для записи.
 */
function formatScalar(value) {
  if (value === null) return 'null'
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  const raw = String(value)
  if (raw === '') return '""'
  if (/^[\s#"'-]/u.test(raw) || /[:#]/u.test(raw) || raw !== raw.trim()) {
    return `"${raw.replaceAll('\\', '\\\\').replaceAll('"', '\\"')}"`
  }
  return raw
}

/** Свежая карточка нового объекта. */
function emptyCard(name, address) {
  return {
    название: name,
    адрес: address,
    статус: 'черновик',
    создан: new Date().toISOString(),
    фото: 0,
    очищено: 0,
    не_вышло: 0,
    счёт: { генераций: 0, стоимость: 0, валюта: 'RUB' },
    модель: '',
    надпись: {
      текст: 'ФЕСТРАЛ',
      подпись: 'АГЕНТСТВО КОММЕРЧЕСКОЙ НЕДВИЖИМОСТИ',
      угол: 'правый-нижний',
      размер: 5,
      прозрачность: 0.85,
      цвет: '#ffffff',
    },
    дальше: ['замена неба', 'выравнивание перспективы', 'HDR', 'пакетная обработка каталога'],
  }
}

/**
 * Быстрые действия по умолчанию.
 *
 * Действие — это заготовка задания, а не отдельная функция: текст кнопки
 * подставляется в поле ввода, дополняется словами человека и уходит в модель.
 * Поэтому новые действия не требуют кода — только текста.
 */
const DEFAULT_ACTIONS = [
  {
    id: 'clean',
    label: 'Сделать пустым и убранным',
    hint: 'Убрать вещи владельца, оставить помещение пустым',
    prompt: CLEAN_PROMPT,
    builtin: true,
  },
  {
    id: 'light',
    label: 'Больше света',
    hint: 'Вытянуть тени и сделать кадр светлее',
    prompt: 'Сделай этот кадр светлее и приятнее для показа: вытяни тени, убери желтизну, сохрани естественные цвета. Не меняй геометрию, мебель, окна и перспективу. Результат — тот же кадр, только светлее.',
    builtin: true,
  },
  {
    id: 'perspective',
    label: 'Выровнять перспективу',
    hint: 'Выпрямить заваливающиеся стены',
    prompt: 'Выровняй перспективу этого кадра: вертикальные линии стен и мебели должны быть строго вертикальными. Кадрируй минимально, не добавляй новых предметов, не меняй обстановку и цвета. Результат — тот же кадр, только ровнее.',
    builtin: true,
  },
]

/**
 * Служба рабочего стола.
 */
import {normalizePlanModel} from './assets/world/project/plan.js'
function worldModel(m) {
  if(m?.plan)return normalizePlanModel(m)
  const within=(v,a,b)=>Number.isFinite(v)&&v>=a&&v<=b
  if(!m||!['house','point'].includes(m.kind)||!within(m.w,7,32)||!within(m.d,6,30)||
      !within(m.h,2.8,5)||!Number.isInteger(m.levels)||!within(m.levels,1,6)||
      !within(m.yaw,-180,180)||typeof m.paint!=='string'||!/^#[0-9a-f]{6}$/i.test(m.paint))
    throw new Error('Проверьте размеры, этажность, угол и цвет модели')
  const {kind,w,d,h,levels,yaw,paint}=m
  return {kind,w,d,h,levels,yaw,paint}
}



export class FestralService {
  constructor(ctx, config) {
    this.ctx = ctx
    this.config = config
    /** Очередь заданий по объектам: ключ — абсолютный путь, значение — задача. */
    this.jobs = new Map()
  }

  /**
   * Рабочая папка сессии.
   * @param sessionId - идентификатор сессии.
   * @returns абсолютный путь корня.
   */
  workspaceOf(sessionId) {
    const session = this.ctx.sessions.get(sessionId)
    if (session === undefined) {
      throw new FestralError('festral/no-session', `Сессия ${sessionId} не найдена`)
    }
    const cwd = session.header.cwd
    if (cwd === undefined || cwd === '') {
      throw new FestralError('festral/no-workspace', 'У сессии нет рабочей папки')
    }
    return cwd
  }

  /** Путь к папке привязки рабочей области. */
  bindPath(root) {
    return join(root, BIND_DIR, BIND_FILE)
  }

  /**
   * Состояние привязки рабочей области.
   * @param root - корень рабочей области.
   * @returns привязка (с путём каталога) или `undefined`.
   */
  async readBinding(root) {
    const file = this.bindPath(root)
    try {
      const text = await readFile(file, 'utf8')
      const data = JSON.parse(text)
      // Действия живут в привязке: настроил один раз — работает во всех
      // объектах этой рабочей области.
      return {
        ...data,
        root,
        действия: Array.isArray(data['действия']) && data['действия'].length > 0
          ? data['действия']
          : DEFAULT_ACTIONS,
      }
    } catch (error) {
      if (error.code === 'ENOENT') return undefined
      throw new FestralError('festral/bind-unreadable', `Не читается привязка: ${error.message}`)
    }
  }

  /**
   * Сохранить список быстрых действий.
   * @param root - корень рабочей области.
   * @param actions - новый список.
   * @returns сохранённый список.
   */
  async writeActions(root, actions) {
    const binding = await this.readBinding(root)
    if (binding === undefined) {
      throw new FestralError('festral/not-bound', 'Рабочая область не привязана к Фестралу')
    }
    // Приводим к предсказуемой форме: служба не доверяет форме из браузера.
    const clean = (Array.isArray(actions) ? actions : [])
      .map((action, index) => ({
        id: typeof action.id === 'string' && action.id !== '' ? action.id : `custom-${index}-${Date.now()}`,
        label: String(action.label ?? '').trim(),
        hint: String(action.hint ?? '').trim(),
        prompt: String(action.prompt ?? '').trim(),
        builtin: action.builtin === true,
      }))
      .filter(action => action.label !== '' && action.prompt !== '')
    const payload = {
      'версия': binding['версия'] ?? 1,
      'привязано': binding['привязано'] ?? new Date().toISOString(),
      'каталог': binding['каталог'] ?? '.',
      'рабочая_область': binding['рабочая_область'] ?? basename(root),
      ...(binding['демо'] === true ? { 'демо': true } : {}),
      'действия': clean,
    }
    await writeFile(this.bindPath(root), JSON.stringify(payload, null, 2) + '\n', 'utf8')
    return clean
  }

  /**
   * Привязать рабочую область.
   * @param sessionId - сессия, чья папка привязывается.
   * @returns состояние привязки.
   */
  async bind(sessionId) {
    const root = this.workspaceOf(sessionId)
    const existing = await this.readBinding(root)
    if (existing !== undefined) return existing
    const dir = join(root, BIND_DIR)
    await mkdir(dir, { recursive: true })
    const binding = {
      версия: 1,
      привязано: new Date().toISOString(),
      каталог: '.',
      рабочая_область: basename(root),
      действия: DEFAULT_ACTIONS,
    }
    await writeFile(this.bindPath(root), JSON.stringify(binding, null, 2) + '\n', 'utf8')
    // Новая рабочая область получает демо-объект Лесгафта 19 с миром и
    // планом: так человек сразу видит 3D и редактор плана, а не пустой каталог.
    try {
      await this.ensureDemo(sessionId)
    } catch (error) {
      this.ctx.logger?.warn?.(`festral: демо-объект не создан: ${error.message}`)
    }
    return { ...binding, root }
  }

  /**
   * Создать демо-объект «Лесгафта 19» с моделью и планом.
   *
   * Делается один раз: если папка уже есть или в каталоге уже есть объекты,
   * ничего не меняется. Модель лежит в ассетах плагина, поэтому новая среда
   * не зависит от внешних файлов и сети.
   * @param sessionId - сессия.
   * @returns созданный объект или `undefined`.
   */
  async ensureDemo(sessionId) {
    const root = this.workspaceOf(sessionId)
    const binding = await this.readBinding(root)
    if (binding === undefined) return undefined
    const catalogRoot = inside(root, join(root, binding.каталог ?? '.'))
    let entries = []
    try {
      entries = await readdir(catalogRoot, { withFileTypes: true })
    } catch (error) {
      if (error.code !== 'ENOENT') throw error
    }
    // Не подмешивать демо в уже заполненный каталог. Считаем заполненным
    // только тот, где есть хотя бы одна карточка объекта: посторонние папки
    // рабочей области (черновики, скрипты) не должны мешать демо.
    let populated = false
    for (const entry of entries) {
      if (!entry.isDirectory()) continue
      if (entry.name.startsWith('.') || entry.name === BIND_DIR
        || entry.name.toLowerCase() === HUB_DIR.toLowerCase()) continue
      try {
        await stat(join(catalogRoot, entry.name, CARD_FILE))
        populated = true
        break
      } catch (error) {
        if (error.code !== 'ENOENT') throw error
      }
    }
    const markDone = async () => {
      const file = this.bindPath(root)
      let fresh
      try {
        fresh = JSON.parse(await readFile(file, 'utf8'))
      } catch {
        return
      }
      // В файл кладём только его собственные поля: `readBinding` добавляет
      // служебный root, и его не нужно записывать на диск.
      if (fresh['демо'] !== true) {
        await writeFile(file, JSON.stringify({ ...fresh, 'демо': true }, null, 2) + '\n', 'utf8')
      }
    }
    if (populated) {
      await markDone()
      return undefined
    }
    const dir = inside(catalogRoot, join(catalogRoot, DEMO_OBJECT.folder))
    try {
      await stat(join(dir, CARD_FILE))
      await markDone()
      return undefined
    } catch (error) {
      if (error.code !== 'ENOENT') throw error
    }
    await mkdir(join(dir, SRC_DIR), { recursive: true })
    await mkdir(join(dir, OUT_DIR), { recursive: true })
    const card = emptyCard(DEMO_OBJECT.folder, DEMO_OBJECT.address)
    card['координаты'] = formatCoords(DEMO_OBJECT.lat, DEMO_OBJECT.lon)
    card['модель'] = 'Лесгафта, 19 · дом дворянина Филипсона, 1910 г.'
    await this.writeCard(dir, card, 'Демонстрационный объект: план и трёхмерный мир уже готовы.')
    const modelBytes = await readFile(join(ASSET_DIR, DEMO_OBJECT.model), 'utf8')
    // Проверяем ту же модель, что и при обычном сохранении.
    const model = worldModel(JSON.parse(modelBytes))
    await writeFile(join(dir, 'модель-3d.json'), JSON.stringify(model, null, 2) + '\n', 'utf8')
    await markDone()
    return { folder: DEMO_OBJECT.folder, path: dir, title: DEMO_OBJECT.folder }
  }

  /**
   * Отвязать рабочую область. Файл привязки удаляется, объекты остаются.
   * @param sessionId - сессия.
   * @returns признак, что привязки больше нет.
   */
  async unbind(sessionId) {
    const root = this.workspaceOf(sessionId)
    const file = this.bindPath(root)
    try {
      await (await import('node:fs/promises')).rm(file, { force: true })
    } catch (error) {
      throw new FestralError('festral/unbind-failed', `Не удалось отвязать: ${error.message}`)
    }
    return { bound: false }
  }

  /**
   * Каталог объектов для привязанной области.
   * @param sessionId - сессия.
   * @returns привязка и список объектов.
   */
  async listObjects(sessionId, knownHubPhotos) {
    const root = this.workspaceOf(sessionId)
    const binding = await this.readBinding(root)
    if (binding === undefined) return { bound: false, root, objects: [] }
    const catalogRoot = inside(root, join(root, binding.каталог ?? '.'))
    // Старая среда: область привязана до появления демо-объекта. Пустой
    // каталог один раз получает Лесгафта 19, затем в привязке ставится флаг.
    if (binding['демо'] !== true) {
      try {
        await this.ensureDemo(sessionId)
      } catch (error) {
        this.ctx.logger?.warn?.(`festral: демо-объект не создан: ${error.message}`)
      }
    }
    const objects = []
    let entries = []
    try {
      entries = await readdir(catalogRoot, { withFileTypes: true })
    } catch (error) {
      if (error.code !== 'ENOENT') throw error
    }
    for (const entry of entries) {
      if (!entry.isDirectory()) continue
      if (entry.name.startsWith('.') || entry.name === BIND_DIR) continue
      // Хаб — не объект, а место сортировки. В списке объектов он живёт
      // отдельной строкой и открывается своим экраном.
      if (entry.name.toLowerCase() === HUB_DIR.toLowerCase()) continue
      const dir = join(catalogRoot, entry.name)
      const card = await this.readObjectAt(dir)
      if (card === undefined) continue
      const photos = await this.photosOf(dir)
      objects.push({
        folder: entry.name,
        created: typeof card.data['создан']==='string'?card.data['создан']:null,
        path: dir,
        title: text(card.data['название'], entry.name),
        address: text(card.data['адрес'], ''),
        coordinates: text(card.data['координаты'], ''),
        status: text(card.data['статус'], 'черновик'),
        // Первый кадр объекта — для миниатюры в списке.
        cover: (photos.find(p=>p.chosenExplicit)??photos.find(p=>p.variants.length)??photos[0])?.name ?? null,
        photos: photos.length,
        cleaned: photos.filter(photo => photo.variants.length>0).length,
        spent: card.data['счёт']?.стоимость ?? 0,
        generations: card.data['счёт']?.генераций ?? 0,
      })
    }
    const createdTime=item=>Date.parse(item.created)||0
    objects.sort((a,b)=>createdTime(b)-createdTime(a)||a.folder.localeCompare(b.folder,'ru',{numeric:true}))
    // Хаб — стандартная папка сортировки. Если её нет, объект остаётся
    // списком; экран хаба создаст папку по первой нужде.
    const hubPath = join(catalogRoot, HUB_DIR)
    const hubPhotos = knownHubPhotos ?? await this.hubPhotosOf(hubPath)
    return {
      bound: true, root, catalogRoot, objects,
      hub: {
        folder: HUB_DIR,
        path: hubPath,
        exists: hubPhotos.length > 0 || await this.hubExists(hubPath),
        photos: hubPhotos.length,
        preview: hubPhotos.slice(0,9).map(({id,name})=>({id,name})),
      },
    }
  }

  /** Есть ли папка хаба (даже пустая). */
  async hubExists(dir) {
    try {
      return (await stat(dir)).isDirectory()
    } catch {
      return false
    }
  }

  /**
   * Кадры хаба: только исходники, без вариантов и карточки.
   *
   * Хаб — место сортировки, а не объект: здесь нет ни модели, ни генераций,
   * ни истории. Возвращаем имена и короткие id, как у кадров объекта, чтобы
   * панель могла показать сетку и выбрать кадры.
   * @param dir - папка хаба.
   * @returns список кадров.
   */
  async hubPhotosOf(dir) {
    const names = (await this.namesIn(join(dir, SRC_DIR))).filter(isImage).sort()
    // Сканирование хаба запускает подготовку всей серии, даже вне видимой области.
    for (const name of names) {
      hubThumb(join(dir,SRC_DIR,name)).catch(() => {}) // Ошибка одного кадра не блокирует каталог.
    }
    const photos = []
    for (const name of names) {
      const path = join(dir, SRC_DIR, name)
      const photo = { id: idOf(name) ?? '', name, title: titleOf(name), path }
      // GPS — точка съёмки, а не крыша дома: в хабе она нужна только как
      // подсказка, куда смотрел человек, и как исходные данные для сортировки.
      try {
        const point = await gpsFromFile(path)
        if (point !== undefined) {
          photo.lat = Number(point.lat.toFixed(6))
          photo.lon = Number(point.lon.toFixed(6))
        }
      } catch { /* кадр без EXIF или битый — не мешает остальным */ }
      photos.push(photo)
    }
    return photos
  }

  /**
   * Экраны хаба: список кадров, объекты для раскладки.
   * @param sessionId - сессия.
   * @returns состояние хаба.
   */
  async hubState(sessionId) {
    const root = this.workspaceOf(sessionId)
    const binding = await this.readBinding(root)
    if (binding === undefined) {
      throw new FestralError('festral/not-bound', 'Рабочая область не привязана к Фестралу')
    }
    const catalogRoot = inside(root, join(root, binding.каталог ?? '.'))
    const dir = join(catalogRoot, HUB_DIR)
    const photos = await this.hubPhotosOf(dir)
    const texts = await this.readTexts(this.hubTextsPath(root))
    const listing = await this.listObjects(sessionId, photos)
    return {
      folder: HUB_DIR,
      path: dir,
      exists: await this.hubExists(dir),
      photos: photos.map(photo => ({
        ...photo,
        text: texts[photo.name]?.['текст'] ?? null,
        textModel: texts[photo.name]?.['модель'] ?? null,
      })),
      ocrModel: this.config.ocrModel,
      objects: listing.objects.map(item => ({
        folder: item.folder,
        title: item.title,
        address: item.address,
        photos: item.photos,
      })),
    }
  }

  /**
   * Это папка хаба? Хаб нельзя редактировать: только просмотр и раскладка.
   * @param folder - имя папки.
   * @returns признак хаба.
   */
  isHubFolder(folder) {
    return String(folder ?? '').trim().replace(/[\\/]+$/u, '').toLowerCase() === HUB_DIR.toLowerCase()
  }

  /**
   * Запретить правку хаба на уровне службы, а не только кнопок в панели.
   *
   * Хаб — место сортировки: там только смотрят и раскладывают кадры по
   * объектам. Всё остальное (модель, выбор, отметки, корзина, надпись) к нему
   * не применимо, и обходить это через запрос нельзя.
   * @param folder - имя папки.
   */
  assertNotHub(folder) {
    if (this.isHubFolder(folder)) {
      throw new FestralError(
        'festral/hub-readonly',
        'Хаб — место сортировки. Здесь можно только смотреть и раскладывать кадры по объектам.',
      )
    }
  }

  /**
   * Тема узла Кашлак: цвета из его SaitikLang страницы.
   *
   * Читается с самого сайта, а не из плагина: Кашлак меняет свою палитру сама,
   * и тема должна следовать за ней. Ответ кэшируется на минуту, чтобы не
   * дёргать сайт на каждую перерисовку; если сайт не ответил — остаётся
   * последняя известная тема или ничего, и панель не ломается.
   * @param force - перечитать, не глядя на кэш.
   * @returns `{ colors }` или `undefined`.
   */
  async nodeTheme(force = false) {
    const now = Date.now()
    if (!force && this.nodeThemeCache !== undefined && now - this.nodeThemeCache.at < NODE_THEME_TTL) {
      return this.nodeThemeCache.value
    }
    try {
      const response = await fetch(`${KASHLAK_LANG_URL}?_cb=${now}`)
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      const colors = themeFromSaitikLang(await response.text())
      const value = colors === undefined ? undefined : { colors }
      this.nodeThemeCache = { at: now, value }
      return value
    } catch (error) {
      this.ctx.logger?.warn?.(`festral: тема узла не прочитана: ${error.message}`)
      return this.nodeThemeCache?.value
    }
  }

  /**
   * Лицо хаба: видео Кашлак или его постер.
   *
   * Байты отдаются сырыми, как кадр: браузеру нужен поток, а не base64 в JSON.
   * Видео лежит в плагине, поэтому видно в любой рабочей области, а не только
   * в той, где живёт Кашлак.
   * @param name - имя файла (`kashlak.mp4` или `kashlak-poster.webp`).
   * @returns буфер и тип.
   */
  async hubFaceBytes(name) {
    const asset = ASSETS.get(String(name ?? '').trim())
    if (asset === undefined) {
      throw new FestralError('festral/no-face', `Нет лица хаба: ${name}`)
    }
    try {
      const bytes = await readFile(join(ASSET_DIR, asset.file))
      return { bytes, type: asset.type }
    } catch (error) {
      throw new FestralError('festral/no-face', `Лицо хаба не прочитано: ${error.message}`)
    }
  }

  /**
   * Байты кадра хаба для панели.
   * @param sessionId - сессия.
   * @param name - имя файла в хабе.
   * @returns буфер и тип.
   */
  async hubPhotoBytes(sessionId, name, thumbnail = false) {
    const root = this.workspaceOf(sessionId)
    const binding = await this.readBinding(root)
    if (binding === undefined) {
      throw new FestralError('festral/not-bound', 'Рабочая область не привязана к Фестралу')
    }
    const catalogRoot = inside(root, join(root, binding.каталог ?? '.'))
    const dir = join(catalogRoot, HUB_DIR, SRC_DIR)
    if (basename(name) !== name || !isImage(name)) {
      throw new FestralError('festral/no-photo', `Не кадр хаба: ${name}`)
    }
    const path = join(dir, name)
    if (thumbnail) {
      const file = await hubThumb(path, true)
      return { bytes: await readFile(file), type: 'image/webp' }
    }
    const extension = extname(path).toLowerCase()
    const bytes = await readFile(path)
    const type = extension === '.jpg' || extension === '.jpeg'
      ? 'image/jpeg'
      : extension === '.webp'
        ? 'image/webp'
        : extension === '.bmp'
          ? 'image/bmp'
          : 'image/png'
    return { bytes, type }
  }

  /** Путь к хранилищу текстов объекта: `тексты.json` в папке объекта. */
  textsPath(dir) {
    return join(dir, TEXTS_FILE)
  }

  /** Путь к хранилищу текстов хаба — рядом с привязкой, не в папке хаба. */
  hubTextsPath(root) {
    return join(root, BIND_DIR, HUB_TEXTS_FILE)
  }

  /**
   * Прочитать хранилище распознанных текстов.
   *
   * Формат — карта `id → { файл, текст, модель, когда }`. Ключ — короткий id
   * кадра, поэтому переименование файла текст не теряет. Битый JSON не валит
   * чтение: он возвращается пустым и перезаписывается при следующей записи.
   * @param file - путь к файлу.
   * @returns карта текстов.
   */
  async readTexts(file) {
    let raw
    try {
      raw = await readFile(file, 'utf8')
    } catch (error) {
      if (error.code === 'ENOENT') return {}
      throw error
    }
    try {
      const parsed = JSON.parse(raw)
      return parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
    } catch (error) {
      this.ctx.logger?.warn?.(`festral: тексты не разобраны (${file}): ${error.message}`)
      return {}
    }
  }

  /** Записать хранилище текстов целиком. */
  async writeTexts(file, texts) {
    await mkdir(dirname(file), { recursive: true })
    await writeFile(file, JSON.stringify(texts, null, 2) + '\n', 'utf8')
  }

  /**
   * Вызвать зрячую модель и вернуть распознанный текст.
   *
   * Модель задаётся явно, карточкой объекта (`модель_текста`) или умолчанием
   * `ocrModel`. Ответ читается из `choices[0].message.content`; если провайдер
   * вернул ошибку внутри успешного JSON, это тоже ошибка, а не пустой текст.
   * @param file - путь к кадру.
   * @param model - идентификатор модели.
   * @returns `{ текст, модель, стоимость, мс }`.
   */
  async recognize(file, model) {
    const key = await this.routerKey()
    if (key === undefined) throw new FestralError('festral/no-key', 'Нет ключа RouterAI')
    // Кадр уменьшается перед отправкой: исходники бывают 3000×4000 и весят
    // несколько мегабайт. В base64 такой кадр модель обрабатывает дольше
    // 90 секунд и отвечает таймаутом, хотя на 1600 px читает те же таблички за
    // секунды и дешевле. Масштаб только уменьшает; ориентацию выравнивает
    // `rotate()` по EXIF.
    let bytes
    let mime = 'image/jpeg'
    try {
      const sharp = await loadSharp()
      bytes = await sharp(await readFile(file))
        .rotate()
        .resize(1600, 1600, { fit: 'inside', withoutEnlargement: true })
        .jpeg({ quality: 86 })
        .toBuffer()
    } catch {
      // Без sharp — отправляем оригинал как есть; тип по расширению.
      const extension = extname(file).slice(1).toLowerCase()
      mime = extension === 'jpg' || extension === 'jpeg'
        ? 'image/jpeg'
        : extension === 'webp' ? 'image/webp' : extension === 'bmp' ? 'image/bmp' : 'image/png'
      bytes = await readFile(file)
    }
    const started = Date.now()
    const response = await fetch(`${this.config.baseURL ?? 'https://routerai.ru/api/v1'}/chat/completions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        max_tokens: 900,
        temperature: 0,
        messages: [{
          role: 'user',
          content: [
            { type: 'text', text: OCR_PROMPT },
            { type: 'image_url', image_url: { url: `data:${mime};base64,${bytes.toString('base64')}` } },
          ],
        }],
      }),
      // 1600 px обычно обрабатывается за 2–20 с, но провайдер бывает занят:
      // 120 с — предел ожидания одного кадра.
      signal: AbortSignal.timeout(120000),
    })
    const raw = await response.text()
    let payload
    try {
      payload = JSON.parse(raw)
    } catch {
      throw new FestralError('festral/ocr-failed', `Распознавание: HTTP ${response.status}, не JSON: ${raw.slice(0, 200)}`)
    }
    if (!response.ok) {
      throw new FestralError('festral/ocr-failed', `Распознавание: HTTP ${response.status}: ${raw.slice(0, 300)}`)
    }
    if (payload.error !== undefined) {
      // Провайдер иногда отдаёт HTTP 200 с объектом ошибки внутри ответа.
      throw new FestralError('festral/ocr-failed', `Распознавание: ${String(payload.error.message ?? JSON.stringify(payload.error)).slice(0, 300)}`)
    }
    const content = payload.choices?.[0]?.message?.content
    const rawText = Array.isArray(content)
      ? content.map(part => (typeof part === 'string' ? part : part?.text ?? '')).join('\n')
      : typeof content === 'string' ? content : ''
    // Модель нередко отвечает невидимым символом вместо пустой строки —
    // «текста нет» должно быть именно пустым.
    const text = rawText
      .replace(/^\s*```\s*/u, '')
      .replace(/\s*```\s*$/u, '')
      .replace(/[\u200b\u200c\u200d\ufeff]/gu, '')
      .trim()
    return {
      text,
      model,
      cost: Number(payload.usage?.cost ?? 0),
      ms: Date.now() - started,
      usage: payload.usage ?? {},
    }
  }

  /**
   * Распознать текст на кадрах объекта и сохранить его.
   *
   * Текст пишется в `тексты.json` рядом с карточкой; ключ — короткий id, поэтому
   * переименование кадра его не теряет. Уже распознанные кадры по умолчанию не
   * пересчитываются (`force` — пересчитать). Ошибка одного кадра не прячет
   * остальные: она попадает в `failed`.
   * @param sessionId - сессия.
   * @param folder - папка объекта.
   * @param options - `photos` (имена; пусто — все), `model`, `force`.
   * @returns распознанные тексты, стоимость и неудачи.
   */
  async recognizePhotos(sessionId, folder, options = {}) {
    this.assertNotHub(folder)
    const root = this.workspaceOf(sessionId)
    const dir = inside(root, join(root, folder))
    const card = await this.readObjectAt(dir)
    if (card === undefined) {
      throw new FestralError('festral/no-object', `Объект «${folder}» не найден`)
    }
    const photos = await this.photosOf(dir)
    const wanted = Array.isArray(options.photos) && options.photos.length > 0
      ? photos.filter(photo => options.photos.includes(photo.name))
      : photos
    const model = [options.model, card.data['модель_текста'], this.config.ocrModel]
      .find(candidate => typeof candidate === 'string' && candidate.trim() !== '')
      .trim()
    const file = this.textsPath(dir)
    const texts = await this.readTexts(file)
    const done = []
    const failed = []
    let total = 0
    for (const photo of wanted) {
      const known = texts[photo.id]
      if (options.force !== true && typeof known?.текст === 'string' && known['файл'] === photo.name) {
        done.push({ id: photo.id, name: photo.name, text: known['текст'], model: known['модель'], cached: true, cost: 0 })
        continue
      }
      try {
        const result = await this.recognize(photo.original, model)
        total += result.cost
        texts[photo.id] = {
          файл: photo.name,
          текст: result.text,
          модель: result.model,
          когда: new Date().toISOString(),
          стоимость: result.cost,
        }
        done.push({ id: photo.id, name: photo.name, text: result.text, model: result.model, cached: false, cost: result.cost })
        await this.writeTexts(file, texts)
      } catch (error) {
        failed.push({ id: photo.id, name: photo.name, message: error instanceof Error ? error.message : String(error) })
      }
    }
    if (total > 0) {
      // Стоимость распознавания — отдельный счётчик: она не должна попадать в
      // «цену принятого кадра», иначе статистика генераций начнёт врать.
      const tally = card.data['счёт'] ?? (card.data['счёт'] = { генераций: 0, стоимость: 0, валюта: 'RUB' })
      const ocr = tally['распознавание'] ?? { кадров: 0, стоимость: 0 }
      ocr['кадров'] = (ocr['кадров'] ?? 0) + done.filter(item => item.cached === false).length
      ocr['стоимость'] = Math.round(((ocr['стоимость'] ?? 0) + total) * 100) / 100
      tally['распознавание'] = ocr
      await this.writeCard(dir, card.data, card.body)
    }
    if (done.some(item => item.cached === false)) {
      await this.appendLog(dir, {
        операция: 'распознавание_текста',
        модель: model,
        кадров: done.filter(item => item.cached === false).length,
        стоимость: Math.round(total * 100) / 100,
      })
    }
    return {
      folder,
      model,
      done: done.map(item => ({ ...item, text: item.text })),
      failed,
      total: Math.round(total * 100) / 100,
      texts,
    }
  }

  /**
   * Распознать текст на кадрах хаба.
   *
   * Хаб нельзя редактировать, но текст — не правка кадра: это заметка рядом с
   * привязкой (`тексты-хаба.json`). При переносе кадра в объект его текст
   * переносится в `тексты.json` нового объекта.
   * @param sessionId - сессия.
   * @param options - `photos` (имена; пусто — все), `model`, `force`.
   * @returns распознанные тексты, стоимость и неудачи.
   */
  async recognizeHubPhotos(sessionId, options = {}) {
    const root = this.workspaceOf(sessionId)
    const binding = await this.readBinding(root)
    if (binding === undefined) {
      throw new FestralError('festral/not-bound', 'Рабочая область не привязана к Фестралу')
    }
    const catalogRoot = inside(root, join(root, binding.каталог ?? '.'))
    const hubDir = join(catalogRoot, HUB_DIR)
    const hubSource = join(hubDir, SRC_DIR)
    const photos = await this.hubPhotosOf(hubDir)
    const wanted = Array.isArray(options.photos) && options.photos.length > 0
      ? photos.filter(photo => options.photos.includes(photo.name))
      : photos
    const model = [options.model, this.config.ocrModel]
      .find(candidate => typeof candidate === 'string' && candidate.trim() !== '')
      .trim()
    const file = this.hubTextsPath(root)
    const texts = await this.readTexts(file)
    const done = []
    const failed = []
    let total = 0
    for (const photo of wanted) {
      const known = texts[photo.name]
      if (options.force !== true && typeof known?.текст === 'string') {
        done.push({ name: photo.name, text: known['текст'], model: known['модель'], cached: true, cost: 0 })
        continue
      }
      try {
        const result = await this.recognize(join(hubSource, photo.name), model)
        total += result.cost
        texts[photo.name] = {
          имя: photo.name,
          текст: result.text,
          модель: result.model,
          когда: new Date().toISOString(),
          стоимость: result.cost,
        }
        done.push({ name: photo.name, text: result.text, model: result.model, cached: false, cost: result.cost })
        await this.writeTexts(file, texts)
      } catch (error) {
        failed.push({ name: photo.name, message: error instanceof Error ? error.message : String(error) })
      }
    }
    return { model, done, failed, total: Math.round(total * 100) / 100, texts }
  }

  /**
   * Прочитать тексты кадров объекта.
   * @param sessionId - сессия.
   * @param folder - папка объекта.
   * @returns карта id → текст.
   */
  async objectTexts(sessionId, folder) {
    const root = this.workspaceOf(sessionId)
    const dir = inside(root, join(root, folder))
    const texts = await this.readTexts(this.textsPath(dir))
    return { folder, texts }
  }

  /**
   * Поиск по всем распознанным текстам.
   *
   * Поиск идёт по `тексты.json` каждого объекта и по текстам хаба. Строка
   * ищется как подстрока без учёта регистра и ё/е; совпадение в имени кадра или
   * в адресе объекта тоже попадает в выдачу, чтобы по номеру дома находился и
   * кадр с нераспознанной табличкой.
   * @param sessionId - сессия.
   * @param query - строка поиска.
   * @returns совпадения по объектам и хабу.
   */
  async searchTexts(sessionId, query) {
    const needle = String(query ?? '').trim().toLocaleLowerCase('ru')
    if (needle === '') return { query: '', matches: [], empty: true }
    const norm = value => String(value ?? '').toLocaleLowerCase('ru').replace(/ё/gu, 'е')
    const wanted = norm(needle)
    const listing = await this.listObjects(sessionId)
    if (listing.bound !== true) return { query: needle, matches: [], objects: [], hub: [] }
    const matches = []
    for (const item of listing.objects) {
      const dir = inside(listing.root, item.path)
      const texts = await this.readTexts(this.textsPath(dir))
      const card = await this.readObjectAt(dir)
      const address = norm(`${item.title} ${item.address} ${card?.data['координаты'] ?? ''}`)
      // Кадры в корзине не показываются в поиске: человек их убрал.
      const visible = new Map((await this.photosOf(dir)).map(photo => [photo.id, photo]))
      for (const [id, entry] of Object.entries(texts)) {
        if (!visible.has(id)) continue
        const haystack = norm(`${entry?.['текст'] ?? ''} ${entry?.['файл'] ?? ''}`)
        if (haystack.includes(wanted)) {
          matches.push({
            folder: item.folder, title: item.title, id, photo: entry?.['файл'] ?? null,
            text: entry?.['текст'] ?? '', model: entry?.['модель'] ?? null, kind: 'text',
          })
        }
      }
      if (address.includes(wanted)) {
        for (const photo of visible.values()) {
          if (!texts[photo.id]?.['текст']) {
            matches.push({
              folder: item.folder, title: item.title, id: photo.id, photo: photo.name,
              text: '', model: null, kind: 'address',
            })
          }
        }
      }
    }
    const root = listing.root
    const hubTexts = await this.readTexts(this.hubTextsPath(root))
    const hubNames = new Set(await this.namesIn(join(listing.catalogRoot, HUB_DIR, SRC_DIR)))
    for (const entry of Object.values(hubTexts)) {
      if (!hubNames.has(entry?.['имя'])) continue
      if (norm(`${entry?.['текст'] ?? ''} ${entry?.['имя'] ?? ''}`).includes(wanted)) {
        matches.push({
          folder: HUB_DIR, title: HUB_DIR, id: null, photo: entry?.['имя'] ?? null,
          text: entry?.['текст'] ?? '', model: entry?.['модель'] ?? null, kind: 'hub',
        })
      }
    }
    return { query: needle, matches, objects: [...new Set(matches.map(item => item.folder))], hub: matches.filter(item => item.kind === 'hub') }
  }

  /**
   * Создать папку хаба (исходники), если её нет.
   * @param sessionId - сессия.
   * @returns путь хаба.
   */
  async ensureHub(sessionId) {
    const root = this.workspaceOf(sessionId)
    const binding = await this.readBinding(root)
    if (binding === undefined) {
      throw new FestralError('festral/not-bound', 'Рабочая область не привязана к Фестралу')
    }
    const catalogRoot = inside(root, join(root, binding.каталог ?? '.'))
    const dir = join(catalogRoot, HUB_DIR)
    await mkdir(join(dir, SRC_DIR), { recursive: true })
    return dir
  }

  /**
   * Перенести кадры из хаба в объект.
   *
   * Это единственное изменение, которое хаб допускает: кадр уходит из хаба в
   * `исходники/` объекта и получает там следующий короткий id. Файл не
   * копируется, а переносится: хаб — место сортировки, а не склад дублей.
   * @param sessionId - сессия.
   * @param photos - имена кадров в хабе.
   * @param folder - объект-получатель; без него — создать новый.
   * @param name - название нового объекта.
   * @param address - адрес нового объекта.
   * @returns что перенесено и куда.
   */
  async moveHubPhotos(sessionId, photos, folder, name, address) {
    const root = this.workspaceOf(sessionId)
    const binding = await this.readBinding(root)
    if (binding === undefined) {
      throw new FestralError('festral/not-bound', 'Рабочая область не привязана к Фестралу')
    }
    const catalogRoot = inside(root, join(root, binding.каталог ?? '.'))
    const hubDir = join(catalogRoot, HUB_DIR)
    const list = (Array.isArray(photos) ? photos : [])
      .map(item => String(item ?? ''))
      .filter(item => item !== '')
    if (list.length === 0) {
      throw new FestralError('festral/no-photos', 'Не выбрано ни одного кадра')
    }

    // Объект-получатель: существующий или новый из этих же кадров.
    let targetFolder = typeof folder === 'string' && folder.trim() !== '' ? folder.trim() : ''
    if (targetFolder === '') {
      const title = String(name ?? '').trim()
      if (title === '') {
        throw new FestralError('festral/bad-name', 'Название нового объекта пустое')
      }
      const created = await this.createObject(sessionId, title, String(address ?? '').trim())
      targetFolder = created.folder
    } else {
      const targetDir = inside(root, join(catalogRoot, targetFolder))
      if ((await this.readObjectAt(targetDir)) === undefined) {
        throw new FestralError('festral/no-object', `Объект «${targetFolder}» не найден`)
      }
      if (targetFolder.toLowerCase() === HUB_DIR.toLowerCase()) {
        throw new FestralError('festral/bad-name', 'Нельзя переносить кадры в сам хаб')
      }
    }

    const targetDir = inside(root, join(catalogRoot, targetFolder))
    const sourceDir = join(targetDir, SRC_DIR)
    await mkdir(sourceDir, { recursive: true })
    const existing = await this.namesIn(sourceDir)
    let next = 1
    for (const item of existing) {
      const id = idOf(item)
      if (id !== undefined) next = Math.max(next, Number(id) + 1)
    }

    const moved = []
    const skipped = []
    // Распознанные тексты кадров хаба переезжают вместе с кадрами: старый id
    // кадра в хабе уступает новому id в объекте, поэтому ключ меняется.
    const hubTextsFile = this.hubTextsPath(root)
    const hubTexts = await this.readTexts(hubTextsFile)
    const objectTextsFile = this.textsPath(targetDir)
    const objectTexts = await this.readTexts(objectTextsFile)
    let textsChanged = false
    for (const name of list) {
      // Только имя файла: путь из браузера не принимаем.
      if (basename(name) !== name || !isImage(name)) {
        skipped.push({ name, reason: 'не кадр хаба' })
        continue
      }
      const from = join(hubDir, SRC_DIR, name)
      try {
        await stat(from)
      } catch {
        skipped.push({ name, reason: 'файла нет в хабе' })
        continue
      }
      const id = String(next).padStart(3, '0')
      next += 1
      // Название кадра в хабе уже начинается со своего id («001-дом»).
      // В объекте id будет новым, поэтому старый из названия убираем.
      const title = safeStem(titleOf(name))
      const targetName = `${id}-${title}${extname(name).toLowerCase()}`
      try {
        await rename(from, join(sourceDir, targetName))
        moved.push({ from: name, to: targetName })
        const carried = hubTexts[name]
        if (carried !== undefined) {
          objectTexts[id] = {
            файл: targetName,
            текст: carried['текст'] ?? '',
            модель: carried['модель'] ?? null,
            когда: carried['когда'] ?? new Date().toISOString(),
            стоимость: carried['стоимость'] ?? 0,
          }
          delete hubTexts[name]
          textsChanged = true
        }
      } catch (error) {
        skipped.push({ name, reason: error.message })
      }
    }
    if (textsChanged) {
      await this.writeTexts(hubTextsFile, hubTexts)
      await this.writeTexts(objectTextsFile, objectTexts)
    }
    await this.refreshCard(targetDir)
    return { folder: targetFolder, moved, skipped }
  }

  /**
   * Карта объектов: координаты каждого дома.
   *
   * Координаты берутся из карточки (`координаты`), а если там пусто — из
   * EXIF первого исходника. Это не геокодер: точка — место съёмки, а не
   * крыша дома, поэтому панель показывает её как ориентир.
   * @param sessionId - сессия.
   * @returns маркеры объектов.
   */
  // Geometry belongs to the object folder. No global scene or shared list of buildings.
  async worldProject(sessionId) {
    const data = await this.mapObjects(sessionId)
    const root = this.workspaceOf(sessionId)
    const binding = await this.readBinding(root)
    if (!binding) throw new Error('Сначала привяжите каталог Фестрала')
    const catalog = inside(root, join(root, binding.каталог ?? '.'))
    const warnings = []
    for (const m of [...data.markers,...data.missing]) {
      try {
        const file = inside(catalog,join(catalog,m.folder,'модель-3d.json'))
        m.model = worldModel(JSON.parse(await readFile(file,'utf8')))
      } catch (e) {
        if(e.code !== 'ENOENT') warnings.push('Проверьте модель «'+m.title+'»')
      }
    }
    let terrain
    try {
      const file = join(root,BIND_DIR,'рельеф.json')
      if ((await stat(file)).size > 12000000) throw Error('Слишком большая сетка')
      const d = JSON.parse(await readFile(file,'utf8'))
      if (!Number.isInteger(d.cols)||!Number.isInteger(d.rows)||d.cols<2||d.rows<2||
          d.cols*d.rows>250000||!Array.isArray(d.heights)||d.heights.length!==d.cols*d.rows||
          !d.heights.every(v=>v===null||(Number.isFinite(v)&&Math.abs(v)<120000))||
          ![d.origin.lat,d.origin.lon,d.step,d.x0,d.z0].every(Number.isFinite)||
          Math.abs(d.origin.lat)>90||Math.abs(d.origin.lon)>180||d.step<=0||d.step>500||
          (d.roads!=null&&(!Array.isArray(d.roads)||d.roads.length>20000||!d.roads.every(r=>
            Array.isArray(r)&&r.length===5&&r.every(Number.isFinite)&&r[4]>0&&r[4]<100&&Math.hypot(r[2]-r[0],r[3]-r[1])<2000))))
        throw Error('Некорректная сетка')
      terrain = {...d,roads:d.roads||[]}
    } catch(e) { if(e.code!=='ENOENT') warnings.push('Проверьте .фестрал/рельеф.json') }
    return {...data,terrain,warnings,planVersion:1,heritageVersion:1,interiorVersion:1,mixedVersion:1,classicVersion:1,furnitureVersion:1,eveningVersion:1}
  }

  async saveWorldModel(sessionId, folder, model) {
    const value = worldModel(model)
    const listing = await this.listObjects(sessionId)
    const item = listing.objects.find(i=>i.folder===folder)
    if (!item) throw new Error('Нет такого объекта в проекте')
    const file = inside(listing.root,join(item.path,'модель-3d.json'))
    const tmp = file+'.'+randomUUID()+'.tmp'
    await writeFile(tmp,JSON.stringify(value,null,2)+'\n',{flag:'wx'})
    try { await rename(tmp,file) } finally { await rm(tmp,{force:true}) }
    return value
  }



  async mapObjects(sessionId) {
    const listing = await this.listObjects(sessionId)
    const markers = []
    const missing = []
    for (const item of listing.objects) {
      const dir = inside(listing.root, item.path)
      const card = await this.readObjectAt(dir)
      let point = parseCoords(card?.data['координаты'])
      let source = point === undefined ? null : 'card'
      if (point === undefined) {
        const names = (await this.namesIn(join(dir, SRC_DIR))).filter(isImage).sort()
        for (const name of names) {
          try {
            point = await gpsFromFile(join(dir, SRC_DIR, name))
          } catch { /* битый кадр не мешает остальным */ }
          if (point !== undefined) { source = 'exif'; break }
        }
      }
      if (point === undefined) {
        missing.push({ folder: item.folder, title: item.title })
        continue
      }
      markers.push({
        folder: item.folder,
        title: item.title,
        address: item.address,
        photos: item.photos,
        lat: Number(point.lat.toFixed(6)),
        lon: Number(point.lon.toFixed(6)),
        source,
      })
    }
    return { bound: listing.bound, catalogRoot: listing.catalogRoot ?? null, markers, missing }
  }

  /**
   * Запомнить координаты объекта в карточке.
   * @param sessionId - сессия.
   * @param folder - папка объекта.
   * @param lat - широта.
   * @param lon - долгота.
   */
  async setObjectCoordinates(sessionId, folder, lat, lon) {
    this.assertNotHub(folder)
    const root = this.workspaceOf(sessionId)
    const binding = await this.readBinding(root)
    const catalog = inside(root,join(root,binding?.каталог ?? '.'))
    const dir = inside(catalog,join(catalog,folder))
    const card = await this.readObjectAt(dir)
    if (card === undefined) {
      throw new FestralError('festral/no-object', `Объект «${folder}» не найден`)
    }
    const latitude = Number(lat)
    const longitude = Number(lon)
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)
      || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) {
      throw new FestralError('festral/bad-coordinates', 'Координаты должны быть в диапазоне широты ±90 и долготы ±180')
    }
    card.data['координаты'] = formatCoords(latitude, longitude)
    await this.writeCard(dir, card.data, card.body)
    return { folder, coordinates: card.data['координаты'], lat: latitude, lon: longitude }
  }

  /**
   * Запомнить адрес объекта в карточке.
   * @param sessionId - сессия.
   * @param folder - папка объекта.
   * @param address - адрес.
   */
  async setObjectAddress(sessionId, folder, address) {
    this.assertNotHub(folder)
    const root = this.workspaceOf(sessionId)
    const dir = inside(root, join(root, folder))
    const card = await this.readObjectAt(dir)
    if (card === undefined) {
      throw new FestralError('festral/no-object', `Объект «${folder}» не найден`)
    }
    card.data['адрес'] = String(address ?? '').trim()
    await this.writeCard(dir, card.data, card.body)
    return { folder, address: card.data['адрес'] }
  }

  /**
   * План раскладки хаба по домам.
   *
   * Кадр с GPS относится к ближайшему историческому дому (деревянному,
   * малоэтажному или помеченному historic в OSM), в пределах 60 метров.
   * Если такого рядом нет — к ближайшему зданию с номером. Это именно
   * эвристика: она даёт кандидата, а не доказательство. Результат без
   * `apply` только показывает план и ничего не двигает.
   * @param sessionId - сессия.
   * @param options - `apply`: перенести кадры и создать объекты.
   */
  async sortHub(sessionId, options = {}) {
    const apply = options.apply === true
    const root = this.workspaceOf(sessionId)
    const binding = await this.readBinding(root)
    if (binding === undefined) {
      throw new FestralError('festral/not-bound', 'Рабочая область не привязана к Фестралу')
    }
    const catalogRoot = inside(root, join(root, binding.каталог ?? '.'))
    const hubDir = join(catalogRoot, HUB_DIR)
    const photos = await this.hubPhotosOf(hubDir)
    if (photos.length === 0) {
      return { bound: true, plan: [], unmatched: [], applied: false, moved: 0, created: [] }
    }
    const located = []
    const unmatched = []
    for (const photo of photos) {
      let point
      try {
        point = await gpsFromFile(photo.path)
      } catch { /* нет EXIF — кадр остаётся человеку */ }
      if (point === undefined) unmatched.push({ photo: photo.name, reason: 'нет GPS в EXIF' })
      else located.push({ photo, point })
    }
    if (located.length === 0) {
      return { bound: true, plan: [], unmatched, applied: false, moved: 0, created: [] }
    }

    const lats = located.map(item => item.point.lat)
    const lons = located.map(item => item.point.lon)
    const bounds = {
      south: Math.min(...lats) - 0.002,
      north: Math.max(...lats) + 0.002,
      west: Math.min(...lons) - 0.002,
      east: Math.max(...lons) + 0.002,
    }
    const query = `[out:json][timeout:60];way["building"]["addr:housenumber"](${bounds.south},${bounds.west},${bounds.north},${bounds.east});out geom tags;`
    const payload = await overpass(query)
    const buildings = []
    for (const way of payload.elements ?? []) {
      const tags = way.tags ?? {}
      if (!Array.isArray(way.geometry) || way.geometry.length < 3) continue
      if (!tags['addr:housenumber'] || !tags['addr:street']) continue
      const levels = Number(tags['building:levels'])
      const old = tags['building:material'] === 'wood'
        || tags.historic !== undefined
        || tags.building === 'house'
        || (Number.isFinite(levels) && levels > 0 && levels <= 3)
      buildings.push({
        way, tags,
        title: houseTitle(tags['addr:street'], tags['addr:housenumber']),
        address: houseAddress(tags['addr:street'], tags['addr:housenumber']),
        center: polygonCenter(way.geometry),
        old,
        levels: Number.isFinite(levels) ? levels : null,
        name: tags.name ?? null,
      })
    }
    const groups = new Map()
    for (const { photo, point } of located) {
      const near = buildings
        .map(building => ({ building, distance: distanceToOutline(point, building.way.geometry) }))
        .filter(candidate => candidate.distance <= 60)
        .sort((left, right) => left.distance - right.distance)
      if (near.length === 0) {
        unmatched.push({ photo: photo.name, reason: 'рядом нет домов с адресом в OSM' })
        continue
      }
      const historical = near.find(candidate => candidate.building.old)
      const chosen = historical ?? near[0]
      const key = chosen.building.title
      let group = groups.get(key)
      if (group === undefined) {
        group = {
          title: chosen.building.title,
          address: chosen.building.address,
          name: chosen.building.name,
          lat: chosen.building.center.lat,
          lon: chosen.building.center.lon,
          photos: [],
          confidence: 'gps',
        }
        groups.set(key, group)
      }
      group.photos.push({
        photo: photo.name,
        distance: Math.round(chosen.distance),
        old: chosen.building.old,
        levels: chosen.building.levels,
      })
    }

    const plan = [...groups.values()]
      .map(group => ({
        ...group,
        lat: Number(group.lat.toFixed(6)),
        lon: Number(group.lon.toFixed(6)),
        photos: group.photos.sort((a, b) => a.photo.localeCompare(b.photo)),
      }))
      .sort((a, b) => a.title.localeCompare(b.title, 'ru', { numeric: true }))
    if (!apply) {
      return {
        bound: true,
        plan,
        unmatched,
        applied: false,
        moved: 0,
        created: [],
        note: 'План без переноса: дома выбраны по ближайшему историческому зданию OSM. Проверьте адреса перед apply.',
      }
    }

    let moved = 0
    const created = []
    const skipped = []
    const listing = await this.listObjects(sessionId)
    for (const group of plan) {
      // Имя папки у людей бывает и «Волкова-42», и «Волкова 42»: сводим
      // пробелы, дефисы и регистр, иначе раскладка создаст дубль дома.
      const norm = value => String(value ?? '').toLowerCase()
        .replace(/[‐‑‒–—-]+/gu, ' ').replace(/\s+/gu, ' ').trim()
      const wanted = norm(group.title)
      let target = listing.objects.find(item => norm(item.title) === wanted || norm(item.folder) === wanted)
      let folder
      if (target === undefined) {
        const made = await this.createObject(sessionId, group.title, group.address)
        folder = made.folder
        created.push(folder)
        const dir = inside(root, join(catalogRoot, folder))
        const card = await this.readObjectAt(dir)
        if (card !== undefined) {
          card.data['координаты'] = formatCoords(group.lat, group.lon)
          if (group.name) card.data['подпись_дома'] = group.name
          await this.writeCard(dir, card.data, card.body)
        }
      } else {
        folder = target.folder
        const dir = inside(root, join(catalogRoot, folder))
        const card = await this.readObjectAt(dir)
        if (card !== undefined && parseCoords(card.data['координаты']) === undefined) {
          card.data['координаты'] = formatCoords(group.lat, group.lon)
          await this.writeCard(dir, card.data, card.body)
        }
      }
      const result = await this.moveHubPhotos(sessionId, group.photos.map(item => item.photo), folder)
      moved += result.moved.length
      for (const item of result.skipped) skipped.push(item)
    }
    return { bound: true, plan, unmatched, applied: true, moved, created, skipped }
  }

  /** Прочитать карточку по папке объекта; `undefined`, если её нет. */
  async readObjectAt(dir) {
    try {
      const text = await readFile(join(dir, CARD_FILE), 'utf8')
      const card = parseCard(text)
      // Карточку могла испортить прежняя версия плагина: чистим при чтении.
      return { data: dropCorrupted(card.data), body: card.body }
    } catch (error) {
      if (error.code === 'ENOENT') return undefined
      throw error
    }
  }

  /**
   * Один объект целиком: карточка, кадры, счёт.
   * @param sessionId - сессия.
   * @param folder - папка объекта.
   * @returns данные карточки и состояние кадров.
   */
  async objectDetail(sessionId, folder) {
    const root = this.workspaceOf(sessionId)
    const dir = inside(root, join(root, folder))
    const card = await this.readObjectAt(dir)
    if (card === undefined) {
      throw new FestralError('festral/no-object', `Объект «${folder}» не найден`)
    }
    const allPhotos = await this.photosOf(dir,true)
    const photos=allPhotos.filter(p=>!p.deletedAt)
    // История по каждому кадру: панель показывает её под фотографией.
    const log = await this.readLog(dir)
    // Цена принятого кадра — честная цифра, а не цена попытки.
    const accepted = await this.acceptedPrice(dir)
    // Сколько исходников и сколько кадров с вариантами — раньше одно число
    // выдавалось за другое, и карточка врала.
    const withVariants = photos.filter(photo => photo.variants.length > 0).length
    // Модель, которая реально будет использована: из карточки либо умолчание.
    const cardModel = card.data['модель']
    const effectiveModel = typeof cardModel === 'string' && cardModel.trim() !== ''
      ? cardModel.trim()
      : this.config.defaultModel
    const texts = await this.readTexts(this.textsPath(dir))
    const textModel = [card.data['модель_текста'], this.config.ocrModel]
      .find(candidate => typeof candidate === 'string' && candidate.trim() !== '')
    return {
      folder,
      path: dir,
      title: text(card.data['название'], folder),
      address: text(card.data['адрес'], ''),
      coordinates: text(card.data['координаты'], ''),
      status: text(card.data['статус'], 'черновик'),
      created: typeof card.data['создан'] === 'string' ? card.data['создан'] : null,
      tally: card.data['счёт'] ?? { генераций: 0, стоимость: 0, валюта: 'RUB' },
      model: effectiveModel,
      ocrModel: textModel,
      overlay: card.data['надпись'] ?? {},
      notes: text(card.body, ''),
      log,
      texts,
      // Раздельные счётчики: исходники и кадры с вариантами — разные числа.
      counts: { originals: photos.length, withVariants, accepted: accepted.accepted },
      trashPreview:true,
      trash:allPhotos.flatMap(p=>p.deletedAt?[{id:p.id,name:p.name}]:p.removedVariants.map(variant=>({id:p.id,name:p.name,variant}))),
      supportsRunSources:true,
      supportsChooseOriginal:true,
      price: accepted,
      photos: photos.map(photo => ({
        id: photo.id,
        name: photo.name,
        title: photo.title,
        // Распознанный текст кадра, если он уже есть.
        text: texts[photo.id]?.['текст'] ?? null,
        textModel: texts[photo.id]?.['модель'] ?? null,
        // В браузер уходят только флаги и имена, а сами байты — отдельным запросом.
        hasResult: photo.chosen !== undefined,
        original: photo.original,
        result: photo.result ?? null,
        chosen: photo.chosen ?? null,
        // Явно ли человек выбрал основу. Панель показывает разницу, чтобы
        // «взято по умолчанию» не выглядело как решение человека.
        sourceOriginal:photo.sourceOriginal,
        chosenExplicit: photo.chosenExplicit === true,
        marks: photo.marks ?? {},
        // Все варианты генерации — чтобы под кадром было из чего выбирать.
        variants: photo.variants.map(variant => ({
          name: variant.name,
          chosen: variant.name === photo.chosen,
          marks: photo.marks?.[variant.name] ?? {},
        })),
      })),
    }
  }

  /**
   * Запомнить выбранную модель в карточке объекта.
   * @param sessionId - сессия.
   * @param folder - папка объекта.
   * @param model - идентификатор модели.
   * @returns сохранённая модель.
   */
  async setModel(sessionId, folder, model) {
    this.assertNotHub(folder)
    const root = this.workspaceOf(sessionId)
    const dir = inside(root, join(root, folder))
    const card = await this.readObjectAt(dir)
    if (card === undefined) {
      throw new FestralError('festral/no-object', `Объект «${folder}» не найден`)
    }
    const clean = String(model ?? '').trim()
    if (clean === '') throw new FestralError('festral/no-model', 'Модель не указана')
    card.data['модель'] = clean
    await this.writeCard(dir, card.data, card.body)
    return { model: clean }
  }

  /**
   * Байты кадра для показа в панели.
   * @param sessionId - сессия.
   * @param folder - папка объекта.
   * @param photo - имя файла.
   * @param version - `original` или `result`.
   * @returns буфер и тип содержимого.
   */
  async photoBytes(sessionId, folder, photo, version, variant) {
    const root = this.workspaceOf(sessionId)
    const dir = inside(root, join(root, folder))
    const photos = await this.photosOf(dir, version === "trash")
    const entry = photos.find(candidate => candidate.name === photo)
    if (entry === undefined) {
      throw new FestralError('festral/no-photo', `Кадр не найден: ${photo}`)
    }
    // Конкретный вариант, выбранный вариант или оригинал — в этом порядке.
    const path = version === 'trash'
      ? (variant === undefined
          ? (entry.deletedAt ? entry.original : undefined)
          : (entry.removedVariants.includes(variant) ? join(dir, OUT_DIR, variant) : undefined))
      : version === 'result'
      ? (variant === undefined || variant === null
          ? entry.result
          : entry.variants.find(v=>v.name===variant)?.path)
      : entry.original
    if (path === undefined) {
      throw new FestralError('festral/no-result', `У кадра нет результата: ${photo}`)
    }
    // Тип — по расширению НАСТОЯЩЕГО файла: результат может быть png там, где
    // оригинал был webp, и выдавать его за webp нельзя.
    const extension = extname(path).toLowerCase()
    const bytes = await readFile(path)
    const type = extension === '.jpg' || extension === '.jpeg'
      ? 'image/jpeg'
      : extension === '.webp'
        ? 'image/webp'
        : extension === '.bmp'
          ? 'image/bmp'
          : 'image/png'
    return { bytes, type }
  }

  /**
   * Кадры объекта: имя, оригинал, результат.
   *
   * Пара ищется по имени БЕЗ расширения: модель возвращает png даже когда на
   * входе был webp или jpg, поэтому сравнение полных имён не находило результат
   * и панель показывала оригинал как необработанный.
   */
  async photosOf(dir, includeTrash=false) {
    let originals = await this.namesIn(join(dir, SRC_DIR))
    // Разовая миграция: кадры, добавленные до появления коротких id, получают
    // его по порядку. Имя меняется вместе с вариантами, чтобы пара не рвалась.
    if (originals.some(name => isImage(name) && idOf(name) === undefined)) {
      await this.migrateIds(dir)
      originals = await this.namesIn(join(dir, SRC_DIR))
    }
    const finished = await this.namesIn(join(dir, OUT_DIR))
    const card = await this.readObjectAt(dir)
    const meta = card?.data['кадры'] ?? {}
    // Имена кадров уже начинаются с короткого id («007-кухня.png»), поэтому id
    // читается из имени и переживает любую пересборку списка.
    const images = originals.filter(isImage).filter(n=>includeTrash||!meta[idOf(n)]?.['удалён_когда'])
    return images.map((name, index) => {
      const id = idOf(name) ?? String(index + 1).padStart(3, '0')
      const stem = basename(name, extname(name))
      const own = meta[id] ?? {}
      // Варианты — все файлы, чьё имя начинается с этого id и идёт в папке
      // готовых. Их может быть много: генерации повторяют, и каждый повтор
      // остаётся отдельным вариантом.
      const allVariants = finished
        .filter(candidate => isImage(candidate) && idOf(candidate) === id)
        .sort()
        .map(candidate => ({
          name: candidate,
          path: join(dir, OUT_DIR, candidate),
          selected: own['выбран'] === candidate,
        }))
      const hidden=own['удалённые_версии']??{}
      const variants=allVariants.filter(v=>!hidden[v.name])
      const removedVariants=allVariants.filter(v=>hidden[v.name]).map(v=>v.name)
      // Выбор бывает двух видов, и их нельзя путать:
      //  - `выбран` — человек нажал «Выбрать», это его решение;
      //  - `по умолчанию` — вариантов несколько, а выбора нет, поэтому берём
      //    самый свежий. Иначе обработанный кадр нельзя доработать: панель
      //    считает, что основа не выбрана, и блокирует отправку.
      const explicit = typeof own['выбран'] === 'string' && variants.some(item => item.name === own['выбран'])
        ? own['выбран']
        : undefined
      // Свежий — последний по номеру версии, а не по строке: v10 идёт после v2.
      const newest = [...variants].sort((left, right) => {
        const number = (name) => {
          const match = /-v(\d+)\.[^.]+$/iu.exec(name)
          return match === null ? -1 : Number(match[1])
        }
        return number(left.name) - number(right.name)
      }).at(-1)?.name
      const chosen = explicit ?? (own['основа']==='оригинал'?undefined:newest)
      return {
        id,
        name,
        stem,
        removedVariants,deletedAt:own['удалён_когда'],
        title: titleOf(name),
        original: join(dir, SRC_DIR, name),
        variants,
        chosen,
        sourceOriginal:own['основа'] === 'оригинал',
        chosenExplicit: explicit !== undefined,
        result: chosen === undefined ? undefined : join(dir, OUT_DIR, chosen),
        resultName: chosen,
        marks: own['оценки'] ?? {},
      }
    })
  }

  /**
   * Дать короткие id кадрам, добавленным до их появления.
   *
   * Имя кадра начинается с трёх цифр; старые файлы назывались как попало.
   * Переименовываем оригинал и все его варианты по одному правилу, чтобы пары
   * «оригинал → варианты» не развалились. Ошибка переименования одного файла
   * не мешает остальным.
   * @param dir - папка объекта.
   */
  async migrateIds(dir) {
    const originals = (await this.namesIn(join(dir, SRC_DIR))).filter(isImage)
    const finished = (await this.namesIn(join(dir, OUT_DIR))).filter(isImage)
    let next = 1
    for (const name of originals) {
      const existing = idOf(name)
      if (existing !== undefined) next = Math.max(next, Number(existing) + 1)
    }
    for (const name of originals) {
      if (idOf(name) !== undefined) continue
      const id = String(next).padStart(3, '0')
      next += 1
      const title = safeStem(basename(name, extname(name)))
      const extension = extname(name).toLowerCase()
      const target = `${id}-${title}${extension}`
      try {
        await rename(join(dir, SRC_DIR, name), join(dir, SRC_DIR, target))
      } catch {
        continue
      }
      // Варианты старых генераций назывались так же, как оригинал: переносим их
      // на тот же id, сохраняя номер варианта по порядку.
      let number = 0
      for (const variant of finished) {
        if (basename(variant, extname(variant)) !== basename(name, extname(name))) continue
        number += 1
        const suffix = variant === name ? '' : `-v${number}`
        try {
          await rename(
            join(dir, OUT_DIR, variant),
            join(dir, OUT_DIR, `${id}-${title}${suffix}` + extname(variant).toLowerCase()),
          )
        } catch { /* оставляем как есть */ }
      }
    }
  }

  /** Имена файлов в папке; пусто, если папки нет. */
  async namesIn(dir) {
    try {
      const entries = await readdir(dir, { withFileTypes: true })
      return entries.filter(entry => entry.isFile()).map(entry => entry.name)
    } catch (error) {
      if (error.code === 'ENOENT') return []
      throw error
    }
  }

  /**
   * Дописать одну запись журнала операций.
   *
   * Журнал — обычный JSONL рядом с карточкой: одна строка на операцию, только
   * дописывание. Так видно не только «что сейчас лежит в готовые», но и как
   * кадр к этому пришёл, сколько раз его чистили и сколько это стоило.
   * @param dir - папка объекта.
   * @param entry - запись операции.
   */
  async appendLog(dir, entry) {
    const line = JSON.stringify({
      когда: new Date().toISOString(),
      ...entry,
    }) + '\n'
    try {
      await appendFile(join(dir, LOG_FILE), line, 'utf8')
    } catch (error) {
      // Журнал не должен валить саму операцию: кадр уже готов, терять его из-за
      // записи истории нельзя.
      this.ctx.logger?.warn?.(`festral: журнал не записан: ${error.message}`)
    }
  }

  /**
   * Прочитать журнал объекта, свежие записи первыми.
   * @param dir - папка объекта.
   * @param photo - имя кадра; без него — весь журнал.
   * @returns записи в обратном порядке.
   */
  async readLog(dir, photo) {
    let text
    try {
      text = await readFile(join(dir, LOG_FILE), 'utf8')
    } catch (error) {
      if (error.code === 'ENOENT') return []
      throw error
    }
    const entries = []
    for (const line of text.split(/\r?\n/u)) {
      if (line.trim() === '') continue
      try {
        entries.push(JSON.parse(line))
      } catch {
        // Битая строка не должна прятать остальную историю.
      }
    }
    const filtered = photo === undefined
      ? entries
      : entries.filter(entry => entry.файл === photo || entry.результат === photo)
    return filtered.reverse()
  }

  /**
   * Создать объект: папку и карточку.
   * @param sessionId - сессия.
   * @param name - название (оно же имя папки).
   * @param address - адрес.
   * @returns созданный объект.
   */
  async createObject(sessionId, name, address) {
    const root = this.workspaceOf(sessionId)
    const binding = await this.readBinding(root)
    if (binding === undefined) {
      throw new FestralError('festral/not-bound', 'Рабочая область не привязана к Фестралу')
    }
    const clean = String(name ?? '').trim()
    if (clean === '') throw new FestralError('festral/bad-name', 'Название объекта пустое')
    if (clean.toLowerCase() === HUB_DIR.toLowerCase()) {
      throw new FestralError('festral/bad-name', '«Хаб» — стандартная папка сортировки, а не объект')
    }
    if (/[\\/:*?"<>|]/u.test(clean)) {
      throw new FestralError('festral/bad-name', 'В названии есть символы, недопустимые в имени папки')
    }
    const catalogRoot = inside(root, join(root, binding.каталог ?? '.'))
    const dir = inside(root, join(catalogRoot, clean))
    try {
      await stat(dir)
      throw new FestralError('festral/exists', `Объект «${clean}» уже есть`)
    } catch (error) {
      if (error.code !== 'ENOENT') throw error
    }
    await mkdir(join(dir, SRC_DIR), { recursive: true })
    await mkdir(join(dir, OUT_DIR), { recursive: true })
    const card = emptyCard(clean, String(address ?? '').trim())
    await writeFile(join(dir, CARD_FILE), buildCard(card, 'Заметки по объекту.'), 'utf8')
    return { folder: clean, path: dir, title: clean, address: card['адрес'], status: 'черновик' }
  }

  /**
   * Добавить фото в объект: скопировать в `исходники/`.
   * @param sessionId - сессия.
   * @param folder - папка объекта.
   * @param paths - абсолютные пути к файлам.
   * @returns добавленные и пропущенные.
   */
  async addPhotos(sessionId, folder, paths) {
    this.assertNotHub(folder)
    const root = this.workspaceOf(sessionId)
    const dir = inside(root, join(root, folder))
    const source = join(dir, SRC_DIR)
    await mkdir(source, { recursive: true })
    const existing = await this.namesIn(source)
    // Следующий свободный id: имена кадров начинаются с трёх цифр, по ним же
    // находятся варианты. Считаем максимум и добавляем единицу.
    let next = 1
    for (const name of existing) {
      const id = idOf(name)
      if (id !== undefined) next = Math.max(next, Number(id) + 1)
    }
    const added = []
    const skipped = []
    for (const path of paths ?? []) {
      const absolute = resolve(path)
      if (!isImage(absolute)) {
        skipped.push({ path: absolute, reason: 'не кадр по расширению' })
        continue
      }
      try {
        await stat(absolute)
      } catch {
        skipped.push({ path: absolute, reason: 'файла нет' })
        continue
      }
      // Имя кадра: короткий id и название из исходного имени файла.
      const id = String(next).padStart(3, '0')
      next += 1
      const title = safeStem(basename(absolute, extname(absolute)))
      const targetName = `${id}-${title}${extname(absolute).toLowerCase()}`
      await copyFile(absolute, join(source, targetName))
      added.push(targetName)
    }
    await this.refreshCard(dir)
    return { added, skipped }
  }

  /**
   * Открыть папку объекта в файловом менеджере системы.
   *
   * Запуск идёт через службу подпроцессов DSH, а не своим `cmd`: так команда
   * подчиняется тем же правилам, что и остальная система, и видна в её учёте.
   * @param sessionId - сессия.
   * @param folder - папка объекта.
   * @returns путь, который открыли.
   */
  async openFolder(sessionId, folder) {
    const root = this.workspaceOf(sessionId)
    const dir = inside(root, join(root, folder))
    // На Windows папку открывает explorer, на других системах — свой менеджер.
    //
    // `/select,` не используется намеренно: он лишь подсвечивает папку в уже
    // открытом окне родителя, и если такое окно есть, нового не появляется —
    // со стороны это выглядит как «кнопка ничего не делает». Открываем саму
    // папку: проводник показывает её содержимое, и это видно сразу.
    const argv = process.platform === 'win32'
      ? ['explorer.exe', dir]
      : process.platform === 'darwin'
        ? ['open', dir]
        : ['xdg-open', dir]

    // Запускаем сами, а не через службу подпроцессов DSH: та держит процесс
    // в фоне без окна, и «показать в папке» молча ничего не показывает.
    // Отсоединяем — окно должно жить после ответа службы, а не умирать вместе
    // с ним. Вывод не нужен: у explorer его нет.
    // Запускаем через `cmd /c start`, а не напрямую.
    //
    // Прямой `spawn` из процесса DSH наследует его оконные флаги, и explorer
    // открывается без окна — со стороны это «кнопка ничего не делает».
    // `start` передаёт запуск оболочке Windows, и окно показывается.
    const { spawn } = await import('node:child_process')
    try {
      const child = spawn(
        process.env.ComSpec ?? 'cmd.exe',
        ['/c', 'start', '', argv[0], ...argv.slice(1)],
        {
          cwd: dir,
          stdio: 'ignore',
          detached: true,
          windowsHide: true,
        },
      )
      child.unref()
      return { path: dir, argv }
    } catch (error) {
      throw new FestralError(
        'festral/open-failed',
        `Не удалось открыть папку: ${error instanceof Error ? error.message : String(error)}`,
      )
    }
  }

  /**
   * Добавить кадр из интерфейса: байты приходят прямо из браузера.
   *
   * Не полагаемся на путь к файлу на диске — браузер его не отдаёт. Принимаем
   * содержимое и сами решаем имя по правилу «id-название».
   * @param sessionId - сессия.
   * @param folder - папка объекта.
   * @param name - исходное имя файла из браузера.
   * @param base64 - содержимое в base64.
   * @returns имя сохранённого кадра.
   */
  async uploadPhoto(sessionId, folder, name, base64) {
    this.assertNotHub(folder)
    const root = this.workspaceOf(sessionId)
    const dir = inside(root, join(root, folder))
    const source = join(dir, SRC_DIR)
    await mkdir(source, { recursive: true })

    const original = String(name ?? 'кадр')
    const extension = extname(original).toLowerCase()
    if (!IMAGE_EXT.has(extension)) {
      throw new FestralError('festral/not-image', `Не кадр по расширению: ${original}`)
    }
    const bytes = Buffer.from(String(base64 ?? ''), 'base64')
    if (bytes.length === 0) {
      throw new FestralError('festral/empty-file', `Пустой файл: ${original}`)
    }

    // Тот же счётчик, что и при добавлении по путям: id продолжает нумерацию.
    const existing = await this.namesIn(source)
    let next = 1
    for (const item of existing) {
      const id = idOf(item)
      if (id !== undefined) next = Math.max(next, Number(id) + 1)
    }
    const id = String(next).padStart(3, '0')
    const title = safeStem(basename(original, extension))
    const targetName = `${id}-${title}${extension}`
    await writeFile(join(source, targetName), bytes)
    await this.refreshCard(dir)
    return { name: targetName, id, title, bytes: bytes.length }
  }

  /**
   * Переименовать кадр: короткий id остаётся, меняется название.
   * @param sessionId - сессия.
   * @param folder - папка объекта.
   * @param photo - текущее имя кадра.
   * @param title - новое название.
   * @returns новое имя.
   */
  async renamePhoto(sessionId, folder, photo, title) {
    this.assertNotHub(folder)
    const root = this.workspaceOf(sessionId)
    const dir = inside(root, join(root, folder))
    const id = idOf(photo)
    if (id === undefined) {
      throw new FestralError('festral/no-id', `У кадра нет короткого id: ${photo}`)
    }
    const clean = safeStem(title)
    const target = `${id}-${clean}${extname(photo).toLowerCase()}`

    if (target !== photo) {
      await rename(join(dir, SRC_DIR, photo), join(dir, SRC_DIR, target))
      // Варианты переименовываем вместе с оригиналом, сохраняя НОМЕР версии:
      // без него v1.png и v2.png получили бы одно имя, и на Windows второй
      // молча затёр бы первый — кадр исчез бы, а не переименовался.
      const finished = await this.namesIn(join(dir, OUT_DIR))
      const moving = []
      for (const name of finished) {
        if (idOf(name) !== id) continue
        const version = /-v(\d+)$/u.exec(basename(name, extname(name)))
        const suffix = version === null ? '' : `-v${version[1]}`
        moving.push({
          from: name,
          to: `${id}-${clean}${suffix}` + extname(name).toLowerCase(),
        })
      }
      for (const item of moving) {
        if (item.from === item.to) continue
        await rename(join(dir, OUT_DIR, item.from), join(dir, OUT_DIR, item.to))
      }
      // Распознанный текст привязан к id, но поле `файл` хранит имя: после
      // переименования обновляем его, иначе поиск покажет старое имя, а
      // повторное распознавание сочтёт текст устаревшим.
      const textsFile = this.textsPath(dir)
      const texts = await this.readTexts(textsFile)
      if (texts[id] !== undefined) {
        texts[id] = { ...texts[id], файл: target }
        await this.writeTexts(textsFile, texts)
      }
      // Выбор варианта в карточке тоже переезжает на новое имя.
      const card = await this.readObjectAt(dir)
      if (card !== undefined) {
        const frames = card.data['кадры']?.[id]
        if (frames !== undefined) {
          const names=new Map(moving.map(m=>[m.from,m.to]))
          if(names.has(frames['выбран']))frames['выбран']=names.get(frames['выбран'])
          for(const key of ['удалённые_версии','оценки']){
            if(frames[key])frames[key]=Object.fromEntries(Object.entries(frames[key]).map(([n,value])=>[names.get(n)??n,value]))
          }
          await this.writeCard(dir,card.data,card.body)
        }
      }
    }
    return { name: target }
  }

  /** Пересчитать счётчики в карточке по состоянию папок. */
  async refreshCard(dir) {
    const card = await this.readObjectAt(dir)
    if (card === undefined) return undefined
    const photos = await this.photosOf(dir)
    card.data['фото'] = photos.length
    card.data['очищено'] = photos.filter(photo => photo.variants.length>0).length
    await writeFile(join(dir, CARD_FILE), buildCard(card.data, card.body), 'utf8')
    return card
  }

  /** Записать карточку. */
  async writeCard(dir, data, body) {
    await writeFile(join(dir, CARD_FILE), buildCard(data, body), 'utf8')
  }

  /**
   * Ключ RouterAI: сначала окружение, затем хранилище учётных данных DSH.
   * @returns ключ или `undefined`.
   */
  async routerKey() {
    const fromEnv = process.env[this.config.apiKeyEnv ?? 'ROUTERAI_API_KEY']
    if (fromEnv !== undefined && fromEnv !== '') return fromEnv
    const credentials = this.ctx.get('credentials')
    if (credentials === undefined) return undefined
    try {
      const resolved = await credentials.resolve(this.config.apiKeyEnv ?? 'ROUTERAI_API_KEY')
      return resolved?.value
    } catch {
      return undefined
    }
  }

  /**
   * Где лежит подписка Codex на этой машине.
   *
   * Пути и адреса на Windows и macOS разные, а менять их должен человек или
   * агент без правки плагина. Порядок: настройки рабочей области
   * (`.фестрал/настройки.json`) → строка плагина → окружение → значения по
   * умолчанию. Рабочая область важнее плагина: один плагин может стоять на
   * нескольких машинах, а настройки у каждой свои.
   * @returns { authFile, baseURL, model, refreshURL, clientId, codexHome, source }
   */
  async subscriptionSettings(root) {
    const env = (name) => {
      const value = process.env[name]
      return typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined
    }
    const pick = (...candidates) => candidates.find(value =>
      typeof value === 'string' && value.trim() !== '')?.trim()
    // Путь к auth.json может прийти из настроек другой машины: раскрываем `~`
    // и считаем относительный путь от рабочей области, а не от cwd процесса.
    const normalizeFile = (value) => {
      const chosen = pick(value)
      if (chosen === undefined) return undefined
      let expanded = chosen
      if (expanded === '~') expanded = homedir()
      else if (expanded.startsWith('~/') || expanded.startsWith('~\\')) {
        expanded = join(homedir(), expanded.slice(2))
      }
      if (!isAbsolute(expanded) && root !== undefined) expanded = resolve(root, expanded)
      return expanded
    }
    const fromFile = root === undefined ? {} : await this.readSubscriptionFile(root)
    const codexHome = normalizeFile(pick(fromFile.codexHome, this.config.codexHome, env('CODEX_HOME')))
    const defaults = {
      authFile: join(codexHome ?? join(homedir(), '.codex'), CODEX_AUTH_FILE),
      baseURL: CODEX_IMAGE_BASE,
      model: CODEX_IMAGE_MODEL,
      refreshURL: CODEX_REFRESH_URL,
    }
    const fromConfig = {
      authFile: pick(this.config.codexAuthFile, this.config.subscriptionAuthFile),
      baseURL: pick(this.config.codexImageURL),
      model: pick(this.config.codexImageModel),
      refreshURL: pick(this.config.codexRefreshURL),
    }
    const settings = {
      authFile: normalizeFile(fromFile.authFile) ?? normalizeFile(fromConfig.authFile)
        ?? normalizeFile(env('CODEX_AUTH_FILE')) ?? defaults.authFile,
      baseURL: pick(fromFile.baseURL, fromConfig.baseURL, env('CODEX_IMAGE_BASE'), defaults.baseURL),
      model: pick(fromFile.model, fromConfig.model, env('CODEX_IMAGE_MODEL'), defaults.model),
      refreshURL: pick(fromFile.refreshURL, fromConfig.refreshURL, env('CODEX_REFRESH_URL'), defaults.refreshURL),
      clientId: pick(fromFile.clientId, this.config.codexClientId, env('CODEX_CLIENT_ID'), CODEX_CLI_CLIENT_ID),
      codexHome: codexHome ?? null,
      source: Object.keys(fromFile).length > 0
        ? '.фестрал/настройки.json'
        : fromConfig.authFile !== undefined
          ? 'плагин'
          : env('CODEX_HOME') !== undefined || env('CODEX_AUTH_FILE') !== undefined
            ? 'окружение'
            : 'по умолчанию',
    }
    return settings
  }

  /**
   * Прочитать настройки подписки из `.фестрал/настройки.json`.
   * Битая настройка не должна ломать всю службу: читаем, что есть.
   */
  async readSubscriptionFile(root) {
    try {
      const raw = JSON.parse(await readFile(join(root, BIND_DIR, SETTINGS_FILE), 'utf8'))
      if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return {}
      return raw
    } catch {
      return {}
    }
  }

  /**
   * Сохранить настройки подписки в `.фестрал/настройки.json`.
   * @param root - корень рабочей области.
   * @param patch - поля: codexHome, authFile, baseURL, model, refreshURL, clientId, provider.
   * @returns итоговые настройки и путь к файлу.
   */
  async saveSubscriptionSettings(root, patch = {}) {
    const file = join(root, BIND_DIR, SETTINGS_FILE)
    const current = await this.readSubscriptionFile(root)
    const next = { ...current }
    for (const key of ['codexHome', 'authFile', 'baseURL', 'model', 'refreshURL', 'clientId', 'provider']) {
      if (patch[key] === undefined || patch[key] === null) continue
      const value = String(patch[key]).trim()
      if (value !== '' && key === 'provider' && value !== 'routerai' && value !== 'subscription') {
        throw new FestralError('festral/bad-provider', 'Провайдер изображений: routerai или subscription')
      }
      if (value === '') delete next[key]
      else next[key] = value
    }
    await mkdir(dirname(file), { recursive: true })
    await writeFile(file, JSON.stringify(next, null, 2) + '\n', 'utf8')
    return { file, settings: next, resolved: await this.subscriptionSettings(root) }
  }

  /**
   * Доступно ли изображение по подписке Codex на этой машине.
   * Ничего не отправляет и не раскрывает токен: только проверяет файл.
   */
  async subscriptionStatus(root) {
    const settings = await this.subscriptionSettings(root)
    try {
      const raw = JSON.parse(await readFile(settings.authFile, 'utf8'))
      const token = raw?.tokens?.access_token
      if (typeof token !== 'string' || token === '') {
        return {
          available: false,
          authFile: settings.authFile,
          source: settings.source,
          message: 'В файле авторизации Codex нет токена доступа — войдите в Codex.',
        }
      }
      const parts = token.split('.')
      let expiresAt
      if (parts.length === 3) {
        try {
          const payload = JSON.parse(Buffer.from(parts[1].replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'))
          if (typeof payload.exp === 'number') expiresAt = new Date(payload.exp * 1000).toISOString()
        } catch { /* не JWT — не критично */ }
      }
      return {
        available: true,
        authFile: settings.authFile,
        source: settings.source,
        baseURL: settings.baseURL,
        model: settings.model,
        hasRefresh: typeof raw?.tokens?.refresh_token === 'string' && raw.tokens.refresh_token !== '',
        expiresAt: expiresAt ?? null,
      }
    } catch (error) {
      return {
        available: false,
        authFile: settings.authFile,
        source: settings.source,
        message: `Не читается авторизация Codex (${error.code ?? error.message}). Укажите путь в настройках.`,
      }
    }
  }

  /**
   * Настройки картинки по подписке для панели и агента.
   * @param sessionId - сессия.
   */
  async imageProviderSettings(sessionId) {
    const root = this.workspaceOf(sessionId)
    return {
      provider: await this.resolveImageProvider(root),
      settings: await this.subscriptionSettings(root),
      status: await this.subscriptionStatus(root),
    }
  }

  /**
   * Какой провайдер картинок действует в этой рабочей области.
   * Настройки рабочей области важнее строки плагина: так переезд на другую
   * машину не требует правки кода.
   */
  async resolveImageProvider(root) {
    const file = await this.readSubscriptionFile(root)
    const chosen = String(file.provider ?? this.config.imageProvider ?? 'routerai').trim()
    if (chosen !== 'routerai' && chosen !== 'subscription') {
      throw new FestralError('festral/bad-provider', `Неизвестный провайдер изображений: ${chosen}`)
    }
    return chosen
  }

  /**
   * Сохранить настройки подписки в `.фестрал/настройки.json`.
   * Агент меняет путь без правки плагина: authFile, baseURL, model, refreshURL.
   */
  async saveImageProviderSettings(sessionId, patch = {}) {
    const root = this.workspaceOf(sessionId)
    const saved = await this.saveSubscriptionSettings(root, patch)
    return {
      file: saved.file,
      provider: await this.resolveImageProvider(root),
      settings: saved.resolved,
      status: await this.subscriptionStatus(root),
    }
  }

  /**
   * Заголовки и токен подписки; при истёкшем токене обновляет его.
   * Токен и refresh_token никуда не выводятся.
   */
  async subscriptionAuth(root, forceRefresh = false) {
    const settings = await this.subscriptionSettings(root)
    const read = async () => JSON.parse(await readFile(settings.authFile, 'utf8'))
    let auth
    try {
      auth = await read()
    } catch (error) {
      throw new FestralError(
        'festral/no-codex-auth',
        `Не читается авторизация Codex: ${settings.authFile} (${error.code ?? error.message}). Войдите в Codex или укажите путь в настройках.`,
      )
    }
    let token = auth?.tokens?.access_token
    const account = auth?.tokens?.account_id
    if (typeof token !== 'string' || token === '' || typeof account !== 'string' || account === '') {
      throw new FestralError(
        'festral/no-codex-auth',
        'В Codex нет активного входа по подписке. Войдите в Codex и повторите.',
      )
    }
    // Протухший или близкий к истечению токен обновляем заранее — иначе первый
    // же запрос вернёт 401, а картинка не сгенерируется.
    if (forceRefresh || this.tokenExpiresSoon(token)) {
      auth = await this.refreshSubscriptionAuth(settings, auth)
      token = auth.tokens.access_token
      if (typeof token !== 'string' || token === '') {
        throw new FestralError('festral/no-codex-auth', 'Не удалось обновить токен Codex.')
      }
    }
    return { settings, auth, token, account: auth.tokens.account_id ?? account }
  }

  /** Истекает ли JWT в ближайшие 2 минуты (или уже истёк). */
  tokenExpiresSoon(token) {
    try {
      const parts = String(token).split('.')
      if (parts.length !== 3) return false
      const payload = JSON.parse(Buffer.from(parts[1].replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'))
      if (typeof payload.exp !== 'number') return false
      return payload.exp * 1000 - 120000 <= Date.now()
    } catch {
      return false
    }
  }

  /**
   * Обновить OAuth-токен Codex по refresh_token и переписать auth.json.
   * Тот же поток, которым пользуется сам Codex: JSON на /oauth/token.
   */
  async refreshSubscriptionAuth(settings, auth) {
    let refreshToken = auth?.tokens?.refresh_token
    if (typeof refreshToken !== 'string' || refreshToken === '') {
      throw new FestralError(
        'festral/no-codex-refresh',
        'Токен Codex истёк, а ключа обновления нет. Войдите в Codex заново.',
      )
    }
    let response
    try {
      response = await fetch(settings.refreshURL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          grant_type: 'refresh_token',
          client_id: settings.clientId,
          refresh_token: refreshToken,
          refresh_reason: 'proactive_expiry',
        }),
        signal: AbortSignal.timeout(45000),
      })
    } catch (error) {
      const reason = error?.cause?.code ?? error?.cause?.message
      throw new FestralError(
        'festral/codex-refresh-failed',
        `Не удалось обновить токен Codex (${error.message}${reason ? ': ' + reason : ''}).`,
      )
    }
    const raw = await response.text()
    let data
    try {
      data = JSON.parse(raw)
    } catch {
      throw new FestralError('festral/codex-refresh-failed', `Обновление токена Codex: HTTP ${response.status}, не JSON.`)
    }
    if (!response.ok || typeof data.access_token !== 'string') {
      throw new FestralError(
        'festral/codex-refresh-failed',
        `Обновление токена Codex: HTTP ${response.status}: ${String(data.error ?? data.error_description ?? raw).slice(0, 200)}`,
      )
    }
    const next = {
      ...auth,
      tokens: {
        ...auth.tokens,
        access_token: data.access_token,
        ...(typeof data.id_token === 'string' ? { id_token: data.id_token } : {}),
        ...(typeof data.refresh_token === 'string' ? { refresh_token: data.refresh_token } : {}),
      },
      last_refresh: new Date().toISOString(),
    }
    // Писать пытаемся туда же, где лежит файл. На чужом файле может не быть
    // прав — тогда возвращаем токен в память, а сообщаем лишь предупреждением.
    try {
      const tmp = settings.authFile + '.festral-' + randomUUID() + '.tmp'
      await writeFile(tmp, JSON.stringify(next, null, 2) + '\n', 'utf8')
      await rename(tmp, settings.authFile)
    } catch (error) {
      this.ctx.logger?.warn?.(`festral: новый токен Codex не записан в auth.json: ${error.message}`)
    }
    return next
  }

  /**
   * Вызвать картинную ручку подписки Codex.
   * @returns { b64_json, revisedPrompt?, usage?, status }
   */
  async codexImageRequest(options) {
    const { root, mode, prompt, body, signal } = options
    // options.fetch — подмена сети в тестах, не для боевого пути.
    const doFetch = options.fetch ?? fetch
    let auth = await this.subscriptionAuth(root)
    const call = async (current) => doFetch(`${current.settings.baseURL}/images/${mode}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${current.token}`,
        'chatgpt-account-id': current.account,
        originator: 'codex_cli_rs',
      },
      body: JSON.stringify({
        ...body,
        prompt,
        model: current.settings.model,
        background: body.background ?? 'opaque',
        quality: body.quality ?? 'auto',
        size: body.size ?? 'auto',
      }),
      signal: signal ?? AbortSignal.timeout(180000),
    })
    let response
    try {
      response = await call(auth)
      if (response.status === 401) {
        // Токен живой, но ручка его уже не принимает — обновляем и повторяем
        // один раз. Больше одного повтора не делаем, чтобы не зациклиться.
        auth = await this.subscriptionAuth(root, true)
        response = await call(auth)
      }
    } catch (error) {
      if (error instanceof FestralError) throw error
      if (error?.name === 'TimeoutError' || error?.name === 'AbortError') {
        throw new FestralError('festral/image-timeout', 'Генерация изображения не уложилась в 3 минуты.')
      }
      const reason = error?.cause?.code ?? error?.cause?.message
      throw new FestralError(
        'festral/image-failed',
        `Генерация изображения: ${error.message}${reason ? ' (' + reason + ')' : ''}`,
      )
    }
    const raw = await response.text()
    if (response.status === 429) {
      let hint = raw.slice(0, 200)
      try {
        hint = JSON.parse(raw)?.error?.message ?? hint
      } catch { /* оставляем как есть */ }
      throw new FestralError('festral/image-rate-limit', `Лимит картинок подписки: ${hint}. Повторите позже.`)
    }
    if (!response.ok) {
      let hint = raw.slice(0, 300)
      try {
        hint = JSON.parse(raw)?.error?.message ?? hint
      } catch { /* оставляем как есть */ }
      throw new FestralError('festral/image-failed', `Генерация изображения: HTTP ${response.status}: ${hint}`)
    }
    let data
    try {
      data = JSON.parse(raw)
    } catch {
      throw new FestralError('festral/image-failed', 'Генерация изображения: ответ не JSON.')
    }
    const first = Array.isArray(data.data) ? data.data[0] : undefined
    if (typeof first?.b64_json !== 'string' || first.b64_json === '') {
      throw new FestralError('festral/no-image', 'Подписка вернула пустой ответ без картинки.')
    }
    return {
      b64_json: first.b64_json,
      revisedPrompt: first.revised_prompt,
      size: data.size,
      background: data.background,
    }
  }

  /**
   * Сгенерировать картинку по подписке Codex и сохранить в папку готовых.
   *
   * Это отдельный от RouterAI путь: он не тратит деньги и не ходит через
   * языковую модель. Оригинал не трогается, новый файл получает следующий
   * номер варианта.
   */
  async generateImage(options) {
    const { sessionId, folder, prompt } = options
    const root = this.workspaceOf(sessionId)
    if (folder !== undefined && folder !== null) this.assertNotHub(folder)
    const result = await this.generateImageToFolder({ root, folder, prompt })
    return result
  }

  /**
   * Общая часть: сгенерировать картинку и записать её в папку.
   * @param options - root, folder (может быть `undefined`), prompt.
   */
  async generateImageToFolder(options) {
    const { root, folder } = options
    const prompt = String(options.prompt ?? '').trim()
    if (prompt === '') {
      throw new FestralError('festral/no-task', 'Пустое задание: напишите, что нарисовать')
    }
    const dir = folder === undefined || folder === null ? undefined : inside(root, join(root, folder))
    if (dir !== undefined) {
      const card = await this.readObjectAt(dir)
      if (card === undefined) {
        throw new FestralError('festral/no-object', `Объект «${folder}» не найден`)
      }
    }
    const started = Date.now()
    const result = await this.codexImageRequest({
      root,
      mode: 'generations',
      prompt,
      body: {},
    })
    const bytes = Buffer.from(result.b64_json, 'base64')
    // Файл — PNG: картинная ручка отдаёт PNG в base64.
    const extension = '.png'
    // В объекте сгенерированная с нуля картинка — новый исходный кадр: панель
    // показывает только то, что начинается с трёхзначного id. Без объекта —
    // просто папка готовые/ рабочей области.
    const outputDir = dir === undefined ? join(root, 'готовые') : join(dir, SRC_DIR)
    await mkdir(outputDir, { recursive: true })
    const existing = await this.namesIn(outputDir)
    let next = 1
    for (const name of existing) {
      const id = idOf(name)
      if (id !== undefined) next = Math.max(next, Number(id) + 1)
    }
    const id = String(next).padStart(3, '0')
    const stem = safeStem(prompt.slice(0, 40))
    let outputName = `${id}-${stem}${extension}`
    let guard = 0
    while (existing.includes(outputName) && guard < 1000) {
      guard += 1
      outputName = `${id}-${stem}-${guard}${extension}`
    }
    await writeFile(join(outputDir, outputName), bytes)
    if (dir !== undefined) {
      await this.refreshCard(dir)
      await this.appendLog(dir, {
        операция: 'генерация',
        действие: 'по подписке',
        задание: prompt,
        файл: outputName,
        модель: (await this.subscriptionSettings(root)).model,
        провайдер: 'subscription',
        стоимость: 0,
        мс: Date.now() - started,
      })
    }
    const settings = await this.subscriptionSettings(root)
    return {
      output: join(outputDir, outputName),
      outputName,
      bytes: bytes.length,
      size: result.size ?? '',
      model: settings.model,
      ms: Date.now() - started,
    }
  }

  /**
   * Каталог моделей с ценой. Кэшируется на время жизни службы.
   * @returns модели, умеющие принимать картинку и отдавать картинку.
   */
  async models() {
    if (this.modelCache !== undefined) return this.modelCache
    const key = await this.routerKey()
    if (key === undefined) {
      throw new FestralError('festral/no-key', 'Нет ключа RouterAI: задайте ROUTERAI_API_KEY')
    }
    const response = await fetch(`${this.config.baseURL ?? 'https://routerai.ru/api/v1'}/models`, {
      headers: { Authorization: `Bearer ${key}` },
    })
    if (!response.ok) {
      throw new FestralError('festral/models-failed', `Каталог моделей: HTTP ${response.status}`)
    }
    const payload = await response.json()
    const list = []
    for (const model of payload.data ?? []) {
      const input = model.architecture?.input_modalities ?? []
      const output = model.architecture?.output_modalities ?? []
      if (!input.includes('image') || !output.includes('image')) continue
      const price = model.pricing?.image_output ?? 0
      const unit = model.pricing_units?.image_output ?? 'image'
      list.push({
        id: model.id,
        name: model.name ?? model.id,
        price,
        unit,
        // Цена за кадр в рублях: за изображение — как есть, за токен — оценка по
        // типичному кадру 1290 токенов (замерено на живом вызове).
        perShot: unit === 'image' ? price : price * 1290,
      })
    }
    list.sort((left, right) => left.perShot - right.perShot)
    this.modelCache = list
    return list
  }

  /**
   * Выполнить задание моделью над кадром.
   *
   * Универсальное действие: текст задания приходит извне. Быстрая кнопка — это
   * заготовка задания, дополненная полем ввода, а прямой текст в поле работает
   * без всяких кнопок. Служба не знает, «очистка» это или что-то ещё.
   * @param options - сессия, объект, кадр, задание, модель.
   * @returns результат: пути и стоимость.
   */
  async runAction(options) {
    const { sessionId, folder, photo } = options
    this.assertNotHub(folder)
    const root = this.workspaceOf(sessionId)
    const dir = inside(root, join(root, folder))

    // Что подаём в модель: оригинал либо вариант-основа. Если человек вариантов
    // ещё не выбирал, основой становится самый свежий — иначе доработать
    // обработанный кадр невозможно.
    const photos = await this.photosOf(dir)
    const entry = photos.find(candidate => candidate.name === photo)
    if (entry === undefined) {
      throw new FestralError('festral/no-photo', `Кадр не найден: ${photo}`)
    }
    if(options.sourceName!==undefined && (options.base==='result'?
      entry.sourceOriginal||!entry.chosen||entry.chosen!==options.sourceName:
      entry.name!==options.sourceName||(options.verifySource&&!entry.sourceOriginal&&entry.chosen)))throw new FestralError('festral/stale-source','Источник изменился. Обновите кадр и проверьте выбор.')
    const base = options.base === 'result' ? entry.result : entry.original
    if (base === undefined) {
      throw new FestralError(
        'festral/no-base',
        'Нет основы для правки: у кадра нет ни варианта, ни оригинала',
      )
    }
    const original = inside(dir, base)

    // Задание обязательно: пустая инструкция бессмысленна и тратит деньги.
    const task = String(options.task ?? '').trim()
    if (task === '') {
      throw new FestralError('festral/no-task', 'Пустое задание: напишите, что сделать с кадром')
    }

    // Провайдер: RouterAI (платно, по ключу) или подписка Codex (без денег).
    // Порядок: явный аргумент → настройки рабочей области → строка плагина.
    const provider = options.provider ?? await this.resolveImageProvider(root)
    if (provider !== 'routerai' && provider !== 'subscription') {
      throw new FestralError('festral/bad-provider', `Неизвестный провайдер изображений: ${provider}`)
    }
    const card = await this.readObjectAt(dir)
    // Модель обязательна только для RouterAI: без неё провайдер отвечает
    // «model is missing». Для подписки модель задана в настройках Codex.
    let model
    let key
    if (provider === 'routerai') {
      const chosen = [
        options.model,
        card?.data['модель'],
        this.config.defaultModel,
      ].find(candidate => typeof candidate === 'string' && candidate.trim() !== '')
      if (chosen === undefined) {
        throw new FestralError('festral/no-model', 'Не выбрана модель: укажите её или задайте модель по умолчанию')
      }
      model = chosen.trim()
      key = await this.routerKey()
      if (key === undefined) throw new FestralError('festral/no-key', 'Нет ключа RouterAI')
    } else {
      model = (await this.subscriptionSettings(root)).model
    }
    let bytes
    try {
      bytes = await readFile(original)
    } catch {
      throw new FestralError('festral/no-photo', `Кадр не найден: ${photo}`)
    }
    // MIME по расширению: webp и jpg нельзя выдавать за png — провайдер отвергнет.
    const extensionOf = extname(photo).slice(1).toLowerCase()
    const mime = extensionOf === 'jpg' || extensionOf === 'jpeg'
      ? 'image/jpeg'
      : extensionOf === 'webp' ? 'image/webp' : extensionOf === 'bmp' ? 'image/bmp' : 'image/png'
    const dataUri = `data:${mime};base64,${bytes.toString('base64')}`
    const started = Date.now()
    let outputBase
    let extension
    let usage = {}
    let cost = 0
    if (provider === 'subscription') {
      const result = await this.codexImageRequest({
        root,
        mode: 'edits',
        prompt: task,
        body: { images: [{ image_url: dataUri }] },
      })
      outputBase = Buffer.from(result.b64_json, 'base64')
      extension = '.png'
    } else {
      const body = {
        model,
        messages: [{
          role: 'user',
          content: [
            { type: 'text', text: task },
            { type: 'image_url', image_url: { url: dataUri } },
          ],
        }],
        modalities: ['image', 'text'],
      }
      const response = await fetch(`${this.config.baseURL ?? 'https://routerai.ru/api/v1'}/chat/completions`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const text = await response.text()
      if (!response.ok) {
        throw new FestralError('festral/model-failed', `Модель ответила HTTP ${response.status}: ${text.slice(0, 300)}`)
      }
      const payload = JSON.parse(text)
      const images = payload.choices?.[0]?.message?.images ?? []
      const url = images[0]?.image_url?.url ?? ''
      const comma = url.indexOf(',')
      if (comma === -1) {
        throw new FestralError('festral/no-image', 'Модель не вернула кадр')
      }
      outputBase = Buffer.from(url.slice(comma + 1), 'base64')
      extension = url.slice(0, comma).includes('jpeg') ? '.jpg' : '.png'
      usage = payload.usage ?? {}
      cost = payload.usage?.cost ?? 0
    }
    const outputDir = join(dir, OUT_DIR)
    await mkdir(outputDir, { recursive: true })
    // Варианты не перезаписываются: каждая генерация — новый файл с номером.
    // Имя начинается с того же короткого id, поэтому все варианты кадра
    // собираются вместе одним правилом.
    const id = entry.id
    const title = safeStem(entry.title)
    const siblings = (await this.namesIn(outputDir)).filter(name => isImage(name) && idOf(name) === id)
    let number = siblings.length + 1
    let outputName = `${id}-${title}-v${number}${extension}`
    while (siblings.includes(outputName)) {
      number += 1
      outputName = `${id}-${title}-v${number}${extension}`
    }
    await writeFile(join(outputDir, outputName), outputBase)
    // Счёт — в карточку, как решил Архитектор: секцией, не отдельным файлом.
    // Пишем её вместе со свежими счётчиками и НЕ перечитываем с диска: повторное
    // чтение вернуло бы запись без наших правок и молча потеряло счёт.
    if (card !== undefined) {
      const tally = card.data['счёт'] ?? { генераций: 0, стоимость: 0, валюта: 'RUB' }
      if (provider === 'subscription') {
        // Подписка не тратит деньги: считаем её отдельным счётчиком, чтобы не
        // искажать цену принятого кадра и расход RouterAI.
        const sub = tally['подписка'] ?? { генераций: 0 }
        sub['генераций'] = (sub['генераций'] ?? 0) + 1
        tally['подписка'] = sub
      } else {
        tally['генераций'] = (tally['генераций'] ?? 0) + 1
        tally['стоимость'] = Math.round(((tally['стоимость'] ?? 0) + cost) * 100) / 100
      }
      card.data['счёт'] = tally
      if (provider === 'routerai') card.data['модель'] = model
      // Свежий вариант сразу становится выбранным: человек ждёт увидеть результат.
      const frames = card.data['кадры'] ?? {}
      frames[id] = { ...(frames[id] ?? {}), 'основа':'вариант', 'выбран': outputName }
      card.data['кадры'] = frames
      const fresh = await this.photosOf(dir)
      card.data['фото'] = fresh.length
      card.data['очищено'] = fresh.filter(photo => photo.variants.length>0).length
      await this.writeCard(dir, card.data, card.body)
    }
    // Журнал: что именно сделали с кадром, чем и за сколько.
    await this.appendLog(dir, {
      операция: 'генерация',
      действие: options.action ?? '',
      задание: task,
      файл: photo,
      вариант: outputName,
      файл_основы: basename(original),
      основа: options.base === 'result' ? 'вариант' : 'оригинал',
      модель: model,
      провайдер: provider,
      стоимость: cost,
      мс: Date.now() - started,
      токены: usage?.completion_tokens ?? null,
    })
    return {
      photo,
      output: join(outputDir, outputName),
      outputName,
      cost,
      ms: Date.now() - started,
      usage,
      provider,
    }
  }

  /**
   * Отметить кадр как «выбрано для работы».
   *
   * Просмотр и выбор — разные вещи, и хранятся отдельно: `выбран` значит
   * «эту версию берём в работу», а просмотр живёт только в панели и ничего не
   * записывает. Раньше это было одно поле, и человек не понимал, почему его
   * выбор изменился сам.
   * @param sessionId - сессия.
   * @param folder - папка объекта.
   * @param photo - имя кадра.
   * @param variant - имя выбранного варианта.
   * @returns подтверждение.
   */
  async setVariantTrash(sessionId,folder,photo,variant,removed) {
    this.assertNotHub(folder)
    const root=this.workspaceOf(sessionId)
    const dir=inside(root,join(root,folder))
    const photos=await this.photosOf(dir)
    const entry=photos.find(p=>p.name===photo)
    if(!entry||photos.filter(p=>p.id===entry.id).length!==1||
       !(removed?entry.variants.some(v=>v.name===variant):entry.removedVariants.includes(variant)))
      throw new FestralError('festral/no-variant','Версия недоступна. Обновите кадр.')
    const card=await this.readObjectAt(dir)
    if(!card)throw Error('Объект не найден')
    const frames=card.data['кадры']??={}
    const row=frames[entry.id]??={}
    const hidden=row['удалённые_версии']??={}
    if(removed){
      hidden[variant]=new Date().toISOString()
      if(entry.chosen===variant){
        row['основа']='оригинал'
        delete row['выбран']
        delete row['выбран_когда']
      }
    }else{
      delete hidden[variant]
      if(!Object.keys(hidden).length)delete row['удалённые_версии']
      if(!entry.chosen)row['основа']='оригинал'
      else if(!entry.chosenExplicit)row['выбран']=entry.chosen
    }
    card.data['очищено']=photos.filter(p=>p===entry?(!removed||p.variants.length>1):p.variants.length).length
    await this.writeCard(dir,card.data,card.body)
    return {removed}
  }

  async setPhotoTrash(sessionId,folder,photo,removed) {
    this.assertNotHub(folder)
    const root=this.workspaceOf(sessionId)
    const dir=inside(root,join(root,folder))
    const all=await this.photosOf(dir,true)
    const entry=all.find(p=>p.name===photo)
    if(!entry||all.filter(p=>p.id===entry.id).length!==1)throw Error('Кадр отсутствует или номер повторяется')
    const card=await this.readObjectAt(dir)
    if(!card)throw Error('Объект не найден')
    const frames=card.data['кадры']??={}
    const row=frames[entry.id]??={}
    if(removed)row['удалён_когда']=new Date().toISOString()
    else delete row['удалён_когда']
    if(!Object.keys(row).length)delete frames[entry.id]
    if(!Object.keys(frames).length)delete card.data['кадры']
    const visible=all.filter(p=>!frames[p.id]?.['удалён_когда'])
    card.data['фото']=visible.length
    card.data['очищено']=visible.filter(p=>p.variants.length).length
    await this.writeCard(dir,card.data,card.body)
    return {removed}
  }

  async chooseVariant(sessionId, folder, photo, variant) {
    this.assertNotHub(folder)
    const root = this.workspaceOf(sessionId)
    const dir = inside(root, join(root, folder))
    const card = await this.readObjectAt(dir)
    if (card === undefined) {
      throw new FestralError('festral/no-object', `Объект «${folder}» не найден`)
    }
    const id = idOf(photo)
    if (id === undefined) {
      throw new FestralError('festral/no-id', `У кадра нет короткого id: ${photo}`)
    }
    const finished = await this.namesIn(join(dir, OUT_DIR))
    if (!(await this.namesIn(join(dir,SRC_DIR))).includes(photo)||!isImage(photo))throw Error('Кадр отсутствует')
    if (variant!==null&&(card.data['кадры']?.[id]?.['удалённые_версии']?.[variant]||!finished.includes(variant)||!isImage(variant)||idOf(variant)!==id)) {
      throw new FestralError('festral/no-variant', `Вариант не найден: ${variant}`)
    }
    const frames = card.data['кадры'] ?? {}
    frames[id] = { ...(frames[id] ?? {}), 'основа':variant===null?'оригинал':'вариант',
      ...(variant===null?{}:{'выбран':variant,'выбран_когда':new Date().toISOString()}) }
    card.data['кадры'] = frames
    await this.writeCard(dir, card.data, card.body)
    return { chosen: variant }
  }

  /**
   * Сохранить оценку варианта человеком.
   *
   * Оценка — не украшение: по ней считается цена принятого кадра и видно,
   * какая модель врёт. Пишется по каждому варианту отдельно.
   * @param sessionId - сессия.
   * @param folder - папка объекта.
   * @param photo - имя кадра.
   * @param variant - имя варианта.
   * @param marks - отметки: геометрия, оборудование, убрано, новое, принят.
   * @returns сохранённая оценка.
   */
  async markVariant(sessionId, folder, photo, variant, marks) {
    this.assertNotHub(folder)
    const root = this.workspaceOf(sessionId)
    const dir = inside(root, join(root, folder))
    const card = await this.readObjectAt(dir)
    if (card === undefined) {
      throw new FestralError('festral/no-object', `Объект «${folder}» не найден`)
    }
    const id = idOf(photo)
    if (id === undefined) {
      throw new FestralError('festral/no-id', `У кадра нет короткого id: ${photo}`)
    }
    const clean = {}
    for (const key of ['геометрия', 'оборудование', 'убрано', 'новое', 'принят']) {
      if (marks?.[key] === undefined) continue
      clean[key] = marks[key] === true
    }
    const frames = card.data['кадры'] ?? {}
    const entry = frames[id] ?? {}
    entry['оценки'] = { ...(entry['оценки'] ?? {}), [variant]: clean }
    frames[id] = entry
    card.data['кадры'] = frames
    await this.writeCard(dir, card.data, card.body)
    return { marks: clean }
  }

  /**
   * Выполнить одно задание над несколькими кадрами.
   *
   * Кадры идут по очереди, а не пачкой: провайдер не любит параллельные
   * запросы, а человеку важно видеть, какой кадр уже готов. Ошибка одного
   * кадра не останавливает остальные — она попадает в отчёт.
   * @param options - сессия, объект, кадры, задание, действие, модель.
   * @returns отчёт по каждому кадру и общая стоимость.
   */
  async runSources(options) {
    this.assertNotHub(options?.folder)
    const {photos,sources}=options
    if(!Array.isArray(photos)||!Array.isArray(sources)||sources.length!==photos.length||
       new Set(photos).size!==photos.length||!photos.every((photo,i)=>{
         const src=sources[i]
         return src&&src.photo===photo&&typeof src.sourceName==='string'&&src.sourceName.length&&
           (src.base==='result'||(src.base==='original'&&src.sourceName===photo))
       }))throw new FestralError('festral/invalid-sources','Проверьте выбранные кадры и версии')
    return this.runMany(options)
  }

  async runMany(options) {
    this.assertNotHub(options?.folder)
    const photos = Array.isArray(options.photos) ? options.photos : []
    if (photos.length === 0) {
      throw new FestralError('festral/no-photos', 'Не выбрано ни одного кадра')
    }
    const done = []
    const failed = []
    let total = 0
    for (const [index,photo] of photos.entries()) {
      try {
        const input=options.sources?.[index]??options
        const result = await this.runAction({
          sessionId: options.sessionId,
          folder: options.folder,
          photo,
          task: options.task,
          action: options.action,
          model: options.model,
          provider: options.provider,
          base: input.base,sourceName:input.sourceName,verifySource:!!options.sources,
        })
        total += result.cost
        done.push({ photo, cost: result.cost, outputName: result.outputName })
      } catch (error) {
        failed.push({
          photo,
          message: error instanceof Error ? error.message : String(error),
        })
      }
    }
    return {
      done,
      failed,
      total: Math.round(total * 100) / 100,
      count: photos.length,
    }
  }

  /**
   * Цена принятого кадра.
   *
   * Дешевизна попытки ничего не значит, если кадр не принят: считаем всю
   * потраченную сумму и делим на число принятых. Если не принят ни один —
   * отдаём расход отдельно и ноль в знаменателе, а не бесконечность.
   * @param dir - папка объекта.
   * @returns счёт и цена принятого кадра.
   */
  async acceptedPrice(dir) {
    const card = await this.readObjectAt(dir)
    const tally = card?.data['счёт'] ?? { генераций: 0, стоимость: 0 }
    const log = await this.readLog(dir)
    const photos = await this.photosOf(dir)
    // Принятым считается кадр, у которого человек поставил отметку «принят»
    // на выбранном варианте.
    let accepted = 0
    for (const photo of photos) {
      if (photo.chosen === undefined) continue
      const marks = photo.marks?.[photo.chosen]
      if (marks?.['принят'] === true) accepted += 1
    }
    const spent = Number(tally['стоимость'] ?? 0)
    const attempts = Number(tally['генераций'] ?? 0)
    return {
      attempts,
      spent: Math.round(spent * 100) / 100,
      accepted,
      pricePerAccepted: accepted === 0 ? null : Math.round((spent / accepted) * 100) / 100,
      logEntries: log.length,
    }
  }

  /**
   * Прочитать личную методику рабочей области.
   *
   * У каждого менеджера свой агент и своя рабочая область, поэтому опыт не
   * общий: то, что верно для элитной квартиры, неверно для хрущёвки. Методика
   * лежит рядом с привязкой и не перезаписывается обновлением плагина.
   * @param sessionId - сессия.
   * @returns текст методики или пустая строка, если её ещё нет.
   */
  async readMethod(sessionId) {
    const root = this.workspaceOf(sessionId)
    try {
      return await readFile(this.methodPath(root), 'utf8')
    } catch (error) {
      if (error.code === 'ENOENT') return ''
      throw new FestralError('festral/method-unreadable', `Методика не читается: ${error.message}`)
    }
  }

  /** Путь к личной методике рабочей области. */
  methodPath(root) {
    return join(root, BIND_DIR, 'методика.md')
  }

  /** Путь к снимку присутствия панели (живёт рядом с привязкой). */
  presencePath(root) {
    return join(root, BIND_DIR, PRESENCE_FILE)
  }

  /** Путь к состоянию редактора кадра (слои, черновики, сохранённые копии). */
  editsPath(dir) {
    return join(dir, EDITS_FILE)
  }

  /** Прочитать состояние редактора объекта; битый JSON — пустая карта. */
  async readEdits(dir) {
    try {
      const parsed = JSON.parse(await readFile(this.editsPath(dir), 'utf8'))
      return parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
    } catch {
      return {}
    }
  }

  /** Записать состояние редактора объекта. */
  async writeEdits(dir, edits) {
    await writeFile(this.editsPath(dir), JSON.stringify(edits, null, 2) + '\n', 'utf8')
  }

  /**
   * Состояние редактора для кадра: что редактировать и какие слои уже есть.
   *
   * Если в `variant` передан вариант, созданный редактором, отдаём его
   * исходник и слои — копию можно открыть и поправить. Для обычного варианта
   * или оригинала отдаём черновик именно этого исходника.
   * @param sessionId - сессия.
   * @param folder - папка объекта.
   * @param photo - имя кадра.
   * @param variant - вариант-источник или имя копии редактора; без него — оригинал.
   */
  async editorState(sessionId, folder, photo, variant) {
    this.assertNotHub(folder)
    const root = this.workspaceOf(sessionId)
    const dir = inside(root, join(root, folder))
    const photos = await this.photosOf(dir)
    const entry = photos.find(candidate => candidate.name === photo)
    if (entry === undefined) {
      throw new FestralError('festral/no-photo', `Кадр не найден: ${photo}`)
    }
    const chosen = typeof variant === 'string' && variant !== '' ? variant : null
    if (chosen !== null && !entry.variants.some(item => item.name === chosen)) {
      throw new FestralError('festral/no-variant', `Вариант не найден: ${chosen}`)
    }
    const edits = await this.readEdits(dir)
    const row = edits[entry.id] ?? {}
    const saved = row['варианты'] ?? {}
    const owned = chosen !== null ? saved[chosen] : undefined
    let source = chosen
    let target = null
    let layers = []
    if (owned !== undefined) {
      source = typeof owned['источник'] === 'string' ? owned['источник'] : null
      target = chosen
      layers = Array.isArray(owned['слои']) ? owned['слои'] : []
    } else {
      const draft = row['черновик']
      if (draft !== undefined && (draft['источник'] ?? null) === source) {
        layers = Array.isArray(draft['слои']) ? draft['слои'] : []
        target = typeof draft['цель'] === 'string' && saved[draft['цель']] !== undefined
          ? draft['цель'] : null
      }
    }
    const value = {
      folder, photo,
      layers: cleanEditorLayers(layers),
      variants: entry.variants.map(item => item.name),
      chosen: entry.chosen ?? null,
    }
    // null не проходит выходную схему инструмента: необязательные поля
    // просто не отдаём.
    if (source !== null) value.source = source
    if (target !== null) value.target = target
    return value
  }

  /**
   * Сохранить черновик редактора (слои без пересборки кадра).
   *
   * @param sessionId - сессия.
   * @param folder - папка объекта.
   * @param photo - имя кадра.
   * @param state - `{ source, target, layers }`.
   */
  async saveEditorDraft(sessionId, folder, photo, state) {
    this.assertNotHub(folder)
    const root = this.workspaceOf(sessionId)
    const dir = inside(root, join(root, folder))
    const photos = await this.photosOf(dir)
    const entry = photos.find(candidate => candidate.name === photo)
    if (entry === undefined) {
      throw new FestralError('festral/no-photo', `Кадр не найден: ${photo}`)
    }
    const source = typeof state?.source === 'string' && state.source !== '' ? state.source : null
    if (source !== null && !entry.variants.some(item => item.name === source)) {
      throw new FestralError('festral/no-variant', `Вариант не найден: ${source}`)
    }
    const edits = await this.readEdits(dir)
    const row = edits[entry.id] ?? {}
    row['черновик'] = {
      'источник': source,
      'цель': typeof state?.target === 'string' && state.target !== '' ? state.target : null,
      'слои': cleanEditorLayers(state?.layers),
      'когда': new Date().toISOString(),
    }
    edits[entry.id] = row
    await this.writeEdits(dir, edits)
    return { saved: true, layers: row['черновик']['слои'].length }
  }

  /**
   * Сохранить правки редактора в готовый кадр.
   *
   * Копия всегда новая (`-редN.png`), оригинал и чужие варианты не
   * перезаписываются. Если `target` — копия, созданная этим же редактором,
   * пересобираем её из исходника. Слои и источник сохраняются в правки.json,
   * чтобы копию можно было открыть и поправить позже.
   * @param sessionId - сессия.
   * @param folder - папка объекта.
   * @param photo - имя кадра.
   * @param options - `{ variant, target, layers }`.
   */
  async saveEditor(sessionId, folder, photo, options = {}) {
    this.assertNotHub(folder)
    const root = this.workspaceOf(sessionId)
    const dir = inside(root, join(root, folder))
    const photos = await this.photosOf(dir)
    const entry = photos.find(candidate => candidate.name === photo)
    if (entry === undefined) {
      throw new FestralError('festral/no-photo', `Кадр не найден: ${photo}`)
    }
    const edits = await this.readEdits(dir)
    const row = edits[entry.id] ?? {}
    const saved = row['варианты'] ?? {}
    const target = typeof options.target === 'string' && options.target !== '' ? options.target : null
    let source = typeof options.variant === 'string' && options.variant !== '' ? options.variant : null
    let outputName = target

    if (target !== null) {
      if (saved[target] === undefined) {
        throw new FestralError('festral/no-editor-copy', 'Перезаписать можно только копию, созданную редактором. Сохраните как новый кадр.')
      }
      if (!(await this.namesIn(join(dir, OUT_DIR))).includes(target)) {
        throw new FestralError('festral/no-variant', `Копия редактора не найдена на диске: ${target}`)
      }
      source = typeof saved[target]['источник'] === 'string' ? saved[target]['источник'] : null
    } else {
      await mkdir(join(dir, OUT_DIR), { recursive: true })
      const existing = new Set(await this.namesIn(join(dir, OUT_DIR)))
      const title = safeStem(entry.title)
      let number = 1
      do {
        outputName = `${entry.id}-${title}-ред${number}.png`
        number += 1
      } while (existing.has(outputName))
    }
    if (source !== null && !entry.variants.some(item => item.name === source)) {
      throw new FestralError('festral/no-variant', `Исходник правки не найден: ${source}`)
    }
    const sourcePath = source === null
      ? entry.original
      : entry.variants.find(item => item.name === source)?.path
    if (sourcePath === undefined) {
      throw new FestralError('festral/no-photo', `Исходник правки недоступен: ${photo}`)
    }
    const sharp = await loadSharp()
    const base = await sharp(await readFile(sourcePath)).rotate().toBuffer({ resolveWithObject: true })
    const width = base.info.width
    const height = base.info.height
    if (!width || !height) {
      throw new FestralError('festral/no-photo', `Кадр не прочитан: ${photo}`)
    }
    const layers = cleanEditorLayers(options.layers)
    const svg = overlaySvg(layers, width, height)
    const rendered = await sharp(base.data)
      .composite([{ input: Buffer.from(svg, 'utf8'), top: 0, left: 0 }])
      .png({ compressionLevel: 6 })
      .toBuffer()
    await mkdir(join(dir, OUT_DIR), { recursive: true })
    await writeFile(join(dir, OUT_DIR, outputName), rendered)

    const now = new Date().toISOString()
    row['варианты'] = saved
    saved[outputName] = { 'источник': source, 'слои': layers, 'когда': now }
    row['черновик'] = { 'источник': source, 'цель': outputName, 'слои': layers, 'когда': now }
    edits[entry.id] = row
    await this.writeEdits(dir, edits)

    // Свежая копия становится выбранной: человек ждёт увидеть результат.
    const card = await this.readObjectAt(dir)
    if (card !== undefined) {
      const frames = card.data['кадры'] ?? {}
      frames[entry.id] = {
        ...(frames[entry.id] ?? {}),
        'основа': 'вариант',
        'выбран': outputName,
        'выбран_когда': now,
      }
      card.data['кадры'] = frames
      const fresh = await this.photosOf(dir)
      card.data['фото'] = fresh.length
      card.data['очищено'] = fresh.filter(item => item.variants.length > 0).length
      await this.writeCard(dir, card.data, card.body)
    }
    await this.appendLog(dir, {
      операция: 'редактор',
      файл: photo,
      вариант: outputName,
      источник: source ?? 'оригинал',
      слоёв: layers.length,
      стоимость: 0,
    })
    return {
      photo,
      outputName,
      output: join(dir, OUT_DIR, outputName),
      layers: layers.length,
    }
  }

  /**
   * Снимок того, что человек видит в панели: экран, объект, кадр, отметки.
   *
   * Пишет только клиент по своему пульсу; агент читает. Файл — состояние
   * присутствия, а не данные: при скрытой вкладке клиент его удаляет, а без
   * пульса дольше PRESENCE_STALE_MS снимок считается устаревшим.
   * @param sessionId - сессия (нужна, чтобы проверить привязку рабочей области).
   * @returns снимок или `{ present: false }`.
   */
  async panelState(sessionId) {
    const root = this.workspaceOf(sessionId)
    const file = this.presencePath(root)
    try {
      const parsed = JSON.parse(await readFile(file, 'utf8'))
      const at = typeof parsed?.['обновлено'] === 'string' ? Date.parse(parsed['обновлено']) : 0
      const ageMs = at > 0 ? Date.now() - at : Number.POSITIVE_INFINITY
      if (parsed?.['скрыта'] === true || ageMs > PRESENCE_STALE_MS) {
        return { present: false, stale: at > 0 ? Math.round(ageMs / 1000) : null }
      }
      const value = {
        present: true,
        screen: parsed['экран'] ?? 'list',
        kind: parsed['вид'] ?? 'object',
        photos: Array.isArray(parsed['фото']) ? parsed['фото'] : [],
        checked: Array.isArray(parsed['отмечено']) ? parsed['отмечено'] : [],
        node: parsed['узел'] === true,
        map: parsed['карта'] === true,
        search: parsed['поиск'] === true,
        query: parsed['запрос'] ?? '',
        hidden: false,
        ageMs: Math.max(0, Math.round(ageMs)),
      }
      // null не проходит схему инструмента: необязательные поля просто не
      // отдаём, а не отдаём пустыми.
      if (typeof parsed['объект'] === 'string') value.folder = parsed['объект']
      if (typeof parsed['кадр'] === 'string') value.photo = parsed['кадр']
      if (typeof parsed['запрос'] === 'string' && parsed['запрос'] !== '') value.query = parsed['запрос']
      if (typeof parsed['обновлено'] === 'string') value.updatedAt = parsed['обновлено']
      return value
    } catch (error) {
      if (error.code === 'ENOENT') return { present: false, stale: null }
      return { present: false, stale: null, error: error.message }
    }
  }

  /**
   * Записать пульс панели. Клиент зовёт при смене экрана, кадра и отметок.
   *
   * Если окно скрыто, `hidden: true` — снимок удаляется, чтобы агент не
   * читал устаревший набор отметок.
   * @param sessionId - сессия.
   * @param state - `{ screen, kind, folder, photo, photos, checked, hidden, ... }`.
   * @returns `{ present, hidden }`.
   */
  async reportPresence(sessionId, state) {
    const root = this.workspaceOf(sessionId)
    const file = this.presencePath(root)
    const hidden = state?.hidden === true
    if (hidden) {
      await rm(file, { force: true })
      return { present: false, hidden: true }
    }
    const dir = join(root, BIND_DIR)
    await mkdir(dir, { recursive: true })
    const payload = {
      'обновлено': new Date().toISOString(),
      'скрыта': false,
      'экран': String(state?.screen ?? 'list'),
      'вид': String(state?.kind ?? 'object'),
      'объект': typeof state?.folder === 'string' && state.folder !== '' ? state.folder : null,
      'кадр': typeof state?.photo === 'string' && state.photo !== '' ? state.photo : null,
      'фото': Array.isArray(state?.photos) ? state.photos.filter(item => typeof item === 'string').slice(0, 500) : [],
      'отмечено': Array.isArray(state?.checked) ? state.checked.filter(item => typeof item === 'string').slice(0, 500) : [],
      'узел': state?.node === true,
      'карта': state?.map === true,
      'поиск': state?.search === true,
      'запрос': typeof state?.query === 'string' ? state.query.slice(0, 200) : '',
    }
    // Атомарная запись: два пульса могут прийти одновременно.
    const tmp = file + '.' + randomUUID() + '.tmp'
    await writeFile(tmp, JSON.stringify(payload, null, 2) + '\n', 'utf8')
    await rename(tmp, file)
    return { present: true, hidden: false }
  }

  /**
   * Дописать наблюдение в личную методику.
   *
   * Только дописывание: неудачные записи не удаляются — именно из них видно,
   * какая модель врёт. Слой («что проверено», «что работает», «что не работает»)
   * выбирает сам агент, чтобы файл не превращался в свалку.
   * @param sessionId - сессия.
   * @param entry - запись: слой, наблюдение, кадр, модель, оценка.
   * @returns куда записано.
   */
  async appendMethod(sessionId, entry) {
    const root = this.workspaceOf(sessionId)
    const dir = join(root, BIND_DIR)
    await mkdir(dir, { recursive: true })
    const file = this.methodPath(root)
    let current = ''
    try {
      current = await readFile(file, 'utf8')
    } catch (error) {
      if (error.code !== 'ENOENT') throw error
      // Первая запись заводит файл с понятной шапкой, а не с пустоты.
      current = [
        '# Методика рабочей области',
        '',
        'Личный опыт этого агента: какие модели годятся, какие задания дают',
        'результат, где рынок ошибается. Плагин этот файл не перезаписывает.',
        '',
        '## Что проверено',
        '',
        '## Что работает',
        '',
        '## Что не работает',
        '',
      ].join('\n')
    }

    const layer = String(entry.layer ?? 'проверено').trim()
    const title = { 'проверено': '## Что проверено', 'работает': '## Что работает', 'не работает': '## Что не работает' }[layer]
      ?? '## Что проверено'

    const when = new Date().toISOString().slice(0, 10)
    const head = [
      '',
      `### ${when}${entry.object === undefined ? '' : ` · ${entry.object}`}`
      + (entry.photo === undefined ? '' : ` · кадр ${entry.photo}`)
      + (entry.variant === undefined ? '' : ` · ${entry.variant}`),
      entry.model === undefined ? '' : `Модель: ${entry.model}.`,
      String(entry.note ?? '').trim(),
    ].filter(line => line !== '').join('\n')

    // Вставляем в конец нужного слоя, а не в конец файла: иначе запись
    // «что не работает» окажется под «что работает» и файл перестанет читаться.
    const lines = current.split('\n')
    const at = lines.findIndex(line => line.trim() === title)
    let next
    if (at === -1) {
      next = `${current.trimEnd()}\n\n${title}\n${head}\n`
    } else {
      // Конец слоя — следующий заголовок второго уровня или конец файла.
      let end = lines.length
      for (let i = at + 1; i < lines.length; i += 1) {
        if (/^## /u.test(lines[i])) { end = i; break }
      }
      const before = lines.slice(0, end).join('\n').trimEnd()
      const after = lines.slice(end).join('\n')
      next = after.trim() === ''
        ? `${before}\n${head}\n`
        : `${before}\n${head}\n\n${after.trimStart()}`
    }
    await writeFile(file, next, 'utf8')
    return { path: file, layer, total: next.length }
  }

  /**
   * Состояние рабочего стола целиком: привязка, объекты, очередь.
   * @param sessionId - сессия.
   * @returns сводка для панели.
   */
  async status(sessionId) {
    const listing = await this.listObjects(sessionId)
    return { ...listing, jobs: [...this.jobs.values()].filter(job => job.sessionId === sessionId) }
  }

  /**
   * Нанести надпись на готовый кадр.
   *
   * Рисует код, не модель: только так буквы остаются буквами. Размер шрифта
   * считается от ширины кадра, поэтому пресет одинаково выглядит на телефоне и
   * на камере. Настройки берутся из карточки, если не переданы явно.
   * @param options - сессия, объект, кадр, настройки надписи.
   * @returns путь готового файла.
   */
  async applyWatermark(options) {
    const { sessionId, folder, photo } = options
    this.assertNotHub(folder)
    const root = this.workspaceOf(sessionId)
    const dir = inside(root, join(root, folder))
    const card = await this.readObjectAt(dir)
    if (card === undefined) {
      throw new FestralError('festral/no-object', `Нет карточки объекта в ${folder}`)
    }
    // Пресет из карточки — основа; переданные поля его уточняют.
    const preset = { ...(card.data['надпись'] ?? {}), ...(options.overlay ?? {}) }
    const text = String(preset['текст'] ?? 'ФЕСТРАЛ')
    const subtitle = preset['подпись'] === null ? '' : String(preset['подпись'] ?? '')
    const corner = String(preset['угол'] ?? 'правый-нижний')
    const sizePercent = Number(preset['размер'] ?? 5)
    const opacity = Number(preset['прозрачность'] ?? 0.85)
    const color = String(preset['цвет'] ?? '#ffffff')

    // Источник — готовый кадр, иначе оригинал. Оригинал при этом не трогаем.
    const photos = await this.photosOf(dir)
    const entry = photos.find(candidate => candidate.name === photo)
    const source = entry?.result ?? entry?.original ?? join(dir, SRC_DIR, photo)
    const sharp = await loadSharp()
    // Читаем байты и отдаём их буфером: по имени файла sharp иногда не угадывает
    // формат (webp-результат, названный .webp, он открывать отказывается), а по
    // содержимому — угадывает всегда.
    const sourceBytes = await readFile(source)
    const image = sharp(sourceBytes)
    const { width = 0, height = 0 } = await image.metadata()
    if (width === 0 || height === 0) {
      throw new FestralError('festral/no-photo', `Кадр не прочитан: ${photo}`)
    }

    // Шрифт как доля ширины: 5% даёт ~64px на кадре 1280 — читаемо и не грубо.
    const fontSize = Math.max(12, Math.round((width * sizePercent) / 100))
    const subSize = Math.max(9, Math.round(fontSize * 0.30))
    const pad = Math.round(fontSize * 0.9)
    const subGap = Math.round(subSize * 1.5)
    const right = corner.includes('прав')
    // «нижний» пишется через «ж», поэтому проверяем обе формы: иначе кадр
    // молча уезжает в верхний угол.
    const bottom = corner.includes('низ') || corner.includes('нижн')
    const center = corner.includes('центр')
    const anchor = center ? 'middle' : right ? 'end' : 'start'

    // Ширина строки: у кириллицы прописные примерно 0.68em, у подписи ещё уже.
    const measure = (value, size) => Math.round(value.length * size * 0.68)
    const textWidth = Math.max(measure(text, fontSize), subtitle === '' ? 0 : measure(subtitle, subSize))
    const blockWidth = textWidth
    const blockHeight = subtitle === '' ? fontSize : fontSize + subGap
    const inset = Math.round(fontSize * 0.55)

    // Текст и плашка считаются от ОДНОГО угла, иначе они расходятся.
    const blockX = center
      ? Math.round((width - blockWidth) / 2)
      : right ? Math.round(width - inset - blockWidth) : inset
    const blockY = center
      ? Math.round((height - blockHeight) / 2)
      : bottom ? Math.round(height - inset - blockHeight) : inset
    // Базовая линия текста — от верха блока.
    const baseline = blockY + Math.round(fontSize * 0.82)
    const textX = anchor === 'middle' ? Math.round(blockX + blockWidth / 2) : anchor === 'end' ? blockX + blockWidth : blockX

    // Плашка — воздух вокруг блока, а не отдельная догадка о размере.
    const airX = Math.round(fontSize * 0.45)
    const airY = Math.round(fontSize * 0.35)
    const plateX = blockX - airX
    const plateY = blockY - airY
    const plateWidth = blockWidth + airX * 2
    const plateHeight = blockHeight + airY * 2

    const escape = (value) => value
      .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
    const svg = `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
      <rect x="${plateX}" y="${plateY}" width="${plateWidth}" height="${plateHeight}" rx="${Math.round(fontSize * 0.22)}" fill="#141a22" fill-opacity="${(opacity * 0.5).toFixed(2)}"/>
      <text x="${textX}" y="${baseline}" text-anchor="${anchor}" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="${fontSize}" font-weight="600" fill="${color}" fill-opacity="${opacity}">${escape(text)}</text>
      ${subtitle === '' ? '' : `<text x="${textX}" y="${baseline + subGap}" text-anchor="${anchor}" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="${subSize}" fill="${color}" fill-opacity="${(opacity * 0.8).toFixed(2)}">${escape(subtitle)}</text>`}
    </svg>`

    const outputDir = join(dir, OUT_DIR)
    await mkdir(outputDir, { recursive: true })
    const outputName = basename(photo)
    const outputPath = join(outputDir, outputName)
    // sharp не перезаписывает вход тем же путём: считаем в буфер и пишем потом.
    const rendered = await image
      .composite([{ input: Buffer.from(svg, 'utf8'), top: 0, left: 0 }])
      .toBuffer()
    const extension = extname(outputName).toLowerCase()
    const encoded = extension === '.jpg' || extension === '.jpeg'
      ? await sharp(rendered).jpeg({ quality: 92 }).toBuffer()
      : extension === '.webp'
        ? await sharp(rendered).webp({ quality: 92 }).toBuffer()
        : rendered
    await writeFile(outputPath, encoded)

    // Журнал: надпись — тоже операция над кадром, её видно в истории.
    await this.appendLog(dir, {
      операция: 'надпись',
      файл: photo,
      результат: outputName,
      текст: text,
      угол: corner,
      размер: fontSize,
      стоимость: 0,
    })

    return {
      photo,
      output: outputPath,
      text,
      corner,
      fontSize,
    }
  }
}

/** Имя службы в Cordis. */
export const name = 'festral'

/**
 * Службы, без которых плагин не включается.
 *
 * Объявлены на уровне модуля, а не через `ctx.inject` внутри `apply`: при
 * перезагрузке плагина вложенное волокно не переживает и инструменты молча
 * исчезают. `tools` и `connection` есть в любой веб-сборке, поэтому требовать
 * их безопасно.
 */
export const inject = ['sessions', 'tools', 'connection']

/**
 * Навыки плагина.
 *
 * Регистрируются из самого плагина, а не лежат в `.dsh/skills`: тогда они едут
 * вместе с версией кода и не расходятся с ним. Файлы те же, что в репозитории —
 * `skills/<имя>/SKILL.md`, поэтому человек читает то же, что и агент.
 *
 * Тело читается при загрузке плагина, а не при каждом запросе: навык нужен
 * редко и целиком, а держать его в памяти дешевле, чем читать диск на каждый
 * взгляд агента в каталог.
 */
const SKILLS = [
  {
    name: 'festral',
    file: new URL('./skills/festral/SKILL.md', import.meta.url),
    description: 'Работа с объектами и кадрами Festral: где лежат данные, что нельзя делать с оригиналом, как проверять работу модели и как вести свою методику в рабочей области.',
    whenToUse: 'Задача про фотографии объектов недвижимости, очистку кадров моделью, выбор варианта, надпись на фото или оценку того, сохранилась ли квартира после генерации.',
  },
  {
    name: 'festral-geophoto',
    file: new URL('./skills/festral-geophoto/SKILL.md', import.meta.url),
    description: 'Поиск конкретных фотографий среди фотографий города по EXIF GPS: найти нужный дом по координатам, проверить его глазами и честно назвать оговорки.',
    whenToUse: 'Нужно найти дом или объект на коллекции фотографий с геометками, сравнить кадры с эталоном, разобраться, какой из ближайших кадров показывает именно это здание.',
  },
  {
    name: 'festral-hub',
    file: new URL('./skills/festral-hub/SKILL.md', import.meta.url),
    description: 'Разбор хаба Festral по домам: как читать GPS кадров, строить план раскладки, проверять дом глазами по табличкам и фасадам, переносить кадры и не выдавать эвристику за доказательство.',
    whenToUse: 'В хабе лежат неразобранные кадры с геометками или адресами, нужно разложить их по домам, создать объекты, записать координаты и адреса, либо понять, почему кадр остался в хабе.',
  },
]

/**
 * Значения конфигурации по умолчанию.
 *
 * Схема `Config` намеренно не объявляется: без пакета schemastery она не
 * пройдёт проверку загрузчика, а плагину достаточно умолчаний. Поля можно
 * передать строкой патча — они лягут поверх этих значений.
 */
const DEFAULTS = {
  baseURL: 'https://routerai.ru/api/v1',
  apiKeyEnv: 'ROUTERAI_API_KEY',
  defaultModel: 'google/gemini-2.5-flash-image',
  // Модель распознавания текста. Дешёвая зрячая модель: читает таблички и
  // доски; задаётся строкой патча, если нужно поменять.
  ocrModel: 'google/gemini-3-flash-preview',
  // Откуда брать картинки по умолчанию: routerai (платно) или subscription
  // (подписка Codex). Путь к auth.json подписки ищется сам, а если на машине
  // он другой — задаётся в .фестрал/настройки.json или здесь.
  imageProvider: 'routerai',
  codexAuthFile: undefined,
  codexImageURL: undefined,
  codexImageModel: undefined,
  codexRefreshURL: undefined,
  codexClientId: undefined,
}

/**
 * Включить Host-половину.
 * @param ctx - контекст плагина.
 * @param config - конфигурация строки.
 */
export function apply(ctx, config = {}) {
  const service = new FestralService(ctx, { ...DEFAULTS, ...config })
  // `provide` регистрирует службу в волокне плагина; отдаёт её по имени `festral`.
  ctx.provide('festral', service)
  registerChannel(ctx, service)
  registerTools(ctx, service)
  registerSkill(ctx)
}

/**
 * Зарегистрировать навыки плагина.
 *
 * Навыки едут вместе с кодом: одна версия — один набор наработок, и они не
 * расходятся с тем, что реально умеет плагин. Человек, скачавший плагин,
 * получает и методику, а не только инструменты.
 *
 * Если службы навыков в сборке нет — плагин работает дальше без навыков:
 * отсутствие каталога не должно ломать сам рабочий стол.
 * @param ctx - контекст плагина.
 */
function registerSkill(ctx) {
  ctx.inject(['skills'], (inner) => {
    for (const definition of SKILLS) {
      inner.effect(async () => {
        let content
        try {
          content = await readFile(definition.file, 'utf8')
        } catch (error) {
          ctx.logger?.warn?.(`festral: навык ${definition.name} не прочитан: ${error.message}`)
          return () => {}
        }
        // Из файла берём только тело: имя и описание задаём здесь, чтобы они не
        // зависели от правок человека в шапке файла.
        const body = content.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/u, '')
        return inner.skills.register({
          name: definition.name,
          description: definition.description,
          whenToUse: definition.whenToUse,
          // Поля `source` и `provider` обязательны: без них навык
          // показывается в каталоге, но при загрузке падает с
          // «source must be a string». Проверено на живом DSH.
          source: 'runtime',
          provider: 'festral',
          content: body,
          invocation: { modelInvocable: true, userInvocable: true },
        })
      }, `festral: навык ${definition.name}`)
    }
  })
}

/** Маршрут панели внутри общего канала `/api`. */
const ROUTE = '/api/festral'

/**
 * Завести маршрут панели.
 *
 * Точный Fetch-маршрут под `/api` наследует проверку подлинности и доверия
 * оболочки: до обработчика доходит только владелец. Тело — JSON вида
 * `{ method, ...поля }`, ответ — обычный результат или ошибка с кодом.
 * @param ctx - контекст плагина.
 * @param service - служба рабочего стола.
 */
function registerChannel(ctx, service) {
  ctx.effect(() => ctx.connection.fetch.register({
    path: ROUTE,
    methods: ['POST'],
    requestBody: 'buffered',
    async fetch(request) {
      let payload
      try {
        payload = await request.json()
      } catch {
        return json({ ok: false, error: { code: 'festral/bad-request', message: 'Тело не является JSON', details: {} } }, 400)
      }
      // Кадр отдаётся сырыми байтами: браузеру нужен поток, а не base64 в JSON.
      if (payload?.method === 'photo' || payload?.method === 'hubPhoto') {
        try {
          const { bytes, type } = payload.method === 'hubPhoto'
            ? await service.hubPhotoBytes(payload.sessionId, payload.photo, payload.version === 'hubThumb')
            : await service.photoBytes(
              payload.sessionId, payload.folder, payload.photo, payload.version, payload.variant,
            )
          return new Response(bytes, {
            status: 200,
            headers: { 'content-type': type, 'cache-control': 'no-store' },
          })
        } catch (error) {
          return new Response(String(error instanceof Error ? error.message : error), {
            status: 404,
            headers: { 'content-type': 'text/plain; charset=utf-8' },
          })
        }
      }
      // Лицо хаба и локальные ассеты (Leaflet): видео Кашлак, постер, карта.
      // Тоже сырыми байтами по белому списку ASSETS.
      if (payload?.method === 'hubFace') {
        try {
          const { bytes, type } = await service.hubFaceBytes(payload.name)
          return new Response(bytes, {
            status: 200,
            headers: { 'content-type': type, 'cache-control': 'no-store' },
          })
        } catch (error) {
          return new Response(String(error instanceof Error ? error.message : error), {
            status: 404,
            headers: { 'content-type': 'text/plain; charset=utf-8' },
          })
        }
      }
      try {
        const value = await dispatch(service, payload ?? {}, request.signal)
        return json({ ok: true, value })
      } catch (error) {
        return json({
          ok: false,
          error: {
            code: error?.code ?? 'festral/failed',
            message: error instanceof Error ? error.message : String(error),
            details: {},
          },
        })
      }
    },
  }), 'festral: маршрут панели')
}

/**
 * Ответ в формате, который читает оболочка.
 * @param body - значение ответа.
 * @param status - HTTP-код.
 * @returns ответ Fetch.
 */
function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

/**
 * Один маршрутизатор для панели и инструментов агента.
 * @param service - служба рабочего стола.
 * @param request - `{ method, ...поля }`.
 * @param signal - отмена запроса.
 * @returns результат метода.
 */
async function dispatch(service, request, signal) {
  switch (request.method) {
    case 'status':
      return service.status(request.sessionId)
    case 'bind':
      return service.bind(request.sessionId)
    case 'unbind':
      return service.unbind(request.sessionId)
    case 'list':
      return service.listObjects(request.sessionId)
    case 'hub':
      return service.hubState(request.sessionId)
    case 'nodeTheme':
      return service.nodeTheme(request.force === true)
    case 'ensureHub':
      return { path: await service.ensureHub(request.sessionId) }
    case 'moveHub':
      return service.moveHubPhotos(
        request.sessionId, request.photos, request.folder, request.name, request.address,
      )
    case 'sortHub':
      return service.sortHub(request.sessionId, { apply: request.apply === true })
    case 'worldProject':
      return service.worldProject(request.sessionId)
    case 'saveWorldModel':
      return service.saveWorldModel(request.sessionId, request.folder, request.model)
    case 'mapObjects':
      return service.mapObjects(request.sessionId)
    case 'setCoordinates':
      return service.setObjectCoordinates(request.sessionId, request.folder, request.lat, request.lon)
    case 'setAddress':
      return service.setObjectAddress(request.sessionId, request.folder, request.address)
    case 'recognizeText':
      return service.recognizePhotos(request.sessionId, request.folder, {
        photos: request.photos, model: request.model, force: request.force === true,
      })
    case 'recognizeHub':
      return service.recognizeHubPhotos(request.sessionId, {
        photos: request.photos, model: request.model, force: request.force === true,
      })
    case 'objectTexts':
      return service.objectTexts(request.sessionId, request.folder)
    case 'searchTexts':
      return service.searchTexts(request.sessionId, request.query)
    case 'panelState':
      return service.panelState(request.sessionId)
    case 'reportPresence':
      return service.reportPresence(request.sessionId, request)
    case 'editorState':
      return service.editorState(request.sessionId, request.folder, request.photo, request.variant)
    case 'saveEditorDraft':
      return service.saveEditorDraft(request.sessionId, request.folder, request.photo, {
        source: request.source, target: request.target, layers: request.layers,
      })
    case 'saveEditor':
      return service.saveEditor(request.sessionId, request.folder, request.photo, {
        variant: request.variant, target: request.target, layers: request.layers,
      })
    case 'object':
      return service.objectDetail(request.sessionId, request.folder)
    case 'create':
      return service.createObject(request.sessionId, request.name, request.address)
    case 'add':
      return service.addPhotos(request.sessionId, request.folder, request.paths)
    case 'photos':
      return service.photosOf(resolve(request.folder))
    case 'models':
      return service.models()
    case 'actions':
      return (await service.readBinding(service.workspaceOf(request.sessionId)))?.действия ?? []
    case 'saveActions':
      return service.writeActions(
        service.workspaceOf(request.sessionId),
        request.actions,
      )
    case 'setModel':
      return service.setModel(request.sessionId, request.folder, request.model)
    case 'trashVariant':
    case 'restoreVariant':
      return service.setVariantTrash(request.sessionId,request.folder,request.photo,request.variant,request.method==='trashVariant')
    case 'trashPhoto':
    case 'restorePhoto':
      return service.setPhotoTrash(request.sessionId,request.folder,request.photo,request.method==='trashPhoto')
    case 'choose':
      return service.chooseVariant(request.sessionId, request.folder, request.photo, request.base === 'original' ? null : request.variant)
    case 'mark':
      return service.markVariant(
        request.sessionId, request.folder, request.photo, request.variant, request.marks,
      )
    case 'rename':
      return service.renamePhoto(request.sessionId, request.folder, request.photo, request.title)
    case 'openFolder':
      return service.openFolder(request.sessionId, request.folder)
    case 'method':
      return { text: await service.readMethod(request.sessionId) }
    case 'note':
      return service.appendMethod(request.sessionId, {
        layer: request.layer,
        note: request.note,
        object: request.object,
        photo: request.photo,
        variant: request.variant,
        model: request.model,
      })
    case 'upload':
      return service.uploadPhoto(
        request.sessionId, request.folder, request.name, request.base64,
      )
    case 'runSources':
      return service.runSources({
        sessionId:request.sessionId,folder:request.folder,photos:request.photos,
        sources:request.sources,task:request.task,model:request.model,
        provider:request.provider,action:request.action,
      })
    case 'run':
      return service.runMany({
        sessionId: request.sessionId,
        folder: request.folder,
        photos: request.photos,
        task: request.task,
        action: request.action,
        model: request.model,
        provider: request.provider,
        base: request.base,sourceName:request.sourceName,
      })
    case 'clean':
      return service.runMany({
        sessionId: request.sessionId,
        folder: request.folder,
        photos: request.photo === undefined ? [] : [request.photo],
        task: request.task ?? CLEAN_PROMPT,
        action: 'очистка',
        model: request.model,
        provider: request.provider,
      })
    case 'imageProvider':
      return service.imageProviderSettings(request.sessionId, request)
    case 'saveImageProvider':
      return service.saveImageProviderSettings(request.sessionId, request)
    case 'generateImage':
      return service.generateImage({
        sessionId: request.sessionId,
        folder: request.folder,
        prompt: request.prompt,
      })
    case 'watermark':
      return service.applyWatermark({
        sessionId: request.sessionId,
        folder: request.folder,
        photo: request.photo,
        overlay: request.overlay,
      })
    case 'diagnose':
      return {
        installDir: process.env.DSH_INSTALL_DIR ?? null,
        self: fileURLToPath(import.meta.url),
        execPath: process.execPath,
        resourcesPath: process.resourcesPath ?? null,
        cwd: process.cwd(),
        versions: { node: process.versions.node, electron: process.versions.electron ?? null },
      }
    default:
      throw new FestralError('festral/unknown-method', `Неизвестный метод: ${String(request.method)}`)
  }
}

/** Описание каталога объектов для инструментов. */

/** Описание одного объекта в выдаче инструментов. */
const OUTPUT_OBJECT = {
  type: 'object',
  properties: {
    folder: { type: 'string' },
    path: { type: 'string' },
    title: { type: 'string' },
    address: { type: 'string' },
    coordinates: { type: 'string' },
    status: { type: 'string' },
    photos: { type: 'number' },
    cleaned: { type: 'number' },
  },
  required: ['folder', 'path', 'title', 'address', 'status', 'photos', 'cleaned'],
  additionalProperties: true,
}

/** Описание кадра в выдаче инструментов. */
const OUTPUT_PHOTO = {
  type: 'object',
  properties: {
    name: { type: 'string' },
    original: { type: 'string' },
    // Необработанный кадр отдаёт `null`, поэтому тип описывается объединением
    // `oneOf`: массивы типов и `anyOf` эта схема не принимает.
    result: { oneOf: [{ type: 'string' }, { type: 'null' }] },
  },
  required: ['name', 'original', 'result'],
  additionalProperties: true,
}

/**
 * Зарегистрировать инструменты агента поверх той же службы.
 *
 * Сессию инструмент не спрашивает: `exec.agent.id` — это и есть сессия, на
 * чьей рабочей папке работает агент. Так модели не приходится угадывать
 * идентификатор, а панель и агент остаются на одном пути.
 * @param ctx - контекст плагина.
 * @param service - служба рабочего стола.
 */
function registerTools(ctx, service) {
  const text = (value) => [{ type: 'text', text: value }]
  /** Регистрация одного инструмента с общим каркасом. */
  const add = (definition) => ctx.effect(
    () => ctx.tools.register(definition),
    `festral: ${definition.name}`,
  )

  add({
      name: 'list_objects',
      description: 'Список объектов недвижимости в каталоге рабочей области с состоянием каждого.',
      parameters: {},
      output: {
        schema: {
          type: 'object',
          properties: {
            bound: { type: 'boolean' },
            root: { type: 'string' },
            objects: { type: 'array', items: OUTPUT_OBJECT },
          },
          required: ['bound', 'root', 'objects'],
          additionalProperties: true,
        },
        render: (_args, value) => text(value.bound
          ? `Объектов: ${value.objects.length}\n` + value.objects
            .map(item => `- ${item.title} (${item.address}) · фото ${item.photos}, очищено ${item.cleaned}`)
            .join('\n')
          : 'Рабочая область не привязана к Фестралу. Привяжите её карточкой в правой панели.'),
      },
      async execute(_args, exec) {
        return service.listObjects(exec.agent.id)
      },
    })

    add({
      name: 'create_object',
      description: 'Создать объект: папку с карточкой объект.md в каталоге рабочей области.',
      parameters: {
        name: { type: 'string', required: true, description: 'Название объекта, оно же имя папки' },
        address: { type: 'string', description: 'Адрес объекта' },
      },
      output: {
        schema: { ...OUTPUT_OBJECT },
        render: (_args, value) => text(`Объект «${value.title}» создан: ${value.path}`),
      },
      async execute(args, exec) {
        const created = await service.createObject(exec.agent.id, args.name, args.address ?? '')
        return { ...created, photos: 0, cleaned: 0 }
      },
    })

    add({
      name: 'add_photos',
      description: 'Добавить фотографии в объект: файлы копируются в исходники/.',
      parameters: {
        folder: { type: 'string', required: true, description: 'Папка объекта' },
        paths: {
          type: 'array', items: { type: 'string' }, required: true,
          description: 'Абсолютные пути к кадрам',
        },
      },
      output: {
        schema: {
          type: 'object',
          properties: {
            added: { type: 'array', items: { type: 'string' } },
            skipped: {
              type: 'array',
              items: {
                type: 'object',
                properties: { path: { type: 'string' }, reason: { type: 'string' } },
                required: ['path', 'reason'],
                additionalProperties: true,
              },
            },
          },
          required: ['added', 'skipped'],
          additionalProperties: true,
        },
        render: (_args, value) => text(
          `Добавлено: ${value.added.length}` + (value.skipped.length === 0
            ? ''
            : `\nПропущено: ${value.skipped.length} (${value.skipped.map(item => item.reason).join(', ')})`)),
      },
      async execute(args, exec) {
        return service.addPhotos(exec.agent.id, args.folder, args.paths)
      },
    })

    add({
      name: 'list_photos',
      description: 'Состояние кадров объекта: оригинал и есть ли результат.',
      parameters: {
        folder: { type: 'string', required: true, description: 'Папка объекта' },
      },
      output: {
        schema: {
          type: 'object',
          properties: { photos: { type: 'array', items: OUTPUT_PHOTO } },
          required: ['photos'],
          additionalProperties: true,
        },
        render: (_args, value) => text(value.photos.length === 0
          ? 'Кадров нет'
          : value.photos
            .map(photo => `- ${photo.name} · ${photo.result == null ? 'не обработан' : 'готов'}`)
            .join('\n')),
      },
      async execute(args, exec) {
        const root = service.workspaceOf(exec.agent.id)
        const dir = inside(root, join(root, args.folder))
        const photos = (await service.photosOf(dir))
          .map(photo => ({ ...photo, result: photo.result ?? null }))
        return { photos }
      },
    })

    add({
      name: 'clean_room',
      description: 'Изменить кадр моделью по заданию: убрать вещи, добавить света, выровнять перспективу и так далее. Геометрия по умолчанию защищена. Оригинал не перезаписывается.',
      parameters: {
        folder: { type: 'string', required: true, description: 'Папка объекта' },
        photo: { type: 'string', required: true, description: 'Имя файла в исходники/' },
        task: {
          type: 'string',
          description: 'Что сделать с кадром своими словами; без него — уборка помещения',
        },
        model: { type: 'string', description: 'Идентификатор модели; без него — модель по умолчанию' },
        provider: {
          type: 'string',
          enum: ['routerai', 'subscription'],
          description: 'Откуда генерировать: routerai (платно, по ключу) или subscription (подписка Codex, без денег); без него — из настройки плагина',
        },
      },
      output: {
        schema: {
          type: 'object',
          properties: {
            done: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  photo: { type: 'string' },
                  cost: { type: 'number' },
                  outputName: { type: 'string' },
                },
                required: ['photo', 'cost', 'outputName'],
                additionalProperties: true,
              },
            },
            failed: {
              type: 'array',
              items: {
                type: 'object',
                properties: { photo: { type: 'string' }, message: { type: 'string' } },
                required: ['photo', 'message'],
                additionalProperties: true,
              },
            },
            total: { type: 'number' },
            count: { type: 'number' },
          },
          required: ['done', 'failed', 'total', 'count'],
          additionalProperties: true,
        },
        render: (_args, value) => text(
          `Готово кадров: ${value.done.length} из ${value.count} · ${value.total.toFixed(2)} ₽`
          + (value.failed.length === 0
            ? ''
            : `\nНе вышло: ${value.failed.map(item => `${item.photo}: ${item.message}`).join('; ')}`)),
      },
      async execute(args, exec) {
        return service.runMany({
          sessionId: exec.agent.id,
          folder: args.folder,
          photos: [args.photo],
          task: args.task ?? CLEAN_PROMPT,
          action: args.task === undefined ? 'очистка' : 'задание',
          model: args.model,
          provider: args.provider,
        })
      },
    })

    add({
      name: 'generate_image',
      description: 'Сгенерировать изображение по подписке Codex (ChatGPT) и сохранить PNG новым кадром (исходники/ объекта) или в готовые/ рабочей области. Не тратит ключ RouterAI и не зовёт языковую модель.',
      parameters: {
        prompt: { type: 'string', required: true, description: 'Что нарисовать' },
        folder: { type: 'string', description: 'Папка объекта; без неё — в готовые/ рабочей области' },
      },
      output: {
        schema: {
          type: 'object',
          properties: {
            output: { type: 'string' },
            outputName: { type: 'string' },
            bytes: { type: 'number' },
            size: { type: 'string' },
            model: { type: 'string' },
            ms: { type: 'number' },
          },
          required: ['output', 'outputName', 'bytes', 'model', 'ms'],
          additionalProperties: true,
        },
        render: (_args, value) => text(
          `Изображение по подписке: ${value.outputName} · ${value.model} · ${(value.bytes / 1024).toFixed(0)} КБ · ${(value.ms / 1000).toFixed(1)} с`),
      },
      async execute(args, exec) {
        return service.generateImage({
          sessionId: exec.agent.id,
          folder: args.folder,
          prompt: args.prompt,
        })
      },
    })

    add({
      name: 'image_provider_status',
      description: 'Проверить, доступна ли генерация изображений по подписке Codex на этой машине: где лежит auth.json, какая модель и адрес, истёк ли токен. Ничего не отправляет.',
      parameters: {},
      output: {
        schema: {
          type: 'object',
          properties: {
            provider: { type: 'string' },
            settings: { type: 'object', additionalProperties: true },
            status: { type: 'object', additionalProperties: true },
          },
          required: ['provider', 'settings', 'status'],
          additionalProperties: true,
        },
        render: (_args, value) => text(
          value.status.available
            ? `Подписка Codex доступна: ${value.status.authFile} · ${value.status.model} · источник: ${value.status.source}`
            : `Подписка Codex недоступна: ${value.status.message ?? 'нет авторизации'}`),
      },
      async execute(_args, exec) {
        return service.imageProviderSettings(exec.agent.id)
      },
    })

    add({
      name: 'set_image_provider',
      description: 'Задать пути и адрес подписки Codex для этой рабочей области без правки плагина: codexHome, authFile (путь к auth.json), baseURL, model, refreshURL и провайдер. Сохраняется в .фестрал/настройки.json.',
      parameters: {
        codexHome: { type: 'string', description: 'Папка Codex на этой машине (например ~/.codex); из неё берётся auth.json' },
        authFile: { type: 'string', description: 'Абсолютный путь к auth.json Codex на этой машине' },
        baseURL: { type: 'string', description: 'Адрес картинной ручки, по умолчанию https://chatgpt.com/backend-api/codex' },
        model: { type: 'string', description: 'Модель картинок, по умолчанию gpt-image-2' },
        refreshURL: { type: 'string', description: 'Адрес обновления токена, по умолчанию https://auth.openai.com/oauth/token' },
        provider: {
          type: 'string',
          enum: ['routerai', 'subscription'],
          description: 'Провайдер картинок по умолчанию для этой рабочей области',
        },
      },
      output: {
        schema: {
          type: 'object',
          properties: {
            file: { type: 'string' },
            settings: { type: 'object', additionalProperties: true },
            status: { type: 'object', additionalProperties: true },
          },
          required: ['file', 'settings', 'status'],
          additionalProperties: true,
        },
        render: (_args, value) => text(
          `Настройки подписки сохранены: ${value.file}` +
          (value.status.available
            ? ` · ${value.settings.authFile}`
            : ` · ${value.status.message ?? 'авторизация пока не найдена'}`)),
      },
      async execute(args, exec) {
        return service.saveImageProviderSettings(exec.agent.id, args)
      },
    })

    add({
      name: 'apply_watermark',
      description: 'Нанести надпись на кадр кодом — не моделью. Пресет берётся из объект.md, переданные поля его уточняют.',
      parameters: {
        folder: { type: 'string', required: true, description: 'Папка объекта' },
        photo: { type: 'string', required: true, description: 'Имя файла кадра' },
        text: { type: 'string', description: 'Текст надписи; по умолчанию из карточки' },
        corner: {
          type: 'string',
          description: 'Положение: левый-верхний, правый-верхний, левый-нижний, правый-нижний, центр',
        },
        size: { type: 'number', description: 'Размер шрифта в процентах от ширины кадра' },
      },
      output: {
        schema: {
          type: 'object',
          properties: {
            photo: { type: 'string' },
            output: { type: 'string' },
            text: { type: 'string' },
            corner: { type: 'string' },
            fontSize: { type: 'number' },
          },
          required: ['photo', 'output', 'text', 'corner', 'fontSize'],
          additionalProperties: true,
        },
        render: (_args, value) => text(
          `Надпись «${value.text}» нанесена на ${value.photo} · ${value.corner} · ${value.fontSize}px`),
      },
      async execute(args, exec) {
        const overlay = {}
        if (args.text !== undefined) overlay['текст'] = args.text
        if (args.corner !== undefined) overlay['угол'] = args.corner
        if (args.size !== undefined) overlay['размер'] = args.size
        return service.applyWatermark({
          sessionId: exec.agent.id,
          folder: args.folder,
          photo: args.photo,
          overlay,
        })
      },
    })

    add({
      name: 'list_models',
      description: 'Модели, которые правят изображение, с ценой за кадр — для выбора перед очисткой.',
      parameters: {},
      output: {
        schema: {
          type: 'object',
          properties: {
            models: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  name: { type: 'string' },
                  perShot: { type: 'number' },
                },
                required: ['id', 'name', 'perShot'],
                additionalProperties: true,
              },
            },
          },
          required: ['models'],
          additionalProperties: true,
        },
        render: (_args, value) => text(value.models
          .map(model => `- ${model.name} · ${model.perShot.toFixed(2)} ₽/кадр`)
          .join('\n')),
      },
      async execute() {
        return { models: await service.models() }
      },
    })

    add({
      name: 'read_method',
      description: 'Прочитать личную методику этой рабочей области: какие модели годятся, какие задания дают результат, где был подвох. Читай в начале работы, чтобы не повторять прошлых ошибок.',
      parameters: {},
      output: {
        schema: {
          type: 'object',
          properties: { text: { type: 'string' } },
          required: ['text'],
          additionalProperties: true,
        },
        render: (_args, value) => text(value.text.trim() === ''
          ? 'Методики ещё нет. Заведи её первой же записью через note_lesson.'
          : value.text),
      },
      async execute(_args, exec) {
        return { text: await service.readMethod(exec.agent.id) }
      },
    })

    add({
      name: 'note_lesson',
      description: 'Записать наблюдение в личную методику рабочей области: что проверил, что вышло, что решил. Только проверенные факты с привязкой к кадру. Правило, выведенное из нескольких фактов, предлагай человеку, а не вноси молча.',
      parameters: {
        layer: {
          type: 'string',
          enum: ['проверено', 'работает', 'не работает'],
          description: 'Слой: разовый факт, подтверждённое правило или то, что подводило',
        },
        note: { type: 'string', required: true, description: 'Что проверил, что вышло, что решил' },
        object: { type: 'string', description: 'Объект, к которому относится наблюдение' },
        photo: { type: 'string', description: 'Кадр' },
        variant: { type: 'string', description: 'Вариант генерации' },
        model: { type: 'string', description: 'Модель, которой делали' },
      },
      output: {
        schema: {
          type: 'object',
          properties: {
            path: { type: 'string' },
            layer: { type: 'string' },
          },
          required: ['path', 'layer'],
          additionalProperties: true,
        },
        render: (_args, value) => text(`Записано в методику (${value.layer}): ${value.path}`),
      },
      async execute(args, exec) {
        return service.appendMethod(exec.agent.id, {
          layer: args.layer,
          note: args.note,
          object: args.object,
          photo: args.photo,
          variant: args.variant,
          model: args.model,
        })
      },
    })

    add({
      name: 'object_status',
      description: 'Что в очереди, что готово, что не вышло — по объекту или по всему каталогу.',
      parameters: {
        folder: { type: 'string', description: 'Папка объекта; без неё — весь каталог' },
      },
      output: {
        schema: {
          type: 'object',
          properties: {
            bound: { type: 'boolean' },
            objects: { type: 'array', items: OUTPUT_OBJECT },
            jobs: { type: 'array', items: { type: 'object', additionalProperties: true } },
          },
          required: ['bound', 'objects', 'jobs'],
          additionalProperties: true,
        },
        render: (_args, value) => text(value.objects.length === 0
          ? 'Каталог пуст'
          : value.objects.map(item => `${item.title}: фото ${item.photos}, очищено ${item.cleaned}`).join('\n')),
      },
      async execute(_args, exec) {
        return service.status(exec.agent.id)
      },
    })

    add({
      name: 'hub_photos',
      description: 'Кадры хаба: имя, короткий id и GPS из EXIF, если он есть. Точка — место съёмки, а не крыша дома.',
      parameters: {},
      output: {
        schema: {
          type: 'object',
          properties: {
            folder: { type: 'string' },
            path: { type: 'string' },
            photos: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  name: { type: 'string' },
                  title: { type: 'string' },
                  lat: { type: 'number' },
                  lon: { type: 'number' },
                },
                required: ['name'],
                additionalProperties: true,
              },
            },
            objects: { type: 'array', items: { type: 'object', additionalProperties: true } },
          },
          required: ['folder', 'path', 'photos', 'objects'],
          additionalProperties: true,
        },
        render: (_args, value) => text(
          `Кадров в хабе: ${value.photos.length}\n` + value.photos
            .map(photo => `- ${photo.name}` + (photo.lat === undefined
              ? ' · без GPS'
              : ` · ${photo.lat.toFixed(5)}, ${photo.lon.toFixed(5)}`))
            .join('\n')),
      },
      async execute(_args, exec) {
        return service.hubState(exec.agent.id)
      },
    })

    add({
      name: 'sort_hub',
      description: 'План раскладки хаба по домам: кадр с GPS относится к ближайшему историческому (деревянному/малоэтажному) дому из OSM в пределах 60 м. ЭТО ЭВРИСТИКА, а не доказательство: план нужно проверить глазами. Без apply ничего не двигает; с apply создаёт объекты и переносит кадры.',
      parameters: {
        apply: { type: 'boolean', description: 'Выполнить перенос по плану; по умолчанию только план' },
      },
      output: {
        schema: {
          type: 'object',
          properties: {
            bound: { type: 'boolean' },
            plan: { type: 'array', items: { type: 'object', additionalProperties: true } },
            unmatched: { type: 'array', items: { type: 'object', additionalProperties: true } },
            applied: { type: 'boolean' },
            moved: { type: 'number' },
            created: { type: 'array', items: { type: 'string' } },
          },
          required: ['bound', 'plan', 'unmatched', 'applied', 'moved', 'created'],
          additionalProperties: true,
        },
        render: (_args, value) => text(
          (value.applied ? `Перенесено: ${value.moved}` : 'План без переноса')
          + ` · домов: ${value.plan.length} · без дома: ${value.unmatched.length}`
          + (value.applied && value.created?.length ? ` · создано: ${value.created.join(', ')}` : '')
          + '\n' + value.plan.map(group =>
            `- ${group.title} · ${group.photos.length} фото · ${group.lat}, ${group.lon}`).join('\n')
          + (value.unmatched.length === 0 ? '' : '\nНе сопоставлены: ' + value.unmatched
            .map(item => `${item.photo} (${item.reason})`).join(', '))),
      },
      async execute(args, exec) {
        return service.sortHub(exec.agent.id, { apply: args.apply === true })
      },
    })

    add({
      name: 'move_hub_photos',
      description: 'Перенести выбранные кадры из хаба в существующий объект или в новый объект (name + address). Файлы переносятся, а не копируются. Это единственное изменение, которое допускает хаб.',
      parameters: {
        photos: { type: 'array', items: { type: 'string' }, required: true, description: 'Имена кадров в хабе' },
        folder: { type: 'string', description: 'Папка существующего объекта' },
        name: { type: 'string', description: 'Название нового объекта, если папка не задана' },
        address: { type: 'string', description: 'Адрес нового объекта' },
      },
      output: {
        schema: {
          type: 'object',
          properties: {
            folder: { type: 'string' },
            moved: { type: 'array', items: { type: 'object', additionalProperties: true } },
            skipped: { type: 'array', items: { type: 'object', additionalProperties: true } },
          },
          required: ['folder', 'moved', 'skipped'],
          additionalProperties: true,
        },
        render: (_args, value) => text(
          `Перенесено: ${value.moved.length} → ${value.folder}`
          + (value.skipped.length === 0
            ? ''
            : `\nПропущено: ${value.skipped.length} (${value.skipped.map(item => item.reason).join(', ')})`)),
      },
      async execute(args, exec) {
        return service.moveHubPhotos(exec.agent.id, args.photos, args.folder, args.name, args.address)
      },
    })

    add({
      name: 'map_objects',
      description: 'Координаты объектов для карты: из поля «координаты» карточки, иначе из EXIF первого исходника. Точка EXIF — место съёмки, а не крыша дома.',
      parameters: {},
      output: {
        schema: {
          type: 'object',
          properties: {
            bound: { type: 'boolean' },
            markers: { type: 'array', items: { type: 'object', additionalProperties: true } },
            missing: { type: 'array', items: { type: 'object', additionalProperties: true } },
          },
          required: ['bound', 'markers', 'missing'],
          additionalProperties: true,
        },
        render: (_args, value) => text(
          `На карте объектов: ${value.markers.length}` + (value.missing.length === 0
            ? ''
            : ` · без координат: ${value.missing.map(item => item.title).join(', ')}`)
          + '\n' + value.markers.map(item =>
            `- ${item.title} · ${item.lat}, ${item.lon} · ${item.source}`).join('\n')),
      },
      async execute(_args, exec) {
        return service.mapObjects(exec.agent.id)
      },
    })

    add({
      name: 'set_object_coords',
      description: 'Запомнить координаты объекта в карточке объект.md. Оригиналы и заметки не трогаются.',
      parameters: {
        folder: { type: 'string', required: true, description: 'Папка объекта' },
        lat: { type: 'number', required: true, description: 'Широта' },
        lon: { type: 'number', required: true, description: 'Долгота' },
      },
      output: {
        schema: {
          type: 'object',
          properties: {
            folder: { type: 'string' },
            coordinates: { type: 'string' },
            lat: { type: 'number' },
            lon: { type: 'number' },
          },
          required: ['folder', 'coordinates', 'lat', 'lon'],
          additionalProperties: true,
        },
        render: (_args, value) => text(`Координаты ${value.folder}: ${value.coordinates}`),
      },
      async execute(args, exec) {
        return service.setObjectCoordinates(exec.agent.id, args.folder, args.lat, args.lon)
      },
    })

    add({
      name: 'set_object_address',
      description: 'Запомнить адрес объекта в карточке объект.md. Название папки не меняется.',
      parameters: {
        folder: { type: 'string', required: true, description: 'Папка объекта' },
        address: { type: 'string', required: true, description: 'Адрес' },
      },
      output: {
        schema: {
          type: 'object',
          properties: {
            folder: { type: 'string' },
            address: { type: 'string' },
          },
          required: ['folder', 'address'],
          additionalProperties: true,
        },
        render: (_args, value) => text(`Адрес ${value.folder}: ${value.address || '—'}`),
      },
      async execute(args, exec) {
        return service.setObjectAddress(exec.agent.id, args.folder, args.address)
      },
    })

    add({
      name: 'recognize_text',
      description: 'Распознать текст на кадрах объекта зрячей моделью (таблички, номера домов, доски, вывески) и сохранить его в тексты.json. Уже распознанные кадры не пересчитываются без force.',
      parameters: {
        folder: { type: 'string', required: true, description: 'Папка объекта' },
        photos: { type: 'array', items: { type: 'string' }, description: 'Имена кадров; без него — все' },
        model: { type: 'string', description: 'Модель распознавания; без неё — модель по умолчанию' },
        force: { type: 'boolean', description: 'Пересчитать даже уже распознанные кадры' },
      },
      output: {
        schema: {
          type: 'object',
          properties: {
            folder: { type: 'string' },
            model: { type: 'string' },
            done: { type: 'array', items: { type: 'object', additionalProperties: true } },
            failed: { type: 'array', items: { type: 'object', additionalProperties: true } },
            total: { type: 'number' },
          },
          required: ['folder', 'model', 'done', 'failed', 'total'],
          additionalProperties: true,
        },
        render: (_args, value) => text(
          `Распознано: ${value.done.filter(item => !item.cached).length}` +
          (value.done.some(item => item.cached) ? ` · из кэша: ${value.done.filter(item => item.cached).length}` : '') +
          ` · ${value.total.toFixed(2)} ₽` +
          (value.failed.length === 0 ? '' : `\nНе вышло: ${value.failed.map(item => `${item.name} — ${item.message}`).join('; ')}`) +
          '\n' + value.done.map(item => `- ${item.id}: ${item.text === '' ? '(текста нет)' : item.text.replace(/\n/g, ' / ')}`).join('\n')),
      },
      async execute(args, exec) {
        return service.recognizePhotos(exec.agent.id, args.folder, {
          photos: args.photos, model: args.model, force: args.force === true,
        })
      },
    })

    add({
      name: 'recognize_hub_text',
      description: 'Распознать текст на кадрах хаба и сохранить его рядом с привязкой (тексты-хаба.json). При переносе кадра в объект текст переезжает в тексты.json объекта.',
      parameters: {
        photos: { type: 'array', items: { type: 'string' }, description: 'Имена кадров; без него — все' },
        model: { type: 'string', description: 'Модель распознавания; без неё — модель по умолчанию' },
        force: { type: 'boolean', description: 'Пересчитать даже уже распознанные кадры' },
      },
      output: {
        schema: {
          type: 'object',
          properties: {
            model: { type: 'string' },
            done: { type: 'array', items: { type: 'object', additionalProperties: true } },
            failed: { type: 'array', items: { type: 'object', additionalProperties: true } },
            total: { type: 'number' },
          },
          required: ['model', 'done', 'failed', 'total'],
          additionalProperties: true,
        },
        render: (_args, value) => text(
          `Распознано в хабе: ${value.done.filter(item => !item.cached).length}` +
          (value.done.some(item => item.cached) ? ` · из кэша: ${value.done.filter(item => item.cached).length}` : '') +
          ` · ${value.total.toFixed(2)} ₽` +
          (value.failed.length === 0 ? '' : `\nНе вышло: ${value.failed.map(item => `${item.name} — ${item.message}`).join('; ')}`)),
      },
      async execute(args, exec) {
        return service.recognizeHubPhotos(exec.agent.id, {
          photos: args.photos, model: args.model, force: args.force === true,
        })
      },
    })

    add({
      name: 'search_texts',
      description: 'Поиск по всем распознанным текстам: по объектам и по хабу. Ищет подстроку без учёта регистра и ё/е; совпадение в адресе или имени кадра тоже попадает в выдачу.',
      parameters: {
        query: { type: 'string', required: true, description: 'Что искать: номер дома, улица, имя на доске, вывеска' },
      },
      output: {
        schema: {
          type: 'object',
          properties: {
            query: { type: 'string' },
            matches: { type: 'array', items: { type: 'object', additionalProperties: true } },
            objects: { type: 'array', items: { type: 'string' } },
            hub: { type: 'array', items: { type: 'object', additionalProperties: true } },
          },
          required: ['query', 'matches'],
          additionalProperties: true,
        },
        render: (_args, value) => text(
          value.matches.length === 0
            ? `По запросу «${value.query}» ничего не найдено`
            : value.matches.map(item =>
              `- ${item.title}${item.id ? ' · ' + item.id : ''}${item.photo ? ' · ' + item.photo : ''}` +
              (item.text ? ': ' + item.text.replace(/\n/g, ' / ') : ' (совпадение в адресе)')).join('\n')),
      },
      async execute(args, exec) {
        return service.searchTexts(exec.agent.id, args.query)
      },
    })

    add({
      name: 'panel_state',
      description: 'Что человек видит в панели Фестрала сейчас: экран (список, объект, хаб, карта, поиск), открытый объект, текущий кадр и отмеченные кадры. Снимок пишет клиент; если окно скрыто или пульс устарел — present: false. Состояние→подсказка, а не приказ.',
      parameters: {},
      output: {
        schema: {
          type: 'object',
          properties: {
            present: { type: 'boolean' },
            screen: { type: 'string' },
            kind: { type: 'string' },
            folder: { type: 'string' },
            photo: { type: 'string' },
            photos: { type: 'array', items: { type: 'string' } },
            checked: { type: 'array', items: { type: 'string' } },
            node: { type: 'boolean' },
            map: { type: 'boolean' },
            search: { type: 'boolean' },
            query: { type: 'string' },
            hidden: { type: 'boolean' },
            updatedAt: { type: 'string' },
            ageMs: { type: 'number' },
          },
          required: ['present'],
          additionalProperties: true,
        },
        render: (_args, value) => text(value.present
          ? `Экран: ${value.screen}` +
            (value.folder ? ` · объект: ${value.folder}` : '') +
            (value.photo ? ` · кадр: ${value.photo}` : '') +
            (value.checked?.length ? ` · отмечено (${value.checked.length}): ${value.checked.join(', ')}` : ' · отмеченных нет') +
            (value.node ? ' · узел открыт' : '') +
            (value.map ? ' · карта открыта' : '') +
            (value.search ? ` · поиск${value.query ? ': «' + value.query + '»' : ''}` : '') +
            `\nОбновлено ${value.ageMs} мс назад` +
            (value.photos?.length ? ` · кадров на экране: ${value.photos.length} (${value.photos.join(', ')})` : '')
          : 'Панель скрыта или пульс устарел — человек сейчас не работает с Фестралом' +
            (value.stale == null ? '' : ` (последний снимок ${value.stale} с назад)`)),
      },
      async execute(_args, exec) {
        return service.panelState(exec.agent.id)
      },
    })

    add({
      name: 'edit_frame',
      description: 'Редактор выбранного кадра: нанести текстовую плашку (белый текст, чёрный фон, толстая жёлтая обводка), линии/прямоугольники/стрелки-пометки и SVG-инфографику, затем сохранить в новую копию. Оригинал не перезаписывается; состояние слоёв сохраняется в правки.json и копию можно открыть и поправить.',
      parameters: {
        folder: { type: 'string', required: true, description: 'Папка объекта' },
        photo: { type: 'string', required: true, description: 'Имя кадра' },
        variant: { type: 'string', description: 'Вариант-источник; без него — оригинал' },
        target: { type: 'string', description: 'Имя копии редактора для пересохранения; без него — новая копия' },
        layers: {
          type: 'array', required: true,
          description: 'Слои: {type:"plate",text,x,y,w,h,fontSize,align:"left|center|right",color,background,border,borderWidth,radius} | {type:"draw",tool:"pen|rect|arrow",points,color,width} | {type:"svg",svg,x,y,w,h}; координаты в долях ширины кадра',
        },
      },
      output: {
        schema: {
          type: 'object',
          properties: {
            photo: { type: 'string' },
            outputName: { type: 'string' },
            output: { type: 'string' },
            source: { type: 'string' },
            layers: { type: 'number' },
          },
          required: ['photo', 'outputName', 'output', 'layers'],
          additionalProperties: true,
        },
        render: (_args, value) => text(`Сохранено: ${value.outputName} · слоёв: ${value.layers}`),
      },
      async execute(args, exec) {
        return service.saveEditor(exec.agent.id, args.folder, args.photo, {
          variant: args.variant, target: args.target, layers: args.layers,
        })
      },
    })

    add({
      name: 'read_frame_edit',
      description: 'Прочитать состояние редактора кадра: какие слои (плашки, пометки, SVG) сохранены для копии или черновика, чтобы поправить их позже.',
      parameters: {
        folder: { type: 'string', required: true, description: 'Папка объекта' },
        photo: { type: 'string', required: true, description: 'Имя кадра' },
        variant: { type: 'string', description: 'Имя копии редактора; без него — черновик' },
      },
      output: {
        schema: {
          type: 'object',
          properties: {
            photo: { type: 'string' },
            source: { type: 'string' },
            target: { type: 'string' },
            layers: { type: 'array', items: { type: 'object', additionalProperties: true } },
            variants: { type: 'array', items: { type: 'string' } },
          },
          required: ['photo', 'layers'],
          additionalProperties: true,
        },
        render: (_args, value) => text(
          `Кадр ${value.photo} · источник: ${value.source ?? 'оригинал'} · цель: ${value.target ?? 'черновик'} · слоёв: ${value.layers?.length ?? 0}`),
      },
      async execute(args, exec) {
        return service.editorState(exec.agent.id, args.folder, args.photo, args.variant)
      },
    })
}
