// render.mjs — the island in true 3D: a heightfield shore and six dressed zones,
// the sea around it, a real sun and moon, weather in the air, and every creature,
// structure and flame as a built mesh. Third-person camera rides behind the
// keeper, high enough that danger shows before it arrives.

import { groundHeight, zoneAt, ZONES, PROPS } from './world.mjs';
import { STRUCTURES } from './building.mjs';
import { CREATURES } from './creatures.mjs';
import { lightRadius } from './fire.mjs';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

function mat(color, opts = {}) { return new THREE.MeshLambertMaterial({ color, ...opts }); }
function box(w, h, d, color, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color));
  m.position.set(x, y, z); m.castShadow = true;
  return m;
}
function cyl(rt, rb, h, color, x = 0, y = 0, z = 0, seg = 7) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat(color));
  m.position.set(x, y, z); m.castShadow = true;
  return m;
}
function cone(r, h, color, x = 0, y = 0, z = 0, seg = 7) {
  const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), mat(color));
  m.position.set(x, y, z); m.castShadow = true;
  return m;
}
function ball(r, color, x = 0, y = 0, z = 0, sy = 1) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), mat(color));
  m.position.set(x, y, z); m.scale.y = sy; m.castShadow = true;
  return m;
}

export class Renderer {
  constructor(container) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.setSize(innerWidth, innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x87b5cc);
    this.scene.fog = new THREE.Fog(0x87b5cc, 55, 190);
    this.camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 600);
    this.camera.position.set(6, 16, 76);
    this.camYaw = Math.PI / 2;
    this.raycaster = new THREE.Raycaster();
    this.hemi = new THREE.HemisphereLight(0xbfd9e8, 0x5c5238, 0.75);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffe3b0, 1.15);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.camera.left = -46; this.sun.shadow.camera.right = 46;
    this.sun.shadow.camera.top = 46; this.sun.shadow.camera.bottom = -46;
    this.sun.shadow.camera.far = 260;
    this.scene.add(this.sun); this.scene.add(this.sun.target);
    this.fireLights = [];
    for (let i = 0; i < 4; i++) {
      const pl = new THREE.PointLight(0xff8c3a, 0, 30, 2);
      this.scene.add(pl); this.fireLights.push(pl);
    }
    this.torchLight = new THREE.PointLight(0xffa050, 0, 16, 2);
    this.scene.add(this.torchLight);
    this.nodeMeshes = new Map();
    this.structMeshes = new Map();
    this.creatureMeshes = new Map();
    this.arrowMeshes = new Map();
    this.bursts = [];
    this.time = 0;
    addEventListener('resize', () => {
      this.camera.aspect = innerWidth / innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(innerWidth, innerHeight);
    });
  }

  // Graceful degradation for modest hardware: shadows off, cheaper pixels.
  lowFx() {
    if (this._lowFx) return;
    this._lowFx = true;
    this.sun.castShadow = false;
    this.renderer.setPixelRatio(0.6);
    this.renderer.setSize(innerWidth, innerHeight);
  }

  // ---- the static island ------------------------------------------------------
  buildStatic() {
    const S = this.scene;
    // terrain with zone-tinted vertex colours
    const geo = new THREE.PlaneGeometry(250, 250, 108, 108);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const cTmp = new THREE.Color(), sand = new THREE.Color(0xd6c28c), rock = new THREE.Color(0x8a8578);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const h = groundHeight(x, z);
      pos.setY(i, h);
      const zn = zoneAt(x, z);
      cTmp.setHex(zn.tint);
      if (h < 1.1) cTmp.lerp(sand, 0.75);
      if (h > 8.5) cTmp.lerp(rock, Math.min(1, (h - 8.5) / 5));
      if (h < -0.5) cTmp.setHex(0x9a8a64);
      colors[i * 3] = cTmp.r; colors[i * 3 + 1] = cTmp.g; colors[i * 3 + 2] = cTmp.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    this.terrain = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
    this.terrain.receiveShadow = true;
    S.add(this.terrain);
    // the sea
    this.ocean = new THREE.Mesh(new THREE.CircleGeometry(420, 40),
      new THREE.MeshPhongMaterial({ color: 0x1d5a70, transparent: true, opacity: 0.92, shininess: 90, specular: 0x99ccee }));
    this.ocean.rotation.x = -Math.PI / 2;
    this.ocean.position.y = 0.12;
    S.add(this.ocean);
    // stars
    const starGeo = new THREE.BufferGeometry();
    const sp = new Float32Array(420 * 3);
    for (let i = 0; i < 420; i++) {
      const a = Math.random() * 6.28, e = Math.random() * 1.2 + 0.12, r = 380;
      sp[i * 3] = Math.cos(a) * Math.cos(e) * r; sp[i * 3 + 1] = Math.sin(e) * r; sp[i * 3 + 2] = Math.sin(a) * Math.cos(e) * r;
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    this.stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xdfe8ff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0 }));
    S.add(this.stars);
    this.moonBall = ball(14, 0xe8edda, 0, 120, -200); this.moonBall.castShadow = false;
    this.moonBall.material = new THREE.MeshBasicMaterial({ color: 0xe8edda });
    S.add(this.moonBall);
    // lighthouse on the point
    const lh = new THREE.Group();
    const lx = PROPS.lighthouse.x, lz = PROPS.lighthouse.z, ly = groundHeight(lx, lz);
    lh.position.set(lx, ly, lz);
    lh.add(cyl(3.4, 4.2, 3, 0x6a655c, 0, 1.5, 0, 10));
    lh.add(cyl(2.0, 2.7, 9, 0xe8e2d2, 0, 7.5, 0, 10));
    lh.add(cyl(2.75, 2.75, 2.2, 0xa3271e, 0, 6.2, 0, 10));
    lh.add(cyl(2.8, 2.8, 2.2, 0xa3271e, 0, 10.4, 0, 10));
    lh.add(cyl(1.7, 1.7, 2.4, 0x3a3f45, 0, 13.2, 0, 8));
    this.lampGlow = ball(1.05, 0xffd968, 0, 13.2, 0);
    this.lampGlow.material = new THREE.MeshBasicMaterial({ color: 0x554a26 });
    lh.add(this.lampGlow);
    lh.add(cone(2.5, 2.2, 0x2c2f33, 0, 15.6, 0, 8));
    this.lampLight = new THREE.PointLight(0xffc95e, 0, 90, 1.6);
    this.lampLight.position.set(0, 13.4, 0);
    lh.add(this.lampLight);
    this.beam = new THREE.Mesh(new THREE.ConeGeometry(6.5, 46, 14, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xffe9a3, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
    this.beam.rotation.z = Math.PI / 2;
    this.beam.position.set(20, 13.2, 0);
    const beamPivot = new THREE.Group();
    beamPivot.position.set(lx, ly + 13.2, lz);
    this.beam.position.set(23, 0, 0);
    beamPivot.add(this.beam);
    S.add(beamPivot);
    this.beamPivot = beamPivot;
    S.add(lh);
    // the tidal caves: a shoulder of boulders with a dark mouth
    const cave = new THREE.Group();
    const cx = PROPS.caveMouth.x, cz = PROPS.caveMouth.z, cy = groundHeight(cx, cz);
    cave.position.set(cx, cy, cz);
    const rockM = (r, x, y, z) => { const m = new THREE.Mesh(new THREE.DodecahedronGeometry(r), mat(0x5d5a63)); m.position.set(x, y, z); m.castShadow = true; cave.add(m); };
    rockM(4.5, -5, 1.5, 0); rockM(4, 5.5, 1.2, 1); rockM(3.6, -3, 5.4, -1); rockM(3.4, 3.6, 5.2, 0.5); rockM(3, 0, 7.6, 0);
    rockM(5, -9, 0.5, 5); rockM(4.4, 9.5, 0.5, 6); rockM(3.8, 0, 1, 8);
    const mouth = new THREE.Mesh(new THREE.CircleGeometry(3.4, 12), new THREE.MeshBasicMaterial({ color: 0x060708 }));
    mouth.position.set(0, 2.6, 2.2); mouth.rotation.x = -0.25;
    cave.add(mouth);
    S.add(cave);
    // the wreck of the supply skiff on the south shore
    const wr = new THREE.Group();
    const wx = PROPS.wreck.x, wz = PROPS.wreck.z;
    wr.position.set(wx, groundHeight(wx, wz), wz);
    wr.rotation.y = 0.7;
    const hull = box(7, 1.6, 2.6, 0x6e5133, 0, 0.8, 0); hull.rotation.z = 0.16; wr.add(hull);
    const mast = cyl(0.16, 0.22, 6.5, 0x59422a, -0.6, 3.4, 0); mast.rotation.z = 0.3; wr.add(mast);
    wr.add(box(3.4, 0.24, 2.0, 0x7d5f3a, 2.8, 1.4, 0.6));
    S.add(wr);
    // rain points
    const rainGeo = new THREE.BufferGeometry();
    const rp = new Float32Array(700 * 3);
    for (let i = 0; i < 700; i++) { rp[i * 3] = (Math.random() - 0.5) * 90; rp[i * 3 + 1] = Math.random() * 34; rp[i * 3 + 2] = (Math.random() - 0.5) * 90; }
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rp, 3));
    this.rain = new THREE.Points(rainGeo, new THREE.PointsMaterial({ color: 0xaFC8dd, size: 0.32, transparent: true, opacity: 0 }));
    S.add(this.rain);
    // the keeper himself
    this.player = buildKeeper();
    S.add(this.player.group);
    // story props toggled by the day script: the Day-2 crate, the Day-6 oil barrel
    this.crateMesh = new THREE.Group();
    this.crateMesh.add(box(1.6, 1.1, 1.6, 0x7d5f3a, 0, 0.55, 0));
    this.crateMesh.add(box(1.7, 0.16, 1.7, 0x59422a, 0, 1.15, 0));
    this.crateMesh.add(box(0.2, 1.14, 1.66, 0x59422a, 0, 0.56, 0));
    this.crateMesh.visible = false;
    S.add(this.crateMesh);
    this.oilMesh = new THREE.Group();
    this.oilMesh.add(cyl(0.55, 0.55, 1.3, 0x74552a, 0, 0.65, 0, 9));
    this.oilMesh.add(cyl(0.57, 0.57, 0.18, 0x2e2410, 0, 1.1, 0, 9));
    this.oilMesh.position.set(57, groundHeight(57, -42), -42);
    this.oilMesh.visible = false;
    S.add(this.oilMesh);
  }
  setCrate(x, z, visible) {
    this.crateMesh.visible = visible;
    if (visible) this.crateMesh.position.set(x, groundHeight(x, z), z);
  }
  setOil(visible) { this.oilMesh.visible = visible; }

  // ---- nodes ------------------------------------------------------------------
  setNodes(nodes) { for (const n of nodes) { const m = buildNodeMesh(n.kind); m.position.set(n.x, n.y, n.z); m.rotation.y = n.sway; this.scene.add(m); this.nodeMeshes.set(n, m); } }
  syncNode(n) {
    const m = this.nodeMeshes.get(n);
    if (!m) return;
    if (!n.alive) { this.scene.remove(m); this.nodeMeshes.delete(n); return; }
    const s = 0.45 + 0.55 * (n.hp / n.maxhp);
    m.scale.set(s, 0.6 + 0.4 * (n.hp / n.maxhp), s);
  }

  // ---- structures ---------------------------------------------------------------
  addStructure(s) {
    const m = buildStructureMesh(s.kind);
    m.position.set(s.x, groundHeight(s.x, s.z), s.z);
    m.rotation.y = s.rot;
    this.scene.add(m);
    this.structMeshes.set(s, m);
    if (s.fire) this.syncFlame(s);
  }
  syncStructure(s) {
    const m = this.structMeshes.get(s);
    if (!m) return;
    m.rotation.z = (1 - s.hp / s.maxhp) * 0.14;
    if (s.fire) this.syncFlame(s);
  }
  removeStructure(s) {
    const m = this.structMeshes.get(s);
    if (m) { this.scene.remove(m); this.structMeshes.delete(s); }
  }
  syncFlame(s) {
    const m = this.structMeshes.get(s);
    if (!m || !m.userData.flame) return;
    const f = s.fireObj;
    const on = f && f.lit;
    m.userData.flame.visible = !!on;
    m.userData.flameInner.visible = !!on;
    if (on) {
      const fl = 0.8 + Math.sin(this.time * 13 + s.x) * 0.18 + Math.sin(this.time * 29 + s.z) * 0.1;
      const base = s.kind === 'brazier' ? 1.5 : 1.0;
      m.userData.flame.scale.set(base * fl, base * (0.9 + fl * 0.5), base * fl);
    }
  }

  // ---- creatures ------------------------------------------------------------------
  syncCreatures(creatures, dt) {
    const seen = new Set();
    for (const c of creatures) {
      seen.add(c.id);
      let m = this.creatureMeshes.get(c.id);
      if (!m) { m = buildCreatureMesh(c.kind); this.creatureMeshes.set(c.id, m); this.scene.add(m); }
      m.position.set(c.x, c.y + (c.kind === 'gull' ? 0.4 + Math.sin(this.time * 3 + c.bob) * 0.2 : 0), c.z);
      m.rotation.y = -c.heading + Math.PI / 2;
      if (m.userData.wings) {
        const flap = c.fleeT > 0 ? Math.sin(this.time * 26) * 0.8 : Math.sin(this.time * 4 + c.bob) * 0.25;
        m.userData.wings[0].rotation.z = 0.3 + flap; m.userData.wings[1].rotation.z = -0.3 - flap;
      }
      if (m.userData.legs) {
        const sw = Math.sin(this.time * 7 + c.bob) * 0.3;
        m.userData.legs.forEach((l, i) => { l.rotation.x = (i % 2 ? sw : -sw); });
      }
      const flash = c.hitFlash > 0 ? 0.22 : 0;
      m.traverse((o) => { if (o.material && o.material.emissive && o.userData.baseEmissive !== undefined) o.material.emissive.setScalar(flash + o.userData.baseEmissive); });
    }
    for (const [id, m] of [...this.creatureMeshes]) {
      if (!seen.has(id)) { this.scene.remove(m); this.creatureMeshes.delete(id); }
    }
  }

  // ---- projectiles & bursts ---------------------------------------------------------
  syncArrows(arrows) {
    const seen = new Set();
    for (const a of arrows) {
      seen.add(a.id);
      let m = this.arrowMeshes.get(a.id);
      if (!m) {
        m = cyl(0.03, 0.03, 0.9, 0x8a6a3c);
        m.geometry = new THREE.CylinderGeometry(0.03, 0.05, 0.9, 5);
        this.arrowMeshes.set(a.id, m); this.scene.add(m);
      }
      m.position.set(a.x, a.y, a.z);
      const dir = V3(a.vx, a.vy, a.vz).normalize();
      m.quaternion.setFromUnitVectors(V3(0, 1, 0), dir);
    }
    for (const [id, m] of [...this.arrowMeshes]) if (!seen.has(id)) { this.scene.remove(m); this.arrowMeshes.delete(id); }
  }
  burst(x, y, z, color = 0xffc36b, n = 8) {
    const geo = new THREE.BufferGeometry();
    const p = new Float32Array(n * 3), v = [];
    for (let i = 0; i < n; i++) { p[i * 3] = x; p[i * 3 + 1] = y; p[i * 3 + 2] = z; v.push([(Math.random() - 0.5) * 5, Math.random() * 4 + 1, (Math.random() - 0.5) * 5]); }
    geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color, size: 0.42, transparent: true }));
    this.scene.add(pts);
    this.bursts.push({ pts, v, t: 0 });
  }

  // ---- ghost preview ------------------------------------------------------------------
  setGhost(kind, x, z, rot, ok) {
    if (!this.ghost || this.ghostKind !== kind) {
      if (this.ghost) this.scene.remove(this.ghost);
      this.ghost = buildStructureMesh(kind);
      this.ghost.traverse((o) => { if (o.material) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.55; } });
      this.ghostKind = kind;
      this.scene.add(this.ghost);
    }
    this.ghost.visible = true;
    this.ghost.position.set(x, groundHeight(x, z), z);
    this.ghost.rotation.y = rot;
    this.ghost.traverse((o) => { if (o.material && o.material.color) o.material.color.offsetHSL(0, 0, 0); });
    this.ghost.children.forEach((o) => { if (o.material && o.material.emissive) o.material.emissive.setHex(ok ? 0x1d4d1d : 0x4d1d1d); });
  }
  hideGhost() { if (this.ghost) this.ghost.visible = false; }

  // ---- per-frame world sync ---------------------------------------------------------
  syncWorld(G, dt) {
    this.time += dt;
    if (dt > 0.045) { this._slowFrames = (this._slowFrames || 0) + 1; if (this._slowFrames > 110) this.lowFx(); }
    else this._slowFrames = Math.max(0, (this._slowFrames || 0) - 2);
    const t = this.time;
    // sky & light by phase
    const P = PHASE_LOOK[G.phase];
    const amb = P.amb, sunI = P.sun, sunCol = new THREE.Color(P.sunCol);
    const frac = G.phaseFrac;
    this.hemi.intensity = amb;
    this.hemi.color.setHex(P.hemiSky); this.hemi.groundColor.setHex(P.hemiGnd);
    this.scene.background.setHex(P.sky);
    this.scene.fog.color.setHex(P.sky);
    const fogMul = G.weather === 'FOG' ? 0.5 : G.weather === 'STORM' ? 0.75 : 1;
    this.scene.fog.near = 55 * fogMul; this.scene.fog.far = 190 * fogMul;
    const sunAng = (G.cycleFrac * 2 - 0.5) * Math.PI; // rises, crosses, sets across dawn->dusk
    const px = G.player.x, pz = G.player.z;
    if (G.phase === 'night') {
      this.sun.intensity = 0.16; this.sun.color.setHex(0x8fa8cc);
      this.sun.position.set(px - 40, 60, pz - 30);
    } else {
      this.sun.intensity = sunI; this.sun.color.copy(sunCol);
      this.sun.position.set(px + Math.cos(sunAng) * 80, Math.max(14, Math.sin(sunAng) * 85), pz + 30);
    }
    this.sun.target.position.set(px, 0, pz);
    this.stars.material.opacity = G.phase === 'night' ? 0.9 : G.phase === 'dusk' || G.phase === 'dawn' ? 0.35 : 0;
    this.stars.position.set(px, 0, pz);
    this.moonBall.visible = G.phase === 'night' || G.phase === 'dusk';
    this.moonBall.position.set(px - 120, 130, pz - 160);
    this.ocean.position.y = 0.12 + Math.sin(t * 0.5) * 0.07;
    this.ocean.material.color.setHex(G.phase === 'night' ? 0x0d2c3c : G.phase === 'dusk' || G.phase === 'dawn' ? 0x27586a : 0x1d5a70);
    // rain
    const raining = G.weather === 'RAIN' || G.weather === 'STORM';
    this.rain.material.opacity = raining ? (G.weather === 'STORM' ? 0.85 : 0.55) : 0;
    if (raining) {
      this.rain.position.set(px, 0, pz);
      const rp = this.rain.geometry.attributes.position;
      for (let i = 0; i < rp.count; i++) {
        let y = rp.getY(i) - dt * (G.weather === 'STORM' ? 46 : 30);
        if (y < 0) y = 34;
        rp.setY(i, y);
      }
      rp.needsUpdate = true;
    }
    // fire lights: nearest lit fires get the pooled point lights
    const lit = G.fires.filter((f) => f.lit).sort((a, b) => (Math.hypot(a.x - px, a.z - pz)) - (Math.hypot(b.x - px, b.z - pz)));
    this.fireLights.forEach((pl, i) => {
      const f = lit[i];
      if (f) {
        const r = lightRadius(f, G.weather);
        pl.position.set(f.x, groundHeight(f.x, f.z) + 2.2, f.z);
        pl.intensity = 1.15 + Math.sin(t * 11 + f.flick) * 0.16;
        pl.distance = r * 2.6;
      } else pl.intensity = 0;
    });
    this.torchLight.intensity = G.torchLit ? 0.95 : 0;
    if (G.torchLit) this.torchLight.position.set(px, G.player.y + 2.4, pz);
    // the lamp
    const litLamp = G.lampLit;
    this.lampGlow.material.color.setHex(litLamp ? 0xffd968 : 0x554a26);
    this.lampLight.intensity = litLamp ? 2.2 : 0;
    this.beam.material.opacity = litLamp ? 0.16 : 0;
    if (litLamp) this.beamPivot.rotation.y = t * 0.45;
    // nodes sway
    for (const [n, m] of this.nodeMeshes) {
      if (n.kind === 'palm' || n.kind === 'pine') m.rotation.z = Math.sin(t * 0.9 + n.sway) * 0.02;
    }
    // bursts
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i];
      b.t += dt;
      const p = b.pts.geometry.attributes.position;
      for (let j = 0; j < b.v.length; j++) {
        p.setXYZ(j, p.getX(j) + b.v[j][0] * dt, p.getY(j) + b.v[j][1] * dt, p.getZ(j) + b.v[j][2] * dt);
        b.v[j][1] -= 7 * dt;
      }
      p.needsUpdate = true;
      b.pts.material.opacity = 1 - b.t / 0.55;
      if (b.t > 0.55) { this.scene.remove(b.pts); this.bursts.splice(i, 1); }
    }
    // ---- the keeper ----
    const pl = this.player, P3 = G.player;
    pl.group.position.set(P3.x, P3.y, P3.z);
    pl.group.rotation.y = -P3.heading + Math.PI / 2;
    if (P3.rollT > 0) pl.group.rotation.x = -(1 - P3.rollT / 0.38) * Math.PI * 2;
    else pl.group.rotation.x = 0;
    const swing = P3.moving ? Math.sin(P3.walkPhase) * 0.55 : 0;
    pl.legL.rotation.x = swing; pl.legR.rotation.x = -swing;
    const atk = P3.attackT > 0 ? Math.sin((1 - P3.attackT / 0.24) * Math.PI) * 1.15 : 0;
    pl.armR.rotation.x = -atk - (P3.moving ? -swing * 0.6 : 0.08);
    pl.armL.rotation.x = P3.moving ? swing * 0.6 : -0.08;
    pl.toolAxe.visible = P3.toolVisual === 'axe';
    pl.toolPick.visible = P3.toolVisual === 'pick';
    pl.toolSpear.visible = P3.toolVisual === 'spear';
    pl.toolBow.visible = P3.toolVisual === 'bow';
    pl.torchMesh.visible = P3.toolVisual === 'torch';
    pl.torchFlame.visible = !!G.torchLit;
    if (G.torchLit) pl.torchFlame.scale.setScalar(0.85 + Math.sin(t * 15) * 0.16);
    // camera
    if (G.cameraOverride) {
      this.camera.position.copy(G.cameraOverride.pos);
      this.camera.lookAt(G.cameraOverride.look);
    } else if (G.state === 'title') {
      const a = t * 0.07;
      this.camera.position.set(PROPS.campStart.x + Math.cos(a) * 17, 9.5, PROPS.campStart.z + Math.sin(a) * 17);
      this.camera.lookAt(PROPS.campStart.x, 2.5, PROPS.campStart.z - 6);
    } else {
      // camYaw is the offset direction (atan2(z,x) space); behind = heading + PI
      if (P3.moving) {
        let d = (P3.heading + Math.PI) - this.camYaw;
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        this.camYaw += d * Math.min(1, dt * 2.4);
      }
      const dist = 15.5, hgt = 11.5;
      const bx = P3.x + Math.cos(this.camYaw) * dist, bz = P3.z + Math.sin(this.camYaw) * dist;
      this.camera.position.lerp(V3(bx, Math.max(groundHeight(bx, bz) + hgt, P3.y + hgt), bz), Math.min(1, dt * 5 + 0.2));
      this.camera.lookAt(P3.x, P3.y + 1.6, P3.z);
    }
    this.renderer.render(this.scene, this.camera);
  }

  project(x, y, z) {
    const v = V3(x, y, z).project(this.camera);
    if (v.z > 1) return null;
    return { x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight };
  }
  pickGround(clientX, clientY) {
    // March the camera ray against the heightfield analytically — far cheaper
    // than raycasting the terrain mesh, and it is the same groundHeight truth.
    const ndc = new THREE.Vector2((clientX / innerWidth) * 2 - 1, -(clientY / innerHeight) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    const o = this.raycaster.ray.origin, d = this.raycaster.ray.direction;
    let prev = null;
    for (let t = 0; t < 260; t += 2) {
      const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t;
      if (y <= groundHeight(x, z)) {
        if (!prev) return new THREE.Vector3(x, y, z);
        let lo = prev, hi = { x, y, z, t };
        for (let i = 0; i < 6; i++) {
          const mt = (lo.t + hi.t) / 2;
          const mx = o.x + d.x * mt, my = o.y + d.y * mt, mz = o.z + d.z * mt;
          if (my <= groundHeight(mx, mz)) hi = { x: mx, y: my, z: mz, t: mt }; else lo = { x: mx, y: my, z: mz, t: mt };
        }
        return new THREE.Vector3(hi.x, groundHeight(hi.x, hi.z), hi.z);
      }
      prev = { x, y, z, t };
    }
    return null;
  }
}

