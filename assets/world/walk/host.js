import { createWorld } from "../src/core.js";
import { world, builders, move, sample, start, clamp, end } from "./route.js";
import { winter } from "./winter.js";
const $ = (id) => document.getElementById(id),
  canvas = $("scene"),
  stick = $("stick"),
  portal = $("portal");
const anchor = world.objects.find(b=>b.id==='kzn-l19');
const defaults={...anchor.params};
const {paint:color=defaults.paint,h:floorHeight=defaults.h}=window.houseDraft||{};
Object.assign(anchor.params,{paint:color,h:floorHeight});
const engine = createWorld({
  canvas,
  builders,
  environment: ctx=>winter(ctx,anchor.params),
  shadows: false,
});
const send = engine.dispatch;

send({ op: "load", world });
let pose = { ...start },
  playing = false,
  time = 0,
  free = false,
  day = false,
  elapsed = 0,
  look = null,
  pad = null,
  sx = 0,
  sy = 0,
  stride = 0;
let keys = new Set();
function resize() {
  if (!canvas.clientHeight || !canvas.clientWidth) return;
  send({
    op: "resize",
    width: canvas.clientWidth,
    height: canvas.clientHeight,
    pixelRatio: Math.min(devicePixelRatio, 1.55),
  });
}
const observer = new ResizeObserver(resize);
observer.observe(canvas);
resize();
function status() {
  $("auto").textContent = playing
    ? "Ⅱ Пауза"
    : free || time >= end
      ? "↺ С начала маршрута"
      : time
        ? "▶ Продолжить"
        : "▶ Пройти маршрут";
  $("bar").style.width = free ? "0" : (100 * time) / end + "%";
}
function manual() {
  if (!free) {
    free = true;
    playing = false;
    status();
  }
}
function play() {
  if (free || time >= end) {
    time = 0;
    free = false;
  }
  playing = !playing;
  status();
}
$("auto").onclick = play;
$("home").onclick = () => {
  playing = false;
  free = false;
  time = stride = 0;
  pose = { ...start };
  status();
};
$("light").onclick = () => {
  day = !day;
  send({ op: "light", value: day ? 1 : 0.13 });
  $("light").textContent = day ? "Сумерки" : "День";
};
function pause() {
  playing = false;
  keys.clear();
  look = null;
  resetStick();
  status();
}
$("help").onclick = () => {
  pause();
  $("info").showModal();
};
$("close").onclick = () => $("info").close();
window.addEventListener("blur", pause);
const settings=window.houseDraft||{}
const embedded=parent!==window
function openNode(id){
  if(embedded) parent.postMessage({type:'world:node',id},'*')
  else window.open('https://syndicate.su/'+id,'_blank','noopener')
}
$("back").hidden=!embedded
$("back").onclick=()=>parent.postMessage({type:'world:back'},'*')
$("photos").onclick=()=>{
  pause()
  if(embedded && settings.photos) parent.postMessage({type:'world:photos'},'*')
  else openNode('KnuJ8Y2Dr')
}
$("info").querySelector("a").onclick=e=>{e.preventDefault();openNode("KnuJ8Y2Dr")}
$("story").onclick=()=>openNode("p0kysb4Iq")
const height=$("height"), paint=$("paint"), neighbors=$("neighbors")
height.value=anchor.params.h
paint.value=anchor.params.paint
neighbors.checked=settings.neighbors!==false
function share(){
  if(embedded)parent.postMessage({type:"world:house",h:anchor.params.h,paint:anchor.params.paint,neighbors:neighbors.checked},"*")
}
function showHeight(){
  $("meters").textContent=anchor.params.h.toFixed(2).replace(".",",")+" м"
}
function applyHouse(){
  const params={h:Number(height.value),paint:paint.value}
  send({op:'patch',id:anchor.id,params})
  Object.assign(anchor.params,params)
  showHeight()
  share()
}
function showStreet(){
  send({op:"layer",layer:"hypothesis",visible:neighbors.checked})
  share()
}
neighbors.onchange=showStreet
height.oninput=paint.oninput=applyHouse
showHeight()
showStreet()
$("defaults").onclick=()=>{
  height.value=defaults.h
  paint.value=defaults.paint
  neighbors.checked=true
  applyHouse()
  showStreet()
}
let savedPose=null
function editHouse(){
  const editing=$("editor").hidden
  pause()
  $("editor").hidden=!editing
  $("edit").textContent=editing?"Готово":"Дом"
  $("edit").setAttribute("aria-expanded",String(editing))
  document.body.classList.toggle("editing",editing)
  if(editing){
    savedPose={...pose}
    pose={x:0,z:12.45,yaw:0,pitch:11}
  }else if(savedPose){
    pose=savedPose
    savedPose=null
  }
}
$("edit").onclick=editHouse


