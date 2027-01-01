import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { planets, missions, deepSpace, quiz } from "./data.js";
import "./style.css";

const $ = (selector) => document.querySelector(selector);
const planetList = $("#planet-list");
let selectedPlanet = null;
let interiorMode = false;
let interiorGroup = null;
let currentView = "solar";
let paused = false;
let quizIndex = 0;
let quizAnswered = false;
let animationFrame = 0;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x050713);
scene.fog = new THREE.FogExp2(0x050713, 0.0018);
const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 500);
camera.position.set(0, 27, 47);
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.25;
$("#scene-container").appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.045;
controls.minDistance = 1.2;
controls.maxDistance = 100;
controls.maxPolarAngle = Math.PI * 0.88;
controls.target.set(0, 0, 0);

scene.add(new THREE.AmbientLight(0x8a9bc5, 1.0));
const sunLight = new THREE.PointLight(0xffd6a0, 1800, 180, 1.25);
sunLight.position.set(0, 0, 0);
scene.add(sunLight);

function makeTexture(base, accent, seed = 1, bands = false) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  const gradient = ctx.createLinearGradient(0, 0, 0, 256);
  gradient.addColorStop(0, accent);
  gradient.addColorStop(0.48, base);
  gradient.addColorStop(1, "#101525");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 512, 256);
  let value = seed;
  const random = () => {
    value = (value * 16807) % 2147483647;
    return (value - 1) / 2147483646;
  };
  for (let i = 0; i < 1000; i++) {
    const y = random() * 256;
    const x = random() * 512;
    const w = bands ? 12 + random() * 150 : 2 + random() * 35;
    ctx.globalAlpha = 0.035 + random() * 0.12;
    ctx.fillStyle = random() > 0.5 ? "#ffffff" : "#090b18";
    ctx.fillRect(x, y, w, bands ? 2 + random() * 9 : 1 + random() * 5);
  }
  ctx.globalAlpha = 1;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function addStars() {
  const count = 6500;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const colorChoices = [new THREE.Color("#ffffff"), new THREE.Color("#a9c9ff"), new THREE.Color("#ffd6b0")];
  for (let i = 0; i < count; i++) {
    const radius = 65 + Math.random() * 150;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = radius * Math.cos(phi);
    positions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);
    const color = colorChoices[Math.floor(Math.random() * colorChoices.length)];
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  const material = new THREE.PointsMaterial({ size: 0.22, vertexColors: true, transparent: true, opacity: 0.9, sizeAttenuation: true });
  scene.add(new THREE.Points(geometry, material));
}
addStars();

const sun = new THREE.Mesh(
  new THREE.SphereGeometry(2.15, 48, 48),
  new THREE.MeshBasicMaterial({ map: makeTexture("#f58b32", "#fff0a5", 12, true) })
);
scene.add(sun);
const sunGlow = new THREE.Mesh(
  new THREE.SphereGeometry(2.75, 32, 32),
  new THREE.MeshBasicMaterial({ color: 0xffa34b, transparent: true, opacity: 0.10, side: THREE.BackSide })
);
scene.add(sunGlow);

const planetObjects = [];
const pickables = [sun];

const interiorProfiles = {
  Mercury: ["Silicate crust", "Rocky mantle", "Liquid outer core", "Solid iron-rich inner core"],
  Venus: ["Basaltic crust", "Hot rocky mantle", "Metal-rich liquid outer core", "Possible solid inner core"],
  Earth: ["Crust", "Solid silicate mantle", "Liquid iron-nickel outer core", "Solid iron-nickel inner core"],
  Mars: ["Basaltic crust", "Silicate mantle", "Liquid outer core", "Small solid inner core"],
  Jupiter: ["Cloud layers", "Molecular hydrogen", "Metallic hydrogen", "Dense rocky/icy core"],
  Saturn: ["Cloud layers", "Molecular hydrogen and helium", "Metallic hydrogen", "Diffuse heavy-element core"],
  Uranus: ["Hydrogen-helium atmosphere", "Icy fluid mantle", "Water-ammonia-methane mixture", "Rocky core"],
  Neptune: ["Hydrogen-helium atmosphere", "Icy fluid mantle", "Water-ammonia-methane mixture", "Rocky core"]
};
const interiorColors = [0xb9a18b, 0xc87945, 0xe6a33d, 0xf4d98b];
const planetPalette = [
  ["#91877f", "#c8bcb0"], ["#bd8250", "#f4d0a0"], ["#2364b0", "#8ed5ed"],
  ["#a64c35", "#e59b72"], ["#ad795b", "#e6c4a0"], ["#b59b6d", "#f0dba8"],
  ["#5daebc", "#c0f0e9"], ["#244da7", "#7da5f7"]
];

