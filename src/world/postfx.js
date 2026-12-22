// Scene pass for the EffectComposer. Renders the world once (anti-aliased, with depth) and then adds,
// from that depth buffer: contact shading (ambient occlusion), reflections on the polished floors,
// depth of field for conversations and cutscenes, and a light colour grade.
// Lookups use textureLod on purpose: plain texture2D needs derivatives, which made the Windows driver
// run every loop and branch for every pixel (about 30 ms a frame on integrated graphics).
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const COMMON = `
  varying vec2 vUv; uniform sampler2D tDepth; uniform mat4 uProjInv; uniform vec2 uNF;
  vec3 viewPos(vec2 uv){ float d = textureLod(tDepth, uv, 0.0).x; vec4 p = uProjInv * vec4(vec3(uv, d) * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
  float linZ(float d){ return uNF.x * uNF.y / (uNF.y - d * (uNF.y - uNF.x)); }
  float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }`;

const AO_FS = `${COMMON} uniform vec2 uTexel; uniform float uProjY;
  void main(){
    float raw = textureLod(tDepth, vUv, 0.0).x; vec3 p = viewPos(vUv); float z = -p.z;
    if (raw > 0.9999 || z > 40.0) { gl_FragColor = vec4(1.0, z, 0.0, 1.0); return; }
    vec3 r = viewPos(vUv + vec2(uTexel.x, 0.0)) - p, l = p - viewPos(vUv - vec2(uTexel.x, 0.0));
    vec3 u = viewPos(vUv + vec2(0.0, uTexel.y)) - p, d = p - viewPos(vUv - vec2(0.0, uTexel.y));
    vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(d.z) ? u : d));
    float rad = min(0.55 * uProjY / z * 0.5, 0.16), a0 = ign(gl_FragCoord.xy) * 6.2831, occ = 0.0;
    float asp = uTexel.x / uTexel.y;
    for (int i = 0; i < 8; i++) {
      float f = (float(i) + 0.5) / 8.0, a = a0 + float(i) * 2.39996;
      vec3 v = viewPos(vUv + vec2(cos(a) * asp, sin(a)) * rad * f) - p; float vv = dot(v, v);
      occ += max(0.0, dot(v, n) / sqrt(vv + 1e-4) - 0.08) * (1.0 - smoothstep(0.12, 0.5, vv));
    }
    gl_FragColor = vec4(clamp(1.0 - occ / 8.0 * 2.3, 0.0, 1.0), z, 0.0, 1.0);
  }`;
const BLUR_FS = `varying vec2 vUv; uniform sampler2D tAO; uniform vec2 uDir;
  void main(){ vec2 c = textureLod(tAO, vUv, 0.0).xy; float s = c.x, w = 1.0;
    for (int i = -3; i <= 3; i++) { if (i == 0) continue; vec2 t = textureLod(tAO, vUv + uDir * float(i), 0.0).xy; float k = exp(-abs(t.y - c.y) * 9.0 / (0.4 + c.y * 0.12)); s += t.x * k; w += k; }
    gl_FragColor = vec4(s / w, c.y, 0.0, 1.0); }`;
