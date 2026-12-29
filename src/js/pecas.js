import * as THREE from 'three';

// Peças low-poly pintadas face a face, usadas nos dois cenários.

export function pintar(geometria, tons) {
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

export function copa(raio, x, y, z, tons) {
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

const MADEIRA = [0x6a4a35, 0x5a3e2d, 0x775540];

export function galho(de, ate, raioBase, raioPonta, tons = MADEIRA) {
    const inicio = new THREE.Vector3(...de);
    const direcao = new THREE.Vector3(...ate).sub(inicio);
    const g = new THREE.CylinderGeometry(raioPonta, raioBase, direcao.length(), 5);
    g.translate(0, direcao.length() / 2, 0);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direcao.normalize()));
    g.translate(...de);
    return pintar(g, tons);
}