planets.forEach((planet, index) => {
  const orbit = new THREE.Mesh(
    new THREE.RingGeometry(planet.distance - 0.012, planet.distance + 0.012, 180),
    new THREE.MeshBasicMaterial({ color: 0x64708f, side: THREE.DoubleSide, transparent: true, opacity: 0.25 })
  );
  orbit.rotation.x = -Math.PI / 2;
  scene.add(orbit);

  const [base, accent] = planetPalette[index];
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(planet.size, 40, 40),
    new THREE.MeshStandardMaterial({ map: makeTexture(base, accent, index + 8, index > 3), roughness: 0.92, metalness: 0.0 })
  );
  const angle = index * 0.82 + 0.35;
  mesh.position.set(Math.cos(angle) * planet.distance, 0, Math.sin(angle) * planet.distance);
  mesh.userData.planetIndex = index;
  scene.add(mesh);
  planetObjects.push({ mesh, data: planet, angle, orbit });

  if (planet.name === "Saturn") {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(planet.size * 1.35, planet.size * 2.25, 80),
      new THREE.MeshStandardMaterial({ color: 0xcbb68a, side: THREE.DoubleSide, transparent: true, opacity: 0.78, roughness: 0.9 })
    );
    ring.rotation.x = -Math.PI / 2.35;
    mesh.add(ring);
  }
  if (planet.name === "Earth") {
    const moon = new THREE.Mesh(new THREE.SphereGeometry(0.13, 18, 18), new THREE.MeshStandardMaterial({ color: 0xd9dce4 }));
    moon.position.set(1.0, 0.12, 0);
    mesh.add(moon);
  }
  pickables.push(mesh);
});

function exitInterior() {
  if (!interiorMode) return;
  interiorMode = false;
  if (interiorGroup) {
    scene.remove(interiorGroup);
    interiorGroup.traverse((object) => {
      if (object.geometry) object.geometry.dispose();
      if (object.material) {
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        materials.forEach((material) => material.dispose());
      }
    });
    interiorGroup = null;
  }
  if (selectedPlanet !== null) planetObjects[selectedPlanet].mesh.visible = true;
  $("#interior-panel").classList.add("hidden");
  $("#interior-button").textContent = "Explore interior";
  $("#stage-caption").textContent = selectedPlanet === null ? "THE SUN AND ITS PLANETS" : `DESTINATION: ${planets[selectedPlanet].name.toUpperCase()}`;
}

