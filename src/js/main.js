import * as THREE from 'three';
export default THREE;
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import capivaraPadraoModelUrl from 'url:../../assets/modelos3D/capivaraPadrao.glb';
import capivaraSamuraiModelUrl from 'url:../../assets/modelos3D/capivaraSamurai.glb';
import capivaraOculosModelUrl from 'url:../../assets/modelos3D/capivaraOculos.glb';
import capivaraAristocrataModelUrl from 'url:../../assets/modelos3D/capivaraAristocrata.glb';

import {
    createTreesPool,
    addWorldTreesWithSafeZone,
    addPathTree,
    treesInPath,
    treesPool,
} from './trees.js';

import gameState from './gameState.js';

import {
    initControls,
    enableControls,
    disableControls,
    getBindings,
    getKeyDisplayName,
    startRebind,
    isRebinding,
    resetBindings,
} from './controls.js';

import {
    MIDDLE_LANE,
    WORLD_RADIUS,
    HERO_BASE_Y,
    GRAVITY,
    COLLISION_DISTANCE,
    INITIAL_ROLLING_SPEED,
    PARTICLE_COUNT,
    EXPLOSION_PARTICLE_COUNT,
    EXPLOSION_RESET_POWER,
    EXPLOSION_MIN_POWER,
    EXPLOSION_DECAY,
    CAMERA_FOV,
    CAMERA_NEAR,
    CAMERA_FAR,
    CAMERA_GAME_POSITION,
    CAMERA_TRANSITION_DURATION,
    SPHERE_SIDES,
    SPHERE_TIERS,
    SPHERE_MAX_HEIGHT,
    SKY_COLORS_HEX,
    SKY_TRANSITION_STEPS,
    SKY_TRANSITION_START_SCORE,
    DIFFICULTY_TIERS,
    SCORE_INCREMENT,
    COUNTDOWN_NUMBERS,
    COUNTDOWN_INTERVAL_MS,
    TREE_OUT_OF_VIEW_Z,
    STAR_COUNT,
    STAR_SPHERE_RADIUS,
    FOG_DENSITY,
    CLOUD_COUNT,
    CLOUD_SPHERE_RADIUS,
} from './constants.js';

// Fator de interpolacao lateral (maior = mais responsivo)
const LANE_LERP_FACTOR = 0.25;

// Labels das acoes para a UI de controles
const ACTION_LABELS = {
    moveLeft: 'Mover Esquerda',
    moveRight: 'Mover Direita',
    jump: 'Pular',
    pause: 'Pausar',
};

// Mapeamento de skins para URLs
const SKIN_URLS = {
    capivara: capivaraPadraoModelUrl,
    samurai: capivaraSamuraiModelUrl,
    oculos: capivaraOculosModelUrl,
    aristocrata: capivaraAristocrataModelUrl,
};

// Cores do ceu como objetos THREE.Color
const skyColors = SKY_COLORS_HEX.map(hex => new THREE.Color(hex));

// Elementos do DOM
const pauseButton = document.getElementById("pause-button");
const countdownElement = document.getElementById("countdown");

// Inicializacao
createScene();
initControls();
setupControlsUI();

// Registra o callback de pausa no gameState
gameState.onPauseToggle = togglePause;

// Quando o botao "Iniciar Jogo" for clicado
document.getElementById("startButton").onclick = function () {
    document.getElementById("gameMenu").style.display = "none";
    gameState.mixer.timeScale = 1;
    pauseButton.addEventListener("click", togglePause);
    enableControls();
    animateCameraTransition();
    update();
};

// === Transicoes de cor do ceu ===

function generateGradientColors(startColor, endColor, steps) {
    const gradient = [];
    for (let i = 0; i <= steps; i++) {
        const color = new THREE.Color();
        color.lerpColors(startColor, endColor, i / steps);
        gradient.push(color);
    }
    return gradient;
}

// Configura as transicoes
for (let i = 0; i < skyColors.length; i++) {
    const nextIndex = (i + 1) % skyColors.length;
    gameState.transitions.push(
        generateGradientColors(skyColors[i], skyColors[nextIndex], SKY_TRANSITION_STEPS)
    );
}

