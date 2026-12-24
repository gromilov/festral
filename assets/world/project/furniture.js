import { collection, evening } from './evening.js'
// Local +Z is the front. Dimensions in metres, turns clockwise on the plan.
export const names = {
  ...collection,
  work: 'Стол на троих',
  cat: 'Кошка и лампа',
  camera: 'Камера на штативе',
  printer: '3D-принтер',
  shelf: 'Книжный стеллаж',
  sofa: 'Диван',
  rug: 'Ковёр',
  plant: 'Фикус',
  bed: 'Кровать',
  desk: 'Письменный стол',
  kitchen: 'Кухонный гарнитур',
  dining: 'Обеденный стол',
  wardrobe: 'Шкаф',
  bath: 'Ванна',
  sink: 'Умывальник',
  piano: 'Пианино',
  lamp: 'Торшер',
  bench: 'Скамья',
  art: 'Фотографии',
  tea: 'Чайный столик',
}
export function furnish(box, m) {
  if (m.structure) return
  const walnut = '#604033',
    oak = '#ad724b',
    brass = '#bd8952',
    ink = '#253039',
    paper = '#f7e5c4',
    teal = '#22595a',
    red = '#a34a34',
    gold = '#e3ac56',
    white = '#fff7e6'
  const colors = [teal, red, oak, '#576879', paper, '#854339', gold, '#415d4c']
  for (const [index, f] of (m.plan.furniture || []).entries()) {
    if (f.floor >= m.levels || (m.cut && f.floor !== Number(!!m.upper))) continue
    const angle = (f.turn * Math.PI) / 2,
      c = Math.cos(angle),
      s = Math.sin(angle),
      Y = (m.cut ? 0 : f.floor * m.h) + 0.025
    const point = (x, z) => [f.x + c * x - s * z, f.z + s * x + c * z]
    function b(x, y, z, w, h, d, color, spin = 0, lit = false, tilt = 0) {
      const [X, Z] = point(x, z)
      box(X, Y + y, Z, w, h, d, color, 0, tilt, 'furniture-' + index, lit, -angle + spin)
    }
    const signs = [-1, 1]
    function table(w, d, h, x = 0, z = 0) {
      b(x, h - 0.04, z, w, 0.08, d, oak)
      b(x, h - 0.105, z, w - 0.07, 0.06, d - 0.07, walnut)
      for (const i of signs)
        for (const j of signs)
          b(x + i * (w / 2 - 0.085), (h - 0.13) / 2, z + j * (d / 2 - 0.085), 0.075, h - 0.13, 0.075, walnut)
    }
    function chair(x, z, dir) {
      table(0.47, 0.47, 0.46, x, z)
      b(x, 0.47, z, 0.44, 0.06, 0.43, teal)
      for (const k of signs) b(x + k * 0.194, 0.71, z + dir * 0.2, 0.04, 0.5, 0.04, walnut)
      b(x, 0.88, z + dir * 0.2, 0.43, 0.15, 0.045, oak)
    }
    function mug(x, y, z, color) {
      b(x, y + 0.059, z, 0.112, 0.118, 0.112, color)
      b(x, y + 0.119, z, 0.09, 0.005, 0.09, walnut)
      b(x + 0.073, y + 0.063, z, 0.05, 0.061, 0.025, color)
    }
    function glow(x, y, z) {
      b(x, y, z, 0.207, 0.19, 0.207, '#ffcb71', 0, true)
      b(x, y + 0.103, z, 0.16, 0.03, 0.16, brass)
      b(x, y - 0.104, z, 0.246, 0.024, 0.246, brass)
      const [X, Z] = point(x, z)
      if (m.plan.lighting)
        box.light(X, Y + y - 0.145, Z, '#ffb34e', m.plan.lighting * 0.085, f.kind === 'glassDesk' ? 5.3 : 3.8)
    }
    function lamp(x, y, z, h) {
      b(x, y + 0.025, z, 0.21, 0.05, 0.21, walnut)
      b(x, y + h / 2, z, 0.028, h, 0.028, brass)
      glow(x, y + h, z)
    }
    function frame(x, y, z, w, h, k) {
      b(x, y, z, w, h, 0.054, walnut)
      b(x, y, z + 0.031, w - 0.055, h - 0.055, 0.014, paper)
      b(x, y, z + 0.045, w * 0.77, h * 0.71, 0.016, k ? teal : '#995840')
      b(x - w * 0.14, y + h * 0.127, z + 0.06, w * 0.115, w * 0.115, 0.01, gold, 0, false, 0.785)
      for (let i = 0; i < 4; i++)
        b(
          x + w * (i - 1.5) * 0.177,
          y - h * 0.2,
          z + 0.059,
          w * 0.17,
          h * (0.12 + ((i + k) % 3) * 0.08),
          0.012,
          ink,
        )
    }
    if (Object.hasOwn(collection, f.kind)) evening(f, b, m, { table, chair, mug, lamp, frame })
    switch (f.kind) {
      case 'rug':
        b(0, 0.009, 0, 3.72, 0.016, 2.52, red)
        for (const [i, t] of [gold, teal, paper, red].entries())
          b(0, 0.019 + i * 0.003, 0, 3.56 - i * 0.14, 0.003, 2.36 - i * 0.14, t)
        for (let i = -2; i <= 2; i++)
          for (let j = -1; j <= 1; j++) {
            b(i * 0.55, 0.034, j * 0.55, 0.329, 0.004, 0.329, teal, 0.785)
            b(i * 0.55, 0.037, j * 0.55, 0.2, 0.003, 0.2, paper, 0.785)
            b(i * 0.55, 0.04, j * 0.55, 0.1, 0.003, 0.1, red, 0.785)
          }
        for (let i = -15; i <= 15; i++)
          for (const k of signs) b(i * 0.114, 0.012, k * 1.295, 0.044, 0.012, 0.09, paper)
        break
      case 'work':
      case 'dining':
        table(2.21, 1, 0.79)
        chair(-0.63, -0.69, -1)
        chair(0.63, -0.69, -1)
        chair(0.15, 1.02, 1)
        if (f.kind === 'dining') chair(-0.64, 0.72, 1)
        else {
          b(-0.56, 0.801, 0.08, 0.56, 0.016, 0.41, teal, -0.16)
          b(-0.56, 0.813, 0.08, 0.51, 0.01, 0.37, paper, -0.16)
          for (let i = 0; i < 3; i++) b(-0.63, 0.823, 0.01 + i * 0.07, 0.23, 0.006, 0.013, walnut, -0.16)
          b(0.59, 0.81, 0, 0.49, 0.037, 0.34, ink)
          b(0.59, 0.984, 0.16, 0.49, 0.337, 0.027, ink)
          b(0.59, 0.984, 0.144, 0.45, 0.29, 0.012, '#457c83')
          lamp(0.92, 0.79, 0.31, 0.52)
        }
        mug(-0.89, 0.79, -0.23, white)
        mug(0.19, 0.79, -0.23, teal)
        break
      case 'cat': {
        b(0, 0.913, 0, 1.32, 0.064, 0.48, oak)
        lamp(0.388, 0.946, 0, 0.54)
        const x = -0.13
        b(x, 1.116, 0, 0.253, 0.34, 0.248, white)
        b(x, 1.352, -0.034, 0.292, 0.227, 0.249, white)
        for (const k of signs) {
          for (let j = 0; j < 7; j++) {
            const u = x + k * (0.083 + 0.006 * j)
            b(u, 1.47 + j * 0.014, -0.058, 0.113 - j * 0.015, 0.016, 0.105 - j * 0.008, white)
            if (j < 5) b(u, 1.47 + j * 0.014, -0.113 + j * 0.004, 0.066 - j * 0.012, 0.016, 0.009, '#d58a70')
          }
          b(x + 0.062 * k, 1.371, -0.171, 0.011, 0.011, 0.006, white)
          for (let j = 0; j < 3; j++)
            b(
              x + 0.126 * k,
              1.32 - j * 0.019,
              -0.169,
              0.138,
              0.004,
              0.005,
              '#8e7661',
              0,
              false,
              k * (1 - j) * 0.16,
            )
          b(x + 0.018 * k, 1.291, -0.172, 0.043, 0.005, 0.006, walnut, 0, false, k * 0.36)
          b(x + 0.069 * k, 1.364, -0.161, 0.031, 0.041, 0.016, ink)
          b(x + 0.068 * k, 0.992, -0.107, 0.097, 0.083, 0.15, white)
        }
        b(x, 1.317, -0.167, 0.036, 0.023, 0.015, '#be796d')
        b(x - 0.185, 1.011, 0.016, 0.21, 0.071, 0.085, white)
        b(x - 0.295, 1.114, 0.016, 0.071, 0.254, 0.085, white, 0, false, 0.22)
        b(x, 1.23, 0, 0.269, 0.032, 0.257, teal)
        b(x, 1.208, -0.139, 0.034, 0.034, 0.014, gold, 0, false, 0.785)
        break
      }
      case 'camera':
        for (let i = 0; i < 3; i++) {
          const a = (i * Math.PI * 2) / 3
          for (let j = 0; j < 14; j++) {
            const r = 0.39 * (1 - j / 14)
            b(Math.cos(a) * r, 0.045 + j * 0.088, Math.sin(a) * r, 0.035, 0.109, 0.035, ink)
          }
        }
        b(0, 1.284, 0, 0.31, 0.222, 0.155, ink)
        b(0, 1.306, 0.118, 0.151, 0.152, 0.168, walnut)
        b(0, 1.306, 0.207, 0.139, 0.14, 0.026, ink)
        b(0.081, 1.414, 0, 0.063, 0.043, 0.066, brass)
        break
      case 'printer':
        table(1.48, 0.78, 0.81)
        b(0, 0.885, 0, 0.682, 0.142, 0.595, ink)
        for (const k of signs) b(k * 0.308, 1.277, 0, 0.059, 0.72, 0.066, ink)
        b(0, 1.644, 0, 0.687, 0.068, 0.071, ink)
        b(0, 1.437, 0, 0.665, 0.04, 0.036, brass)
        b(0.092, 1.384, 0, 0.13, 0.142, 0.119, ink)
        for (let j = 0; j < 7; j++)
          b(0, 0.977 + j * 0.04, 0, 0.285 - j * 0.021, 0.038, 0.27 - j * 0.02, white, 0.16 * j)
        for (let j = 0; j < 3; j++) b(0.51, 0.884 + j * 0.119, 0, 0.296, 0.107, 0.296, colors[j])
        break
      case 'shelf':
      case 'wardrobe':
        b(0, 1.085, -0.177, 1.65, 2.17, 0.063, walnut)
        for (const k of signs) b(0.802 * k, 1.085, 0, 0.056, 2.17, 0.425, walnut)
        for (let j = 0; j <= 6; j++) b(0, 0.052 + 0.35 * j, 0, 1.679, 0.054, 0.435, oak)
        if (f.kind === 'wardrobe') {
          for (const k of signs) {
            b(k * 0.397, 1.105, 0.21, 0.778, 2.04, 0.061, oak)
            b(k * 0.077, 1.05, 0.263, 0.032, 0.19, 0.05, brass)
          }
        } else
          for (let j = 0; j < 6; j++)
            for (let i = 0; i < 16; i++) {
              const x = (i - 7.5) * 0.094,
                h = 0.19 + ((i * 3 + j * 5) % 8) * 0.015
              b(x, 0.08 + j * 0.35 + h / 2, 0.016, 0.087, h, 0.269, colors[(i * 5 + j) % 8])
              if (i % 3) b(x, 0.119 + j * 0.35, 0.155, 0.077, 0.009, 0.012, gold)
            }
        break
      case 'sofa':
        b(0, 0.236, 0, 2.32, 0.361, 0.9, teal)
        b(0, 0.638, -0.386, 2.32, 0.684, 0.187, teal)
        for (let i = -1; i <= 1; i++) b(i * 0.662, 0.472, 0.06, 0.647, 0.154, 0.71, '#397476')
        for (const k of signs) {
          b(k * 1.067, 0.54, 0, 0.199, 0.35, 0.9, teal)
          b(k * 0.643, 0.749, -0.118, 0.369, 0.366, 0.151, k === 1 ? gold : red, 0, false, k * 0.18)
        }
        break
      case 'bed':
        table(1.87, 2.24, 0.32)
        b(0, 0.45, 0, 1.849, 0.272, 2.21, white)
        b(0, 0.597, 0.292, 1.906, 0.196, 1.664, teal)
        b(0, 0.721, 0.765, 1.923, 0.061, 0.41, red)
        b(0, 0.55, -1.099, 1.951, 1.1, 0.103, oak)
        for (const k of signs) b(k * 0.449, 0.657, -0.803, 0.72, 0.155, 0.39, paper)
        break
      case 'plant':
        b(0, 0.251, 0, 0.42, 0.49, 0.42, red)
        b(0, 0.47, 0, 0.478, 0.083, 0.478, oak)
        b(0, 0.845, 0, 0.047, 0.75, 0.047, walnut)
        for (let i = 0; i < 11; i++) {
          const a = i * 2.4
          b(
            0.21 * Math.cos(a),
            0.76 + i * 0.073,
            0.21 * Math.sin(a),
            0.375,
            0.078,
            0.164,
            i % 2 ? '#346348' : '#718448',
            -a,
            false,
            0.41,
          )
        }
        break
      case 'kitchen':
        for (let i = -2; i <= 2; i++) {
          b(i * 0.71, 0.449, 0, 0.7, 0.892, 0.64, teal)
          b(i * 0.71, 0.782, 0.34, 0.29, 0.03, 0.044, brass)
        }
        b(0, 0.942, 0, 3.62, 0.092, 0.715, paper)
        b(-0.72, 0.997, 0, 0.608, 0.025, 0.468, ink)
        for (const k of signs) b(0.86 + k * 0.164, 1, 0, 0.253, 0.028, 0.255, ink)
        b(-0.72, 1.16, -0.25, 0.04, 0.351, 0.041, brass)
        b(-0.72, 1.327, -0.138, 0.04, 0.044, 0.25, brass)
        break
      case 'bath':
        b(0, 0.282, 0, 1.86, 0.554, 0.845, white)
        b(0, 0.566, 0, 1.665, 0.017, 0.687, '#8fbab6')
        break
      case 'sink':
        b(0, 0.447, 0, 0.89, 0.882, 0.49, teal)
        b(0, 0.899, 0, 0.94, 0.13, 0.526, white)
        b(0, 0.968, 0, 0.615, 0.016, 0.326, '#a4bfbb')
        break
      case 'desk':
        table(1.82, 0.81, 0.76)
        chair(0.08, 0.75, 1)
        lamp(-0.635, 0.76, -0.14, 0.44)
        b(0.21, 0.785, 0, 0.59, 0.041, 0.377, paper)
        break
      case 'lamp':
        lamp(0, 0, 0, 1.53)
        break
      case 'piano':
        b(0, 0.652, -0.116, 1.62, 1.296, 0.427, ink)
        b(0, 0.7, 0.156, 1.62, 0.119, 0.335, walnut)
        for (let i = 0; i < 36; i++) {
          b((i - 17.5) * 0.042, 0.783, 0.171, 0.039, 0.037, 0.277, paper)
          if (![2, 6].includes(i % 7)) b((i - 17) * 0.042, 0.816, 0.131, 0.021, 0.037, 0.142, ink)
        }
        table(0.784, 0.353, 0.493, 0, 0.794)
        break
      case 'art':
        for (let i = -1; i <= 1; i++) frame(i * 0.82, 1.55, 0, 0.696, 0.905, i + 1)
        break
      case 'bench':
        table(1.44, 0.47, 0.472)
        break
      case 'tea':
        table(1.08, 0.61, 0.422)
        mug(0.283, 0.422, 0.1, paper)
        b(-0.207, 0.466, 0, 0.39, 0.081, 0.269, red, 0.28)
        break
    }
  }
}