function enterInterior() {
  if (selectedPlanet === null) {
    $("#stage-caption").textContent = "SELECT A PLANET TO EXPLORE ITS INTERIOR";
    return;
  }
  if (interiorMode) {
    exitInterior();
    return;
  }
  const planet = planets[selectedPlanet];
  const planetMesh = planetObjects[selectedPlanet].mesh;
  const layers = interiorProfiles[planet.name];
  if (!layers) return;

  interiorMode = true;
  planetMesh.visible = false;
  interiorGroup = new THREE.Group();
  interiorGroup.position.copy(planetMesh.position);
  const radii = [1, 0.78, 0.53, 0.29];
  radii.forEach((ratio, index) => {
    const material = new THREE.MeshStandardMaterial({
      color: interiorColors[index],
      roughness: 0.82,
      metalness: index === 3 ? 0.18 : 0,
      transparent: true,
      opacity: [0.14, 0.25, 0.58, 1][index],
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(planet.size * ratio, 48, 36), material);
    interiorGroup.add(sphere);
  });
  const wire = new THREE.Mesh(
    new THREE.SphereGeometry(planet.size * 1.015, 48, 36),
    new THREE.MeshBasicMaterial({ color: 0xded8ff, wireframe: true, transparent: true, opacity: 0.22 })
  );
  interiorGroup.add(wire);
  scene.add(interiorGroup);

  $("#interior-title").textContent = `${planet.name} · inside the planet`;
  $("#interior-copy").textContent = planet.type === "Gas giant" || planet.type === "Ice giant"
    ? "A simplified educational cutaway. Giant planets do not have a solid surface like Earth; their materials change gradually with depth."
    : "A simplified educational cutaway showing the main layers scientists infer from measurements and seismic evidence.";
  $("#interior-layers").innerHTML = layers.map((layer, index) =>
    `<div class="interior-layer"><i style="--layer-color:#${interiorColors[index].toString(16).padStart(6, "0")}"></i><span>${index + 1}. ${layer}</span></div>`
  ).join("");
  $("#interior-panel").classList.remove("hidden");
  $("#interior-button").textContent = "Return to surface";
  $("#stage-caption").textContent = `${planet.name.toUpperCase()} · INTERIOR VIEW`;
  focusOn(planetMesh, Math.max(planet.size * 4.2, 2.2));
}


let surfaceMode=false,surfaceScene=null,surfaceCamera=null,surfacePlanet=null,surfaceKeys=new Set(),surfaceYaw=0,surfacePitch=0,surfaceLast=0,surfaceDrag=null;
const surfaceSpecs={
 Mercury:[0x090c17,0x766d65,0xb2a394,"rock"],Venus:[0x8c6845,0x9a6542,0xd5a16b,"haze"],
 Earth:[0x5c9bd5,0x52784b,0x8c9a68,"earth"],Mars:[0x8b4d36,0x914b32,0xd18a5d,"rock"],
 Jupiter:[0x9b795d,0x9d785e,0xd7b28c,"cloud"],Saturn:[0x9e8968,0xb09a76,0xe0cba3,"cloud"],
 Uranus:[0x5799a5,0x76b6bc,0xb6e1dc,"cloud"],Neptune:[0x244b9a,0x3159a4,0x7ba3e9,"cloud"]
};

const planetaryEnvironment={
 Mercury:{temp:"−180 to 430°C",pressure:"Trace exosphere",wind:"No meaningful wind",weather:"Airless; intense solar heating and cold shadow",atmosphere:"Oxygen, sodium, hydrogen, helium, potassium",sky:"Black sky; no blue atmospheric scattering",sun:"The Sun appears about 2.6× wider than from Earth.",pressureValue:"~0 Pa",windValue:"Near-vacuum"},
 Venus:{temp:"~465°C",pressure:"~92 bar",wind:"Fast upper-atmosphere winds",weather:"Sulfuric-acid cloud decks; extreme greenhouse heat",atmosphere:"~96.5% carbon dioxide, ~3.5% nitrogen",sky:"Dense golden haze; sunlight heavily diffused",sun:"The Sun is hidden behind thick clouds; daylight is dim and diffuse.",pressureValue:"~9,200 kPa",windValue:"Strong upper-cloud winds"},
 Earth:{temp:"Varies by location",pressure:"~1.01 bar",wind:"Local winds vary",weather:"Clouds, rain, storms and clear skies (illustrative)",atmosphere:"~78% nitrogen, ~21% oxygen, variable water vapour",sky:"Blue daytime sky; scattering changes at sunrise and sunset",sun:"The Sun appears about 0.53° wide from Earth's surface.",pressureValue:"~101 kPa",windValue:"Illustrative local wind"},
 Mars:{temp:"~−65°C average",pressure:"~0.006 bar",wind:"Dust-lifting winds; thin air",weather:"Dust devils, regional and sometimes global dust storms",atmosphere:"~95% carbon dioxide, ~2.7% nitrogen, ~1.6% argon",sky:"Often butterscotch; sunsets can look bluish near the Sun",sun:"The Sun looks about half as wide as it does from Earth.",pressureValue:"~0.6 kPa",windValue:"Thin-air gusts"},
 Jupiter:{temp:"~−110°C at cloud tops",pressure:"Increases rapidly with depth",wind:"Jet streams can exceed 500 km/h",weather:"Huge rotating storms, turbulent belts and lightning",atmosphere:"Mostly hydrogen and helium; traces of methane, ammonia and water",sky:"Layered clouds; no solid ground or ordinary surface weather",sun:"The Sun appears small and much dimmer than from Earth.",pressureValue:"Varies with depth",windValue:"Powerful jet streams"},
 Saturn:{temp:"~−140°C at cloud tops",pressure:"Increases rapidly with depth",wind:"Fast equatorial jet streams",weather:"Bands, long-lived storms and a polar hexagon",atmosphere:"Mostly hydrogen and helium; trace methane and ammonia",sky:"Pale golden cloud layers; no solid surface",sun:"The Sun appears tiny and faint from Saturn.",pressureValue:"Varies with depth",windValue:"Very fast upper-atmosphere winds"},
 Uranus:{temp:"~−195°C at cloud tops",pressure:"Increases with depth",wind:"Strong winds in a cold atmosphere",weather:"Methane clouds and seasonal atmospheric changes",atmosphere:"Hydrogen, helium and methane",sky:"Blue-green haze; no solid surface to stand on",sun:"The Sun appears very small and faint.",pressureValue:"Varies with depth",windValue:"Strong atmospheric winds"},
 Neptune:{temp:"~−200°C at cloud tops",pressure:"Increases with depth",wind:"Can approach 2,000 km/h",weather:"Dark storms, bright methane clouds and extreme winds",atmosphere:"Hydrogen, helium and methane",sky:"Deep blue atmospheric cloud layers; no solid surface",sun:"The Sun is a bright point compared with its appearance from Earth.",pressureValue:"Varies with depth",windValue:"Extremely fast winds"}
};
const solarDistancesAU={Mercury:.387,Venus:.723,Earth:1,Mars:1.524,Jupiter:5.203,Saturn:9.537,Uranus:19.19,Neptune:30.07};

function surfaceNoise(x,z,seed){
 const ix=Math.floor(x),iz=Math.floor(z),fx=x-ix,fz=z-iz;
 const fade=t=>t*t*(3-2*t),hash=(a,b)=>{let n=Math.sin(a*127.1+b*311.7+seed*74.7)*43758.5453;return n-Math.floor(n);};
 const a=hash(ix,iz),b=hash(ix+1,iz),c=hash(ix,iz+1),d=hash(ix+1,iz+1);
 return THREE.MathUtils.lerp(THREE.MathUtils.lerp(a,b,fade(fx)),THREE.MathUtils.lerp(c,d,fade(fx)),fade(fz))*2-1;
}
function surfaceFbm(x,z,seed){
 let total=0,amp=.56,freq=1,norm=0;
 for(let i=0;i<6;i++){total+=surfaceNoise(x*freq,z*freq,seed+i*13)*amp;norm+=amp;amp*=.5;freq*=2.03;}
 return total/norm;
}
function surfaceHeight(x,z,seed,kind){
 const broad=surfaceFbm(x*.018,z*.018,seed),detail=surfaceFbm(x*.075,z*.075,seed+4),fine=surfaceFbm(x*.24,z*.24,seed+9);
 let h=broad*9+detail*2.7+fine*.55;
 if(kind==="cloud")return h*.22+Math.sin(x*.025+seed)*1.4+surfaceFbm(x*.035,z*.035,seed+21)*2;
 if(kind==="earth"){
  const ridge=Math.pow(Math.max(0,surfaceFbm(x*.012,z*.012,seed+30)),1.7);
  h+=ridge*17;
  h+=Math.max(0,surfaceFbm(x*.025+18,z*.025-9,seed+60)-.12)*5;
 }
 if(kind==="rock"||kind==="venus"){
  for(let i=0;i<9;i++){
   const cx=Math.sin(seed*7+i*9)*48,cz=Math.cos(seed*4+i*6)*48,d=Math.hypot(x-cx,z-cz),radius=4+(i%4)*2;
   const bowl=Math.max(0,1-Math.pow(d/radius,2));
   h-=bowl*bowl*(kind==="venus"?2.8:4.2);
   h+=Math.exp(-Math.pow((d-radius*.94)/1.25,2))*(kind==="venus"?1.4:2.1);
  }
 }
 if(kind==="mars")h+=Math.max(0,surfaceFbm(x*.012,z*.012,seed+31))**2*7;
 return h;
}
function makeSurfaceTexture(planet,seed){
 const canvas=document.createElement("canvas");canvas.width=1024;canvas.height=512;
 const ctx=canvas.getContext("2d"),img=ctx.createImageData(canvas.width,canvas.height);
 const palette={
  Mercury:[[43,42,42],[105,96,87],[158,145,130]],Venus:[[89,57,34],[159,105,58],[207,157,94]],
  Earth:[[39,58,35],[83,91,54],[139,132,89]],Mars:[[82,38,25],[157,75,43],[204,132,82]],
  Jupiter:[[100,68,47],[174,129,93],[219,181,139]],Saturn:[[105,89,64],[177,151,111],[222,197,151]],
  Uranus:[[42,111,124],[94,165,171],[171,218,216]],Neptune:[[20,43,111],[43,88,177],[115,157,220]]
 }[planet.name];
 for(let y=0;y<canvas.height;y++)for(let x=0;x<canvas.width;x++){
  const u=x/canvas.width,v=y/canvas.height,n=surfaceFbm(u*22,v*15,seed),d=surfaceFbm(u*115,v*70,seed+17),grain=surfaceNoise(x*.8,y*.8,seed+33);
  let t=THREE.MathUtils.clamp(.5+n*.38+d*.12,0,1),band=planet.name==="Jupiter"||planet.name==="Saturn"||planet.name==="Uranus"||planet.name==="Neptune";
  if(band)t=THREE.MathUtils.clamp(.5+Math.sin(v*95+n*7)*.25+n*.18+d*.08,0,1);
  const a=palette[0],b=palette[1],c=palette[2],mix=(p,q,k)=>p+(q-p)*k;
  const k=t<.5?t*2:(t-.5)*2,lo=t<.5?a:b,hi=t<.5?b:c,idx=(y*canvas.width+x)*4;
  for(let ch=0;ch<3;ch++)img.data[idx+ch]=THREE.MathUtils.clamp(mix(lo[ch],hi[ch],k)+grain*9,0,255);
  img.data[idx+3]=255;
 }
 ctx.putImageData(img,0,0);
 const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;tex.wrapS=THREE.RepeatWrapping;tex.wrapT=THREE.RepeatWrapping;tex.anisotropy=8;return tex;
}
function makeSurface(planet){
 const spec=surfaceSpecs[planet.name],kind=spec[3],seed=planet.order.charCodeAt(1);
 const s=new THREE.Scene();s.background=new THREE.Color(spec[0]);
 const atmosphereColors={Mercury:0x02040a,Venus:0x9b7147,Earth:0x6faee8,Mars:0xb66b48,Jupiter:0x9b795d,Saturn:0xa99670,Uranus:0x70b6c2,Neptune:0x3159a4};
 s.fog=new THREE.FogExp2(atmosphereColors[planet.name],kind==="earth"?.0018:kind==="cloud"?.003:kind==="haze"?.006:.0028);
 s.add(new THREE.HemisphereLight(kind==="earth"?0xc9e3ff:0xe4edff,spec[1],kind==="earth"?1.15:.85));
 const sunDirection=new THREE.Vector3(-.72,.42,-.55).normalize();
 const sun=new THREE.DirectionalLight(0xffe4c4,kind==="earth"?2.7:2.1);sun.position.copy(sunDirection).multiplyScalar(180);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-90;sun.shadow.camera.right=90;sun.shadow.camera.top=90;sun.shadow.camera.bottom=-90;s.add(sun);
 const sunDistance=180,angularRadius=Math.atan(.00465/solarDistancesAU[planet.name]),sunDisc=new THREE.Mesh(new THREE.SphereGeometry(Math.max(.025,sunDistance*Math.tan(angularRadius)),32,24),new THREE.MeshBasicMaterial({color:0xffe6ad,toneMapped:false,transparent:planet.name==="Venus",opacity:planet.name==="Venus"?.12:1}));
 sunDisc.position.copy(sunDirection).multiplyScalar(sunDistance);s.add(sunDisc);
 const sunHalo=new THREE.Mesh(new THREE.SphereGeometry(Math.max(.2,sunDistance*Math.tan(angularRadius)*1.9),24,16),new THREE.MeshBasicMaterial({color:0xffc36b,transparent:true,opacity:planet.name==="Venus"?.24:.13,depthWrite:false,toneMapped:false}));sunHalo.position.copy(sunDisc.position);s.add(sunHalo);
 const movingClouds=[];
 const groundGeo=new THREE.PlaneGeometry(420,420,300,300);groundGeo.rotateX(-Math.PI/2);
 const pos=groundGeo.attributes.position,colors=[],base=new THREE.Color(spec[1]),accent=new THREE.Color(spec[2]);
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),z=pos.getZ(i),h=surfaceHeight(x,z,seed,kind);pos.setY(i,h);
  let tint=THREE.MathUtils.clamp(.48+h/32+surfaceFbm(x*.07,z*.07,seed+8)*.13,.08,.94);
  if(kind==="earth"&&h<1.2)tint*=.55;
  const col=base.clone().lerp(accent,tint);colors.push(col.r,col.g,col.b);
 }
 groundGeo.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));groundGeo.computeVertexNormals();
 const groundMat=new THREE.MeshStandardMaterial({map:makeSurfaceTexture(planet,seed),vertexColors:true,roughness:kind==="cloud"?.94:.96});
 const ground=new THREE.Mesh(groundGeo,groundMat);ground.receiveShadow=true;ground.castShadow=true;s.add(ground);
 const rngState={v:seed*173+19},rnd=()=>{rngState.v=rngState.v*16807%2147483647;return(rngState.v-1)/2147483646;};
 if(kind!=="cloud"){
  const rockGeo=new THREE.DodecahedronGeometry(1,1),rockMat=new THREE.MeshStandardMaterial({color:spec[2],roughness:1,flatShading:true});
  const rocks=new THREE.InstancedMesh(rockGeo,rockMat,650),dummy=new THREE.Object3D();
  for(let i=0;i<650;i++){const x=(rnd()-.5)*390,z=(rnd()-.5)*390,q=.35+rnd()*2.8;dummy.position.set(x,surfaceHeight(x,z,seed,kind)+q*.25,z);dummy.rotation.set(rnd()*3,rnd()*6,rnd()*3);dummy.scale.set(q*(.7+rnd()),q*(.45+rnd()*.5),q*(.7+rnd()));dummy.updateMatrix();rocks.setMatrixAt(i,dummy.matrix);}
  rocks.castShadow=true;rocks.receiveShadow=true;s.add(rocks);
 }
 if(kind==="earth"){
  const trunkMat=new THREE.MeshStandardMaterial({color:0x493827,roughness:1}),leafMats=[0x24472d,0x315b37,0x496b3d].map(color=>new THREE.MeshStandardMaterial({color,roughness:1}));
  for(let i=0;i<145;i++){
   const x=(rnd()-.5)*370,z=(rnd()-.5)*370,y=surfaceHeight(x,z,seed,kind);
   if(y>9||surfaceFbm(x*.018,z*.018,seed+40)<-.12)continue;
   const height=2.8+rnd()*5.5,trunk=new THREE.Mesh(new THREE.CylinderGeometry(.09,.22,height,7),trunkMat);
   trunk.position.set(x,y+height/2,z);trunk.rotation.z=(rnd()-.5)*.12;trunk.castShadow=true;s.add(trunk);
   for(let j=0;j<3;j++){const crown=new THREE.Mesh(new THREE.ConeGeometry(1.1+rnd()*1.1,2.8+rnd()*2.5,7),leafMats[Math.floor(rnd()*leafMats.length)]);crown.position.set(x+(rnd()-.5)*.7,y+height*.72+j*.8,z+(rnd()-.5)*.7);crown.castShadow=true;s.add(crown);}
  }
  const grassGeo=new THREE.ConeGeometry(.055,.55,3),grassMat=new THREE.MeshStandardMaterial({color:0x647b3e,roughness:1});
  const grass=new THREE.InstancedMesh(grassGeo,grassMat,9000),dummy=new THREE.Object3D();
  for(let i=0;i<9000;i++){const x=(rnd()-.5)*390,z=(rnd()-.5)*390,y=surfaceHeight(x,z,seed,kind);dummy.position.set(x,y+.22,z);dummy.rotation.set(0,rnd()*6,0);dummy.scale.set(.6+rnd(),.5+rnd()*1.8,.6+rnd());dummy.updateMatrix();grass.setMatrixAt(i,dummy.matrix);}
  grass.castShadow=true;s.add(grass);
 }
 if(kind==="cloud"){
  const cloudMat=new THREE.MeshStandardMaterial({color:spec[2],transparent:true,opacity:.68,roughness:1});
  for(let i=0;i<100;i++){const x=(rnd()-.5)*390,z=(rnd()-.5)*390,c=new THREE.Mesh(new THREE.SphereGeometry(1+rnd()*5,14,10),cloudMat);c.position.set(x,surfaceHeight(x,z,seed,kind)+4+rnd()*8,z);c.scale.set(2.8,.45,1.4);c.userData.drift=(rnd()-.5)*.7;s.add(c);movingClouds.push(c);}
 }
 if(kind==="earth"||kind==="haze"){
  const cloudColor=kind==="earth"?0xf0f5ff:0xe6bd83;
  const cloudMat=new THREE.MeshStandardMaterial({color:cloudColor,transparent:true,opacity:kind==="earth"?.48:.2,roughness:1,depthWrite:false});
  const cloudCount=kind==="earth"?58:95;
  for(let i=0;i<cloudCount;i++){
   const x=(rnd()-.5)*390,z=(rnd()-.5)*390;
   const cloud=new THREE.Mesh(new THREE.SphereGeometry(1,12,8),cloudMat);
   cloud.position.set(x,kind==="earth"?27+rnd()*8:38+rnd()*9,z);
   cloud.scale.set(5+rnd()*13,.45+rnd()*.65,3+rnd()*7);
   cloud.userData.drift=(rnd()-.5)*(kind==="earth"?2.1:.45);
   cloud.rotation.y=rnd()*Math.PI;s.add(cloud);movingClouds.push(cloud);
  }
 }
 s.userData.movingClouds=movingClouds;
 return s;
}
function updateEnvironmentPanel(planet){
 const p=planetaryEnvironment[planet.name];
 $("#environment-name").textContent=planet.name+" · conditions";
 $("#env-temp").textContent=p.temp;$("#env-pressure").textContent=p.pressure;
 $("#env-wind").textContent=p.wind;$("#env-weather").textContent=p.weather;
 $("#env-atmosphere").textContent=p.atmosphere;
 $("#env-sky").textContent=p.sky;$("#env-sun").textContent=p.sun;
}
function openSurface(){
 if(selectedPlanet===null)return;if(interiorMode)exitInterior();const planet=planets[selectedPlanet],spec=surfaceSpecs[planet.name],kind=spec[3],seed=planet.order.charCodeAt(1);
 surfaceMode=true;surfacePlanet=planet;surfaceScene=makeSurface(planet);surfaceCamera=new THREE.PerspectiveCamera(72,camera.aspect,.1,450);surfaceCamera.position.set(0,surfaceHeight(0,0,seed,kind)+2,0);surfaceYaw=0;surfacePitch=0;surfaceLast=performance.now();surfaceKeys.clear();controls.enabled=false;
 $("#surface-title").textContent=planet.name+(kind==="cloud"?" · atmospheric flight":" · surface exploration");
 $("#surface-note").textContent=kind==="cloud"?"This giant planet has no solid surface to walk on. Explore a simulated flight above its cloud layers.":planet.name==="Mercury"?"Mercury has almost no atmosphere; its sky stays black even in daylight.":planet.name==="Venus"?"Venus is an extreme, high-pressure world beneath thick acid clouds.":"Explore a generated 3D landscape inspired by this planet. This is an educational simulation, not a real terrain scan.";updateEnvironmentPanel(planet);
 $("#surface-overlay").classList.remove("hidden");$("#surface-button").textContent="Return to orbit";$("#stage-caption").textContent=planet.name.toUpperCase()+" · EXPLORING";
}
function closeSurface(){
 if(!surfaceMode)return;surfaceMode=false;surfaceKeys.clear();surfaceDrag=null;
 if(surfaceScene)surfaceScene.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){let a=Array.isArray(o.material)?o.material:[o.material];a.forEach(m=>m.dispose());}});
 surfaceScene=null;surfaceCamera=null;controls.enabled=true;$("#surface-overlay").classList.add("hidden");$("#surface-button").textContent="Explore world";$("#stage-caption").textContent="DESTINATION: "+surfacePlanet.name.toUpperCase();focusOn(planetObjects[selectedPlanet].mesh,Math.max(6,surfacePlanet.size*7));
}
function moveOnSurface(dt){
 const spec=surfaceSpecs[surfacePlanet.name],kind=spec[3],seed=surfacePlanet.order.charCodeAt(1),speed=kind==="cloud"?13:8;
 let f=new THREE.Vector3(-Math.sin(surfaceYaw),0,-Math.cos(surfaceYaw)),r=new THREE.Vector3(Math.cos(surfaceYaw),0,-Math.sin(surfaceYaw)),v=new THREE.Vector3();
 if(surfaceKeys.has("KeyW")||surfaceKeys.has("ArrowUp"))v.add(f);if(surfaceKeys.has("KeyS")||surfaceKeys.has("ArrowDown"))v.sub(f);if(surfaceKeys.has("KeyD")||surfaceKeys.has("ArrowRight"))v.add(r);if(surfaceKeys.has("KeyA")||surfaceKeys.has("ArrowLeft"))v.sub(r);
 if(v.lengthSq())surfaceCamera.position.add(v.normalize().multiplyScalar(speed*dt));surfaceCamera.position.x=THREE.MathUtils.clamp(surfaceCamera.position.x,-102,102);surfaceCamera.position.z=THREE.MathUtils.clamp(surfaceCamera.position.z,-102,102);surfaceCamera.position.y=surfaceHeight(surfaceCamera.position.x,surfaceCamera.position.z,seed,kind)+(kind==="cloud"?3.5:2);surfaceCamera.rotation.order="YXZ";surfaceCamera.rotation.y=surfaceYaw;surfaceCamera.rotation.x=surfacePitch;
}

