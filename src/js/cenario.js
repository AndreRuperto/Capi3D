import * as THREE from 'three';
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

const cor = (hex) => new THREE.Color(hex);

const HORAS = [
    { topo: cor(0x4f8fb3), meio: cor(0xf4b680), horizonte: cor(SKY_COLORS_HEX[0]), rio: cor(0x3f7f86), margem: cor(0x7d7a5c), luz: cor(0xffd6a3), forca: 2.7, ambiente: 1.25, sol: 1 },
    { topo: cor(0x40336b), meio: cor(0xc75a7b), horizonte: cor(SKY_COLORS_HEX[1]), rio: cor(0x57476f), margem: cor(0x5a3b58), luz: cor(0xffa273), forca: 2.2, ambiente: 1.1, sol: 0.9 },
    { topo: cor(0x0b1230), meio: cor(0x1f2f5e), horizonte: cor(SKY_COLORS_HEX[2]), rio: cor(0x14264a), margem: cor(0x1a2744), luz: cor(0xa9c0ff), forca: 1.7, ambiente: 1.0, sol: 0.35 },
];

const DIRECAO_SOL = new THREE.Vector3(-0.2, 0.05, -1).normalize();
const NIVEL_DO_RIO = -6;

const uniforms = {
    topo: { value: HORAS[0].topo.clone() },
    meio: { value: HORAS[0].meio.clone() },
    horizonte: { value: HORAS[0].horizonte.clone() },
    rio: { value: HORAS[0].rio.clone() },
    margem: { value: HORAS[0].margem.clone() },
    sol: { value: 1 },
    direcaoSol: { value: DIRECAO_SOL },
    tempo: { value: 0 },
};

let cena;
let luzSol;
let luzAmbiente;
let estrelas;
let nuvens;
const garcas = [];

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
            uniform vec3 topo, meio, horizonte, direcaoSol;
            uniform float sol;
            varying vec3 vDir;
            void main() {
                vec3 d = normalize(vDir);
                float h = max(d.y, 0.0);
                vec3 c = mix(horizonte, meio, smoothstep(0.0, 0.16, h));
                c = mix(c, topo, smoothstep(0.1, 0.55, h));
                float a = distance(d, direcaoSol);
                c += vec3(1.0, 0.72, 0.38) * exp(-a * 5.0) * 0.35 * sol;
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
    }
}

function criarLuzes() {
    luzAmbiente = new THREE.HemisphereLight(0xffe9cf, 0x6b6a34, HORAS[0].ambiente);
    cena.add(luzAmbiente);

    luzSol = new THREE.DirectionalLight(HORAS[0].luz, HORAS[0].forca);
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

// Mistura a hora `de` com a hora seguinte; t vai de 0 a 1.
export function definirHora(de, t) {
    const a = HORAS[de % HORAS.length];
    const b = HORAS[(de + 1) % HORAS.length];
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
    estrelas.material.opacity = de === NOITE ? 1 - t : (de + 1) % HORAS.length === NOITE ? t : 0;
}

export function ligarSombra(ligada) {
    luzSol.castShadow = ligada;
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

    const tons = [cor(0x7d9440), cor(0x8ca046), cor(0x6f8a3b), cor(0xa3a750)];
    const cores = [];
    for (let i = 0; i < pos.count; i += 3) {
        v.fromBufferAttribute(pos, i);
        const n = (ruidoSuave(v.x * 0.5, v.y * 0.5, v.z * 0.5) + 1) * 1.5 + Math.random() * 0.9;
        const c = tons[Math.min(3, Math.floor(n))];
        for (let j = 0; j < 3; j++) cores.push(c.r, c.g, c.b);
    }
    geometria.setAttribute('color', new THREE.Float32BufferAttribute(cores, 3));

    const colina = new THREE.Mesh(geometria, new THREE.MeshLambertMaterial({
        vertexColors: true, flatShading: true,
    }));
    colina.receiveShadow = true;
    colina.add(criarTrilha(), criarCapim());
    return colina;
}

function criarTrilha() {
    const lado = 512;
    const tela = document.createElement('canvas');
    tela.width = lado;
    tela.height = lado;
    const ctx = tela.getContext('2d');
    ctx.fillStyle = '#b8916a';
    ctx.fillRect(0, 0, lado, lado);
    const tons = ['#a67f5a', '#c5a07a', '#9b7350', '#d2b08c'];
    for (let i = 0; i < 420; i++) {
        ctx.globalAlpha = 0.35;
        ctx.fillStyle = tons[i % tons.length];
        ctx.beginPath();
        ctx.ellipse(Math.random() * lado, Math.random() * lado, 6 + Math.random() * 26, 3 + Math.random() * 7, 0, 0, Math.PI * 2);
        ctx.fill();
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

    const total = 4200;
    const capim = new THREE.InstancedMesh(geometria, new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), total);
    const tons = [cor(0x90a548), cor(0xb3b356), cor(0x7a963f), cor(0xcfc070)];
    const peca = new THREE.Object3D();
    const normal = new THREE.Vector3();
    const eixoY = new THREE.Vector3(0, 1, 0);
    const giro = new THREE.Quaternion();
    for (let i = 0; i < total; i++) {
        const distancia = PATH_HALF_WIDTH - 0.15 + Math.pow(Math.random(), 1.6) * 9;
        const polar = Math.PI / 2 + (i % 2 ? 1 : -1) * (distancia / WORLD_RADIUS);
        normal.setFromSphericalCoords(1, polar, Math.random() * Math.PI * 2);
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
