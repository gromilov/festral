import { createWorld } from "../dist/world.mjs";
import { builders } from "./kazan.js";
import { readFileSync } from "node:fs";
import { createInterface } from "node:readline";
const engine = createWorld({ builders, width: 900, height: 600 });
engine.dispatch({
  op: "load",
  world: JSON.parse(readFileSync(new URL("./world.json", import.meta.url))),
});
// JSONL: one command in, one result out. A local adapter, without network access.
for await (const line of createInterface({
  input: process.stdin,
  crlfDelay: Infinity,
})) {
  try {
    console.log(
      JSON.stringify({ ok: true, result: engine.dispatch(JSON.parse(line)) }),
    );
  } catch (error) {
    console.log(JSON.stringify({ ok: false, error: error.message }));
  }
}
engine.dispose();