const codes = [
  "KeyW",
  "KeyS",
  "KeyA",
  "KeyD",
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "ShiftLeft",
  "ShiftRight",
];
window.addEventListener("keydown", (e) => {
  if (!$("editor").hidden) {if(e.code==="Escape") editHouse();return}
  if (e.ctrlKey || e.altKey || e.metaKey || $("info").open) return;
  if (e.code === "Space") {
    e.preventDefault();
    if (!e.repeat) play();
    return;
  }
  if (!codes.includes(e.code)) return;
  e.preventDefault();
  manual();
  keys.add(e.code);
});
window.addEventListener("keyup", (e) => keys.delete(e.code));
function joystick(e) {
  if (pad !== e.pointerId) return;
  const r = stick.getBoundingClientRect(),
    dx = e.clientX - r.left - r.width / 2,
    dy = e.clientY - r.top - r.height / 2;
  const radius = r.width * 0.27,
    n = Math.max(radius, Math.hypot(dx, dy));
  sx = dx / n;
  sy = -dy / n;
  $("dot").style.transform =
    "translate(" + sx * radius + "px," + -sy * radius + "px)";
}
function resetStick() {
  sx = sy = 0;
  pad = null;
  $("dot").style.transform = "";
}
stick.onpointerdown = (e) => {
  manual();
  pad = e.pointerId;
  stick.setPointerCapture(pad);
  joystick(e);
};
stick.onpointermove = joystick;
stick.onlostpointercapture =
  stick.onpointerup =
  stick.onpointercancel =
    (e) => {
      if (pad === e.pointerId) resetStick();
    };