function resizeRenderer() {
  const host = $("#scene-container");
  const width = host.clientWidth;
  const height = host.clientHeight;
  if (!width || !height) return;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();if(surfaceCamera){surfaceCamera.aspect=width/height;surfaceCamera.updateProjectionMatrix();}
  renderer.setSize(width, height, false);
}
const resizeObserver = new ResizeObserver(resizeRenderer);
resizeObserver.observe($("#scene-container"));
resizeRenderer();

function animate() {
  animationFrame = requestAnimationFrame(animate);
  if (!paused) {
    sun.rotation.y += 0.0015;
    planetObjects.forEach((item) => {
      item.angle += item.data.speed * 0.008;
      item.mesh.position.x = Math.cos(item.angle) * item.data.distance;
      item.mesh.position.z = Math.sin(item.angle) * item.data.distance;
      item.mesh.rotation.y += item.data.rotation;
      if (interiorGroup && selectedPlanet === planetObjects.indexOf(item)) interiorGroup.position.copy(item.mesh.position);
    });
  }
  if(surfaceMode){let now=performance.now(),dt=Math.min((now-surfaceLast)/1000,.05);surfaceLast=now;moveOnSurface(dt);if(surfaceScene?.userData.movingClouds)surfaceScene.userData.movingClouds.forEach(cloud=>{cloud.position.x+=cloud.userData.drift*dt;if(cloud.position.x>215)cloud.position.x=-215;if(cloud.position.x< -215)cloud.position.x=215;});renderer.render(surfaceScene,surfaceCamera);}else{controls.update();renderer.render(scene,camera);}
}
animate();