const PHASE_LOOK = {
  dawn:  { amb: 0.62, sun: 0.85, sunCol: 0xffb36b, sky: 0xc7a37e, hemiSky: 0xd9b98e, hemiGnd: 0x5c5238 },
  day:   { amb: 0.78, sun: 1.2,  sunCol: 0xffe9bb, sky: 0x87b5cc, hemiSky: 0xbfd9e8, hemiGnd: 0x6a6046 },
  dusk:  { amb: 0.55, sun: 0.8,  sunCol: 0xff8f4d, sky: 0xb0703f, hemiSky: 0xc98d5a, hemiGnd: 0x4c4230 },
  night: { amb: 0.3,  sun: 0.16, sunCol: 0x8fa8cc, sky: 0x0a1322, hemiSky: 0x2c3c55, hemiGnd: 0x1c1a14 },
};

// ---- mesh builders ---------------------------------------------------------------
function buildKeeper() {
  const g = new THREE.Group();
  const coat = 0x7a4a22, skin = 0xd9a878, dark = 0x3a3128;
  const legL = box(0.34, 0.9, 0.38, dark, -0.22, 0.45, 0);
  const legR = box(0.34, 0.9, 0.38, dark, 0.22, 0.45, 0);
  const body = box(0.95, 1.05, 0.55, coat, 0, 1.42, 0);
  const belt = box(0.99, 0.16, 0.58, 0x2e2410, 0, 1.02, 0);
  const head = ball(0.34, skin, 0, 2.26, 0);
  const hat = cone(0.52, 0.42, 0x59422a, 0, 2.58, 0, 9);
  const armL = box(0.26, 0.8, 0.3, coat, -0.62, 1.55, 0);
  const armR = box(0.26, 0.8, 0.3, coat, 0.62, 1.55, 0);
  const toolAxe = new THREE.Group();
  const axeHandle = box(0.09, 0.85, 0.09, 0x8a6a3c, 0, 0, 0); axeHandle.rotation.x = 0.5;
  toolAxe.add(axeHandle, box(0.34, 0.2, 0.05, 0x9aa0a4, 0, 0.38, 0.17));
  toolAxe.position.set(0.62, 1.0, 0.25);
  const toolPick = new THREE.Group();
  const pickHandle = box(0.09, 0.85, 0.09, 0x8a6a3c, 0, 0, 0); pickHandle.rotation.x = 0.5;
  toolPick.add(pickHandle, box(0.55, 0.09, 0.09, 0x9aa0a4, 0, 0.4, 0.17));
  toolPick.position.set(0.62, 1.0, 0.25);
  const toolSpear = new THREE.Group();
  toolSpear.add(cyl(0.045, 0.045, 2.5, 0x8a6a3c, 0, 0.7, 0), cone(0.09, 0.4, 0xc8ccd0, 0, 2.05, 0));
  toolSpear.position.set(0.62, 1.0, 0.3);
  const toolBow = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.05, 6, 12, Math.PI), mat(0x6e5133));
  toolBow.position.set(0.62, 1.6, 0.3); toolBow.rotation.z = -0.4;
  const torchMesh = cyl(0.06, 0.08, 0.8, 0x6e5133, -0.62, 1.35, 0.2);
  const torchFlame = cone(0.2, 0.55, 0xff8c3a, -0.62, 1.95, 0.2);
  torchFlame.material = new THREE.MeshBasicMaterial({ color: 0xff9a44 });
  g.add(legL, legR, body, belt, head, hat, armL, armR, toolAxe, toolPick, toolSpear, toolBow, torchMesh, torchFlame);
  return { group: g, legL, legR, armL, armR, toolAxe, toolPick, toolSpear, toolBow, torchMesh, torchFlame };
}

