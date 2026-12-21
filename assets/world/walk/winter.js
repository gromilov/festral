import { poles } from "./path.js";
export function winter({ scene, THREE: T }, house) {
  let seed = 719;
  const rnd = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const fog = (scene.fog = new T.FogExp2(0x697b98, 0.036));
  const env = new T.Group();
  scene.add(env);
  const make = (g, m) => {
    const a = new T.Mesh(g, m);
    env.add(a);
    return a;
  };
  const dome = make(
    new T.SphereGeometry(160, 32, 20),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { day: { value: 0 } },
      vertexShader:
        "varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec3 v; uniform float day;
 void main(){float h=smoothstep(-.05,.72,normalize(v).y);
 vec3 c=mix(mix(vec3(.24,.25,.36),vec3(.012,.029,.084),h),mix(vec3(.76,.83,.94),vec3(.27,.53,.88),h),day);
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`,
    }),
  );
  function radial() {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const ctx = c.getContext("2d"),
      g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [a, b] of [
      [0, 1],
      [0.14, 0.6],
      [0.42, 0.19],
      [1, 0],
    ])
      g.addColorStop(a, "rgba(255,255,255," + b + ")");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    return new T.CanvasTexture(c);
  }
  const soft = radial(),
    halo = new T.SpriteMaterial({
      map: soft,
      color: 0xffba57,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
      blending: T.AdditiveBlending,
    });
  const pool = new T.MeshBasicMaterial({
    map: soft,
    color: 0xffbf78,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  function glow(x, y, z, r) {
    const sprite = new T.Sprite(halo);
    sprite.position.set(x, y, z);
    sprite.scale.setScalar(r);
    env.add(sprite);
    return sprite;
  }
  const lamps=[];
  for (const x of poles)
    for (const z of [5.55, 9.65]) {
      const light=glow(x, 4.2, z, 3.8);
      const disk = make(new T.PlaneGeometry(10, 9), pool);
      disk.rotation.x = -Math.PI / 2;
      disk.position.set(x, 0.023, z);
      const parts=[light,disk];
      if(house.project){
        for(const [w,h,y,color] of [[.095,4,1.9,0x29354a],[.24,.7,.35,0x242b3e],[.49,.12,3.83,0x253040],[.32,.62,4.17,0xffdb94],[.56,.12,4.51,0x303743],[.39,.12,4.63,0xeaf0ff]]){
          const mat=y===4.17?new T.MeshBasicMaterial({color}):new T.MeshStandardMaterial({color})
          const mesh=make(new T.BoxGeometry(w,h,w),mat)
          mesh.position.set(x,y,z)
          parts.push(mesh)
        }
      }
      lamps.push({x,z,parts:parts.map(obj=>({obj,y:obj.position.y}))})
    }
  glow(1.167, 2.25, 0.17, 3.7);
  const upstairs = glow(1.167, 5.5, 0.17, 3.7);
  const warm = new T.PointLight(0xffaf54, 13, 8, 1.7);
  warm.position.set(1.16, 3.55, 1.6);
  env.add(warm);
  const branchGeom = new T.CylinderGeometry(0.71, 1, 1, 6),
    bark = new T.MeshStandardMaterial({ color: "#3c3236" }),
    lines = [];
  function branch(base, dir, r, depth) {
    const target = base.clone().add(dir);
    lines.push(
      new T.Matrix4().compose(
        base.clone().lerp(target, 0.5),
        new T.Quaternion().setFromUnitVectors(
          new T.Vector3(0, 1, 0),
          dir.clone().normalize(),
        ),
        new T.Vector3(r, dir.length(), r),
      ),
    );
    if (depth)
      for (const s of [-1, 1]) {
        const delta = dir
          .clone()
          .normalize()
          .add(
            new T.Vector3(
              s * (0.29 + rnd() * 0.55),
              rnd() * 0.32 - 0.09,
              (rnd() - 0.5) * 0.8,
            ),
          )
          .normalize()
          .multiplyScalar(dir.length() * (0.61 + rnd() * 0.18));
        branch(target, delta, r * 0.65, depth - 1);
      }
  }
  for (const x of [-32, -23, -16, -6.8, 9.8, 16, 24, 32]) {
    const z = x === -6.8 || x === 16 ? -0.5 : 15.6;
    branch(
      new T.Vector3(x, 0, z),
      new T.Vector3(0.2, 3.6 + rnd(), 0.06),
      0.2,
      6,
    );
  }
  const trees = new T.InstancedMesh(branchGeom, bark, lines.length);
  lines.forEach((v, i) => trees.setMatrixAt(i, v));
  trees.castShadow = true;
  env.add(trees);
  const points = new Float32Array(3600 * 3);
  for (let i = 0; i < points.length; i += 3) {
    points[i] = rnd() * 64 - 32;
    points[i + 1] = rnd() * 14;
    points[i + 2] = rnd() * 23 - 4;
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.BufferAttribute(points, 3));
  const flakes = new T.Points(
    geometry,
    new T.PointsMaterial({
      color: 0xffffff,
      size: 0.048,
      transparent: true,
      map: soft,
      opacity: 0.84,
      depthWrite: false,
    }),
  );
  env.add(flakes);
  let last = 0;
  return {
    group:env, dome, house, lamps, update({ camera, light }) {
      upstairs.position.y=2.25+house.h;
      dome.position.copy(camera.position);
      dome.material.uniforms.day.value = Math.max(0, light - 0.12);
      fog.color.set(0x737e9a).lerp(new T.Color(0xe4ecf8), light);
      fog.density = 0.039 - 0.018 * light;
      halo.opacity = 0.63 * (1 - light);
      pool.opacity = 0.6 * (1 - light);
      warm.intensity = 16 * (1 - light);
      const now = performance.now(),
        dt = Math.min((now - last) / 1000, 0.08);
      last = now;
      for (let i = 0; i < points.length; i += 3) {
        points[i + 1] -= dt * (0.57 + (i % 7) * 0.06);
        if (points[i + 1] < 0) points[i + 1] += 14;
      }
      flakes.position.x = Math.sin(now * 0.00032) * 0.65;
      geometry.attributes.position.needsUpdate = true;
    },
    dispose() {
      env.traverse((a) => {
        a.geometry?.dispose();
        a.material?.dispose();
        if (a.isInstancedMesh) a.dispose();
      });
      scene.remove(env);
      soft.dispose();
    },
  };
}