function updateSkyColor(score) {
    if (score < SKY_TRANSITION_START_SCORE) {
        gameState.renderer.setClearColor(skyColors[0], 1);
        if (gameState.scene.fog) gameState.scene.fog.color.copy(skyColors[0]);
        gameState.scoreText.style.color = 'black';
        return;
    }

    const adjustedScore = score - SKY_TRANSITION_START_SCORE;
    const transitionStart = Math.floor(adjustedScore / 100) % skyColors.length;

    if (transitionStart !== gameState.currentSkyIndex) {
        gameState.currentSkyIndex = transitionStart;
        gameState.transitionIndex = 0;
    }

    const currentTransition = gameState.transitions[gameState.currentSkyIndex];
    let currentColor;
    if (gameState.transitionIndex < currentTransition.length) {
        currentColor = currentTransition[gameState.transitionIndex];
        gameState.transitionIndex++;
    } else {
        currentColor = skyColors[(gameState.currentSkyIndex + 1) % skyColors.length];
    }

    gameState.renderer.setClearColor(currentColor, 1);
    if (gameState.scene.fog) gameState.scene.fog.color.copy(currentColor);
}

// === Camera ===

function animateCameraTransition() {
    const targetPosition = new THREE.Vector3(
        CAMERA_GAME_POSITION.x,
        CAMERA_GAME_POSITION.y,
        CAMERA_GAME_POSITION.z
    );
    const targetLookAt = new THREE.Vector3(0, 0, 0);
    const startPosition = gameState.camera.position.clone();
    const startLookAt = new THREE.Vector3().copy(gameState.camera.position);
    const startTime = performance.now();

    function animate() {
        const elapsedTime = (performance.now() - startTime) / 1000;

        if (elapsedTime < CAMERA_TRANSITION_DURATION) {
            gameState.camera.position.lerpVectors(startPosition, targetPosition, elapsedTime / CAMERA_TRANSITION_DURATION);
            gameState.camera.lookAt(startLookAt.lerp(targetLookAt, elapsedTime / CAMERA_TRANSITION_DURATION));
            requestAnimationFrame(animate);
        } else {
            gameState.camera.position.copy(targetPosition);
            gameState.camera.lookAt(targetLookAt);
        }
    }

    animate();
}

function normalCameraPosition() {
    gameState.camera.position.set(
        CAMERA_GAME_POSITION.x,
        CAMERA_GAME_POSITION.y,
        CAMERA_GAME_POSITION.z
    );
    gameState.camera.lookAt(0, 0, 0);
}

// === Criacao da cena ===

function createScene() {
    gameState.reset();
    gameState.clock = new THREE.Clock();
    gameState.clock.start();
    gameState.sphericalHelper = new THREE.Spherical();
    gameState.sceneWidth = window.innerWidth;
    gameState.sceneHeight = window.innerHeight;
    gameState.scene = new THREE.Scene();
    gameState.camera = new THREE.PerspectiveCamera(
        CAMERA_FOV,
        gameState.sceneWidth / gameState.sceneHeight,
        CAMERA_NEAR,
        CAMERA_FAR
    );
    gameState.renderer = new THREE.WebGLRenderer({ alpha: true });
    gameState.renderer.setClearColor(SKY_COLORS_HEX[0], 1);
    gameState.renderer.shadowMap.enabled = true;
    gameState.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    gameState.renderer.setSize(gameState.sceneWidth, gameState.sceneHeight);
    gameState.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    gameState.renderer.toneMappingExposure = 1.1;
    document.body.appendChild(gameState.renderer.domElement);

    // Neblina atmosferica
    gameState.scene.fog = new THREE.FogExp2(SKY_COLORS_HEX[0], FOG_DENSITY);

    createTreesPool();
    addWorld();
    addHero(capivaraPadraoModelUrl);
    addLight();
    addClouds();
    addSunDisc();
    addStars();
    addExplosion();

    gameState.camera.position.set(-0.08659074306443015, 2.4447632784041478, 3.8661441613329735);
    gameState.camera.lookAt(-1.6803615076681788, 1.1622977535821688, 7.467959952579934);

    window.addEventListener('resize', onWindowResize, false);

    // Score UI
    gameState.scoreText = document.createElement('div');
    gameState.scoreText.style.cssText =
        'padding-top:10px;font-size:20px;position:absolute;width:100px;height:100px;top:0;left:50%;' +
        'text-shadow:1px 1px 0px white,-1px -1px 0px white,1px -1px 0px white,-1px 1px 0px white;';
    gameState.scoreText.innerHTML = "0";
    document.body.appendChild(gameState.scoreText);
}