const FINAL_FS = `${COMMON} uniform sampler2D tColor, tAO; uniform mat4 uView, uViewInv, uProj; uniform vec4 uFloors[3]; uniform float uReflect, uAO, uDof, uFocus, uTime; uniform vec2 uTexel;
  vec3 reflection(vec3 wp, vec3 dir){
    vec3 rd = vec3(dir.x, -dir.y, dir.z); float t = 0.05 + 0.03 * ign(gl_FragCoord.xy), dt = 0.11, prev = 0.0;
    for (int i = 0; i < 26; i++) {
      vec4 vp = uView * vec4(wp + rd * t, 1.0); vec4 cp = uProj * vp; vec2 uv = cp.xy / cp.w * 0.5 + 0.5;
      if (uv.x < 0.0 || uv.x > 1.0 || uv.y > 1.0 || cp.w < 0.0) break;
      float sd = linZ(textureLod(tDepth, uv, 0.0).x), pz = -vp.z;
      if (pz > sd && pz - sd < 0.03 + dt * 1.15) {
        float lo = prev, hi = t;
        for (int j = 0; j < 4; j++) { float m = (lo + hi) * 0.5; vec4 q = uView * vec4(wp + rd * m, 1.0); vec4 c = uProj * q; uv = c.xy / c.w * 0.5 + 0.5; if (-q.z > linZ(textureLod(tDepth, uv, 0.0).x)) hi = m; else lo = m; }
        if ((uViewInv * vec4(viewPos(uv), 1.0)).y < 0.03) { prev = t; t += dt; dt *= 1.13; continue; } // the floor itself
        vec2 b = uTexel * (1.0 + 7.0 * min(1.0, hi * 0.35)); vec3 c = textureLod(tColor, uv, 0.0).rgb * 0.36;
        c += (textureLod(tColor, uv + b, 0.0).rgb + textureLod(tColor, uv - b, 0.0).rgb + textureLod(tColor, uv + vec2(b.x, -b.y), 0.0).rgb + textureLod(tColor, uv + vec2(-b.x, b.y), 0.0).rgb) * 0.16;
        vec2 e = smoothstep(vec2(0.0), vec2(0.08), uv) * (1.0 - smoothstep(vec2(0.92), vec2(1.0), uv));
        gFade = e.x * e.y * exp(-hi * 0.22); return min(c, vec3(3.0));
      }
      prev = t; t += dt; dt *= 1.13;
    }
    gFade = 0.0; return vec3(0.0);
  }
  void main(){
    vec3 c = textureLod(tColor, vUv, 0.0).rgb; float raw = textureLod(tDepth, vUv, 0.0).x, z = linZ(raw);
    if (uAO > 0.0) { float ao = textureLod(tAO, vUv, 0.0).x; float lum = dot(c, vec3(0.3, 0.59, 0.11)); c *= mix(vec3(1.0), mix(vec3(0.10, 0.09, 0.14), vec3(1.0), ao), uAO * (1.0 - smoothstep(0.9, 1.6, lum))); }
    if (uReflect > 0.0 && raw < 0.9999) {
      vec3 wp = (uViewInv * vec4(viewPos(vUv), 1.0)).xyz;
      if (abs(wp.y) < 0.006 + z * 0.0012) {
        float on = 0.0; for (int i = 0; i < 3; i++) on = max(on, step(uFloors[i].x, wp.x) * step(wp.x, uFloors[i].y) * step(uFloors[i].z, wp.z) * step(wp.z, uFloors[i].w));
        if (on > 0.0) { vec3 dir = normalize(wp - uViewInv[3].xyz); float fr = 0.10 + 0.75 * pow(1.0 - abs(dir.y), 4.0); vec3 rc = reflection(vec3(wp.x, 0.0, wp.z), dir); c = mix(c, rc, fr * gFade * uReflect); }
      }
    }
    if (uDof > 0.01) {
      float coc = clamp((abs(z - uFocus) - 0.5) / (z + 0.6) * 1.5, 0.0, 1.0) * uDof;
      vec3 s = c; float w = 1.0, a0 = ign(gl_FragCoord.xy) * 6.2831;
      for (int i = 0; i < 14; i++) { float f = sqrt((float(i) + 0.5) / 14.0), a = a0 + float(i) * 2.39996; vec2 o = vec2(cos(a), sin(a)) * f;
        vec2 uv = vUv + o * uTexel * 11.0 * max(coc, 0.02); float tz = linZ(textureLod(tDepth, uv, 0.0).x); float k = tz < z - 0.3 ? clamp((abs(tz - uFocus) - 0.5) / (tz + 0.6) * 1.5, 0.0, 1.0) : 1.0; s += min(textureLod(tColor, uv, 0.0).rgb, vec3(4.0)) * k; w += k; }
      c = mix(c, s / w, smoothstep(0.02, 0.18, coc));
    }
    // grade: a little contrast and saturation, cool shadows, warm highlights, vignette, fine grain
    float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(vec3(l), c, 1.12);
    c *= mix(vec3(0.95, 0.985, 1.07), vec3(1.035, 1.0, 0.955), smoothstep(0.04, 0.75, l));
    vec2 q = vUv - 0.5; c *= 1.0 - dot(q, q) * 0.62;
    c *= 1.0 + (fract(sin(dot(gl_FragCoord.xy + fract(uTime) * 61.0, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.03;
    gl_FragColor = vec4(max(c, 0.0), 1.0);
  }`;

