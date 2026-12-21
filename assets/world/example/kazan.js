const snow = "#ecf2f7",
  metal = "#544338",
  ruby = "#6a3025",
  glass = "#354955",
  dark = "#43302a";
// Regular bays. Subdivide each front wall around the current openings, in metres.
function floor(b, level) {
  const pieces = [],
    openings = [],
    step = b.w / b.n;
  for (let j = 0; j < b.n; j++) {
    const door = level === 0 && b.doors.includes(j),
      w = door ? 1.19 : 1.1,
      h = door ? 2.31 : 1.69,
      sill = door ? 0 : 0.75;
    const center = (j + 0.5) * step,
      side = (step - w) / 2;
    pieces.push(
      { u: j * step, v: 0, w: side, h: b.h },
      { u: center + w / 2, v: 0, w: side, h: b.h },
      { u: center - w / 2, v: sill + h, w, h: b.h - sill - h },
    );
    if (sill) pieces.push({ u: center - w / 2, v: 0, w, h: sill });
    openings.push({
      at: center * 1000,
      sill: sill * 1000,
      w: w * 1000,
      h: h * 1000,
      kind: door ? "door" : "window",
    });
  }
  return { pieces, plan: { openings } };
}
function house(b, box) {
  if (
    ![b.w, b.d, b.h, b.levels, b.n].every(Number.isFinite) ||
    !Number.isInteger(b.n) ||
    b.n < 1 ||
    b.n > 24 ||
    !Number.isInteger(b.levels) ||
    b.levels < 1 ||
    b.levels > 6 ||
    b.h < 2.8 ||
    b.h > 6 ||
    b.w / b.n < 1.75 ||
    b.w > 100 ||
    b.d < 6 ||
    b.d > 60 ||
    !Array.isArray(b.doors) ||
    !b.doors.every((n) => Number.isInteger(n) && n >= 0 && n < b.n)
  )
    throw new RangeError("Invalid facade dimensions or doors");
  if (
    b.litBay != null &&
    (!Number.isInteger(b.litBay) ||
      b.litBay < 0 ||
      b.litBay >= b.n ||
      b.doors.includes(b.litBay))
  )
    throw new RangeError("Invalid lit bay");
  const { w, d, h, levels, trim, paint } = b,
    H = levels * h + 0.65;

  box(0, 0.325, -d / 2, w + 0.1, 0.65, d + 0.1, "#984c3d");
  box(0, 0.65, -d / 2, w + 0.2, 0.08, d + 0.24, snow);
  for (let s of [-1, 1]) {
    box(s * (w / 2 - 0.1), (H + 0.65) / 2, -d / 2, 0.2, H - 0.65, d, paint);
    box(s * (w / 2 - 0.06), (H + 0.65) / 2, 0, 0.2, H - 0.65, 0.24, trim);
    for (let k = 0; k < levels; k++)
      for (let j = 0; j < 3; j++) {
        let z = -d * (0.25 + j * 0.25),
          y = 0.65 + h * k + 1.6;
        box((s * w) / 2, y, z, 0.11, 1.91, 1.21, trim);
        box(s * (w / 2 + 0.065), y, z, 0.07, 1.63, 0.98, glass);
        box(s * (w / 2 + 0.12), y - 0.88, z, 0.2, 0.08, 1.38, snow);
      }
  }
  box(0, (H + 0.65) / 2, -d + 0.1, w, H - 0.65, 0.2, paint);
  for (let level = 0; level < levels; level++) {
    const { plan, pieces } = floor(b, level);
    const base = 0.65 + h * level;
    for (const r of pieces) {
      box(
        r.u + r.w / 2 - w / 2,
        base + r.v + r.h / 2,
        -0.1,
        r.w,
        r.h,
        0.2,
        paint,
      );
      for (
        let y = Math.ceil((r.v + 0.001) / 0.17) * 0.17;
        y < r.v + r.h;
        y += 0.17
      )
        box(r.u + r.w / 2 - w / 2, base + y, 0.005, r.w, 0.011, 0.012, dark);
    }
    box(0, base, -d / 2, w, 0.09, d + 0.18, trim);
    for (const [j, o] of plan.openings.entries()) {
      const x = o.at / 1000 - w / 2,
        y = base + (o.sill + o.h / 2) / 1000,
        W = o.w / 1000,
        A = o.h / 1000;
      for (const k of [-1, 1])
        box(x + k * (W / 2 + 0.068), y, 0.065, 0.14, A + 0.46, 0.17, trim);
      box(x, y + A / 2 + 0.12, 0.095, W + 0.4, 0.24, 0.19, trim);
      box(x, y + A / 2 + 0.27, 0.14, W + 0.55, 0.064, 0.26, snow);
      if (o.kind === "door") {
        box(x, y, -0.04, W, A, 0.12, dark);
        for (let a = 0; a < 6; a++)
          box(x + (a - 2.5) * 0.19, y, 0.04, 0.176, A, 0.055, metal);
        for (let n = 0; n < 4; n++)
          box(
            x,
            0.08 + n * 0.158,
            0.32 + (3 - n) * 0.24,
            1.65,
            0.16,
            0.68,
            metal,
          );
        box(x, y + A / 2 + 0.32, 0.53, 1.94, 0.09, 1.34, snow, 0.13);
        for (const k of [-1, 1])
          box(
            x + 0.83 * k,
            y + A / 2 - 0.08,
            0.46,
            0.065,
            0.075,
            1,
            metal,
            -0.65,
          );
        continue;
      }
      if (b.litBay === j) {
        box(
          x,
          y,
          -0.055,
          W,
          A,
          0.07,
          "#ffca73",
          0,
          0,
          "floor-" + level + "-bay-" + j,
          true,
        );
      } else box(x, y, -0.055, W, A, 0.07, (j + level) % 2 ? glass : "#4d626a");
      box(x, y, 0.014, 0.052, A, 0.08, ruby);
      box(x, y + 0.31, 0.014, W, 0.066, 0.09, ruby);
      box(x, y - A / 2, 0.11, W + 0.35, 0.105, 0.23, snow);
      for (let k of [-1, 1]) {
        box(x + k * (W / 2 - 0.03), y, 0, 0.06, A, 0.1, ruby);
        box(
          x + k * 0.31,
          y + A / 2 + 0.12,
          0.195,
          0.64,
          0.052,
          0.045,
          metal,
          0,
          -k * 0.17,
        );
      }
    }
  }
  box(0, H, -d / 2, w + 0.5, 0.25, d + 0.52, metal);
  const slope = 0.37,
    run = d / 2 + 0.5,
    rise = run * Math.tan(slope);
  for (let s of [-1, 1]) {
    box(
      0,
      H + 0.14 + rise / 2,
      -d / 2 + (s * run) / 2,
      w + 1,
      0.22,
      run / Math.cos(slope),
      snow,
      s * slope,
    );
    for (let j = 0; j < 12; j++)
      box(
        s * (w / 2 - 0.08),
        H + 0.16 + (rise * (j + 0.5)) / 12,
        -d / 2,
        0.16,
        rise / 12,
        d * (1 - j / 12),
        paint,
      );
  }
  box(w * 0.27, H + rise, -d * 0.61, 0.62, 1.5, 0.72, "#905949");
  box(w * 0.27, H + rise + 0.76, -d * 0.61, 0.75, 0.11, 0.82, snow);
  if (b.sideDoor) {
    const x = w / 2 + 0.92;
    box(x, 1.56, -1.69, 1.85, 3.12, 3.2, paint);
    box(x, 1.71, -0.06, 1.16, 2.35, 0.13, ruby);
    box(x, 3.07, 0.15, 2.12, 0.15, 1.12, snow, 0.13);
    box(x, 3.2, -1.72, 2.12, 0.14, 3.55, snow);
    for (let n = 0; n < 3; n++)
      box(x, 0.09 + n * 0.18, 0.24 + (2 - n) * 0.23, 1.46, 0.18, 0.61, metal);
  }
  if (b.plate) {
    box(0, 2.92, 0.17, 0.58, 0.49, 0.09, glass);
    box(0, 3.2, 0.17, 0.63, 0.036, 0.14, snow);
  }
}
function street(params, box) {
  box(0, -0.32, -3, 49, 0.55, 22, "#acb8c2");
  box(0, -0.07, -5, 49, 0.14, 18, snow);
  box(0, -0.034, 5.92, 49, 0.04, 3.86, "#bdcad5");
  for (let x = -24; x <= 24; x += 2)
    box(x, -0.004, 2.32, 0.014, 0.008, 3.3, "#c7d5e0");
  for (let x of [-21.8, -8.5, 8.35, 22]) {
    box(x, 2.5, 3.4, 0.15, 5, 0.15, dark);
    for (let k of [-1, 1]) {
      box(x + 0.55 * k, 4.35, 3.4, 0.07, 2.9, 0.07, dark, 0, -k * 0.43);
      box(x + 1.07 * k, 5.32, 3.4, 0.04, 1.35, 0.04, dark, 0, -k * 0.88);
    }
  }
}
export const builders = { house, street };
