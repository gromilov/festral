import { createWorld } from "../src/core.js";
import { builders } from "./kazan.js";
import world from "./world.json";
const $ = (id) => document.getElementById(id);
const canvas = $("scene"),
  id = "kzn-l19";
const engine = createWorld({
  canvas,
  builders,
  pixelRatio: Math.min(devicePixelRatio, 1.75),
});
const run = engine.dispatch;
let full = false,
  night = false,
  drag,
  span = 1,
  view = { ...world.camera };
const params=world.objects.find(b=>b.id===id).params;
Object.assign(params,window.houseDraft);
$("height").value=params.h;
$("paint").value=params.paint;
$("value").textContent=params.h.toFixed(2).replace(".",",")+" м";
function share(){
  parent.postMessage({type:'world:house',h:Number($("height").value),paint:$("paint").value},'*');
}
$("paint").addEventListener('input',share);
$("height").addEventListener('input',share);
run({ op: "load", world });
function frame() {
  if (!canvas.clientWidth || !canvas.clientHeight) return;
  const ratio = canvas.clientWidth / canvas.clientHeight;
  view.span = Math.min(2000, span * Math.max(full ? 18 : 13, (full ? 48 : 20) / ratio));
  run({ op: "camera", view });
}
function resize() {
  if (!canvas.clientWidth || !canvas.clientHeight) return;
  run({ op: "resize", width: canvas.clientWidth, height: canvas.clientHeight });
  frame();
}
function reset() {
  view = { ...world.camera };
  span = 1;
  frame();
}
function street(show) {
  full = show;
  run({ op: "layer", layer: "hypothesis", visible: full });
  $("all").setAttribute("aria-pressed", String(full));
  $("solo").setAttribute("aria-pressed", String(!full));
  $("legend").textContent = full
    ? "Соседние дома вымышлены. В центре — Лесгафта, 19."
    : "Лесгафта, 19 · условные размеры по фотографиям";
  reset();
}
$("solo").onclick = () => street(false);
$("all").onclick = () => street(true);
$("night").onclick = () => {
  night = !night;
  run({ op: "light", value: night ? 0 : 1 });
  $("stage").classList.toggle("dusk", night);
  $("night").textContent = night ? "День" : "Сумерки";
};
$("reset").onclick = reset;
$("height").oninput = (e) => {
  const h = Number(e.target.value);
  run({ op: "patch", id, params: { h } });
  $("value").textContent = h.toFixed(2).replace(".", ",") + " м";
};
$("paint").oninput = (e) =>
  run({ op: "patch", id, params: { paint: e.target.value } });
const rooms = { "floor-0-bay-3": "0Xn8Ly2Xb", "floor-1-bay-3": "ZTinHGf3v" };
function room(e) {
  const r = canvas.getBoundingClientRect(),
    x = (e.clientX - r.left) / r.width,
    y = (e.clientY - r.top) / r.height;
  if (x < 0 || x > 1 || y < 0 || y > 1) return;
  const hit = run({ op: "pick", x, y });
  return hit?.id === id ? rooms[hit.part] : null;
}
canvas.onpointerdown = (e) => {
  if (!e.isPrimary) return;
  canvas.setPointerCapture(e.pointerId);
  drag = { x: e.clientX, y: e.clientY, yaw: view.yaw, pitch: view.pitch };
};
canvas.onpointermove = (e) => {
  if (!e.isPrimary) return;
  if (!drag) {
    canvas.style.cursor = room(e) ? "pointer" : "grab";
    return;
  }
  const dx = e.clientX - drag.x,
    dy = e.clientY - drag.y;
  if (Math.hypot(dx, dy) < 4 && !drag.moved) return;
  drag.moved = true;
  view.yaw = Math.max(-74, Math.min(74, drag.yaw - dx * 0.25));
  view.pitch = Math.max(5, Math.min(68, drag.pitch + dy * 0.2));
  run({ op: "camera", view });
};
canvas.onpointerup = (e) => {
  if (!e.isPrimary) return;
  const open = drag && !drag.moved;
  drag = null;
  if (open) {
    const node = room(e);
    if (node) parent.postMessage({type:'world:node',id:node},'*');
  }
};
canvas.onlostpointercapture = canvas.onpointercancel = () => {
  drag = null;
};
function zoom(f) {
  span = Math.max(0.35, Math.min(1.7, span * f));
  frame();
}
canvas.onwheel = (e) => {
  e.preventDefault();
  zoom(Math.exp(0.001 * e.deltaY));
};
$("in").onclick = () => zoom(0.8);
$("out").onclick = () => zoom(1.25);
const observer = new ResizeObserver(resize);
observer.observe(canvas);
resize();
street(false);
addEventListener("pagehide", (e) => {
  if (!e.persisted) {
    observer.disconnect();
    engine.dispose();
  }
});

for(const link of document.querySelectorAll('a[href^="https://syndicate.su/"]')){
  link.onclick=e=>{
    e.preventDefault()
    parent.postMessage({type:'world:node',id:new URL(link.href).pathname.slice(1)},'*')
  }
}