const rooms = {
  "floor-0-bay-3": ["В мастерскую", "0Xn8Ly2Xb"],
  "floor-1-bay-3": ["В фотостудию", "ZTinHGf3v"],
};
$("workshop").onclick=()=>openNode(rooms["floor-0-bay-3"][1])
$("studio").onclick=()=>openNode(rooms["floor-1-bay-3"][1])
function roomAt(x,y){
  const hit=send({op:"pick",x,y})
  if(hit?.id!==anchor.id) return
  if(rooms[hit.part]) return rooms[hit.part]
  // Include narrow mullions and frames when the glass is seen at a steep angle.
  for(let k=0;k<2;k++){
    const p=send({op:"project",point:[1.167,2.245+k*anchor.params.h,0]})
    if(Math.hypot((p.x-x)*canvas.clientWidth,(p.y-y)*canvas.clientHeight)<20)
      return rooms["floor-"+k+"-bay-3"]
  }
}
canvas.onpointerdown = (e) => {
  if (look || !$("editor").hidden) return;
  canvas.setPointerCapture(e.pointerId);
  look = {
    id: e.pointerId,
    x: e.clientX,
    y: e.clientY,
    yaw: pose.yaw,
    pitch: pose.pitch,
  };
};
canvas.onpointermove = (e) => {
  if (look?.id !== e.pointerId) return;
  const dx = e.clientX - look.x,
    dy = e.clientY - look.y;
  if (Math.hypot(dx, dy) > 4 || look.moved) {
    manual();
    look.moved = true;
    pose.yaw = look.yaw - dx * 0.21;
    pose.pitch = clamp(look.pitch + dy * 0.21, -60, 72);
  }
};
canvas.onpointerup = (e) => {
  if (look?.id !== e.pointerId) return;
  const tap = !look.moved;
  look = null;
  if (!tap) return;
  const x = e.clientX / canvas.clientWidth,
    y = e.clientY / canvas.clientHeight;
  if (x < 0 || x > 1 || y < 0 || y > 1) return;
  const room = roomAt(x,y);
  if (room) {
    pause();
    openNode(room[1]);
  } else if (playing) play();
};
canvas.onlostpointercapture = canvas.onpointercancel = (e) => {
  if (look?.id === e.pointerId) look = null;
};
portal.onclick = e=>{e.preventDefault();pause();openNode(portal.dataset.id)};
const held = (...names) => Number(names.some((n) => keys.has(n)));
function draw(now) {
  const dt = Math.min(0.15, (now - elapsed) / 1000);
  elapsed = now;
  let bob = 0;
  if (playing) {
    time = Math.min(end, time + dt);
    pose = sample(time);
    if(time>=16 && time<=26) pose.pitch+=(anchor.params.h-3.25)*6*Math.min(1,(time-16)/3,(26-time)/4);
    if (time === end) playing = false;
    status();
  } else if (free && $("editor").hidden) {
    pose.yaw += dt * 76 * (held("ArrowRight") - held("ArrowLeft"));
    const f = sy + held("KeyW", "ArrowUp") - held("KeyS", "ArrowDown"),
      s = sx + held("KeyD") - held("KeyA");
    const scale =
      (dt * (held("ShiftLeft", "ShiftRight") ? 4.7 : 2.55)) /
      Math.max(1, Math.hypot(f, s));
    move(pose, scale * f, scale * s);
    if (f || s) {
      stride += dt * 10;
      bob = Math.sin(stride) * 0.024;
    }
  }
  const { x, z, yaw, pitch } = pose;
  const ratio=canvas.clientWidth/Math.max(1,canvas.clientHeight)
  const fov=$("editor").hidden ? (ratio<1?80:65) : clamp(2*Math.atan(8.7/(12.45*Math.max(.1,ratio)))*180/Math.PI,62,108);
  send({ op: "camera", view: { target: [x, 1.65 + bob, z], yaw, pitch, fov } });
  const dx = 1.167 - x,
    dist = Math.hypot(dx, z);
  let room = null,
    best = 0.22;
  if (dist < 11)
    for (let k = 0; k < 2; k++) {
      const angle = Math.atan2(dx, z) - (yaw * Math.PI) / 180;
      if (Math.cos(angle) < 0) continue;
      const p = send({ op: "project", point: [1.167, 2.245 + k * anchor.params.h, 0] });
      const delta = Math.hypot(p.x - 0.5, p.y - 0.5);
      if (delta < best) {
        best = delta;
        room = rooms["floor-" + k + "-bay-3"];
      }
    }
  portal.hidden = !room;
  if (room && portal.dataset.id !== room[1]) {
    portal.dataset.id = room[1];
    portal.href = "https://syndicate.su/" + room[1];
    portal.textContent = room[0] + " ↗";
  }
  let caption = free
    ? Math.abs(x) > 8.9
      ? "Соседние дома · эскиз улицы"
      : "Дом Филипсона · " + Math.round(dist) + " м до окна"
    : pose.label || "Дом с двумя светлыми окнами";
  if(!neighbors.checked && /Соседние|сосед/i.test(caption)) caption="Лесгафта, 19 · зимняя улица";
  if ($("note").textContent !== caption) $("note").textContent = caption;
  raf = requestAnimationFrame(draw);
}
let raf = requestAnimationFrame(draw);
window.addEventListener("pagehide", (e) => {
  if (!e.persisted) {
    cancelAnimationFrame(raf);
    observer.disconnect();
    engine.dispose();
  }
});
