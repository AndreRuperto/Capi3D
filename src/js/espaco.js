import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { pintar, copa, galho } from './pecas.js';

// Peças do cenário da Lua: meteoritos na trilha, base lunar em volta e a Terra no céu.

const ROCHA = [0x8d86a3, 0x7c7593, 0x9d96b0, 0x6e6786];
const METAL = [0xd9dbe2, 0xc3c6d0, 0xeceef2];

// Escuro com brasa: na Lua, só o que tem laranja é obstáculo
export function meteorito() {
    const tons = [0x3b2a38, 0x4a3542, 0x31232f, 0x3b2a38, 0x54404b, 0x46323f, 0xff7a2e, 0xffa03d];
    const borda = new THREE.TorusGeometry(0.46, 0.09, 4, 9);
    borda.rotateX(Math.PI / 2);
    borda.translate(0, 0.1, 0);
    return mergeGeometries([
        copa(0.46, 0, 0.5, 0, tons),
        copa(0.24, 0.3, 0.28, 0.12, tons),
        copa(0.2, -0.32, 0.26, -0.08, tons),
        pintar(borda, ROCHA),
    ]);
}

function cratera() {
    const borda = new THREE.TorusGeometry(0.95, 0.24, 5, 12);
    borda.rotateX(Math.PI / 2);
    borda.scale(1, 0.8, 1);
    borda.translate(0, 0.08, 0);
    const fundo = new THREE.CircleGeometry(0.95, 12);
    fundo.rotateX(-Math.PI / 2);
    fundo.translate(0, 0.13, 0);
    return mergeGeometries([pintar(borda, ROCHA), pintar(fundo, [0x4a4360, 0x524b69])]);
}

function pedra() {
    return mergeGeometries([copa(0.75, 0, 0.4, 0, ROCHA), copa(0.42, 0.7, 0.2, 0.2, ROCHA)]);
}

function cristais() {
    const partes = [];
    for (let i = 0; i < 5; i++) {
        const altura = i === 0 ? 1.7 : 0.7 + Math.random() * 0.6;
        const g = new THREE.ConeGeometry(0.2, altura, 5);
        g.translate(0, altura / 2, 0);
        if (i > 0) {
            g.rotateZ(-0.45);
            g.translate(0.18, 0, 0);
            g.rotateY((i / 4) * Math.PI * 2);
        }
        partes.push(pintar(g, [0x7fe3e0, 0xa8f2ea, 0x58c4cf]));
    }
    return mergeGeometries(partes);
}

function antena() {
    const prato = new THREE.CylinderGeometry(0.85, 0.12, 0.36, 10);
    prato.rotateX(0.9);
    prato.translate(0, 1.75, 0.2);
    return mergeGeometries([
        galho([0, 0, 0], [0, 1.6, 0], 0.1, 0.07, METAL),
        pintar(prato, METAL),
        galho([0, 1.75, 0.2], [0, 2.25, 0.85], 0.04, 0.03, [0xff7a2e]),
    ]);
}

function modulo() {
    const base = new THREE.CylinderGeometry(0.72, 0.8, 0.55, 8);
    base.translate(0, 0.85, 0);
    const cabine = new THREE.CylinderGeometry(0.4, 0.58, 0.62, 8);
    cabine.translate(0, 1.43, 0);
    const partes = [pintar(base, [0xe0ad3c, 0xcf9a2c, 0xf0c463]), pintar(cabine, METAL)];
    for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        partes.push(galho([Math.cos(a) * 1.05, 0, Math.sin(a) * 1.05], [Math.cos(a) * 0.6, 0.9, Math.sin(a) * 0.6], 0.07, 0.05, METAL));
    }
    return mergeGeometries(partes);
}

export function modelosDoEspaco() {
    return {
        obstaculo: [0, 1, 2].map(meteorito),
        entorno: [cratera(), cratera(), pedra(), pedra(), pedra(), cristais(), cristais(), antena(), modulo()],
    };
}

// === Terra ===

// Contornos simplificados em [longitude, latitude]
const CONTINENTES = [
    [[-80, -5], [-77, 8], [-72, 12], [-62, 10], [-50, 1], [-35, -6], [-39, -17], [-48, -27], [-58, -38], [-65, -45], [-68, -55], [-75, -50], [-73, -37], [-70, -18], [-76, -14]],
    [[-17, 15], [-6, 35], [10, 37], [32, 31], [43, 11], [51, 11], [40, -5], [35, -24], [20, -35], [12, -17], [9, 4], [-8, 5]],
    [[-168, 65], [-125, 48], [-117, 32], [-97, 16], [-80, 8], [-83, 22], [-97, 26], [-81, 25], [-76, 35], [-66, 45], [-55, 52], [-80, 62], [-95, 72], [-130, 70]],
    [[-10, 37], [0, 50], [10, 58], [25, 70], [40, 66], [40, 45], [25, 37], [12, 40]],
];