// === Explosao ===

function addExplosion() {
    gameState.particleGeometry = new THREE.BufferGeometry();
    const positions = new Float32Array(EXPLOSION_PARTICLE_COUNT * 3);

    for (let i = 0; i < EXPLOSION_PARTICLE_COUNT; i++) {
        positions[i * 3] = Math.random() * 2 - 1;
        positions[i * 3 + 1] = Math.random() * 2 - 1;
        positions[i * 3 + 2] = Math.random() * 2 - 1;
    }

    gameState.particleGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const pMaterial = new THREE.PointsMaterial({ color: 0xfffafa, size: 0.2 });
    gameState.particles = new THREE.Points(gameState.particleGeometry, pMaterial);
    gameState.scene.add(gameState.particles);
    gameState.particles.visible = false;
}

function doExplosionLogic() {
    if (!gameState.particles.visible) return;

    const positions = gameState.particleGeometry.attributes.position.array;
    for (let i = 0; i < PARTICLE_COUNT * 3; i += 3) {
        positions[i] *= gameState.explosionPower;
        positions[i + 1] *= gameState.explosionPower;
        positions[i + 2] *= gameState.explosionPower;
    }

    if (gameState.explosionPower > EXPLOSION_MIN_POWER) {
        gameState.explosionPower -= EXPLOSION_DECAY;
    } else {
        gameState.particles.visible = false;
    }

    gameState.particleGeometry.attributes.position.needsUpdate = true;
}

function explode() {
    gameState.particles.position.set(gameState.capivara.position.x, 2, 4.8);

    const positions = [];
    for (let i = 0; i < PARTICLE_COUNT; i++) {
        positions.push(
            -0.2 + Math.random() * 0.4,
            -0.2 + Math.random() * 0.4,
            -0.2 + Math.random() * 0.4
        );
    }

    gameState.particleGeometry.setAttribute(
        'position',
        new THREE.Float32BufferAttribute(positions, 3)
    );
    gameState.explosionPower = EXPLOSION_RESET_POWER;
    gameState.particles.visible = true;
}

// === Pulo ===

function updateJump() {
    if (!gameState.jumping) return;

    gameState.capivara.position.y += gameState.bounceValue;
    gameState.bounceValue -= GRAVITY;

    if (gameState.capivara.position.y <= HERO_BASE_Y) {
        gameState.capivara.position.y = HERO_BASE_Y;
        gameState.jumping = false;
        gameState.bounceValue = 0;
    }
}

// === Luzes ===

function addLight() {
    // Luz hemisferica: ceu azulado + chao verde escuro
    const hemisphereLight = new THREE.HemisphereLight(0x8EC8E8, 0x3A5F0B, 0.6);
    gameState.scene.add(hemisphereLight);

    // Ambiente geral suave
    const ambientLight = new THREE.AmbientLight(0xFFF5E6, 0.4);
    gameState.scene.add(ambientLight);

    // Sol principal - luz dourada quente
    gameState.sun = new THREE.DirectionalLight(0xFFE4B5, 2.5);
    gameState.sun.position.set(12, 8, -7);
    gameState.sun.castShadow = true;
    gameState.scene.add(gameState.sun);

    gameState.sun.shadow.mapSize.width = 2048;
    gameState.sun.shadow.mapSize.height = 2048;
    gameState.sun.shadow.camera.near = 0.5;
    gameState.sun.shadow.camera.far = 50;
    gameState.sun.shadow.camera.left = -10;
    gameState.sun.shadow.camera.right = 10;
    gameState.sun.shadow.camera.top = 10;
    gameState.sun.shadow.camera.bottom = -10;
    gameState.sun.shadow.bias = -0.005;

    // Luz de preenchimento (fill light) - azulada, do lado oposto
    const fillLight = new THREE.DirectionalLight(0xB0D4F1, 0.8);
    fillLight.position.set(-8, 4, 5).normalize();
    gameState.scene.add(fillLight);
}

// === Nuvens ===

function createCloudPuff() {
    const geometry = new THREE.SphereGeometry(1, 7, 5);
    const material = new THREE.MeshStandardMaterial({
        color: 0xFFFFFF,
        flatShading: true,
        transparent: true,
        opacity: 0.85,
    });
    return new THREE.Mesh(geometry, material);
}

