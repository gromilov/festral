import { createWorld } from "./dist/world.mjs";
import { builders } from "./example/kazan.js";
import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";
const data = JSON.parse(fs.readFileSync("example/world.json"));
const html = fs.readFileSync("dist/example.html", "utf8");
new vm.Script(html.split("<script>")[1].split("</script>")[0].replace("/*DRAFT*/","{}"));
const ctx = { structuredClone, console };
vm.runInNewContext(fs.readFileSync("dist/world.js", "utf8"), ctx);
assert.equal(typeof ctx.WorldCore.createWorld, "function");
const a = createWorld({ builders }),
  b = createWorld({ builders });
const run = a.dispatch;
let events = [];
const unsubscribe = a.subscribe((event) => events.push(event));
for (const v of [a, b]) v.dispatch({ op: "load", world: data });
const initial = b.state();
assert.deepEqual(a.state(), initial);
for (const width of [400, 1100]) {
  run({ op: "resize", width, height: 500 });
  for (const visible of [true, false]) {
    run({ op: "layer", layer: "hypothesis", visible });
    run({
      op: "camera",
      view: { span: Math.max(14, ((visible ? 48 : 20) * 500) / width) },
    });
    for (let level = 0; level < 2; level++) {
      const coord = run({
        op: "project",
        point: [14 / 12, 0.65 + level * 3.25 + 1.6, 0],
      });
      const hit = run({ op: "pick", ...coord });
      assert.equal(hit.id, "kzn-l19");
      assert.equal(hit.part, "floor-" + level + "-bay-3");
    }
  }
}
run({
  op: "patch",
  id: "kzn-l19",
  params: { w: 16, h: 3.85, n: 7, paint: "#000000" },
});
run({ op: "light", value: 0.1 });
const changed = run({ op: "state" });
assert.equal(changed.objects[0].params.h, 3.85);
assert.equal(
  run({
    op: "pick",
    ...run({ op: "project", point: [0, 0.65 + 3.85 + 1.6, 0] }),
  }).part,
  "floor-1-bay-3",
);
assert.deepEqual(b.state(), initial);
assert.throws(() => run({ op: "patch", id: "kzn-l19", params: { h: -2 } }));
assert.throws(() =>
  run({
    op: "load",
    world: { version: 1, objects: [data.objects[0], data.objects[0]] },
  }),
);
assert.throws(() => run({ op: "camera", view: { span: 0 } }));
assert.throws(() => run({ op: "launch" }));
assert.deepEqual(a.state(), changed);
const eventCount = events.length;
unsubscribe();
run({ op: "load", world: JSON.parse(JSON.stringify(changed)) });
assert.equal(events.length, eventCount);
assert.deepEqual(a.state(), changed);
a.dispose();
a.dispose();
assert.throws(() => run({ op: "state" }));
assert.deepEqual(b.state(), initial);
b.dispose();
const simple = createWorld();
simple.dispatch({
  op: "add",
  object: {
    type: "box",
    id: "a",
    params: { size: [2, 2, 2], color: "#dddddd" },
  },
});
const center = { op: "pick", x: 0.5, y: 0.5 };
assert.equal(simple.dispatch(center).id, "a");
simple.dispatch({ op: "layer", layer: "default", visible: false });
assert.equal(simple.dispatch(center), null);
simple.dispatch({ op: "remove", id: "a" });
simple.dispose();
console.log(
  "PASS ESM, IIFE, demo syntax, 2 isolated worlds, 8 window hits, parametric rebuild, layers, rejection, snapshots, teardown",
);


