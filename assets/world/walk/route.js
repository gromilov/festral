import original from "../example/world.json";
import { builders as base } from "../example/kazan.js";
import {clamp,start,poles} from "./path.js"
export * from "./path.js"
export function move(p, forward, right) {
  const a = (p.yaw * Math.PI) / 180;
  const dx = forward * Math.sin(a) + right * Math.cos(a),
    dz = -forward * Math.cos(a) + right * Math.sin(a);
  const steps = Math.ceil(Math.hypot(dx, dz) / 0.1);
  for (let i = 0; i < steps; i++) {
    p.x = clamp(p.x + dx / steps, -23.5, 23.5);
    p.z = clamp(p.z + dz / steps, 2.15, 12.85);
    for (const x of poles)
      for (const z of [5.65, 9.55]) {
        let X = p.x - x,
          Z = p.z - z,
          d = Math.hypot(X, Z);
        if (d < 0.46) {
          p.x = x + (0.46 * X) / (d || 1);
          p.z = z + 0.46 * (d ? Z / d : 1);
        }
      }
  }
}
function avenue(_, box) {
  box(0, -0.16, 7.5, 200, 0.22, 90, "#becde0");
  box(0, -0.03, 7.6, 190, 0.05, 4, "#58637a");
  for (const z of [2.7, 12.5]) {
    box(0, -0.05, z, 180, 0.1, 5.8, "#e1ebff");
    for (let x = -42; x < 44; x += 2)
      box(x, 0.002, z, 0.017, 0.005, 5.7, "#a5b6d0");
  }
  for (const z of [5.55, 9.65]) {
    box(0, 0.04, z, 175, 0.12, 0.19, "#ecf4ff");
    for (const x of poles) {
      box(x, 1.94, z, 0.095, 3.88, 0.095, "#283446");
      box(x, 0.35, z, 0.22, 0.7, 0.22, "#202532");
      box(x, 3.83, z, 0.48, 0.12, 0.48, "#292032");
      box(x, 4.17, z, 0.32, 0.61, 0.32, "#ffde97", 0, 0, null, true);
      for (const i of [-1, 1])
        for (const j of [-1, 1])
          box(x + i * 0.17, 4.17, z + j * 0.17, 0.025, 0.66, 0.025, "#312735");
      for (let i = 0; i < 6; i++)
        box(
          x,
          4.51 + i * 0.055,
          z,
          0.61 - i * 0.094,
          0.06,
          0.61 - i * 0.094,
          i ? "#cddbee" : "#392f34",
        );
    }
  }
  // Street number made of short metal strokes.
  const digit = (x, y, n) => {
    for (const seg of n) {
      let k = "abcdefg".indexOf(seg);
      box(
        x + [0, 1, 1, 0, -1, -1, 0][k] * 0.052,
        y + [2, 1, -1, -2, -1, 1, 0][k] * 0.056,
        0.227,
        [0, 3, 6].includes(k) ? 0.117 : 0.019,
        [0, 3, 6].includes(k) ? 0.019 : 0.12,
        0.012,
        "#ffebc1",
        0,
        0,
        null,
        true,
      );
    }
  };
  digit(-0.108, 2.92, "bc");
  digit(0.072, 2.92, "abcdfg");
}
export const builders = { ...base, avenue };
const houses = structuredClone(original.objects.slice(0, 3));
houses[1].params.litBay = 1;
houses[2].params.litBay = 2;
for (const [i, x] of [-39, -26.5, -12, 1, 14, 27.5, 40].entries()) {
  for (const opposite of [true, false]) {
    if (!opposite && Math.abs(x) < 24) continue;
    const id = (opposite ? "opposite" : "far") + i;
    const params = {
      w: 11.6,
      d: 8,
      h: 3.1,
      n: 5,
      levels: 1 + (i % 2),
      doors: [0],
      litBay: 1 + (i % 4),
      paint: ["#805242", "#487672", "#8a633e", "#6b7c8b"][i % 4],
      trim: "#edd5a8",
    };
    houses.push({
      id,
      type: "house",
      layer: "hypothesis",
      position: [x, 0, opposite ? 15.6 : -0.9],
      yaw: opposite ? 180 : 0,
      params,
    });
  }
}
export const world = {
  version: 1,
  objects: [...houses, { id: "pavement", type: "avenue" }],
  light: 0.13,
  camera: {
    mode: "walk",
    target: [start.x, 1.65, start.z],
    yaw: start.yaw,
    pitch: start.pitch,
    fov: 66,
  },
};
