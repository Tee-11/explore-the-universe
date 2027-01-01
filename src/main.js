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

function resizeRenderer() {
  const host = $("#scene-container");
  const width = host.clientWidth;
  const height = host.clientHeight;
  if (!width || !height) return;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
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
  controls.update();
  renderer.render(scene, camera);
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