function focusOn(object, distance = 8) {
  const target = object.position.clone();
  const direction = camera.position.clone().sub(controls.target).normalize();
  controls.target.copy(target);
  camera.position.copy(target.clone().add(direction.multiplyScalar(distance)));
  controls.update();
}

function renderPlanetList() {
  planetList.innerHTML = planets.map((planet, index) => `
    <button class="planet-item ${index === 2 ? "selected" : ""}" data-planet="${index}">
      <span class="planet-dot" style="--planet-color:${planet.css}"></span>
      <span class="planet-name">${planet.name}<small>${planet.type}</small></span>
      <span class="planet-order">${planet.order}</span>
    </button>`).join("");
  planetList.querySelectorAll("[data-planet]").forEach((button) => {
    button.addEventListener("click", () => selectPlanet(Number(button.dataset.planet)));
  });
}

function showSunInfo() {
  if (interiorMode) exitInterior();
  selectedPlanet = null;
  $("#interior-button").classList.add("hidden");
  $("#surface-button").classList.add("hidden");
  $("#info-kicker").textContent = "OUR HOME STAR";
  $("#info-title").textContent = "The Sun";
  $("#info-description").textContent = "The star at the centre of our Solar System. Its gravity holds the planets in orbit and its light makes life on Earth possible.";
  $("#cover-label").textContent = "OUR HOME STAR";
  $("#cover-planet").style.setProperty("--cover-color", "#ffb45e");
  $("#fact-grid").innerHTML = '<div class="fact-cell"><span>TYPE</span><strong>G-type star</strong></div><div class="fact-cell"><span>AGE</span><strong>4.6 billion years</strong></div><div class="fact-cell"><span>DIAMETER</span><strong>1.39 million km</strong></div><div class="fact-cell"><span>LIGHT TO EARTH</span><strong>8 min 20 sec</strong></div>';
  $("#quick-fact").textContent = "The Sun contains about 99.86% of the total mass of the Solar System.";
  $("#learn-button").textContent = "Explore the Sun ↗";
  planetList.querySelectorAll(".planet-item").forEach((button) => button.classList.remove("selected"));
}

