import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import gameState from './gameState.js';
import {
    WORLD_RADIUS,
    PATH_ANGLE_VALUES,
    MAX_TREES_IN_POOL,
} from './constants.js';

// Na trilha só aparece ipê-roxo: a cor diz o que é obstáculo.
// Em volta ficam ipê-amarelo, buriti e mata, que nunca estão no caminho.

export const treesInPath = [];
export const treesPool = [];

const material = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95 });

function pintar(geometria, tons) {
    const g = geometria.index ? geometria.toNonIndexed() : geometria;
    g.deleteAttribute('uv');
    const cores = [];
    for (let i = 0; i < g.attributes.position.count; i += 3) {
        const c = new THREE.Color(tons[Math.floor(Math.random() * tons.length)]);
        for (let j = 0; j < 3; j++) cores.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(cores, 3));
    return g;
}

function copa(raio, x, y, z, tons) {
    const g = new THREE.IcosahedronGeometry(raio, 1);
    const pos = g.attributes.position;
    // Mesmo ponto, mesmo deslocamento: a copa fica irregular sem abrir frestas
    for (let i = 0; i < pos.count; i++) {
        const px = pos.getX(i);
        const py = pos.getY(i);
        const pz = pos.getZ(i);
        const k = 1 + Math.sin(px * 9 + py * 7 + pz * 11) * 0.09;
        pos.setXYZ(i, px * k, py * k * 0.82, pz * k);
    }
    g.translate(x, y, z);
    return pintar(g, tons);
}

function galho(de, ate, raioBase, raioPonta) {
    const inicio = new THREE.Vector3(...de);
    const direcao = new THREE.Vector3(...ate).sub(inicio);
    const g = new THREE.CylinderGeometry(raioPonta, raioBase, direcao.length(), 5);
    g.translate(0, direcao.length() / 2, 0);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direcao.normalize()));
    g.translate(...de);
    return pintar(g, [0x6a4a35, 0x5a3e2d, 0x775540]);
}

function ipe(tons, { tronco, largura }) {
    const l = largura;
    return mergeGeometries([
        galho([0, 0, 0], [0.03, tronco, 0], 0.1 * l, 0.07 * l),
        galho([0.03, tronco * 0.75, 0], [0.3 * l, tronco + 0.2 * l, 0.08], 0.06 * l, 0.03 * l),
        galho([0.03, tronco * 0.7, 0], [-0.3 * l, tronco + 0.18 * l, -0.06], 0.06 * l, 0.03 * l),
        copa(0.4 * l, 0.02, tronco + 0.42 * l, 0, tons),
        copa(0.3 * l, 0.36 * l, tronco + 0.24 * l, 0.1 * l, tons),
        copa(0.31 * l, -0.35 * l, tronco + 0.22 * l, -0.06 * l, tons),
        copa(0.26 * l, 0.02, tronco + 0.24 * l, 0.32 * l, tons),
        copa(0.24 * l, -0.05, tronco + 0.22 * l, -0.33 * l, tons),
    ]);
}

function buriti() {
    const altura = 2.3 + Math.random() * 0.9;
    const partes = [galho([0, 0, 0], [0.1, altura, 0], 0.11, 0.08)];
    for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        const caida = i % 2 ? -0.35 : 0.18;
        const folha = new THREE.ConeGeometry(0.2, 1.05, 4);
        folha.scale(1, 1, 0.16);
        folha.translate(0, 0.52, 0);
        folha.rotateX(Math.PI / 2 - caida);
        folha.rotateY(a);
        folha.translate(0.1, altura, 0);
        partes.push(pintar(folha, [0x5f8a3c, 0x6f9a44, 0x4f7a35]));
    }
    return mergeGeometries(partes);
}

const ROXO = [0xb5489a, 0xc65cab, 0xa23c8c, 0xd676bb];
const AMARELO = [0xf4b51e, 0xffc93d, 0xe9a512, 0xffd766];
const MATA = [0x4f7c38, 0x5c8b3f, 0x426c33, 0x6b9846];

let modelos;

function criarModelos() {
    modelos = {
        obstaculo: [0, 1, 2].map(() => ipe(ROXO, { tronco: 0.42, largura: 0.82 })),
        entorno: [
            ...[0, 1].map(() => ipe(AMARELO, { tronco: 1.1, largura: 1.7 })),
            ...[0, 1, 2].map(() => ipe(MATA, { tronco: 0.8, largura: 1.6 })),
            ...[0, 1, 2].map(() => buriti()),
        ],
    };
}

function novaArvore(lista) {
    const arvore = new THREE.Mesh(lista[Math.floor(Math.random() * lista.length)], material);
    arvore.castShadow = true;
    arvore.receiveShadow = true;
    return arvore;
}

export function createTreesPool() {
    criarModelos();
    for (let i = 0; i < MAX_TREES_IN_POOL; i++) {
        treesPool.push(novaArvore(modelos.obstaculo));
    }
}

const eixoY = new THREE.Vector3(0, 1, 0);

function plantar(arvore, polar, azimute) {
    gameState.sphericalHelper.set(WORLD_RADIUS - 0.1, polar, azimute);
    arvore.position.setFromSpherical(gameState.sphericalHelper);
    arvore.quaternion.setFromUnitVectors(eixoY, arvore.position.clone().normalize());
    arvore.rotateY(Math.random() * Math.PI * 2);
    gameState.rollingGroundSphere.add(arvore);
}

// Azimute do topo da colina, onde a capivara fica (a esfera está deitada)
const AZIMUTE_LARGADA = -Math.PI / 2;

function perto(azimute) {
    const volta = Math.PI * 2;
    const distancia = Math.abs(((azimute - AZIMUTE_LARGADA + volta * 1.5) % volta) - Math.PI);
    return distancia < 0.3;
}

export function addWorldTrees() {
    const porLado = 46;
    for (let i = 0; i < porLado; i++) {
        for (const lado of [-1, 1]) {
            const afastamento = 0.13 + Math.pow(Math.random(), 1.4) * 0.28;
            const azimute = ((i + Math.random() * 0.7) / porLado) * Math.PI * 2;
            // Nada perto da largada, onde a câmera do menu fica
            if (perto(azimute) && afastamento < 0.3) continue;
            const arvore = novaArvore(modelos.entorno);
            arvore.scale.setScalar(0.75 + Math.random() * 0.5);
            plantar(arvore, Math.PI / 2 + lado * afastamento, azimute);
        }
    }
}

// Dois ipês por vez, sempre em pistas diferentes: uma fica livre
export function addPathTree() {
    const pistas = [0, 1, 2];
    pistas.splice(Math.floor(Math.random() * 3), 1);
    for (const pista of pistas) {
        if (treesPool.length === 0) return;
        const arvore = treesPool.pop();
        arvore.visible = true;
        treesInPath.push(arvore);
        plantar(arvore, PATH_ANGLE_VALUES[pista], -gameState.rollingGroundSphere.rotation.x + 4);
    }
}

export function recolher(arvore) {
    const i = treesInPath.indexOf(arvore);
    if (i > -1) treesInPath.splice(i, 1);
    arvore.visible = false;
    treesPool.push(arvore);
}
