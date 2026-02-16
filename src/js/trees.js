import * as THREE from 'three';
import gameState from './gameState.js';
import {
    WORLD_RADIUS,
    PATH_ANGLE_VALUES,
    MAX_TREES_IN_POOL,
    TREE_SIDES,
    TREE_TIERS,
} from './constants.js';

export const treesInPath = [];
export const treesPool = [];

export function createTreesPool() {
    for (let i = 0; i < MAX_TREES_IN_POOL; i++) {
        const newTree = createTree();
        treesPool.push(newTree);
    }
}

export function addWorldTreesWithSafeZone() {
    const numTrees = 36;
    const gap = 6.28 / numTrees;
    const safeZoneRadius = 5;

    for (let i = 0; i < numTrees; i++) {
        const angle = i * gap;
        const xPos = WORLD_RADIUS * Math.sin(angle);
        const zPos = WORLD_RADIUS * Math.cos(angle);

        if (Math.sqrt(xPos * xPos + zPos * zPos) > safeZoneRadius) {
            addTree(false, angle, true);
            addTree(false, angle, false);
        }
    }
}

export function addPathTree() {
    const options = [0, 1, 2];
    let lane = Math.floor(Math.random() * 3);
    addTree(true, lane);
    options.splice(lane, 1);
    lane = Math.floor(Math.random() * 2);
    addTree(true, options[lane]);
}

function addTree(inPath, row, isLeft) {
    let newTree;

    if (inPath) {
        if (treesPool.length === 0) return;
        newTree = treesPool.pop();
        newTree.visible = true;
        treesInPath.push(newTree);
        gameState.sphericalHelper.set(
            WORLD_RADIUS - 0.3,
            PATH_ANGLE_VALUES[row],
            -gameState.rollingGroundSphere.rotation.x + 4
        );
    } else {
        newTree = createTree();

        const forestAreaAngle = isLeft
            ? 1.68 + Math.random() * 0.1
            : 1.46 - Math.random() * 0.1;
        gameState.sphericalHelper.set(WORLD_RADIUS - 0.3, forestAreaAngle, row);
    }

    newTree.position.setFromSpherical(gameState.sphericalHelper);

    const rollingGroundVector = gameState.rollingGroundSphere.position.clone().normalize();
    const treeVector = newTree.position.clone().normalize();
    newTree.quaternion.setFromUnitVectors(treeVector, rollingGroundVector);

    newTree.rotation.x += (Math.random() * (2 * Math.PI / 10)) + -Math.PI / 10;

    newTree.castShadow = true;
    newTree.receiveShadow = true;

    gameState.rollingGroundSphere.add(newTree);
}

function createTree() {
    const scalarMultiplier = (Math.random() * (0.25 - 0.1)) + 0.05;
    const treeGeometry = new THREE.ConeGeometry(0.5, 1, TREE_SIDES, TREE_TIERS);
    treeGeometry.computeVertexNormals();

    // Varia o verde entre arvores para mais naturalidade
    const greenVariations = [0x2D8C3C, 0x3A9E4A, 0x267F34, 0x45A855, 0x1F7A2D];
    const treeColor = greenVariations[Math.floor(Math.random() * greenVariations.length)];
    const treeMaterial = new THREE.MeshStandardMaterial({
        color: treeColor,
        flatShading: true,
        side: THREE.DoubleSide,
        depthTest: true,
        depthWrite: true,
    });

    const positions = treeGeometry.attributes.position.array;

    blowUpTree(positions, TREE_SIDES, 0, scalarMultiplier);
    tightenTree(positions, TREE_SIDES, 1);
    blowUpTree(positions, TREE_SIDES, 2, scalarMultiplier * 1.1, true);
    tightenTree(positions, TREE_SIDES, 3);
    blowUpTree(positions, TREE_SIDES, 4, scalarMultiplier * 1.2);
    tightenTree(positions, TREE_SIDES, 5);

    const treeTop = new THREE.Mesh(treeGeometry, treeMaterial);
    treeTop.castShadow = true;
    treeTop.receiveShadow = false;
    treeTop.position.y = 0.9;
    treeTop.rotation.y = Math.random() * Math.PI;

    const treeTrunkGeometry = new THREE.CylinderGeometry(0.1, 0.1, 0.5);
    const trunkMaterial = new THREE.MeshStandardMaterial({
        color: 0x6B4226,
        flatShading: true,
    });
    const treeTrunk = new THREE.Mesh(treeTrunkGeometry, trunkMaterial);
    treeTrunk.castShadow = true;
    treeTrunk.receiveShadow = true;
    treeTrunk.position.y = 0.25;

    const tree = new THREE.Object3D();
    tree.add(treeTrunk);
    tree.add(treeTop);

    return tree;
}

function blowUpTree(vertices, sides, currentTier, scalarMultiplier, odd) {
    const vertexVector = new THREE.Vector3();
    const midPointVector = new THREE.Vector3();

    for (let i = 0; i < sides; i++) {
        const vertexIndex = currentTier * sides + i;
        vertexVector.set(
            vertices[vertexIndex * 3],
            vertices[vertexIndex * 3 + 1],
            vertices[vertexIndex * 3 + 2]
        );

        midPointVector.set(0, vertexVector.y, 0);
        const offset = vertexVector.clone().sub(midPointVector);

        if (odd) {
            if (i % 2 === 0) {
                offset.normalize().multiplyScalar(scalarMultiplier / 8);
                vertexVector.add(offset);
            } else {
                offset.normalize().multiplyScalar(scalarMultiplier / 2);
                vertexVector.add(offset);
                vertexVector.y += 0.03;
            }
        } else {
            if (i % 2 !== 0) {
                offset.normalize().multiplyScalar(scalarMultiplier / 8);
                vertexVector.add(offset);
            } else {
                offset.normalize().multiplyScalar(scalarMultiplier / 2);
                vertexVector.add(offset);
                vertexVector.y += 0.03;
            }
        }

        vertices[vertexIndex * 3] = vertexVector.x;
        vertices[vertexIndex * 3 + 1] = vertexVector.y;
        vertices[vertexIndex * 3 + 2] = vertexVector.z;
    }
}

function tightenTree(vertices, sides, currentTier) {
    const vertexVector = new THREE.Vector3();
    const midPointVector = new THREE.Vector3();

    for (let i = 0; i < sides; i++) {
        const vertexIndex = currentTier * sides + i;
        vertexVector.set(
            vertices[vertexIndex * 3],
            vertices[vertexIndex * 3 + 1],
            vertices[vertexIndex * 3 + 2]
        );

        midPointVector.set(0, vertexVector.y, 0);
        const offset = vertexVector.clone().sub(midPointVector);
        offset.normalize().multiplyScalar(0.04);
        vertexVector.sub(offset);

        vertices[vertexIndex * 3] = vertexVector.x;
        vertices[vertexIndex * 3 + 1] = vertexVector.y;
        vertices[vertexIndex * 3 + 2] = vertexVector.z;
    }
}