function selectPlanet(index) {
  if (surfaceMode) closeSurface();
  if (interiorMode) exitInterior();
  const planet = planets[index];
  const object = planetObjects[index].mesh;
  selectedPlanet = index;
  planetList.querySelectorAll(".planet-item").forEach((button, i) => button.classList.toggle("selected", i === index));
  $("#info-kicker").textContent = `PLANET ${planet.order} · ${planet.type.toUpperCase()}`;
  $("#info-title").textContent = planet.name;
  $("#info-description").textContent = planet.description;
  $("#cover-label").textContent = planet.name.toUpperCase();
  $("#cover-planet").style.setProperty("--cover-color", planet.css);
  $("#cover-planet").style.setProperty("--cover-size", planet.name === "Jupiter" || planet.name === "Saturn" ? "92px" : "72px");
  $("#fact-grid").innerHTML = [
    ["DIAMETER", planet.diameter], ["ORBITAL PERIOD", planet.year],
    ["KNOWN MOONS", planet.moons], ["TEMPERATURE", planet.temperature]
  ].map(([label, value]) => `<div class="fact-cell"><span>${label}</span><strong>${value}</strong></div>`).join("");
  $("#quick-fact").textContent = planet.fact;
  $("#learn-button").textContent = `Discover ${planet.name} ↗`;
  $("#interior-button").classList.remove("hidden");
  $("#surface-button").classList.remove("hidden");
  $("#stage-caption").textContent = `DESTINATION: ${planet.name.toUpperCase()}`;
  focusOn(object, Math.max(6, planet.size * 7));
}