function buildNodeMesh(kind) {
  const g = new THREE.Group();
  if (kind === 'palm') {
    const trunk = cyl(0.22, 0.34, 4.6, 0x8a6a48, 0.4, 2.3, 0); trunk.rotation.z = -0.14; g.add(trunk);
    for (let i = 0; i < 6; i++) {
      const f = cone(0.5, 3.4, 0x4d7a2e, Math.cos(i * 1.05) * 1.1 + 0.75, 4.9, Math.sin(i * 1.05) * 1.1, 4);
      f.rotation.z = Math.cos(i * 1.05) * 0.9; f.rotation.x = -Math.sin(i * 1.05) * 0.9;
      g.add(f);
    }
    g.add(ball(0.34, 0x6e5133, 0.6, 4.2, 0.3)); g.add(ball(0.3, 0x6e5133, 1.0, 4.05, -0.2));
  } else if (kind === 'pine') {
    g.add(cyl(0.24, 0.36, 2.2, 0x5c4630, 0, 1.1, 0));
    g.add(cone(1.9, 3.4, 0x2e4d2e, 0, 3.6, 0, 8));
    g.add(cone(1.45, 2.8, 0x35573a, 0, 5.4, 0, 8));
    g.add(cone(0.95, 2.2, 0x3d6340, 0, 7.0, 0, 8));
  } else if (kind === 'boulder') {
    const r = new THREE.Mesh(new THREE.DodecahedronGeometry(1.35), mat(0x8a8578)); r.position.y = 0.8; r.castShadow = true; g.add(r);
    const r2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.8), mat(0x7a7568)); r2.position.set(1.1, 0.45, 0.5); g.add(r2);
  } else if (kind === 'sulfurrock') {
    const r = new THREE.Mesh(new THREE.DodecahedronGeometry(1.2), mat(0xc9a83c)); r.position.y = 0.7; r.castShadow = true; g.add(r);
    g.add(ball(0.4, 0xe2c34d, 0.8, 0.3, 0.6)); g.add(ball(0.3, 0xe2c34d, -0.7, 0.25, -0.4));
  } else if (kind === 'berry') {
    g.add(ball(1.05, 0x3d6340, 0, 0.8, 0, 0.8));
    for (let i = 0; i < 7; i++) g.add(ball(0.16, 0x7a2d8a, Math.cos(i * 2.4) * 0.85, 0.7 + (i % 3) * 0.3, Math.sin(i * 2.4) * 0.85));
  } else if (kind === 'mushroom') {
    for (let i = 0; i < 4; i++) {
      const x = Math.cos(i * 1.9) * 0.6, z = Math.sin(i * 1.9) * 0.6;
      g.add(cyl(0.09, 0.12, 0.5, 0xe8e2d2, x, 0.25, z));
      g.add(cone(0.34, 0.3, 0xa3271e, x, 0.6, z, 8));
    }
  } else if (kind === 'drift') {
    const l = cyl(0.2, 0.24, 3.0, 0xb8a888, 0, 0.3, 0); l.rotation.z = Math.PI / 2; l.rotation.y = 0.4; g.add(l);
  } else if (kind === 'shells') {
    for (let i = 0; i < 6; i++) g.add(ball(0.2, 0xe8ddc4, Math.cos(i * 2.1) * 0.7, 0.1, Math.sin(i * 2.1) * 0.7, 0.5));
  } else if (kind === 'wreck') {
    g.add(box(2.6, 0.3, 0.9, 0x6e5133, 0, 0.35, 0));
    const p = box(2.2, 0.26, 0.8, 0x7d5f3a, 0.3, 0.7, 0.3); p.rotation.z = 0.2; g.add(p);
  }
  return g;
}