const quad = (fs, uniforms) => new FullScreenQuad(new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false, toneMapped: false }));

export class ScenePass extends Pass {
  constructor(scene, camera) {
    super(); this.scene = scene; this.camera = camera; this.needsSwap = true;
    this.ao = true; this.reflect = true; this.time = 0;
    const H = { type: THREE.HalfFloatType, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter };
    this.rt = new THREE.WebGLRenderTarget(4, 4, { ...H, samples: 4 }); this.rt.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.a = new THREE.WebGLRenderTarget(4, 4, { ...H, depthBuffer: false }); this.b = new THREE.WebGLRenderTarget(4, 4, { ...H, depthBuffer: false });
    const shared = { tDepth: { value: this.rt.depthTexture }, uProjInv: { value: camera.projectionMatrixInverse }, uNF: { value: new THREE.Vector2() } };
    this.qAO = quad(AO_FS, { ...shared, uTexel: { value: new THREE.Vector2() }, uProjY: { value: 1 } });
    this.qBlur = quad(BLUR_FS, { tAO: { value: null }, uDir: { value: new THREE.Vector2() } });
    this.qFinal = quad(FINAL_FS.replace('uniform sampler2D tColor', 'float gFade; uniform sampler2D tColor'), {
      ...shared, tColor: { value: this.rt.texture }, tAO: { value: this.a.texture }, uView: { value: camera.matrixWorldInverse }, uViewInv: { value: camera.matrixWorld }, uProj: { value: camera.projectionMatrix },
      uFloors: { value: [0, 1, 2].map(() => new THREE.Vector4(1, 0, 1, 0)) }, uReflect: { value: 1 }, uAO: { value: 1 }, uDof: { value: 0 }, uFocus: { value: 3 }, uTime: { value: 0 }, uTexel: { value: new THREE.Vector2() },
    });
    this.u = this.qFinal.material.uniforms;
  }
  // polished floor rectangles: [minX, maxX, minZ, maxZ]
  setFloors(list) { this.u.uFloors.value.forEach((v, i) => (list[i] ? v.set(...list[i]) : v.set(1, 0, 1, 0))); }
  setSamples(n) { if (this.rt.samples !== n) { this.rt.samples = n; this.rt.dispose(); } }
  setSize(w, h) {
    this.rt.setSize(w, h); const hw = Math.max(1, w >> 1), hh = Math.max(1, h >> 1); this.a.setSize(hw, hh); this.b.setSize(hw, hh);
    this.u.uTexel.value.set(1 / w, 1 / h); this.qAO.material.uniforms.uTexel.value.set(1 / hw, 1 / hh); this.half = [1 / hw, 1 / hh];
  }
  render(renderer, writeBuffer) {
    const cam = this.camera, auto = renderer.autoClear; renderer.autoClear = true;
    renderer.setRenderTarget(this.rt); renderer.render(this.scene, cam);
    this.u.uNF.value.set(cam.near, cam.far); this.u.uTime.value = this.time;
    this.u.uAO.value = this.ao ? 0.85 : 0; this.u.uReflect.value = this.reflect ? 1 : 0;
    if (this.ao) {
      this.qAO.material.uniforms.uProjY.value = cam.projectionMatrix.elements[5];
      renderer.setRenderTarget(this.a); this.qAO.render(renderer);
      const bu = this.qBlur.material.uniforms;
      bu.tAO.value = this.a.texture; bu.uDir.value.set(this.half[0], 0); renderer.setRenderTarget(this.b); this.qBlur.render(renderer);
      bu.tAO.value = this.b.texture; bu.uDir.value.set(0, this.half[1]); renderer.setRenderTarget(this.a); this.qBlur.render(renderer);
    }
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer); this.qFinal.render(renderer);
    renderer.autoClear = auto;
  }
}
