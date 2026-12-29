import * as THREE from 'three';
import { criarTerra } from './espaco.js';
import {
    WORLD_RADIUS,
    PATH_HALF_WIDTH,
    STAR_COUNT,
    STAR_SPHERE_RADIUS,
    CLOUD_COUNT,
    SKY_COLORS_HEX,
    FOG_DENSITY,
} from './constants.js';

// Cenário: a colina onde a capivara corre, o rio em volta e a luz do dia.
// A hora muda com a pontuação: fim de tarde, crepúsculo, noite e de volta.
// O outro cenário é a Lua, onde muda a cor da nebulosa.

const cor = (hex) => new THREE.Color(hex);

const HORAS = {
    rio: [
        { topo: cor(0x4f8fb3), meio: cor(0xf4b680), horizonte: cor(SKY_COLORS_HEX[0]), rio: cor(0x3f7f86), margem: cor(0x7d7a5c), luz: cor(0xffd6a3), forca: 2.7, ambiente: 1.25, sol: 1 },
        { topo: cor(0x40336b), meio: cor(0xc75a7b), horizonte: cor(SKY_COLORS_HEX[1]), rio: cor(0x57476f), margem: cor(0x5a3b58), luz: cor(0xffa273), forca: 2.2, ambiente: 1.1, sol: 0.9 },
        { topo: cor(0x0b1230), meio: cor(0x1f2f5e), horizonte: cor(SKY_COLORS_HEX[2]), rio: cor(0x14264a), margem: cor(0x1a2744), luz: cor(0xa9c0ff), forca: 1.7, ambiente: 1.0, sol: 0.35 },
    ],
    espaco: [
        { topo: cor(0x070617), meio: cor(0x1c1440), horizonte: cor(0x4d3f80), rio: cor(0x6f6892), margem: cor(0x33294f), luz: cor(0xfff0dd), forca: 2.7, ambiente: 1.15, sol: 1 },
        { topo: cor(0x03101c), meio: cor(0x0b3247), horizonte: cor(0x2f7482), rio: cor(0x587c8b), margem: cor(0x1b4252), luz: cor(0xe6f6ff), forca: 2.5, ambiente: 1.1, sol: 0.9 },
        { topo: cor(0x14051d), meio: cor(0x4c1646), horizonte: cor(0x9a4872), rio: cor(0x86607f), margem: cor(0x5a2850), luz: cor(0xffd9d0), forca: 2.5, ambiente: 1.1, sol: 0.9 },
    ],
};

let cenario = 'rio';

const DIRECAO_SOL = new THREE.Vector3(-0.2, 0.05, -1).normalize();
const NIVEL_DO_RIO = -6;
const HERO_Z = 5;
const FATIAS_DE_CAPIM = 16;
// Além deste ângulo a própria colina esconde o capim
const ALCANCE_DO_CAPIM = Math.cos(THREE.MathUtils.degToRad(58));

const uniforms = {
    topo: { value: HORAS.rio[0].topo.clone() },
    meio: { value: HORAS.rio[0].meio.clone() },
    horizonte: { value: HORAS.rio[0].horizonte.clone() },
    rio: { value: HORAS.rio[0].rio.clone() },
    margem: { value: HORAS.rio[0].margem.clone() },
    sol: { value: 1 },
    direcaoSol: { value: DIRECAO_SOL },
    tempo: { value: 0 },
    clarao: { value: new THREE.Color(1, 0.72, 0.38) },
};

let cena;
let luzSol;
let luzAmbiente;
let estrelas;
let nuvens;
let terra;
let colina;
let fatias = [];
const garcas = [];
// O que só aparece em cada cenário
const soDo = { rio: [], espaco: [] };

export function criarCenario(scene) {
    cena = scene;
    scene.fog = new THREE.FogExp2(SKY_COLORS_HEX[0], FOG_DENSITY);
    criarCeu();
    criarRio();
    criarMargem();
    criarNuvens();
    criarEstrelas();
    criarGarcas();
    criarLuzes();
    criarPlanicie();
    criarEstrelasBaixas();
    terra = criarTerra();
    cena.add(terra);
    soDo.espaco.push(terra);
    posicionarTerra(false);
}

