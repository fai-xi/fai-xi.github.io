import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js";

const RAD = Math.PI / 180;
const mix = (a, b, t) => a + (b - a) * t;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

const exprCache = new Map();
function evalMolang(expr, tSec) {
  if (typeof expr === "number") return Number.isFinite(expr) ? expr : 0;
  const s = String(expr).trim();
  const n = Number(s);
  if (Number.isFinite(n)) return n;
  let fn = exprCache.get(s);
  if (!fn) {
    const code = s
      .replace(/\b(?:query|q)\.anim_time\b/g, "tSec")
      .replace(/\b(?:query|q)\.camera_rotation\([^)]*\)/g, "0")
      .replace(/\bMath\.sin\b|\bmath\.sin\b/gi, "DSIN")
      .replace(/\bMath\.cos\b|\bmath\.cos\b/gi, "DCOS")
      .replace(/\bMath\.abs\b|\bmath\.abs\b/gi, "Math.abs");
    try {
      fn = new Function("tSec", "DSIN", "DCOS", `"use strict"; return (${code});`);
    } catch {
      fn = () => 0;
    }
    exprCache.set(s, fn);
  }
  try {
    const val = fn(tSec, (d) => Math.sin(d * RAD), (d) => Math.cos(d * RAD));
    return Number.isFinite(val) ? val : 0;
  } catch {
    return 0;
  }
}

function evalVec3(v, tSec, def) {
  if (v === undefined || v === null) return def;
  if (typeof v === "number") return [v, v, v];
  if (Array.isArray(v)) return [evalMolang(v[0], tSec), evalMolang(v[1], tSec), evalMolang(v[2], tSec)];
  if (typeof v === "object") {
    if (Array.isArray(v.vector)) return evalVec3(v.vector, tSec, def);
    if (Array.isArray(v.post)) return evalVec3(v.post, tSec, def);
    if (Array.isArray(v.pre)) return evalVec3(v.pre, tSec, def);
  }
  return def;
}

function parseEntry(entry, tSec, def) {
  if (Array.isArray(entry) || typeof entry === "number") {
    return { vec: evalVec3(entry, tSec, def), mode: "linear", pre: null, isStep: false };
  }
  if (entry && typeof entry === "object") {
    return {
      vec: evalVec3(entry.vector ?? entry.post ?? entry.pre, tSec, def),
      mode: entry.lerp_mode || "linear",
      pre: entry.pre ? evalVec3(entry.pre, tSec, def) : null,
      isStep: entry.post !== undefined && entry.pre === undefined && entry.vector === undefined && !entry.lerp_mode
    };
  }
  return { vec: def, mode: "linear", pre: null, isStep: false };
}

function evalChannel(track, tSec, channel) {
  const def = channel === "scale" ? [1, 1, 1] : [0, 0, 0];
  if (track === undefined || track === null) return def;
  if (Array.isArray(track) || typeof track === "number") return evalVec3(track, tSec, def);

  if (!track._sortedKeys) {
    track._sortedKeys = Object.keys(track)
      .filter((k) => k !== "_sortedKeys")
      .map((k) => ({ t: Number(k), k }))
      .filter((x) => Number.isFinite(x.t))
      .sort((a, b) => a.t - b.t);
  }
  const items = track._sortedKeys;
  if (!items.length) return def;
  if (tSec <= items[0].t) return parseEntry(track[items[0].k], tSec, def).vec;
  if (tSec >= items[items.length - 1].t) return parseEntry(track[items[items.length - 1].k], tSec, def).vec;

  const j = items.findIndex((x) => x.t >= tSec - 1e-7);
  if (j <= 0) return parseEntry(track[items[0].k], tSec, def).vec;
  const t1 = items[j - 1].t, t2 = items[j].t;
  const k1 = track[items[j - 1].k], k2 = track[items[j].k];
  if (Math.abs(t2 - tSec) < 1e-6) return parseEntry(k2, tSec, def).vec;
  if (Math.abs(t1 - tSec) < 1e-6) return parseEntry(k1, tSec, def).vec;

  const p1 = parseEntry(k1, tSec, def);
  const p2 = parseEntry(k2, tSec, def);
  if (p2.isStep) return p1.vec;
  const u = (tSec - t1) / (t2 - t1);

  if (p1.mode === "catmullrom" || p2.mode === "catmullrom") {
    const p0 = parseEntry(track[items[j >= 2 ? j - 2 : j - 1].k], tSec, def).vec;
    const p3 = parseEntry(track[items[j + 1 < items.length ? j + 1 : j].k], tSec, def).vec;
    return [0, 1, 2].map((i) => catmull(p0[i], p1.vec[i], p2.vec[i], p3[i], u));
  }
  const endVec = p2.pre ?? p2.vec;
  return [0, 1, 2].map((i) => mix(p1.vec[i], endVec[i], u));
}