function dentro([x, y], poligono) {
    let sim = false;
    for (let i = 0, j = poligono.length - 1; i < poligono.length; j = i++) {
        const [xi, yi] = poligono[i];
        const [xj, yj] = poligono[j];
        if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) sim = !sim;
    }
    return sim;
}

export function emTerraFirme(longitude, latitude) {
    return CONTINENTES.some((c) => dentro([longitude, latitude], c));
}

export function criarTerra() {
    const raio = 40;
    const g = new THREE.IcosahedronGeometry(raio, 17);
    const pos = g.attributes.position;
    const luz = new THREE.Vector3(-0.55, 0.5, 0.67).normalize();
    const meio = new THREE.Vector3();
    const v = new THREE.Vector3();
    const cores = [];
    // O Brasil fica virado para quem joga
    const giro = new THREE.Euler(THREE.MathUtils.degToRad(24), 0, 0);
    for (let i = 0; i < pos.count; i += 3) {
        meio.set(0, 0, 0);
        for (let j = 0; j < 3; j++) meio.add(v.fromBufferAttribute(pos, i + j));
        meio.normalize();
        const claro = 0.22 + Math.max(0, meio.dot(luz)) * 0.95;
        const p = meio.clone().applyEuler(giro);
        const latitude = THREE.MathUtils.radToDeg(Math.asin(p.y));
        const longitude = THREE.MathUtils.radToDeg(Math.atan2(p.x, p.z)) - 48;
        const nuvem = Math.sin(p.x * 7 + p.y * 13) + Math.sin(p.z * 9 - p.y * 15 + 2) + Math.sin(p.x * 17 - p.z * 5);
        let tom = Math.random() < 0.5 ? 0x2f7fc4 : 0x3a8bd0;
        if (emTerraFirme(longitude, latitude)) tom = Math.random() < 0.5 ? 0x5aa648 : 0x6bb352;
        if (Math.abs(latitude) > 72 || nuvem > 1.75) tom = 0xf6f8fb;
        const c = new THREE.Color(tom).multiplyScalar(claro);
        for (let j = 0; j < 3; j++) cores.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(cores, 3));
    const terra = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
    const ar = new THREE.Mesh(
        new THREE.IcosahedronGeometry(raio * 1.045, 12),
        new THREE.MeshBasicMaterial({ color: 0x9fd4ff, transparent: true, opacity: 0.28, side: THREE.BackSide, fog: false, depthWrite: false })
    );
    terra.add(ar);
    return terra;
}

// === Traje de astronauta ===

export function equipamento() {
    const LARANJA = [0xf0772b, 0xff8a3d];
    const BRANCO = [0xf1efe8, 0xe4e2dc];
    const gola = new THREE.TorusGeometry(1.08, 0.11, 6, 20);
    gola.rotateX(Math.PI / 2);
    gola.scale(1, 1, 1.12);
    gola.translate(-0.045, 0.86, -0.22);

    const mochila = new THREE.BoxGeometry(1.35, 1.45, 0.5);
    mochila.translate(-0.045, 0.02, -1.9);
    const tampa = new THREE.BoxGeometry(1.05, 0.42, 0.12);
    tampa.translate(-0.045, 0.36, -2.18);
    const visor = new THREE.BoxGeometry(0.7, 0.16, 0.12);
    visor.translate(-0.045, -0.2, -2.18);

    const partes = [pintar(gola, METAL), pintar(mochila, BRANCO), pintar(tampa, LARANJA), pintar(visor, [0x2d3350])];
    for (const lado of [-1, 1]) {
        const tanque = new THREE.CylinderGeometry(0.2, 0.2, 1.2, 8);
        tanque.translate(-0.045 + lado * 0.86, 0.02, -1.9);
        partes.push(pintar(tanque, METAL));
    }
    partes.push(galho([0.5, 0.7, -1.95], [0.62, 1.75, -2.05], 0.035, 0.025, METAL));
    const ponta = new THREE.IcosahedronGeometry(0.1, 0);
    ponta.translate(0.62, 1.8, -2.05);
    partes.push(pintar(ponta, LARANJA));

    const solido = new THREE.Mesh(mergeGeometries(partes), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));

    const bolha = new THREE.SphereGeometry(1.34, 32, 20, 0, Math.PI * 2, 0, 2.18);
    bolha.scale(1, 1, 1.1);
    bolha.translate(-0.045, 1.63, -0.2);
    const vidro = new THREE.Mesh(bolha, new THREE.MeshStandardMaterial({
        color: 0xcfeaff, transparent: true, opacity: 0.2, roughness: 0.12, metalness: 0, depthWrite: false,
    }));
    vidro.name = 'vidro';

    const grupo = new THREE.Group();
    grupo.add(solido, vidro);
    return grupo;
}
