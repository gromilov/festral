import * as T from "three";
const copy = structuredClone;
const check = (ok, message) => {
  if (!ok) throw new TypeError(message);
};
const num = Number.isFinite,
  vec = (p) => Array.isArray(p) && p.length === 3 && p.every(num);
const dict = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
const key = (x) => typeof x === "string" && x.length > 0 && x.length <= 160;
const color = (c) => typeof c === "string" && /^#[a-f0-9]{6}$/i.test(c);
const defaults = { target: [0, 0, 0], yaw: 24, pitch: 25, span: 16 };
export function createWorld({
  canvas,
  builders = {},
  width = 640,
  height = 480,
  pixelRatio = 1,
  shadows = true,
  environment,
} = {}) {
  const scene = new T.Scene(),
    ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 5000);
  const perspective = new T.PerspectiveCamera(65, 1, 0.04, 300);
  let camera = ortho;
  const plugins = new Map(
    Object.entries({
      box: (p, emit) => emit(0, 0, 0, ...p.size, p.color),
      ...builders,
    }),
  );
  const nodes = new Map(),
    listeners = new Set(),
    geom = new T.BoxGeometry(),
    mat = new T.MeshStandardMaterial({ roughness: 0.92 }),
    lamp = new T.MeshBasicMaterial(),
    glass = new T.MeshStandardMaterial({ transparent: true, opacity: 0.21, depthWrite: false, roughness: 0.15 });
  const pointPool = [];
  const sun = new T.DirectionalLight(0xffe6c6),
    sky = new T.HemisphereLight(0xffffff, 0xb6b8ca);
  scene.add(sun, sun.target, sky);
  sun.castShadow = shadows;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = 0.018;
  const ray = new T.Raycaster(),
    rad = Math.PI / 180;
  let view = copy(defaults),
    light = 1,
    hidden = new Set(),
    renderer,
    dead = false,
    revision = 0;
  function alive() {
    check(!dead, "Disposed");
  }
  function size(w, h, dpr) {
    check(
      [w, h, dpr].every((n) => num(n) && n > 0),
      "Invalid viewport",
    );
    width = w;
    height = h;
    pixelRatio = Math.min(dpr, 3);
    if (renderer) {
      renderer.setPixelRatio(pixelRatio);
      renderer.setSize(width, height, false);
    }
  }
  size(width, height, pixelRatio);
  if (canvas) {
    renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
    renderer.shadowMap.enabled = shadows;
    renderer.shadowMap.type = T.PCFShadowMap;
    size(width, height, pixelRatio);
  }
  const effects = environment?.({ scene, renderer, THREE: T });
  function render() {
    alive();
    const t = new T.Vector3(...view.target),
      a = view.yaw * rad,
      e = view.pitch * rad,
      H = view.span / 2,
      W = (H * width) / height;
    if (view.mode === "walk") {
      camera = perspective;
      camera.fov = view.fov ?? 65;
      camera.aspect = width / height;
      camera.position.copy(t);
      camera.rotation.set(e, -a, 0, "YXZ");
    } else {
      camera = ortho;
      camera.far=Math.max(5000,8*Math.max(W,H));
      camera.position.setFromSphericalCoords(Math.max(1200,3*Math.max(W,H)), Math.PI / 2 - e, a).add(t);
      camera.lookAt(t);
      Object.assign(camera, { left: -W, right: W, top: H, bottom: -H });
    }
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    sun.target.position.copy(t);
    sun.position.copy(t).add(new T.Vector3(-40, 60, 35));
    const r = Math.max(25, W, H);
    Object.assign(sun.shadow.camera, {
      left: -r,
      right: r,
      top: r,
      bottom: -r,
      near: 0.1,
      far: 200,
    });
    sun.shadow.camera.updateProjectionMatrix();
    sun.intensity = 0.42 + 2 * light;
    sky.intensity = 0.74 + 0.91 * light;
    sky.color.set(0x9bbbf9).lerp(new T.Color(0xfffaff), light);
    effects?.update?.({ camera, light });
    scene.updateMatrixWorld(true);
    // In orbit, favour the rooms behind the visible facade.
    updatePointLights(view.mode === "walk" ? camera.position : t.clone().addScaledVector(camera.position.clone().sub(t).normalize(), Math.min(7,H*.64)));
    renderer?.render(scene, camera);
  }
  function updatePointLights(origin) {
    const nearest = [];
    for (const node of nodes.values()) {
      if (!node.group.visible) continue;
      for (const source of node.lights) {
        const position = source.position.clone().applyMatrix4(node.group.matrixWorld);
        const distanceSq = position.distanceToSquared(origin);
        let i = nearest.findIndex(p => p.distanceSq > distanceSq);
        if (i < 0) i = nearest.length;
        if (i < 6) {
          nearest.splice(i, 0, { source, position, distanceSq });
          if (nearest.length > 6) nearest.pop();
        }
      }
    }
    while (pointPool.length < nearest.length) {
      const point = new T.PointLight();
      scene.add(point);
      pointPool.push(point);
    }
    pointPool.forEach((point, i) => {
      const entry = nearest[i];
      point.visible = !!entry;
      if (!entry) return;
      point.position.copy(entry.position);
      point.color.set(entry.source.color);
      point.intensity = entry.source.intensity * (1 + (1 - light) * 1.65);
      point.distance = entry.source.distance;
    });
  }
  function build(raw) {
    const item = copy(raw);
    check(
      dict(item) && key(item.id) && plugins.has(item.type),
      "Invalid object or unknown builder",
    );
    item.params ??= {};
    item.layer ??= "default";
    item.position ??= [0, 0, 0];
    item.yaw ??= 0;
    check(
      dict(item.params) &&
        key(item.layer) &&
        vec(item.position) &&
        num(item.yaw),
      "Invalid transform, layer or params",
    );
    const sets = [[], [], []],
      lights = [],
      group = new T.Group();
    group.position.set(...item.position);
    group.rotation.y = item.yaw * rad;
    function box(
      x,
      y,
      z,
      w,
      h,
      d,
      c,
      rx = 0,
      rz = 0,
      part = null,
      lit = false, ry = 0,
    ) {
      check(
        [x, y, z, rx, rz, ry].every(num) &&
          [w, h, d].every((n) => num(n) && n > 0) &&
          color(c),
        "Invalid box",
      );
      check(part === null || key(part), "Invalid part");
      check(sets.reduce((n, set) => n + set.length, 0) < 20000, "Too many primitives");
      sets[lit === "glass" ? 2 : lit ? 1 : 0].push({
        matrix: new T.Matrix4().compose(
          new T.Vector3(x, y, z),
          new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz,"YXZ")),
          new T.Vector3(w, h, d),
        ),
        c,
        part,
      });
    }
    box.light = (x, y, z, c, intensity, distance) => {
      check([x,y,z].every(num) && (color(c) || (num(c) && c >= 0 && c <= 0xffffff)) &&
        num(intensity) && intensity >= 0 && num(distance) && distance > 0, "Invalid point light");
      lights.push({ position: new T.Vector3(x,y,z), color: c, intensity, distance });
    };
    const slabs=[]
    box.slab=(points,y,depth,c,hole)=>{
      check(Array.isArray(points)&&points.length>=3&&points.every(q=>Array.isArray(q)&&q.length===2&&q.every(num))&&num(y)&&num(depth)&&depth>0&&color(c),"Invalid slab")
      check(hole == null || (Array.isArray(hole) && hole.length >= 3 && hole.every(q => Array.isArray(q) && q.length === 2 && q.every(num))), "Invalid slab hole");
      slabs.push({points,y,depth,c,hole})
    }
    box.faces=(points,c)=>{
      check(Array.isArray(points)&&points.length%3===0&&points.every(vec)&&color(c),"Invalid triangles")
      slabs.push({faces:points,y:0,c})
    }
    plugins.get(item.type)(copy(item.params), box);
    for(const {points,y,depth,c,faces,hole} of slabs){
      let geometry
      if(faces){geometry=new T.BufferGeometry();geometry.setAttribute("position",new T.Float32BufferAttribute(faces.flat(),3));geometry.computeVertexNormals()}else{
      const shape=new T.Shape(points.map(([x,z])=>new T.Vector2(x,-z)))
      if(hole) shape.holes.push(new T.Path(hole.map(([x,z])=>new T.Vector2(x,-z))));
      geometry=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false}).rotateX(-Math.PI/2)}
      const mesh=new T.InstancedMesh(geometry,mat,1)
      mesh.setMatrixAt(0,new T.Matrix4().makeTranslation(0,y,0))
      mesh.setColorAt(0,new T.Color(c))
      mesh.castShadow=mesh.receiveShadow=true
      mesh.userData={id:item.id,parts:['slab'],slab:true}
      group.add(mesh)
    }
    check(
      slabs.length || lights.length || sets.some((s) => s.length),
      "Empty object",
    );
    sets.forEach((list, k) => {
      if (!list.length) return;
      const mesh = new T.InstancedMesh(geom, k === 2 ? glass : k === 1 ? lamp : mat, list.length);
      mesh.castShadow = mesh.receiveShadow = !k;
      mesh.userData = { id: item.id, parts: list.map((p) => p.part) };
      list.forEach((p, i) => {
        mesh.setMatrixAt(i, p.matrix);
        mesh.setColorAt(i, new T.Color(p.c));
      });
      mesh.computeBoundingBox();
      group.add(mesh);
    });
    return { item, group, lights };
  }
  function release(node) {
    scene.remove(node.group);
    for (const mesh of node.group.children) {if(mesh.userData.slab)mesh.geometry.dispose();mesh.dispose();}
  }
  function insert(node) {
    nodes.set(node.item.id, node);
    scene.add(node.group);
    node.group.visible = !hidden.has(node.item.layer);
  }
  function get(id) {
    const n = nodes.get(id);
    check(n, "Unknown object: " + String(id));
    return n;
  }
  function cameraSpec(v) {
    check(
      dict(v) &&
        (v.mode === undefined || v.mode === "orbit" || v.mode === "walk") &&
        (v.fov === undefined || (num(v.fov) && v.fov >= 25 && v.fov <= 110)) &&
        vec(v.target) &&
        num(v.span) &&
        v.span >= 0.01 &&
        v.span <= 50000000 &&
        num(v.pitch) &&
        Math.abs(v.pitch) < 90 &&
        num(v.yaw),
      "Invalid camera",
    );
    return copy(v);
  }
  function state() {
    alive();
    return copy({
      version: 1,
      objects: Array.from(nodes.values(), (n) => n.item),
      camera: view,
      hidden: [...hidden],
      light,
    });
  }
  function dispatch(command) {
    alive();
    check(dict(command), "Invalid command");
    const c = copy(command);
    switch (c.op) {
      case "load": {
        const w = c.world;
        check(
          w?.version === 1 && Array.isArray(w.objects),
          "Expected world version 1",
        );
        const nextView = cameraSpec({ ...defaults, ...w.camera }),
          nextLight = w.light ?? 1;
        check(
          num(nextLight) &&
            nextLight >= 0 &&
            nextLight <= 1 &&
            Array.isArray(w.hidden ?? []) &&
            (w.hidden ?? []).every(key),
          "Invalid light or layers",
        );
        const temp = new Map();
        try {
          for (const obj of w.objects) {
            check(!temp.has(obj?.id), "Duplicate id");
            const n = build(obj);
            temp.set(n.item.id, n);
          }
        } catch (err) {
          temp.forEach(release);
          throw err;
        }
        nodes.forEach(release);
        nodes.clear();
        hidden = new Set(w.hidden);
        view = nextView;
        light = nextLight;
        temp.forEach(insert);
        break;
      }
      case "add":
        check(!nodes.has(c.object?.id), "Duplicate id");
        insert(build(c.object));
        break;
      case "patch": {
        const old = get(c.id);
        check(dict(c.params ?? {}), "Invalid params");
        const next = build({
          ...old.item,
          params: { ...old.item.params, ...c.params },
          position: c.position ?? old.item.position,
          yaw: c.yaw ?? old.item.yaw,
          layer: c.layer ?? old.item.layer,
        });
        release(old);
        insert(next);
        break;
      }
      case "remove":
        release(get(c.id));
        nodes.delete(c.id);
        break;
      case "layer":
        check(key(c.layer) && typeof c.visible === "boolean", "Invalid layer");
        if (c.visible) hidden.delete(c.layer);
        else hidden.add(c.layer);
        for (const n of nodes.values())
          n.group.visible = !hidden.has(n.item.layer);
        break;
      case "camera":
        check(dict(c.view), "Expected view");
        view = cameraSpec({ ...view, ...c.view });
        break;
      case "light":
        check(num(c.value) && c.value >= 0 && c.value <= 1, "Invalid daylight");
        light = c.value;
        break;
      case "resize":
        size(c.width, c.height, c.pixelRatio ?? pixelRatio);
        break;
      case "state":
        return state();
      case "pick": {
        check(
          [c.x, c.y].every((n) => num(n) && n >= 0 && n <= 1),
          "Use normalized coordinates",
        );
        ray.setFromCamera(new T.Vector2(c.x * 2 - 1, 1 - c.y * 2), camera);
        const hits = ray.intersectObjects(
          [...nodes.values()]
            .filter((n) => n.group.visible)
            .map((n) => n.group),
        );
        if (!hits.length) return null;
        const first = hits[0],
          hit =
            hits.find(
              (h) =>
                h.object.userData.id === first.object.userData.id &&
                h.distance - first.distance < 0.3 &&
                h.object.userData.parts[h.instanceId],
            ) ?? first;
        return {
          id: hit.object.userData.id,
          part: hit.object.userData.parts[hit.instanceId],
          point: hit.point.toArray(),
        };
      }
      case "project": {
        check(vec(c.point), "Invalid point");
        const p = new T.Vector3(...c.point).project(camera);
        return { x: (1 + p.x) / 2, y: (1 - p.y) / 2 };
      }
      default:
        throw new TypeError("Unknown command");
    }
    render();
    const result = { revision: ++revision, op: c.op };
    for (const fn of [...listeners]) fn({ ...result });
    return result;
  }
  render();
  return {
    dispatch,
    state,
    render,
    subscribe(fn) {
      alive();
      check(typeof fn === "function", "Expected listener");
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    dispose() {
      if (dead) return;
      dead = true;
      listeners.clear();
      nodes.forEach(release);
      nodes.clear();
      geom.dispose();
      mat.dispose();
      lamp.dispose();
      glass.dispose();
      for (const point of pointPool) { scene.remove(point); point.dispose(); }
      sun.shadow.dispose();
      effects?.dispose?.();
      renderer?.dispose();
    },
  };
}