function createCloud() {
    const cloud = new THREE.Group();
    const puffCount = 3 + Math.floor(Math.random() * 3);

    for (let i = 0; i < puffCount; i++) {
        const puff = createCloudPuff();
        const scale = 0.6 + Math.random() * 0.8;
        puff.scale.set(scale * 1.5, scale * 0.6, scale);
        puff.position.set(
            (i - puffCount / 2) * 1.2 + Math.random() * 0.5,
            Math.random() * 0.3,
            Math.random() * 0.5
        );
        cloud.add(puff);
    }

    return cloud;
}

function addClouds() {
    for (let i = 0; i < CLOUD_COUNT; i++) {
        const cloud = createCloud();
        const angle = (i / CLOUD_COUNT) * Math.PI * 2;
        const radius = CLOUD_SPHERE_RADIUS + Math.random() * 20;
        const height = 25 + Math.random() * 35;

        cloud.position.set(
            Math.cos(angle) * radius,
            height,
            Math.sin(angle) * radius
        );

        cloud.rotation.y = Math.random() * Math.PI;
        const cloudScale = 3 + Math.random() * 4;
        cloud.scale.set(cloudScale, cloudScale * 0.5, cloudScale);
        cloud.lookAt(0, cloud.position.y, 0);

        gameState.scene.add(cloud);
    }
}

// === Sol visual ===

function addSunDisc() {
    const sunGeometry = new THREE.SphereGeometry(5, 16, 16);
    const sunMaterial = new THREE.MeshBasicMaterial({
        color: 0xFFF4CC,
    });
    const sunMesh = new THREE.Mesh(sunGeometry, sunMaterial);
    sunMesh.position.set(70, 40, -50);
    gameState.scene.add(sunMesh);

    // Halo em volta do sol
    const haloGeometry = new THREE.SphereGeometry(8, 16, 16);
    const haloMaterial = new THREE.MeshBasicMaterial({
        color: 0xFFE8A0,
        transparent: true,
        opacity: 0.3,
    });
    const halo = new THREE.Mesh(haloGeometry, haloMaterial);
    halo.position.copy(sunMesh.position);
    gameState.scene.add(halo);
}

// === Estrelas ===

function addStars() {
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(STAR_COUNT * 3);
    const sizes = new Float32Array(STAR_COUNT);

    for (let i = 0; i < STAR_COUNT; i++) {
        // Distribui estrelas na metade superior de uma esfera
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.random() * Math.PI * 0.45; // Apenas acima do horizonte
        const r = STAR_SPHERE_RADIUS;

        positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
        positions[i * 3 + 1] = r * Math.cos(phi); // Sempre positivo (acima)
        positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

        sizes[i] = 0.5 + Math.random() * 1.5;
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));

    gameState.starsMaterial = new THREE.PointsMaterial({
        color: 0xffffff,
        size: 1.2,
        sizeAttenuation: true,
        transparent: true,
        opacity: 0,
    });

    gameState.stars = new THREE.Points(geometry, gameState.starsMaterial);
    gameState.scene.add(gameState.stars);
}

function updateStarsOpacity(score) {
    if (!gameState.starsMaterial) return;

    if (score < SKY_TRANSITION_START_SCORE) {
        gameState.starsMaterial.opacity = 0;
        return;
    }

    const skyIndex = gameState.currentSkyIndex;
    const progress = gameState.transitionIndex / SKY_TRANSITION_STEPS;

    // skyColors: [blue(0), orange(1), night(2)]
    // transition 0: blue → orange  => sem estrelas
    // transition 1: orange → night => fade in
    // transition 2: night → blue   => fade out
    if (skyIndex === 1) {
        gameState.starsMaterial.opacity = progress;
    } else if (skyIndex === 2) {
        gameState.starsMaterial.opacity = 1 - progress;
    } else {
        gameState.starsMaterial.opacity = 0;
    }
}

// === Heroi ===

