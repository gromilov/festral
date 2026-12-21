// Illustrative assemblies. All dimensions in metres. Not a structural calculation.
function frame(draw, x, end, lo, hi, t) {
  if (end - x < 0.001 || hi - lo < 0.001) return
  const c = '#ba8050',
    plate = Math.min(0.045, (hi - lo) / 2)
  draw(x, end, lo, lo + plate, t, c)
  draw(x, end, hi - plate, hi, t, c)
  const count = Math.ceil((end - x) / 0.6)
  for (let i = 0; i <= count; i++) {
    const a = x + (Math.max(0, end - x - 0.045) * i) / count
    draw(a, Math.min(end, a + 0.045), lo + plate, hi - plate, t, '#d7a571')
  }
}
function masonry(draw, x, end, lo, hi, t) {
  draw(x, end, lo, hi, t, '#a55940')
}
export const systems = {
  frame: {
    name: 'Деревянный каркас',
    outer: 0.2,
    inner: 0.1,
    structure: frame,
    header: '#90603c',
    note: 'Стойки 45 мм · шаг до 600 мм · обвязки и перемычки',
  },
  brick: {
    name: 'Кирпичная кладка',
    outer: 0.38,
    inner: 0.12,
    structure: masonry,
    header: '#aaa79d',
    note: 'Кладка 380 / 120 мм · сборные перемычки',
  },
}