function criarCeu() {
    const material = new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms,
        vertexShader: `
            varying vec3 vDir;
            void main() {
                vDir = position;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }`,
        fragmentShader: `
            uniform vec3 topo, meio, horizonte, direcaoSol, clarao;
            uniform float sol;
            varying vec3 vDir;
            void main() {
                vec3 d = normalize(vDir);
                float h = max(d.y, 0.0);
                vec3 c = mix(horizonte, meio, smoothstep(0.0, 0.16, h));
                c = mix(c, topo, smoothstep(0.1, 0.55, h));
                float a = distance(d, direcaoSol);
                c += clarao * exp(-a * 5.0) * 0.35 * sol;
                c = mix(c, vec3(1.0, 0.95, 0.8), (1.0 - smoothstep(0.085, 0.092, a)) * sol);
                gl_FragColor = vec4(c, 1.0);
                #include <colorspace_fragment>
            }`,
    });
    const ceu = new THREE.Mesh(new THREE.SphereGeometry(600, 32, 24), material);
    // Depois do resto: só pinta o que ficou à vista
    ceu.renderOrder = 2;
    cena.add(ceu);
}

function criarRio() {
    const material = new THREE.ShaderMaterial({
        fog: false,
        uniforms,
        vertexShader: `
            varying vec3 vMundo;
            void main() {
                vec4 m = modelMatrix * vec4(position, 1.0);
                vMundo = m.xyz;
                gl_Position = projectionMatrix * viewMatrix * m;
            }`,
        fragmentShader: `
            uniform vec3 rio, horizonte, direcaoSol;
            uniform float tempo, sol;
            varying vec3 vMundo;
            float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
            float ruido(vec2 p) {
                vec2 i = floor(p), f = fract(p);
                f = f * f * (3.0 - 2.0 * f);
                return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.0), f.x), f.y);
            }
            void main() {
                float dist = length(vMundo.xz);
                vec3 c = mix(rio, horizonte, smoothstep(30.0, 260.0, dist) * 0.65);
                float onda = ruido(vec2(vMundo.x * 0.12, vMundo.z * 0.55 + tempo * 0.5));
                c *= 1.0 + (onda - 0.5) * 0.34;
                // Caminho de luz do sol na água
                vec2 dir = normalize(vMundo.xz);
                float alinhado = dot(dir, normalize(direcaoSol.xz));
                float faixa = smoothstep(0.965, 1.0, alinhado);
                float brilho = smoothstep(0.42, 0.72, ruido(vec2(vMundo.x * 0.35, vMundo.z * 0.9 - tempo * 0.8)));
                c += vec3(1.0, 0.78, 0.48) * faixa * (0.18 + brilho * 0.6) * sol;
                gl_FragColor = vec4(c, 1.0);
                #include <colorspace_fragment>
            }`,
    });
    const rio = new THREE.Mesh(new THREE.CircleGeometry(400, 48), material);
    rio.rotation.x = -Math.PI / 2;
    rio.position.y = NIVEL_DO_RIO;
    rio.renderOrder = 1;
    cena.add(rio);
    soDo.rio.push(rio);
}