function buildStructureMesh(kind) {
  const g = new THREE.Group();
  if (kind === 'campfire' || kind === 'brazier') {
    const big = kind === 'brazier';
    if (big) { g.add(cyl(0.5, 0.7, 1.1, 0x6a655c, 0, 0.55, 0)); g.add(cyl(1.0, 0.7, 0.5, 0x59554e, 0, 1.3, 0)); }
    else for (let i = 0; i < 7; i++) g.add(ball(0.3, 0x7a7568, Math.cos(i * 0.9) * 0.95, 0.18, Math.sin(i * 0.9) * 0.95, 0.7));
    const logY = big ? 1.55 : 0.3;
    const l1 = cyl(0.11, 0.11, 1.3, 0x59422a, 0, logY, 0); l1.rotation.z = Math.PI / 2; g.add(l1);
    const l2 = cyl(0.11, 0.11, 1.3, 0x59422a, 0, logY, 0); l2.rotation.x = Math.PI / 2; g.add(l2);
    const flame = cone(0.55, 1.5, 0xff8c3a, 0, logY + 0.8, 0, 7);
    flame.material = new THREE.MeshBasicMaterial({ color: 0xff8c3a });
    const inner = cone(0.3, 0.9, 0xffd968, 0, logY + 0.65, 0, 7);
    inner.material = new THREE.MeshBasicMaterial({ color: 0xffd968 });
    g.add(flame, inner);
    g.userData.flame = flame; g.userData.flameInner = inner;
  } else if (kind === 'workbench') {
    g.add(box(2.4, 0.18, 1.1, 0x7d5f3a, 0, 1.0, 0));
    g.add(box(0.18, 1.0, 0.9, 0x59422a, -1.0, 0.5, 0)); g.add(box(0.18, 1.0, 0.9, 0x59422a, 1.0, 0.5, 0));
    g.add(box(0.5, 0.3, 0.4, 0x9aa0a4, 0.5, 1.25, 0));
    g.add(cyl(0.05, 0.05, 0.7, 0x8a6a3c, -0.4, 1.3, 0.2));
  } else if (kind === 'leanto') {
    const roof = box(3.0, 0.14, 2.4, 0x8a6a48, 0, 2.0, 0); roof.rotation.x = 0.5; g.add(roof);
    g.add(cyl(0.09, 0.09, 2.4, 0x59422a, -1.3, 1.2, -0.8)); g.add(cyl(0.09, 0.09, 2.4, 0x59422a, 1.3, 1.2, -0.8));
    g.add(cyl(0.09, 0.09, 1.4, 0x59422a, -1.3, 0.7, 0.9)); g.add(cyl(0.09, 0.09, 1.4, 0x59422a, 1.3, 0.7, 0.9));
  } else if (kind === 'hut') {
    g.add(box(3.6, 2.2, 3.2, 0x7d5f3a, 0, 1.1, 0));
    const roof = cone(3.2, 1.7, 0x59422a, 0, 3.05, 0, 4); roof.rotation.y = Math.PI / 4; g.add(roof);
    g.add(box(0.9, 1.5, 0.1, 0x3a3128, 0, 0.75, 1.62));
  } else if (kind === 'palisade') {
    for (let i = -2; i <= 2; i++) {
      g.add(cyl(0.21, 0.24, 2.9, 0x6e5133, i * 0.52, 1.45, 0));
      g.add(cone(0.21, 0.6, 0x6e5133, i * 0.52, 3.2, 0));
    }
    g.add(box(2.8, 0.18, 0.14, 0x59422a, 0, 1.6, 0.2));
  } else if (kind === 'gate') {
    g.add(cyl(0.2, 0.22, 2.9, 0x6e5133, -1.3, 1.45, 0)); g.add(cyl(0.2, 0.22, 2.9, 0x6e5133, 1.3, 1.45, 0));
    g.add(box(2.8, 0.2, 0.12, 0x59422a, 0, 2.5, 0));
    g.add(box(2.2, 1.1, 0.09, 0x7d5f3a, 0, 0.9, 0));
  } else if (kind === 'spiketrap') {
    g.add(box(2.0, 0.16, 2.0, 0x59422a, 0, 0.08, 0));
    for (let i = 0; i < 5; i++) g.add(cone(0.16, 0.85, 0x9aa0a4, Math.cos(i * 2.3) * 0.6, 0.5, Math.sin(i * 2.3) * 0.6));
  } else if (kind === 'snaretrap') {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.07, 6, 16), mat(0xb8a888));
    ring.rotation.x = Math.PI / 2; ring.position.y = 0.12; g.add(ring);
    g.add(cyl(0.06, 0.06, 1.1, 0x59422a, 1.2, 0.55, 0));
  } else if (kind === 'raincatcher') {
    for (let i = 0; i < 4; i++) g.add(cyl(0.07, 0.07, 1.2, 0x59422a, Math.cos(i * 1.57 + 0.78) * 0.8, 0.6, Math.sin(i * 1.57 + 0.78) * 0.8));
    const funnel = cone(1.25, 0.8, 0x9aa0a4, 0, 1.6, 0, 9); funnel.rotation.x = Math.PI; g.add(funnel);
    g.add(cyl(0.42, 0.46, 0.8, 0x6e5133, 0, 0.4, 0));
  }
  return g;
}