function renderMissions() {
  $("#mission-grid").innerHTML = missions.map((mission) => `
    <article class="mission-card"><div class="mission-symbol">${mission.symbol}</div><div class="mission-year">${mission.year}</div><h3>${mission.name}</h3><p class="mission-agency">${mission.agency}</p><p class="mission-copy">${mission.copy}</p></article>`).join("");
}

function renderDeepSpace() {
  $("#space-grid").innerHTML = deepSpace.map((item, index) => `
    <article class="space-card space-card-${index + 1}"><div class="space-symbol">${item.symbol}</div><p class="eyebrow">${item.type}</p><h3>${item.title}</h3><p>${item.copy}</p></article>`).join("");
}

function renderQuiz() {
  const item = quiz[quizIndex];
  quizAnswered = false;
  $("#quiz-question").textContent = item.question;
  $("#quiz-feedback").textContent = "";
  $("#quiz-options").innerHTML = item.options.map((option) => `<button class="quiz-option" data-answer="${option}">${option}</button>`).join("");
  $("#quiz-options").querySelectorAll("button").forEach((button) => {
    button.addEventListener("click", () => {
      if (quizAnswered) return;
      quizAnswered = true;
      const correct = button.dataset.answer === item.answer;
      $("#quiz-options").querySelectorAll("button").forEach((option) => {
        option.disabled = true;
        if (option.dataset.answer === item.answer) option.classList.add("correct");
      });
      if (!correct) button.classList.add("incorrect");
      $("#quiz-feedback").textContent = `${correct ? "Correct!" : `Not quite. The answer is ${item.answer}.`} ${item.explanation}`;
      $("#quiz-feedback").classList.toggle("good", correct);
    });
  });
}