// Mata da outra margem: uma faixa recortada em volta de tudo.
function criarMargem() {
    const passos = 360;
    const raio = 270;
    const pontos = [];
    const indices = [];
    for (let i = 0; i <= passos; i++) {
        const a = (i / passos) * Math.PI * 2;
        const altura = 9 + Math.sin(a * 7) * 3 + Math.sin(a * 23 + 1) * 1.6 + Math.sin(a * 61) * 0.9 + Math.sin(a * 140) * 0.6;
        const x = Math.sin(a) * raio;
        const z = Math.cos(a) * raio;
        pontos.push(x, NIVEL_DO_RIO - 1, z, x, NIVEL_DO_RIO + altura, z);
        if (i < passos) {
            const b = i * 2;
            indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
        }
    }
    const geometria = new THREE.BufferGeometry();
    geometria.setAttribute('position', new THREE.Float32BufferAttribute(pontos, 3));
    geometria.setIndex(indices);
    const material = new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        fog: false,
        uniforms,
        vertexShader: `
            varying float vY;
            void main() { vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `
            uniform vec3 margem, horizonte;
            varying float vY;
            void main() {
                gl_FragColor = vec4(mix(horizonte, margem, 0.55 + clamp(vY / 14.0, 0.0, 0.35)), 1.0);
                #include <colorspace_fragment>
            }`,
    });
    cena.add(new THREE.Mesh(geometria, material));
}

function criarNuvens() {
    const geometria = new THREE.IcosahedronGeometry(1, 1);
    const material = new THREE.MeshLambertMaterial({ color: 0xfff1de, emissive: 0xf2b48c, emissiveIntensity: 0.55, flatShading: true, fog: false });
    const porNuvem = 5;
    nuvens = new THREE.InstancedMesh(geometria, material, CLOUD_COUNT * porNuvem);
    const peca = new THREE.Object3D();
    let n = 0;
    for (let i = 0; i < CLOUD_COUNT; i++) {
        const a = (i / CLOUD_COUNT) * Math.PI * 2 + Math.random() * 0.3;
        const raio = 190 + Math.random() * 40;
        const y = 26 + Math.random() * 40;
        for (let j = 0; j < porNuvem; j++) {
            const lado = (j - 2) * 6.5 + Math.random() * 2;
            const t = 7 - Math.abs(j - 2) * 1.8 + Math.random();
            peca.position.set(
                Math.sin(a) * raio + Math.cos(a) * lado,
                y,
                Math.cos(a) * raio - Math.sin(a) * lado
            );
            peca.scale.set(t, t * 0.42, t);
            peca.updateMatrix();
            nuvens.setMatrixAt(n++, peca.matrix);
        }
    }
    cena.add(nuvens);
    soDo.rio.push(nuvens);
}

function criarEstrelas() {
    const pontos = [];
    for (let i = 0; i < STAR_COUNT; i++) {
        const a = Math.random() * Math.PI * 2;
        const altura = 0.12 + Math.random() * 0.88;
        const r = Math.sqrt(1 - altura * altura);
        pontos.push(Math.cos(a) * r * STAR_SPHERE_RADIUS, altura * STAR_SPHERE_RADIUS, Math.sin(a) * r * STAR_SPHERE_RADIUS);
    }
    const geometria = new THREE.BufferGeometry();
    geometria.setAttribute('position', new THREE.Float32BufferAttribute(pontos, 3));
    estrelas = new THREE.Points(geometria, new THREE.PointsMaterial({
        color: 0xfff4df, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false,
    }));
    cena.add(estrelas);
}

// Na Lua não há ar: as estrelas descem até o horizonte
function criarEstrelasBaixas() {
    const pontos = [];
    for (let i = 0; i < STAR_COUNT * 2; i++) {
        const a = Math.random() * Math.PI * 2;
        const altura = Math.pow(Math.random(), 1.5) * 0.7;
        const r = Math.sqrt(1 - altura * altura);
        pontos.push(Math.cos(a) * r * STAR_SPHERE_RADIUS, altura * STAR_SPHERE_RADIUS, Math.sin(a) * r * STAR_SPHERE_RADIUS);
    }
    const geometria = new THREE.BufferGeometry();
    geometria.setAttribute('position', new THREE.Float32BufferAttribute(pontos, 3));
    const baixas = new THREE.Points(geometria, new THREE.PointsMaterial({
        color: 0xf3f0ff, size: 1.8, sizeAttenuation: false, transparent: true, opacity: 0.85, fog: false, depthWrite: false,
    }));
    cena.add(baixas);
    soDo.espaco.push(baixas);
}

// Planície lunar no lugar do rio, com crateras até o horizonte
function criarPlanicie() {
    const material = new THREE.ShaderMaterial({
        fog: false,
        uniforms,
        vertexShader: `
            varying vec3 vMundo;
            void main() {
                vec4 m = modelMatrix * vec4(position, 1.0);
                vMundo = m.xyz;
                gl_Position = projectionMatrix * viewMatrix * m;
            }`,
        fragmentShader: `
            uniform vec3 rio, horizonte;
            varying vec3 vMundo;
            float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
            float cratera(vec2 p) {
                vec2 i = floor(p);
                vec2 d = fract(p) - (0.35 + 0.3 * vec2(h(i), h(i + 7.0)));
                float r = 0.1 + 0.2 * h(i + 3.0);
                float k = length(d) / r;
                float lado = dot(d / max(length(d), 0.001), vec2(-0.8, -0.6));
                float dentro = 1.0 - smoothstep(0.82, 1.0, k);
                float borda = smoothstep(0.82, 1.0, k) - smoothstep(1.0, 1.35, k);
                return dentro * (-0.2 - lado * 0.16) + borda * (0.1 + lado * 0.14);
            }
            void main() {
                float dist = length(vMundo.xz);
                vec3 c = rio * (1.0 + cratera(vMundo.xz / 26.0) + cratera(vMundo.xz / 11.0 + 5.3) * 0.6);
                c = mix(c, horizonte, smoothstep(25.0, 230.0, dist) * 0.7);
                gl_FragColor = vec4(c, 1.0);
                #include <colorspace_fragment>
            }`,
    });
    const planicie = new THREE.Mesh(new THREE.CircleGeometry(400, 48), material);
    planicie.rotation.x = -Math.PI / 2;
    planicie.position.y = NIVEL_DO_RIO;
    planicie.renderOrder = 1;
    cena.add(planicie);
    soDo.espaco.push(planicie);
}

// A câmera do menu e a da partida olham para lados opostos: a Terra acompanha
export function posicionarTerra(naPartida, emPe) {
    if (naPartida) terra.position.set(84, 30, -300);
    // Em pé ela fica ao lado do capacete, fora de trás do título
    else if (emPe) terra.position.set(-74, 17, 300);
    else terra.position.set(-74, 36, 300);
    terra.lookAt(0, 3, HERO_Z);
    terra.rotateZ(0.25);
}

// Garças voltando para a mata no fim do dia.
function criarGarcas() {
    const material = new THREE.MeshBasicMaterial({ color: 0xfffaf0, side: THREE.DoubleSide, fog: false });
    const asa = new THREE.BufferGeometry();
    asa.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.35, 0, 0, 0.35, 1.9, 0, 0.1], 3));
    for (let i = 0; i < 5; i++) {
        const garca = new THREE.Group();
        const direita = new THREE.Mesh(asa, material);
        const esquerda = new THREE.Mesh(asa, material);
        esquerda.scale.x = -1;
        garca.add(direita, esquerda);
        garca.userData = { direita, esquerda, fase: i * 0.7, x: i * 3.4 - (i % 2) * 1.2, y: 5 + (i % 3) * 1.3 };
        garcas.push(garca);
        cena.add(garca);
        soDo.rio.push(garca);
    }
}

function criarLuzes() {
    luzAmbiente = new THREE.HemisphereLight(0xffe9cf, 0x6b6a34, HORAS.rio[0].ambiente);
    cena.add(luzAmbiente);

    luzSol = new THREE.DirectionalLight(HORAS.rio[0].luz, HORAS.rio[0].forca);
    luzSol.position.set(-9, 11, -3);
    luzSol.target.position.set(0, 1, 1);
    luzSol.castShadow = true;
    luzSol.shadow.mapSize.set(1024, 1024);
    Object.assign(luzSol.shadow.camera, { near: 0.5, far: 45, left: -14, right: 14, top: 14, bottom: -14 });
    luzSol.shadow.bias = -0.002;
    luzSol.shadow.normalBias = 0.03;
    cena.add(luzSol, luzSol.target);

    // Preenchimento por trás da câmera, para a capivara não virar silhueta
    const preenchimento = new THREE.DirectionalLight(0xffdcc0, 0.75);
    preenchimento.position.set(4, 5, 9);
    cena.add(preenchimento);
}

export function mudarCenario(nome) {
    cenario = nome;
    for (const [lugar, objetos] of Object.entries(soDo)) {
        for (const objeto of objetos) objeto.visible = lugar === nome;
    }
    const naLua = nome === 'espaco';
    uniforms.clarao.value.set(...(naLua ? [0.62, 0.55, 0.95] : [1, 0.72, 0.38]));
    luzAmbiente.color.set(naLua ? 0xd9d6ff : 0xffe9cf);
    luzAmbiente.groundColor.set(naLua ? 0x4a4468 : 0x6b6a34);
    cena.fog.density = naLua ? FOG_DENSITY * 0.7 : FOG_DENSITY;
    colina.geometry.setAttribute('color', colina.userData.cores[nome]);
    colina.userData.trilha.material.map = colina.userData.trilhas[nome];
    definirHora(0, 0);
}

// Mistura a hora `de` com a hora seguinte; t vai de 0 a 1.
export function definirHora(de, t) {
    const horas = HORAS[cenario];
    const a = horas[de % horas.length];
    const b = horas[(de + 1) % horas.length];
    for (const nome of ['topo', 'meio', 'horizonte', 'rio', 'margem']) {
        uniforms[nome].value.lerpColors(a[nome], b[nome], t);
    }
    uniforms.sol.value = THREE.MathUtils.lerp(a.sol, b.sol, t);
    cena.fog.color.copy(uniforms.horizonte.value);
    luzSol.color.lerpColors(a.luz, b.luz, t);
    luzSol.intensity = THREE.MathUtils.lerp(a.forca, b.forca, t);
    luzAmbiente.intensity = THREE.MathUtils.lerp(a.ambiente, b.ambiente, t);

    nuvens.material.emissive.copy(uniforms.meio.value);

    const NOITE = 2;
    estrelas.material.opacity = de === NOITE ? 1 - t : (de + 1) % horas.length === NOITE ? t : 0;
}

export function ligarSombra(ligada) {
    luzSol.castShadow = ligada;
}

const daCamera = new THREE.Vector3();
const daFatia = new THREE.Vector3();

export function esconderCapimDeTras(camera) {
    daCamera.copy(camera.position).sub(colina.position).normalize();
    for (const fatia of fatias) {
        daFatia.copy(fatia.userData.direcao).applyQuaternion(colina.quaternion);
        fatia.visible = daFatia.dot(daCamera) > ALCANCE_DO_CAPIM;
    }
}

export function animarCenario(segundos) {
    uniforms.tempo.value = segundos;
    for (const g of garcas) {
        const { direita, esquerda, fase, x, y } = g.userData;
        const volta = ((segundos * 2.2 + 60) % 150) - 75;
        g.position.set(volta + x, y + Math.sin(segundos + fase) * 0.4, -62 - x * 0.6);
        g.rotation.y = -Math.PI / 2;
        const bater = Math.sin(segundos * 5 + fase) * 0.55;
        direita.rotation.z = bater;
        esquerda.rotation.z = -bater;
    }
}

// === Chão ===

function ruidoSuave(x, y, z) {
    return (Math.sin(x * 1.7 + z * 0.9) + Math.sin(y * 2.3 - x * 0.6) + Math.sin(z * 1.9 + y * 1.1)) / 3;
}

export function criarColina() {
    const geometria = new THREE.SphereGeometry(WORLD_RADIUS, 110, 90).toNonIndexed();
    const pos = geometria.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i);
        // O eixo dos polos é o Y da esfera; perto de zero fica a trilha
        const fora = THREE.MathUtils.smoothstep(Math.abs(v.y), PATH_HALF_WIDTH + 0.3, PATH_HALF_WIDTH + 4);
        v.multiplyScalar(1 + (ruidoSuave(v.x, v.y, v.z) * 0.22 * fora) / WORLD_RADIUS);
        pos.setXYZ(i, v.x, v.y, v.z);
    }
    geometria.computeVertexNormals();

    const tingir = (tons) => {
        const cores = [];
        for (let i = 0; i < pos.count; i += 3) {
            v.fromBufferAttribute(pos, i);
            const n = (ruidoSuave(v.x * 0.5, v.y * 0.5, v.z * 0.5) + 1) * 1.5 + Math.random() * 0.9;
            const c = tons[Math.min(3, Math.floor(n))];
            for (let j = 0; j < 3; j++) cores.push(c.r, c.g, c.b);
        }
        return new THREE.Float32BufferAttribute(cores, 3);
    };
    const cores = {
        rio: tingir([cor(0x7d9440), cor(0x8ca046), cor(0x6f8a3b), cor(0xa3a750)]),
        espaco: tingir([cor(0x827b99), cor(0x9089a6), cor(0x756e8c), cor(0xa29bb4)]),
    };
    geometria.setAttribute('color', cores.rio);

    colina = new THREE.Mesh(geometria, new THREE.MeshLambertMaterial({
        vertexColors: true, flatShading: true,
    }));
    colina.receiveShadow = true;
    const trilhas = {
        rio: texturaDaTrilha('#b8916a', ['#a67f5a', '#c5a07a', '#9b7350', '#d2b08c'], false),
        espaco: texturaDaTrilha('#b7b1c6', ['#a59eb6', '#c6c0d3', '#978fab', '#d2cddd'], true),
    };
    const trilha = criarTrilha(trilhas.rio);
    const capim = criarCapim();
    soDo.rio.push(capim);
    colina.userData = { cores, trilhas, trilha };
    colina.add(trilha, capim);
    return colina;
}

function texturaDaTrilha(base, tons, comRodas) {
    const lado = 512;
    const tela = document.createElement('canvas');
    tela.width = lado;
    tela.height = lado;
    const ctx = tela.getContext('2d');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, lado, lado);
    for (let i = 0; i < 420; i++) {
        ctx.globalAlpha = 0.35;
        ctx.fillStyle = tons[i % tons.length];
        ctx.beginPath();
        ctx.ellipse(Math.random() * lado, Math.random() * lado, 6 + Math.random() * 26, 3 + Math.random() * 7, 0, 0, Math.PI * 2);
        ctx.fill();
    }
    // Marcas das rodas do jipe lunar
    if (comRodas) {
        ctx.globalAlpha = 0.5;
        ctx.fillStyle = '#857d9b';
        for (const y of [168, 330]) {
            for (let x = 0; x < lado; x += 32) ctx.fillRect(x, y, 18, 16);
        }
    }
    // Borda irregular: apaga a terra nos dois lados
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'destination-out';
    for (let x = 0; x < lado; x += 4) {
        const a = (x / lado) * Math.PI * 2;
        const cima = 26 + Math.sin(a * 5) * 10 + Math.sin(a * 13) * 7;
        const baixo = 26 + Math.sin(a * 4 + 2) * 10 + Math.sin(a * 11) * 7;
        ctx.fillRect(x, 0, 4, cima);
        ctx.fillRect(x, lado - baixo, 4, baixo);
    }
    const textura = new THREE.CanvasTexture(tela);
    textura.colorSpace = THREE.SRGBColorSpace;
    textura.wrapS = THREE.RepeatWrapping;
    textura.repeat.set(34, 1);
    textura.anisotropy = 8;
    return textura;
}

function criarTrilha(textura) {
    const meia = PATH_HALF_WIDTH / WORLD_RADIUS;
    const geometria = new THREE.SphereGeometry(WORLD_RADIUS + 0.02, 200, 4, 0, Math.PI * 2, Math.PI / 2 - meia, meia * 2);
    const trilha = new THREE.Mesh(geometria, new THREE.MeshLambertMaterial({ map: textura, alphaTest: 0.5 }));
    trilha.receiveShadow = true;
    return trilha;
}

function criarCapim() {
    // Um tufo: quatro lâminas dobradas para fora
    const pontos = [];
    for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.4;
        const dx = Math.cos(a);
        const dz = Math.sin(a);
        pontos.push(-dz * 0.05, 0, dx * 0.05, dz * 0.05, 0, -dx * 0.05, dx * 0.2, 0.5 + (i % 2) * 0.18, dz * 0.2);
    }
    const geometria = new THREE.BufferGeometry();
    geometria.setAttribute('position', new THREE.Float32BufferAttribute(pontos, 3));
    // Normal para cima: o capim recebe a mesma luz do chão
    geometria.setAttribute('normal', new THREE.Float32BufferAttribute(pontos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));

    const capim = new THREE.Group();
    const material = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
    fatias = Array.from({ length: FATIAS_DE_CAPIM }, (_, i) => plantarFatia(geometria, material, i));
    capim.add(...fatias);
    return capim;
}

// Um gomo da colina. Os que estão do outro lado não precisam ser desenhados
function plantarFatia(geometria, material, fatia) {
    const total = Math.round(4200 / FATIAS_DE_CAPIM);
    const largura = (Math.PI * 2) / FATIAS_DE_CAPIM;
    const capim = new THREE.InstancedMesh(geometria, material, total);
    capim.userData.direcao = new THREE.Vector3().setFromSphericalCoords(1, Math.PI / 2, (fatia + 0.5) * largura);
    const tons = [cor(0x90a548), cor(0xb3b356), cor(0x7a963f), cor(0xcfc070)];
    const peca = new THREE.Object3D();
    const normal = new THREE.Vector3();
    const eixoY = new THREE.Vector3(0, 1, 0);
    const giro = new THREE.Quaternion();
    for (let i = 0; i < total; i++) {
        const distancia = PATH_HALF_WIDTH - 0.15 + Math.pow(Math.random(), 1.6) * 9;
        const polar = Math.PI / 2 + (i % 2 ? 1 : -1) * (distancia / WORLD_RADIUS);
        normal.setFromSphericalCoords(1, polar, (fatia + Math.random()) * largura);
        peca.position.copy(normal).multiplyScalar(WORLD_RADIUS - 0.12);
        peca.quaternion.setFromUnitVectors(eixoY, normal).multiply(giro.setFromAxisAngle(eixoY, Math.random() * 6));
        peca.scale.setScalar(0.45 + Math.random() * 0.75);
        peca.updateMatrix();
        capim.setMatrixAt(i, peca.matrix);
        capim.setColorAt(i, tons[Math.floor(Math.random() * tons.length)]);
    }
    capim.receiveShadow = true;
    return capim;
}