function buildCubeGeometry(cube, boneMirror, pivot, texW, texH) {
  const [ox, oy, oz] = cube.origin;
  const [sx, sy, sz] = cube.size;
  const inf = cube.inflate || 0;
  const x0 = Math.min(ox, ox + sx) - inf - pivot[0];
  const x1 = Math.max(ox, ox + sx) + inf - pivot[0];
  const y0 = Math.min(oy, oy + sy) - inf - pivot[1];
  const y1 = Math.max(oy, oy + sy) + inf - pivot[1];
  const z0 = Math.min(oz, oz + sz) - inf - pivot[2];
  const z1 = Math.max(oz, oz + sz) + inf - pivot[2];

  const mirror = Boolean(cube.mirror ?? boneMirror);
  const flatX = sx === 0, flatY = sy === 0, flatZ = sz === 0;
  const inverted = ((sx < 0 ? 1 : 0) + (sy < 0 ? 1 : 0) + (sz < 0 ? 1 : 0)) % 2 === 1;
  const faces = [];

  if (Array.isArray(cube.uv)) {
    const [u, v] = cube.uv;
    const w = Math.floor(Math.abs(sx)), h = Math.floor(Math.abs(sy)), d = Math.floor(Math.abs(sz));
    const flipU = (r) => (mirror ? [r[2], r[1], r[0], r[3]] : r);
    const uvWest = flipU([u, v + d, u + d, v + d + h]);
    const uvNorth = flipU([u + d, v + d, u + d + w, v + d + h]);
    const uvEast = flipU([u + d + w, v + d, u + 2 * d + w, v + d + h]);
    const uvSouth = flipU([u + 2 * d + w, v + d, u + 2 * d + 2 * w, v + d + h]);
    const uvUp = flipU([u + d, v, u + d + w, v + d]);
    const uvDown = flipU([u + d + w, v + d, u + d + 2 * w, v]);

    if (!flatX && !flatY) {
      faces.push({ verts: [[x0, y1, z0], [x1, y1, z0], [x1, y0, z0], [x0, y0, z0]], uv: uvNorth, n: [0, 0, -1] });
      if (!flatZ) faces.push({ verts: [[x1, y1, z1], [x0, y1, z1], [x0, y0, z1], [x1, y0, z1]], uv: uvSouth, n: [0, 0, 1] });
    }
    if (!flatZ && !flatY) {
      faces.push({ verts: [[x0, y1, z1], [x0, y1, z0], [x0, y0, z0], [x0, y0, z1]], uv: mirror ? uvEast : uvWest, n: [-1, 0, 0] });
      if (!flatX) faces.push({ verts: [[x1, y1, z0], [x1, y1, z1], [x1, y0, z1], [x1, y0, z0]], uv: mirror ? uvWest : uvEast, n: [1, 0, 0] });
    }
    if (!flatX && !flatZ) {
      faces.push({ verts: [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], uv: uvUp, n: [0, 1, 0] });
      if (!flatY) faces.push({ verts: [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], uv: uvDown, n: [0, -1, 0] });
    }
  } else if (cube.uv && typeof cube.uv === "object") {
    const faceMap = {
      north: { ok: !flatX && !flatY, verts: [[x0, y1, z0], [x1, y1, z0], [x1, y0, z0], [x0, y0, z0]], n: [0, 0, -1] },
      south: { ok: !flatX && !flatY, verts: [[x1, y1, z1], [x0, y1, z1], [x0, y0, z1], [x1, y0, z1]], n: [0, 0, 1] },
      west: { ok: !flatZ && !flatY, verts: [[x0, y1, z1], [x0, y1, z0], [x0, y0, z0], [x0, y0, z1]], n: [-1, 0, 0] },
      east: { ok: !flatZ && !flatY, verts: [[x1, y1, z0], [x1, y1, z1], [x1, y0, z1], [x1, y0, z0]], n: [1, 0, 0] },
      up: { ok: !flatX && !flatZ, verts: [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], n: [0, 1, 0] },
      down: { ok: !flatX && !flatZ, verts: [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], n: [0, -1, 0] }
    };
    for (const [dir, def] of Object.entries(faceMap)) {
      const f = cube.uv[dir];
      if (!def.ok || !f?.uv || !f?.uv_size) continue;
      faces.push({
        verts: def.verts,
        uv: [f.uv[0], f.uv[1], f.uv[0] + f.uv_size[0], f.uv[1] + f.uv_size[1]],
        n: def.n
      });
    }
  }

  const posArr = [];
  const normArr = [];
  const uvArr = [];
  const idxArr = [];
  let vertCursor = 0;

  for (const f of faces) {
    const [u0p, v0p, u1p, v1p] = f.uv;
    const u0 = u0p / texW, u1 = u1p / texW;
    const v0 = 1 - v0p / texH, v1 = 1 - v1p / texH;
    const verts = inverted ? [f.verts[0], f.verts[3], f.verts[2], f.verts[1]] : f.verts;
    const uvs = inverted ? [[u0, v0], [u0, v1], [u1, v1], [u1, v0]] : [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
    for (let i = 0; i < 4; i++) {
      posArr.push(verts[i][0], verts[i][1], verts[i][2]);
      normArr.push(f.n[0], f.n[1], f.n[2]);
      uvArr.push(uvs[i][0], uvs[i][1]);
    }
    idxArr.push(vertCursor, vertCursor + 1, vertCursor + 2, vertCursor, vertCursor + 2, vertCursor + 3);
    vertCursor += 4;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(posArr, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normArr, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvArr, 2));
  geo.setIndex(idxArr);
  geo.userData.inverted = inverted;
  return geo;
}

function buildStripPlaneGeometry(cube, pivot) {
  const [ox, oy, oz] = cube.origin;
  const [sx, sy, sz] = cube.size;
  const x0 = Math.min(ox, ox + sx) - pivot[0];
  const x1 = Math.max(ox, ox + sx) - pivot[0];
  const y0 = Math.min(oy, oy + sy) - pivot[1];
  const y1 = Math.max(oy, oy + sy) - pivot[1];
  const z0 = (oz + sz * 0.5) - pivot[2];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute([x0, y1, z0, x1, y1, z0, x1, y0, z0, x0, y0, z0], 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute([0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1], 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute([0, 1, 1, 1, 1, 0, 0, 0], 2));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  return geo;
}

function loadPixelTexture(url, asEmissive = false) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      let source = img;
      if (asEmissive) {
        const cv = document.createElement("canvas");
        cv.width = img.width;
        cv.height = img.height;
        const ctx = cv.getContext("2d");
        ctx.fillStyle = "#000000";
        ctx.fillRect(0, 0, cv.width, cv.height);
        ctx.drawImage(img, 0, 0);
        source = cv;
      }
      const tex = new THREE.Texture(source);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.magFilter = THREE.NearestFilter;
      tex.minFilter = THREE.NearestFilter;
      tex.generateMipmaps = false;
      tex.needsUpdate = true;
      resolve(tex);
    };
    img.onerror = reject;
    img.src = url;
  });
}

