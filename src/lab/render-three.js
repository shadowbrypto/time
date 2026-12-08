import * as THREE from "three"
import { RADIANS } from "../lib/globe"

/*
  LAB 4: three.js, as a real scene. A sphere and a shell of air are lit and
  drawn small into an off-screen picture of tones; a second pass turns those
  tones into dither. Anything three.js can draw could go through the same
  second pass. Clouds drift over the land here as a taste of that.
*/
const GLOBE_VERTEX = `
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vPlace;
void main() {
  vUv = uv;
  vPlace = position;
  vNormal = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`
const NOISE = `
float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float noise(vec3 p) {
  vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { return 0.55 * noise(p) + 0.3 * noise(p * 2.1) + 0.15 * noise(p * 4.3); }
`
// Red carries how dense the dots should be, green how strong their ink.
const GLOBE_FRAGMENT = `
precision highp float;
uniform sampler2D uLand;
uniform vec3 uLight;
uniform float uReal;
uniform float uHalo;
uniform float uClouds;
uniform float uTime;
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vPlace;
${NOISE}
void main() {
  vec3 n = normalize(vNormal);
  float flat_ = 1.0 - n.z * n.z;
  float cover = texture2D(uLand, vUv).a;
  float facing = dot(uLight, n);
  float light = mix(max(0.0, facing), smoothstep(-0.12, 0.5, facing), uReal);
  float rim = smoothstep(0.8, 1.0, flat_);
  float density = max(
    max(cover * (0.3 + 0.55 * light), (0.16 - 0.11 * uReal) * (1.0 - light) * (1.0 - cover) * smoothstep(0.2, 0.9, flat_)),
    0.4 * rim * rim
  );
  // Clouds: soft noise that drifts east a little faster than the ground.
  float turn = uTime * 0.035;
  vec3 drift = vec3(vPlace.x * cos(turn) - vPlace.z * sin(turn), vPlace.y * 1.6, vPlace.x * sin(turn) + vPlace.z * cos(turn));
  float cloud = smoothstep(0.52, 0.78, fbm(drift * 2.6 + vec3(0.0, uTime * 0.01, 0.0)));
  density = max(density, uClouds * cloud * (0.12 + 0.5 * light));
  float alpha = (0.5 + 0.4 * light) * mix(1.0 - smoothstep(0.965, 1.0, flat_), 1.0, uHalo);
  gl_FragColor = vec4(density, alpha, 0.0, 1.0);
}
`
const AIR_FRAGMENT = `
precision highp float;
uniform vec3 uLight;
uniform float uHalo;
varying vec3 vNormal;
void main() {
  vec3 n = normalize(vNormal);
  float r = 1.12 * sqrt(max(0.0, 1.0 - n.z * n.z));
  vec2 outward = normalize(-n.xy + vec2(1e-5));
  float lit = 0.25 + 0.75 * max(0.0, dot(outward, uLight.xy));
  float density = uHalo * 0.34 * lit * (1.0 - smoothstep(1.0, 1.12, r));
  gl_FragColor = vec4(density, 0.55, 0.0, 1.0);
}
`
const DITHER_FRAGMENT = `
precision highp float;
uniform sampler2D uTones;
uniform sampler2D uBayer;
uniform vec2 uCells;
uniform vec3 uInk;
uniform vec3 uMark;
uniform vec3 uHere;
uniform vec3 uPulse;
void main() {
  vec2 cell = vec2(floor(gl_FragCoord.x), floor(uCells.y - gl_FragCoord.y));
  vec2 away = abs(cell - uHere.xy);
  float ring = max(away.x, away.y);
  if (uHere.z > 0.0 && ring <= 1.0) { gl_FragColor = vec4(uMark * uHere.z, uHere.z); return; }
  float clear = ring <= 2.0 ? 1.0 - uHere.z : 1.0;
  float limit = texture2D(uBayer, (cell + 0.5) / 4.0).r;
  vec2 from = cell - uHere.xy;
  float reach = length(vec2(from.x, from.y / uPulse.z));
  if (uHere.z > 0.0 && abs(reach - uPulse.x) < 0.6 && uPulse.y * uHere.z > limit) { gl_FragColor = vec4(uMark, 1.0); return; }
  vec4 tone = texture2D(uTones, gl_FragCoord.xy / uCells);
  if (tone.r <= limit) { gl_FragColor = vec4(0.0); return; }
  float alpha = min(1.0, tone.g) * clear;
  gl_FragColor = vec4(uInk * alpha, alpha);
}
`

