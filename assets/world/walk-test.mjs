import { createWorld } from "./dist/world.mjs";
import { sample, end, world, builders, move, poles } from "./dist/route.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
new vm.Script(
  fs
    .readFileSync("dist/walk.html", "utf8")
    .split("<script>")[1]
    .split("</script>")[0].replace("/*DRAFT*/","{}"),
);
const world1 = createWorld({ builders });
const send = world1.dispatch;
send({ op: "load", world });
for (let t = 0; t <= end; t += 0.05) {
  const p = sample(t);
  for (const x of poles)
    for (const z of [5.55, 9.65]) assert(Math.hypot(p.x - x, p.z - z) > 0.46);
  assert(p.z > 2 && p.z < 13);
}
for (const [width, height] of [
  [390, 830],
  [1300, 760],
]) {
  send({ op: "resize", width, height });
  for (const [t, i] of [
    [14, 0],
    [20, 1],
  ]) {
    const p = sample(t);
    send({
      op: "camera",
      view: {
        target: [p.x, 1.65, p.z],
        yaw: p.yaw,
        pitch: p.pitch,
        fov: width < height ? 80 : 65,
      },
    });
    const u = send({ op: "project", point: [14 / 12, 2.245 + i * 3.25, 0] });
    assert(Math.hypot(u.x - 0.5, u.y - 0.5) < 0.05);
    const hit = send({ op: "pick", ...u });
    assert.equal(hit.id, "kzn-l19");
    assert.equal(hit.part, "floor-" + i + "-bay-3");
    console.log(width, t, hit.part);
  }
}
const p = { x: 12.7, z: 3, yaw: 180 };
move(p, 4, 0);
assert(p.z < 5.55);
move(p, -30, 0);
assert.equal(p.z, 2.15);
assert.throws(() => send({ op: "camera", view: { fov: 0 } }));
const snapshot = world1.state();
send({ op: "load", world: snapshot });
assert.deepEqual(world1.state(), snapshot);
world1.dispose();
console.log("PASS route, projection, boundaries, collisions, saved camera");