export async function mountBedrockViewer(container, modelInfo) {
  const [geoJson, animJson, baseTex] = await Promise.all([
    fetch(modelInfo.geo).then((r) => r.json()),
    fetch(modelInfo.anim).then((r) => r.json()),
    loadPixelTexture(modelInfo.texture, false)
  ]);

  let shinyTex = null, emTex = null, emShinyTex = null;
  if (modelInfo.emissive) emTex = await loadPixelTexture(modelInfo.emissive, true).catch(() => null);
  const animLayer = modelInfo.animatedLayer || null;
  let animLayerTex = null, animLayerMat = null;
  if (animLayer?.strip) {
    animLayerTex = await loadPixelTexture(animLayer.strip, false).catch(() => null);
    if (animLayerTex) {
      const f = animLayer.frames || 1;
      animLayerTex.repeat.set(1, 1 / f);
      animLayerTex.offset.set(0, 1 - 1 / f);
      animLayerMat = new THREE.MeshBasicMaterial({
        map: animLayerTex,
        transparent: true,
        alphaTest: 0.02,
        depthWrite: false,
        side: THREE.DoubleSide
      });
    }
  }

  const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.innerHTML = "";
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.5, 5000);

  scene.add(new THREE.HemisphereLight(0xf6f0ff, 0x3b314b, 1.55));
  const key = new THREE.DirectionalLight(0xfff5e4, 1.35);
  key.position.set(-140, 220, -180);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x9fb8ff, 0.55);
  rim.position.set(160, 80, 140);
  scene.add(rim);

  const material = new THREE.MeshLambertMaterial({
    map: baseTex,
    emissiveMap: emTex || null,
    emissive: new THREE.Color(emTex ? 0xffffff : 0x000000),
    transparent: true,
    alphaTest: 0.1,
    side: THREE.DoubleSide
  });
  const outlineMaterial = new THREE.MeshLambertMaterial({
    map: baseTex,
    emissiveMap: emTex || null,
    emissive: new THREE.Color(emTex ? 0xffffff : 0x000000),
    transparent: true,
    alphaTest: 0.1,
    side: THREE.FrontSide
  });

  const geo = geoJson["minecraft:geometry"][0];
  const texW = geo.description?.texture_width || baseTex.image.width || 64;
  const texH = geo.description?.texture_height || baseTex.image.height || 64;

  const rootGroup = new THREE.Group();
  scene.add(rootGroup);

  const boneMap = new Map(geo.bones.map((b) => [b.name, b]));
  const nodeMap = new Map();

  for (const b of geo.bones) {
    const grp = new THREE.Group();
    grp.name = b.name;
    nodeMap.set(b.name, { bone: b, group: grp });
  }

  for (const b of geo.bones) {
    const { group } = nodeMap.get(b.name);
    const pv = b.pivot || [0, 0, 0];
    const parentInfo = b.parent && nodeMap.has(b.parent) ? nodeMap.get(b.parent) : null;
    const ppv = parentInfo ? (parentInfo.bone.pivot || [0, 0, 0]) : [0, 0, 0];
    group.position.set(pv[0] - ppv[0], pv[1] - ppv[1], pv[2] - ppv[2]);
    if (parentInfo) parentInfo.group.add(group);
    else rootGroup.add(group);

    for (const c of (b.cubes || [])) {
      if (Math.abs(c.origin?.[1] ?? 0) > 500) continue;
      const isAnimBone = Boolean(animLayer && b.name === animLayer.bone && animLayerMat);
      const [sx = 0, sy = 0, sz = 0] = c.size || [];
      if (!isAnimBone) {
        if ((Math.abs(sx) >= 64 || Math.abs(sy) >= 64) && (sx === 0 || sy === 0 || sz === 0)) continue;
        if (b.name === "scryu_galaxy_swirl") continue;
      }
      const cpv = c.rotation ? (c.pivot || pv) : pv;
      const bufGeo = isAnimBone ? buildStripPlaneGeometry(c, cpv) : buildCubeGeometry(c, b.mirror, cpv, texW, texH);
      const meshMat = isAnimBone ? animLayerMat : (bufGeo.userData.inverted ? outlineMaterial : material);
      const mesh = new THREE.Mesh(bufGeo, meshMat);
      if (c.rotation) {
        const cGrp = new THREE.Group();
        cGrp.position.set(cpv[0] - pv[0], cpv[1] - pv[1], cpv[2] - pv[2]);
        cGrp.rotation.set(-c.rotation[0] * RAD, c.rotation[1] * RAD, -c.rotation[2] * RAD, "ZYX");
        cGrp.add(mesh);
        group.add(cGrp);
      } else {
        group.add(mesh);
      }
    }
  }

  let currentClipKey = modelInfo.defaultClip || Object.keys(animJson.animations)[0];
  let clipStart = performance.now();

  function applyPose(tSec) {
    const clip = animJson.animations?.[currentClipKey];
    for (const { bone, group } of nodeMap.values()) {
      const ch = clip?.bones?.[bone.name];
      const pos = ch?.position !== undefined ? evalChannel(ch.position, tSec, "position") : [0, 0, 0];
      const rot = ch?.rotation !== undefined ? evalChannel(ch.rotation, tSec, "rotation") : [0, 0, 0];
      const scl = ch?.scale !== undefined ? evalChannel(ch.scale, tSec, "scale") : [1, 1, 1];
      if (animLayer && bone.name === animLayer.bone && Array.isArray(animLayer.scale)) {
        scl[0] *= animLayer.scale[0];
        scl[1] *= animLayer.scale[1];
        scl[2] *= animLayer.scale[2];
      }
      const pv = bone.pivot || [0, 0, 0];
      const pBone = bone.parent && boneMap.has(bone.parent) ? boneMap.get(bone.parent) : null;
      const ppv = pBone ? (pBone.pivot || [0, 0, 0]) : [0, 0, 0];
      const bindRot = bone.rotation || [0, 0, 0];

      group.position.set(pv[0] - ppv[0] + pos[0], pv[1] - ppv[1] + pos[1], pv[2] - ppv[2] + pos[2]);
      group.rotation.set(-(bindRot[0] + rot[0]) * RAD, (bindRot[1] + rot[1]) * RAD, -(bindRot[2] + rot[2]) * RAD, "ZYX");
      group.visible = scl[0] > 0.001 && scl[1] > 0.001 && scl[2] > 0.001;
      if (group.visible) group.scale.set(scl[0], scl[1], scl[2]);
    }
  }

  // Fit initial camera strictly around visible meshes in the default pose
  applyPose(0);
  rootGroup.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const meshBox = new THREE.Box3();
  const isVisibleChain = (obj) => {
    let cur = obj;
    while (cur) {
      if (!cur.visible) return false;
      cur = cur.parent;
    }
    return true;
  };
  rootGroup.traverse((obj) => {
    if (obj.isMesh && isVisibleChain(obj)) {
      obj.geometry.computeBoundingBox();
      if (obj.geometry.boundingBox && !obj.geometry.boundingBox.isEmpty()) {
        meshBox.copy(obj.geometry.boundingBox).applyMatrix4(obj.matrixWorld);
        box.union(meshBox);
      }
    }
  });
  if (box.isEmpty()) box.setFromObject(rootGroup);
  const center = new THREE.Vector3();
  const size = new THREE.Vector3();
  box.getCenter(center);
  box.getSize(size);
  const radius = Math.max(size.length() * 0.5, 16);
  const baseDist = (radius / Math.sin(16 * RAD)) * 0.88;

  // Cobblemon models face -Z, so yaw = 205 deg places the camera on the front-right 3/4 side
  const DEFAULT_YAW = 208 * RAD;
  const DEFAULT_PITCH = 14 * RAD;
  let yaw = DEFAULT_YAW, pitch = DEFAULT_PITCH, zoom = 1;

  function updateCamera() {
    const dist = baseDist / zoom;
    const x = center.x + dist * Math.sin(yaw) * Math.cos(pitch);
    const y = center.y + dist * Math.sin(pitch);
    const z = center.z + dist * Math.cos(yaw) * Math.cos(pitch);
    camera.position.set(x, y, z);
    camera.lookAt(center);
  }

  function resize() {
    const w = Math.max(container.clientWidth, 100);
    const h = Math.max(container.clientHeight, 100);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }
  resize();
  window.addEventListener("resize", resize);

  let dragging = false, lastX = 0, lastY = 0;
  const el = renderer.domElement;
  const onDown = (e) => { dragging = true; lastX = e.clientX; lastY = e.clientY; el.setPointerCapture(e.pointerId); };
  const onMove = (e) => {
    if (!dragging) return;
    yaw -= (e.clientX - lastX) * 0.01;
    pitch = clamp(pitch + (e.clientY - lastY) * 0.008, -1.25, 1.25);
    lastX = e.clientX;
    lastY = e.clientY;
    updateCamera();
  };
  const onUp = () => { dragging = false; };
  const onWheel = (e) => {
    e.preventDefault();
    zoom = clamp(zoom + (e.deltaY < 0 ? 0.12 : -0.12), 0.45, 2.8);
    updateCamera();
  };
  el.addEventListener("pointerdown", onDown);
  el.addEventListener("pointermove", onMove);
  el.addEventListener("pointerup", onUp);
  el.addEventListener("wheel", onWheel, { passive: false });

  let rafId = 0;
  let disposed = false;
  function tick(now) {
    if (disposed) return;
    const clip = animJson.animations?.[currentClipKey];
    const dur = clip?.animation_length || 4.0;
    const elapsed = (now - clipStart) / 1000;
    const tSec = clip?.loop ? (elapsed % dur) : Math.min(elapsed, dur);
    if (animLayerTex && animLayer) {
      const fCount = animLayer.frames || 1;
      const frameIdx = Math.floor(elapsed * (animLayer.fps || 10)) % fCount;
      animLayerTex.offset.y = 1 - (frameIdx + 1) / fCount;
    }
    applyPose(tSec);
    updateCamera();
    renderer.render(scene, camera);
    rafId = requestAnimationFrame(tick);
  }
  rafId = requestAnimationFrame(tick);

  return {
    setClip(keyId) {
      if (!animJson.animations?.[keyId]) return;
      currentClipKey = keyId;
      clipStart = performance.now();
    },
    async setShiny(flag) {
      if (flag && modelInfo.shiny && !shinyTex) {
        shinyTex = await loadPixelTexture(modelInfo.shiny, false).catch(() => null);
        if (modelInfo.shinyEmissive) emShinyTex = await loadPixelTexture(modelInfo.shinyEmissive, true).catch(() => null);
      }
      const nextMap = flag && shinyTex ? shinyTex : baseTex;
      const nextEm = flag && emShinyTex ? emShinyTex : emTex;
      for (const mat of [material, outlineMaterial]) {
        mat.map = nextMap;
        mat.emissiveMap = nextEm || null;
        mat.emissive.setHex(nextEm ? 0xffffff : 0x000000);
        mat.needsUpdate = true;
      }
    },
    zoomBy(delta) {
      zoom = clamp(zoom + delta, 0.45, 2.8);
      updateCamera();
    },
    resetCamera() {
      yaw = DEFAULT_YAW;
      pitch = DEFAULT_PITCH;
      zoom = 1;
      updateCamera();
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("wheel", onWheel);
      rootGroup.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
      });
      material.dispose();
      outlineMaterial.dispose();
      animLayerMat?.dispose();
      animLayerTex?.dispose();
      baseTex.dispose();
      shinyTex?.dispose();
      emTex?.dispose();
      emShinyTex?.dispose();
      renderer.dispose();
    }
  };
}