export function create({ canvas, cells, radius, land, bayer }) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, premultipliedAlpha: true })
  renderer.setPixelRatio(1)
  renderer.setSize(cells, cells, false)
  renderer.setClearColor(0x000000, 0)

  const tones = new THREE.WebGLRenderTarget(cells, cells, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })
  const half = cells / 2 / radius
  const camera = new THREE.OrthographicCamera(-half, half, half, -half, 0.1, 10)
  camera.position.z = 5

  const landTexture = new THREE.CanvasTexture(land)
  landTexture.wrapS = THREE.RepeatWrapping
  landTexture.generateMipmaps = false
  landTexture.minFilter = landTexture.magFilter = THREE.LinearFilter
  const bayerTexture = new THREE.CanvasTexture(bayer)
  bayerTexture.flipY = false
  bayerTexture.wrapS = bayerTexture.wrapT = THREE.RepeatWrapping
  bayerTexture.generateMipmaps = false
  bayerTexture.minFilter = bayerTexture.magFilter = THREE.NearestFilter

  const shared = { uLight: { value: new THREE.Vector3() }, uReal: { value: 0 }, uHalo: { value: 0 } }
  const globeMaterial = new THREE.ShaderMaterial({
    vertexShader: GLOBE_VERTEX,
    fragmentShader: GLOBE_FRAGMENT,
    uniforms: { ...shared, uLand: { value: landTexture }, uClouds: { value: 0 }, uTime: { value: 0 } },
  })
  const airMaterial = new THREE.ShaderMaterial({
    vertexShader: GLOBE_VERTEX,
    fragmentShader: AIR_FRAGMENT,
    uniforms: shared,
    // Its far side only: the globe hides all of it but the ring beyond the rim.
    side: THREE.BackSide,
  })
  const globe = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), globeMaterial)
  const air = new THREE.Mesh(new THREE.SphereGeometry(1.12, 64, 32), airMaterial)
  // The outer group tips the globe toward the viewer; the globe turns inside it.
  const tipped = new THREE.Group()
  tipped.add(globe)
  const scene = new THREE.Scene()
  scene.add(tipped, air)

  const ditherMaterial = new THREE.ShaderMaterial({
    vertexShader: "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: DITHER_FRAGMENT,
    uniforms: {
      uTones: { value: tones.texture },
      uBayer: { value: bayerTexture },
      uCells: { value: new THREE.Vector2(cells, cells) },
      uInk: { value: new THREE.Vector3() },
      uMark: { value: new THREE.Vector3() },
      uHere: { value: new THREE.Vector3() },
      uPulse: { value: new THREE.Vector3(0, 0, 1) },
    },
    depthTest: false,
    blending: THREE.NoBlending,
  })
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), ditherMaterial)
  screen.frustumCulled = false
  const screenScene = new THREE.Scene()
  screenScene.add(screen)

  return {
    draw(frame) {
      // A three.js sphere has 0° of longitude on +x and east toward -z.
      globe.rotation.y = -frame.facing * RADIANS - Math.PI / 2
      tipped.rotation.x = frame.tilt
      shared.uLight.value.fromArray(frame.light)
      shared.uReal.value = frame.real ? 1 : 0
      shared.uHalo.value = frame.halo ? 1 : 0
      globeMaterial.uniforms.uClouds.value = frame.clouds ? 1 : 0
      globeMaterial.uniforms.uTime.value = frame.seconds
      const u = ditherMaterial.uniforms
      u.uInk.value.fromArray(frame.ink.map((part) => part / 255))
      u.uMark.value.fromArray(frame.mark.map((part) => part / 255))
      u.uHere.value.fromArray(frame.here)
      u.uPulse.value.fromArray(frame.pulse)
      renderer.setRenderTarget(tones)
      renderer.setClearColor(0x000000, 0)
      renderer.clear()
      renderer.render(scene, camera)
      renderer.setRenderTarget(null)
      renderer.render(screenScene, camera)
    },
    dispose() {
      tones.dispose()
      landTexture.dispose()
      bayerTexture.dispose()
      globe.geometry.dispose()
      air.geometry.dispose()
      screen.geometry.dispose()
      globeMaterial.dispose()
      airMaterial.dispose()
      ditherMaterial.dispose()
      renderer.dispose()
    },
  }
}