function addHero(modelUrl) {
    const loader = new GLTFLoader();

    loader.load(modelUrl, function (gltf) {
        if (gameState.capivara) {
            gameState.scene.remove(gameState.capivara);
            gameState.capivara = null;
        }

        gameState.capivara = gltf.scene;

        if (gltf.animations && gltf.animations.length) {
            if (gameState.mixer) {
                gameState.mixer.stopAllAction();
            }
            gameState.mixer = new THREE.AnimationMixer(gameState.capivara);
            gltf.animations.forEach((clip) => {
                gameState.mixer.clipAction(clip).play();
            });
            gameState.mixer.timeScale = 0;
        }

        gameState.capivara.scale.set(0.2, 0.2, 0.2);
        gameState.capivara.position.set(0, 2, 5);
        gameState.capivara.rotation.y = Math.PI;
        gameState.scene.add(gameState.capivara);
    }, undefined, function (error) {
        console.error('Erro ao carregar modelo:', error);
    });
}

// Loop de animacao do menu
function menuAnimate() {
    requestAnimationFrame(menuAnimate);
    if (gameState.mixer) {
        gameState.mixer.update(gameState.clock.getDelta());
    }
    gameState.renderer.render(gameState.scene, gameState.camera);
}
menuAnimate();

// === Handlers de skin (data-driven) ===

Object.entries(SKIN_URLS).forEach(([skinClass, modelUrl]) => {
    document.querySelectorAll(`.${skinClass}`).forEach(button => {
        button.addEventListener("click", () => addHero(modelUrl));
    });
});

// === Mundo ===