function setView(view) {
  currentView = view;
  document.querySelectorAll(".nav-link").forEach((button) => button.classList.toggle("active", button.dataset.view === view));
  $("#solar-view").classList.toggle("hidden", view !== "solar");
  $("#missions-view").classList.toggle("hidden", view !== "missions");
  $("#galaxies-view").classList.toggle("hidden", view !== "galaxies");
  $("#discover-view").classList.toggle("hidden", view !== "discover");
  const copy = {
    solar: ["YOUR JOURNEY STARTS HERE", "Explore our <span>Solar System.</span>", "Travel between planets, discover their secrets, and see our cosmic neighbourhood from a new perspective."],
    missions: ["HUMANITY BEYOND EARTH", "Missions that <span>changed everything.</span>", "Meet the spacecraft and explorers that took humanity farther into the cosmos."],
    galaxies: ["THE BIGGER PICTURE", "Go beyond the <span>known.</span>", "From our home galaxy to distant worlds, there is always more to discover."],
    discover: ["CURIOSITY IS THE BEGINNING", "Feed your <span>curiosity.</span>", "Explore surprising facts and see how much you know about the universe."]
  }[view];
  $("#eyebrow").textContent = copy[0];
  $("#page-title").innerHTML = copy[1];
  $("#page-copy").textContent = copy[2];
  if (view === "solar") setTimeout(resizeRenderer, 50);
}

renderPlanetList();
showSunInfo();
renderMissions();
renderDeepSpace();
renderQuiz();
document.querySelectorAll(".nav-link").forEach((button) => button.addEventListener("click", () => setView(button.dataset.view)));

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let pointerDown = null;
renderer.domElement.addEventListener("pointerdown", (event) => { pointerDown = { x: event.clientX, y: event.clientY }; });
renderer.domElement.addEventListener("pointerup", (event) => {
  if (surfaceMode) { pointerDown = null; return; }
  if (!pointerDown || Math.hypot(event.clientX - pointerDown.x, event.clientY - pointerDown.y) > 5) return;
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(pickables, false);
  if (hits.length) {
    const index = hits[0].object.userData.planetIndex;
    if (Number.isInteger(index)) selectPlanet(index);
    else { showSunInfo(); focusOn(sun, 10); }
  }
});

$("#zoom-in").addEventListener("click", () => { camera.position.sub(controls.target).multiplyScalar(0.82).add(controls.target); });
$("#zoom-out").addEventListener("click", () => { camera.position.sub(controls.target).multiplyScalar(1.22).add(controls.target); });
$("#reset-camera").addEventListener("click", () => {
  if(surfaceMode)closeSurface();
  if (interiorMode) exitInterior();
  camera.position.set(0, 27, 47);
  controls.target.set(0, 0, 0);
  controls.update();
  $("#stage-caption").textContent = "THE SUN AND ITS PLANETS";
});
$("#pause-button").addEventListener("click", () => {
  paused = !paused;
  $("#pause-label").textContent = paused ? "Resume orbits" : "Pause orbits";
  $("#pause-button").firstChild.textContent = paused ? "▶ " : "Ⅱ ";
});
$("#interior-button").addEventListener("click", enterInterior);
$("#interior-close").addEventListener("click", exitInterior);
$("#surface-button").addEventListener("click",()=>surfaceMode?closeSurface():openSurface());
$("#surface-return").addEventListener("click",closeSurface);
window.addEventListener("keydown",e=>{if(surfaceMode){if(e.code==="Escape"){closeSurface();return;}surfaceKeys.add(e.code);}});window.addEventListener("keyup",e=>surfaceKeys.delete(e.code));
renderer.domElement.addEventListener("pointerdown",e=>{if(surfaceMode)surfaceDrag={x:e.clientX,y:e.clientY};});renderer.domElement.addEventListener("pointermove",e=>{if(!surfaceMode||!surfaceDrag)return;surfaceYaw-=(e.clientX-surfaceDrag.x)*.004;surfacePitch=THREE.MathUtils.clamp(surfacePitch-(e.clientY-surfaceDrag.y)*.004,-1.35,1.35);surfaceDrag={x:e.clientX,y:e.clientY};});window.addEventListener("pointerup",()=>surfaceDrag=null);
$("#learn-button").addEventListener("click", () => {
  if (selectedPlanet === null) {
    $("#stage-caption").textContent = "THE SUN · OUR HOME STAR";
    return;
  }
  $("#info-description").textContent = planets[selectedPlanet].detail;
  $("#info-kicker").textContent = "A CLOSER LOOK";
});
$("#next-question").addEventListener("click", () => { quizIndex = (quizIndex + 1) % quiz.length; renderQuiz(); });
$("#help-button").addEventListener("click", () => $("#help-modal").classList.remove("hidden"));
$("#close-help").addEventListener("click", () => $("#help-modal").classList.add("hidden"));
$("#got-it").addEventListener("click", () => $("#help-modal").classList.add("hidden"));
$("#help-modal").addEventListener("click", (event) => { if (event.target === $("#help-modal")) $("#help-modal").classList.add("hidden"); });

window.addEventListener("keydown", (event) => {
  if (event.key === "Escape") $("#help-modal").classList.add("hidden");
});
window.addEventListener("beforeunload", () => cancelAnimationFrame(animationFrame));