function buildCreatureMesh(kind) {
  const g = new THREE.Group();
  const def = CREATURES[kind];
  const s = def.scale;
  if (kind === 'crab') {
    g.add(ball(0.62, 0xb0402a, 0, 0.35, 0, 0.55));
    g.add(ball(0.3, 0xc25030, 0.55, 0.4, 0.45)); g.add(ball(0.3, 0xc25030, -0.55, 0.4, 0.45));
    const legs = [];
    for (let i = 0; i < 6; i++) { const l = box(0.5, 0.08, 0.08, 0x8a3520, (i < 3 ? -0.6 : 0.6), 0.2, -0.4 + (i % 3) * 0.4); legs.push(l); g.add(l); }
    g.userData.legs = legs;
  } else if (kind === 'boar') {
    g.add(box(1.5, 0.95, 0.85, 0x5c4632, 0, 0.85, 0));
    g.add(box(0.62, 0.6, 0.6, 0x52402c, 0, 0.95, 0.85));
    g.add(box(0.3, 0.24, 0.3, 0x8a7262, 0, 0.8, 1.2));
    g.add(cone(0.07, 0.34, 0xe8e2d2, 0.2, 0.72, 1.15)); g.add(cone(0.07, 0.34, 0xe8e2d2, -0.2, 0.72, 1.15));
    const legs = [];
    for (const [x, z] of [[-0.5, 0.3], [0.5, 0.3], [-0.5, -0.55], [0.5, -0.55]]) { const l = box(0.2, 0.55, 0.2, 0x46351f, x, 0.28, z); legs.push(l); g.add(l); }
    g.userData.legs = legs;
  } else if (kind === 'gull') {
    g.add(ball(0.42, 0xf0f0e8, 0, 0.55, 0, 0.75));
    g.add(ball(0.2, 0xf0f0e8, 0, 0.78, 0.42));
    g.add(cone(0.07, 0.3, 0xe2a63d, 0, 0.74, 0.62)); g.children[g.children.length - 1].rotation.x = Math.PI / 2;
    const w1 = box(0.95, 0.05, 0.4, 0xdcdcd2, -0.55, 0.72, 0), w2 = box(0.95, 0.05, 0.4, 0xdcdcd2, 0.55, 0.72, 0);
    g.add(w1, w2);
    g.userData.wings = [w1, w2];
  } else {
    // the Hollow: long-limbed shadow figures with ember eyes
    const dark = kind === 'wraith' ? 0x9aa0a8 : 0x14161c;
    const bodyM = mat(dark, kind === 'wraith' ? { transparent: true, opacity: 0.88 } : {});
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.34 * s, 0.55 * s, 2.2 * s, 7), bodyM);
    body.position.y = 1.45 * s; body.castShadow = true; g.add(body);
    if (kind === 'wraith') { const skirt = cone(0.85, 1.3, dark, 0, 0.65, 0, 8); skirt.material = bodyM; g.add(skirt); }
    if (kind === 'brute') g.add(box(1.5, 0.5, 0.6, dark, 0, 2.2 * s, 0));
    const head = ball(0.3 * s, dark, 0, 2.85 * s, 0); if (kind === 'wraith') head.material = bodyM; g.add(head);
    const eyeM = new THREE.MeshBasicMaterial({ color: kind === 'wraith' ? 0xff5f3a : 0xffa03a });
    const e1 = new THREE.Mesh(new THREE.SphereGeometry(0.055 * s, 6, 6), eyeM); e1.position.set(0.11 * s, 2.9 * s, 0.24 * s);
    const e2 = e1.clone(); e2.position.x = -0.11 * s;
    g.add(e1, e2);
    const legs = [];
    for (const sx of [-1, 1]) {
      const arm = box(0.13 * s, 1.7 * s, 0.13 * s, dark, sx * 0.52 * s, 1.5 * s, 0); if (kind === 'wraith') arm.material = bodyM;
      const leg = box(0.16 * s, 1.1 * s, 0.16 * s, dark, sx * 0.24 * s, 0.55 * s, 0); if (kind === 'wraith') leg.material = bodyM;
      legs.push(leg); g.add(arm, leg);
    }
    g.userData.legs = legs;
  }
  g.traverse((o) => { if (o.material && o.material.emissive) o.userData.baseEmissive = 0; });
  return g;
}