function createGrassTexture() {
    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    // Base verde rica
    ctx.fillStyle = '#3D6B1E';
    ctx.fillRect(0, 0, size, size);

    // Camada de variacao escura (terra)
    for (let i = 0; i < 200; i++) {
        const x = Math.random() * size;
        const y = Math.random() * size;
        const r = Math.random() * 25 + 8;
        ctx.fillStyle = `rgba(${Math.floor(Math.random() * 20 + 35)}, ${Math.floor(Math.random() * 25 + 50)}, ${Math.floor(Math.random() * 10 + 5)}, 0.25)`;
        ctx.beginPath();
        ctx.ellipse(x, y, r, r * 0.7, Math.random() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
    }

    // Manchas claras (sol batendo)
    for (let i = 0; i < 100; i++) {
        const x = Math.random() * size;
        const y = Math.random() * size;
        const r = Math.random() * 20 + 5;
        ctx.fillStyle = `rgba(${Math.floor(Math.random() * 20 + 80)}, ${Math.floor(Math.random() * 30 + 130)}, ${Math.floor(Math.random() * 10 + 20)}, 0.15)`;
        ctx.beginPath();
        ctx.ellipse(x, y, r, r * 0.5, Math.random() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
    }

    // Folhas de grama (mais densas e variadas)
    for (let i = 0; i < 8000; i++) {
        const x = Math.random() * size;
        const y = Math.random() * size;
        const h = Math.random() * 14 + 3;
        const brightness = Math.random();
        const r = Math.floor(30 + brightness * 40);
        const g = Math.floor(70 + brightness * 80);
        const b = Math.floor(5 + brightness * 15);
        ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${0.5 + brightness * 0.3})`;
        ctx.lineWidth = Math.random() * 1.5 + 0.3;
        ctx.beginPath();
        ctx.moveTo(x, y);
        const bend = (Math.random() - 0.5) * 4;
        ctx.quadraticCurveTo(x + bend * 0.5, y - h * 0.5, x + bend, y - h);
        ctx.stroke();
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(10, 10);
    return texture;
}

function addWorld() {
    const sphereGeometry = new THREE.SphereGeometry(WORLD_RADIUS, SPHERE_SIDES, SPHERE_TIERS);
    const grassTexture = createGrassTexture();
    const sphereMaterial = new THREE.MeshStandardMaterial({
        map: grassTexture,
        color: 0x7BAA40,
        roughness: 0.9,
        metalness: 0.0,
    });

    const vertexVector = new THREE.Vector3();
    const nextVertexVector = new THREE.Vector3();
    let firstVertexVector = new THREE.Vector3();
    const offset = new THREE.Vector3();
    const positions = sphereGeometry.attributes.position.array;

    for (let j = 1; j < SPHERE_TIERS - 2; j++) {
        for (let i = 0; i < SPHERE_SIDES; i++) {
            const vertexIndex = (j * SPHERE_SIDES) + 1;
            const index = (i + vertexIndex) * 3;
            vertexVector.set(positions[index], positions[index + 1], positions[index + 2]);

            if (j % 2 !== 0) {
                if (i === 0) {
                    firstVertexVector = vertexVector.clone();
                }
                const nextIndex = ((i + 1) % SPHERE_SIDES + vertexIndex) * 3;
                nextVertexVector.set(positions[nextIndex], positions[nextIndex + 1], positions[nextIndex + 2]);

                if (i === SPHERE_SIDES - 1) {
                    nextVertexVector.copy(firstVertexVector);
                }

                const lerpValue = (Math.random() * (0.75 - 0.25)) + 0.25;
                vertexVector.lerp(nextVertexVector, lerpValue);
            }

            const heightValue = (Math.random() * SPHERE_MAX_HEIGHT) - (SPHERE_MAX_HEIGHT / 2);
            offset.copy(vertexVector).normalize().multiplyScalar(heightValue);

            positions[index] += offset.x;
            positions[index + 1] += offset.y;
            positions[index + 2] += offset.z;
        }
    }

    sphereGeometry.attributes.position.needsUpdate = true;

    gameState.rollingGroundSphere = new THREE.Mesh(sphereGeometry, sphereMaterial);
    gameState.rollingGroundSphere.receiveShadow = true;
    gameState.rollingGroundSphere.castShadow = true;
    gameState.rollingGroundSphere.rotation.z = -Math.PI / 2;
    gameState.scene.add(gameState.rollingGroundSphere);

    gameState.rollingGroundSphere.position.y = -24;
    gameState.rollingGroundSphere.position.z = 2;

    addWorldTreesWithSafeZone();
}

// === Dificuldade ===

function updateDifficulty() {
    for (const tier of DIFFICULTY_TIERS) {
        if (gameState.score > tier.score) {
            gameState.rollingSpeed = tier.speed;
            if (tier.interval !== undefined) {
                gameState.releaseInterval = tier.interval;
            }
        }
    }
}

// === Game Loop ===

function update() {
    if (!gameState.capivara) {
        requestAnimationFrame(update);
        return;
    }

    if (gameState.hasCollided) {
        stopGame();
        return;
    }

    if (gameState.isPaused) {
        gameState.mixer.timeScale = 0;
        return;
    }

    gameState.mixer.timeScale = 1;

    updateDifficulty();

    gameState.rollingGroundSphere.rotation.x += gameState.rollingSpeed;

    updateSkyColor(gameState.score);
    updateStarsOpacity(gameState.score);
    updateJump();

    // Movimento lateral mais responsivo (0.25 em vez de 0.1)
    gameState.capivara.position.x += (gameState.currentLane - gameState.capivara.position.x) * LANE_LERP_FACTOR;

    if (gameState.clock.getElapsedTime() > gameState.releaseInterval) {
        gameState.clock.start();
        addPathTree();
        if (!gameState.hasCollided) {
            gameState.score += SCORE_INCREMENT;
            gameState.scoreText.innerHTML = gameState.score.toString();
        }
    }

    doTreeLogic();
    doExplosionLogic();
    render();
    requestAnimationFrame(update);
}

function render() {
    gameState.renderer.render(gameState.scene, gameState.camera);
}

function onWindowResize() {
    gameState.sceneHeight = window.innerHeight;
    gameState.sceneWidth = window.innerWidth;
    gameState.renderer.setSize(gameState.sceneWidth, gameState.sceneHeight);
    gameState.camera.aspect = gameState.sceneWidth / gameState.sceneHeight;
    gameState.camera.updateProjectionMatrix();
}

// === Pausa ===

function togglePause() {
    if (isRebinding()) return;

    pauseButton.classList.remove('playing');
    pauseButton.classList.add('paused');
    gameState.isPaused = !gameState.isPaused;

    if (gameState.isPaused) {
        disableControls();
    } else {
        // Despausando: inicia countdown
        pauseButton.removeEventListener("click", togglePause);
        disableControls();
        startCountdown(() => {
            gameState.isPaused = false;
            enableControls();
            update();
            pauseButton.classList.add('playing');
            pauseButton.classList.remove('paused');
            pauseButton.addEventListener("click", togglePause);
        });
    }
}

function startCountdown(callback) {
    let index = 0;
    countdownElement.style.display = "block";
    countdownElement.textContent = COUNTDOWN_NUMBERS[index];

    const interval = setInterval(() => {
        index++;
        if (index < COUNTDOWN_NUMBERS.length) {
            countdownElement.textContent = COUNTDOWN_NUMBERS[index];
        } else {
            clearInterval(interval);
            countdownElement.style.display = "none";
            callback();
        }
    }, COUNTDOWN_INTERVAL_MS);
}

// === Game Over e Restart ===

function stopGame() {
    explode();
    gameState.mixer.timeScale = 0;
    pauseButton.removeEventListener("click", togglePause);
    disableControls();

    const currentScore = gameState.score;
    const maxScoreEl = document.getElementById("score-maximo");
    const maxScore = parseInt(maxScoreEl.innerHTML, 10) || 0;

    if (currentScore > maxScore) {
        maxScoreEl.innerHTML = currentScore;
    }

    document.getElementById("gameOverMenu").style.display = "flex";
    document.getElementById("restartButton").onclick = restartGame;
}

function restartGame() {
    normalCameraPosition();

    gameState.currentLane = MIDDLE_LANE;
    gameState.score = 0;
    gameState.scoreText.innerHTML = "0";
    gameState.hasCollided = false;
    gameState.rollingGroundSphere.rotation.x += 2;
    gameState.rollingSpeed = INITIAL_ROLLING_SPEED;
    gameState.currentSkyIndex = 0;
    gameState.transitionIndex = 0;
    gameState.renderer.setClearColor(SKY_COLORS_HEX[0], 1);
    if (gameState.scene.fog) gameState.scene.fog.color.set(SKY_COLORS_HEX[0]);
    if (gameState.starsMaterial) gameState.starsMaterial.opacity = 0;
    gameState.mixer.timeScale = 1;
    pauseButton.addEventListener("click", togglePause);
    enableControls();

    document.getElementById("gameOverMenu").style.display = "none";

    setTimeout(() => {
        update();
    }, 100);
}

// === Logica das arvores ===

function doTreeLogic() {
    const treePos = new THREE.Vector3();
    const treesToRemove = [];

    treesInPath.forEach(function (oneTree) {
        treePos.setFromMatrixPosition(oneTree.matrixWorld);

        if (treePos.z > TREE_OUT_OF_VIEW_Z && oneTree.visible) {
            treesToRemove.push(oneTree);
        } else if (oneTree.visible) {
            if (treePos.distanceTo(gameState.capivara.position) <= COLLISION_DISTANCE) {
                gameState.hasCollided = true;
            }
        }
    });

    treesToRemove.forEach(function (oneTree) {
        const fromWhere = treesInPath.indexOf(oneTree);
        if (fromWhere > -1) {
            treesInPath.splice(fromWhere, 1);
            treesPool.push(oneTree);
            oneTree.visible = false;
        }
    });
}

// === UI de configuracao de controles ===

function setupControlsUI() {
    // Renderiza os botoes de configuracao nos menus
    document.querySelectorAll('.controls-config').forEach(container => {
        renderControlsButtons(container);
    });

    // Botao de reset
    document.querySelectorAll('.reset-controls-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            resetBindings();
            document.querySelectorAll('.controls-config').forEach(container => {
                renderControlsButtons(container);
            });
        });
    });
}

function renderControlsButtons(container) {
    container.innerHTML = '';
    const bindings = getBindings();

    for (const [action, keys] of Object.entries(bindings)) {
        const row = document.createElement('div');
        row.className = 'flex items-center justify-between gap-2 py-1';

        const label = document.createElement('span');
        label.className = 'text-sm';
        label.textContent = ACTION_LABELS[action] || action;

        const keysContainer = document.createElement('div');
        keysContainer.className = 'flex gap-1';

        keys.forEach((key, slotIndex) => {
            const keyBtn = document.createElement('button');
            keyBtn.className = 'btn btn-xs btn-outline min-w-[40px]';
            keyBtn.textContent = getKeyDisplayName(key);
            keyBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                keyBtn.textContent = '...';
                keyBtn.classList.add('btn-warning');
                startRebind(action, slotIndex, (success) => {
                    if (success) {
                        document.querySelectorAll('.controls-config').forEach(c => {
                            renderControlsButtons(c);
                        });
                    } else {
                        keyBtn.textContent = getKeyDisplayName(key);
                        keyBtn.classList.remove('btn-warning');
                    }
                });
            });
            keysContainer.appendChild(keyBtn);
        });

        row.appendChild(label);
        row.appendChild(keysContainer);
        container.appendChild(row);
    }
}

// Exports necessarios para trees.js
export { gameState };
