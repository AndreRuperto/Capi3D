import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import capivaraPadraoModelUrl from 'url:../../assets/modelos3D/capivaraPadrao.glb';
import capivaraSamuraiModelUrl from 'url:../../assets/modelos3D/capivaraSamurai.glb';
import capivaraOculosModelUrl from 'url:../../assets/modelos3D/capivaraOculos.glb';
import capivaraAristocrataModelUrl from 'url:../../assets/modelos3D/capivaraAristocrata.glb';
import iconeAstronauta from 'url:../../assets/trajes/astronauta.webp';
import iconePadrao from 'url:../../assets/trajes/capivara.webp';
import iconeOculos from 'url:../../assets/trajes/oculos.webp';
import iconeSamurai from 'url:../../assets/trajes/samurai.webp';
import iconeAristocrata from 'url:../../assets/trajes/aristocrata.webp';

import { criarCenario, criarColina, definirHora, animarCenario, ligarSombra, esconderCapimDeTras, mudarCenario, posicionarTerra } from './cenario.js';
import { equipamento } from './espaco.js';
import { createTreesPool, addWorldTrees, addPathTree, recolher, treesInPath, vestirCenario } from './trees.js';
import gameState from './gameState.js';
import { criarAjuste, semPlacaDeVideo } from './qualidade.js';
import { lerRecorde, registrarPartida, lerTraje, salvarTraje, lerCenario, salvarCenario } from './placar.js';
import {
    initControls,
    enableControls,
    disableControls,
    getBindings,
    getKeyDisplayName,
    startRebind,
    cancelRebind,
    isRebinding,
    resetBindings,
} from './controls.js';
import {
    WORLD_RADIUS,
    MIDDLE_LANE,
    HERO_BASE_Y,
    GRAVITY,
    COLLISION_DISTANCE,
    INITIAL_ROLLING_SPEED,
    INITIAL_RELEASE_INTERVAL,
    PARTICLE_COUNT,
    EXPLOSION_RESET_POWER,
    EXPLOSION_MIN_POWER,
    EXPLOSION_DECAY,
    CAMERA_NEAR,
    CAMERA_FAR,
    CAMERA_TRANSITION_DURATION,
    SKY_TRANSITION_STEPS,
    SKY_TRANSITION_START_SCORE,
    SKY_COLORS_HEX,
    DIFFICULTY_TIERS,
    SCORE_INCREMENT,
    COUNTDOWN_NUMBERS,
    COUNTDOWN_INTERVAL_MS,
    TREE_OUT_OF_VIEW_Z,
} from './constants.js';

// Fator de interpolacao lateral (maior = mais responsivo)
const LANE_LERP_FACTOR = 0.25;

// A partida anda em passos de 1/60 s, para ter a mesma velocidade em telas de 60, 90 ou 120 Hz
const PASSO = 1 / 60;
const MAX_PASSOS_POR_QUADRO = 4;

const HERO_Z = 5;
// Superfície da colina embaixo da capivara
const ALTURA_DO_CHAO = Math.sqrt((WORLD_RADIUS + 0.02) ** 2 - (HERO_Z - 2) ** 2) - 24;

const ACTION_LABELS = {
    moveLeft: 'Ir para a esquerda',
    moveRight: 'Ir para a direita',
    jump: 'Pular',
    pause: 'Pausar',
};

const TRAJES = {
    capivara: { nome: 'Natural', modelo: capivaraPadraoModelUrl, icone: iconePadrao },
    oculos: { nome: 'Óculos', modelo: capivaraOculosModelUrl, icone: iconeOculos },
    samurai: { nome: 'Samurai', modelo: capivaraSamuraiModelUrl, icone: iconeSamurai },
    aristocrata: { nome: 'Nobre', modelo: capivaraAristocrataModelUrl, icone: iconeAristocrata },
    // Mesmo modelo da capivara ao natural, com macacão, capacete e mochila por cima
    astronauta: { nome: 'Astro', modelo: capivaraPadraoModelUrl, icone: iconeAstronauta },
};

const CENARIOS = {
    rio: { nome: 'Beira do rio', chamada: 'Corra pela beira do rio e desvie dos', obstaculo: 'ipês-roxos', batida: 'Bateu no ipê!', petala: 0xd676bb },
    espaco: { nome: 'Lua', chamada: 'Corra pela Lua e desvie dos', obstaculo: 'meteoritos', batida: 'Bateu no meteorito!', petala: 0xff8a3d },
};

const el = (id) => document.getElementById(id);
const botaoPausa = el('pause-button');
const contagem = el('countdown');
const dica = el('dica');
const menosMovimento = window.matchMedia('(prefers-reduced-motion: reduce)');

// 'menu', 'jogo' ou 'fim'
let tela = 'menu';
let relogioPista = 0;
let acumulado = 0;
let ultimoQuadro = performance.now();
let petalas;
let traje = lerTraje(Object.keys(TRAJES), 'capivara');
let cenario = lerCenario(Object.keys(CENARIOS), 'rio');
let pedidoDeTraje = 0;
let cronometroDica;
let cronometroContagem;
let ajuste;
let cenaPronta = false;

// === Cena ===

function criarCena() {
    gameState.reset();
    gameState.sphericalHelper = new THREE.Spherical();
    gameState.scene = new THREE.Scene();
    gameState.camera = new THREE.PerspectiveCamera(60, 1, CAMERA_NEAR, CAMERA_FAR);

    const fraco = semPlacaDeVideo();
    gameState.renderer = new THREE.WebGLRenderer({
        antialias: !fraco && window.devicePixelRatio < 2,
        powerPreference: 'high-performance',
    });
    gameState.renderer.shadowMap.enabled = true;
    gameState.renderer.shadowMap.type = THREE.PCFShadowMap;
    const tela3d = gameState.renderer.domElement;
    tela3d.setAttribute('aria-hidden', 'true');
    document.body.prepend(tela3d);

    criarCenario(gameState.scene);
    definirHora(0, 0);

    gameState.rollingGroundSphere = criarColina();
    gameState.rollingGroundSphere.rotation.z = -Math.PI / 2;
    gameState.rollingGroundSphere.position.set(0, -24, 2);
    gameState.scene.add(gameState.rollingGroundSphere);

    createTreesPool();
    addWorldTrees();
    criarPetalas();

    window.addEventListener('resize', ajustarTamanho);
    ajustarTamanho();
    ajuste = criarAjuste(aplicarQualidade, fraco ? 3 : 0);
    preparar(gameState.scene).then(() => { cenaPronta = true; });
}

// A placa de vídeo monta os materiais em segundo plano, sem prender a página
function preparar(objeto) {
    return gameState.renderer.compileAsync(objeto, gameState.camera, gameState.scene).catch(() => {});
}

function aplicarQualidade({ escala, sombra }) {
    gameState.renderer.setPixelRatio(Math.min(window.devicePixelRatio, escala));
    ligarSombra(sombra);
}

// === Camera ===

// Em pé a tela é estreita: a câmera recua e abre o ângulo para caber as três pistas.
function enquadramentos() {
    const aspecto = window.innerWidth / window.innerHeight;
    const estreito = THREE.MathUtils.clamp((1.25 - aspecto) / 0.8, 0, 1);
    const emPe = aspecto <= 1;
    return {
        menu: {
            pos: new THREE.Vector3(0.35, 2.62, emPe ? 2.35 : 2.95),
            alvo: new THREE.Vector3(0, 2.36, HERO_Z),
            fov: 40,
            // Desloca a imagem para a capivara não ficar atrás do texto
            dx: emPe ? 0 : -0.2,
            dy: emPe ? 0.05 : 0,
        },
        jogo: {
            pos: new THREE.Vector3(0, 3 + estreito * 0.8, 6.5 + estreito * 2.4),
            alvo: new THREE.Vector3(0, 0.95, 0),
            fov: 60 + estreito * 14,
            dx: 0,
            dy: 0,
        },
    };
}

// 0 = enquadramento do menu, 1 = enquadramento da partida
let avancoCamera = 0;

function atualizarCamera(delta) {
    if (tela !== 'menu' && avancoCamera < 1) {
        const duracao = menosMovimento.matches ? 0.001 : CAMERA_TRANSITION_DURATION;
        avancoCamera = Math.min(1, avancoCamera + delta / duracao);
    }
    const t = THREE.MathUtils.smootherstep(avancoCamera, 0, 1);
    // Troca no meio da volta, quando nenhum dos dois lados aparece
    posicionarTerra(t > 0.5, window.innerWidth <= window.innerHeight);
    const { menu, jogo } = enquadramentos();
    const camera = gameState.camera;

    // A camera da volta pela lateral da capivara, em vez de atravessar o modelo
    camera.position.lerpVectors(menu.pos, jogo.pos, t);
    camera.position.x += Math.sin(t * Math.PI) * 2.6;
    camera.position.y += Math.sin(t * Math.PI) * 0.5;
    // No pulo a câmera sobe junto, senão a capivara sai da tela
    const pulo = gameState.capivara ? (gameState.capivara.position.y - HERO_BASE_Y) * 0.7 * t : 0;
    camera.position.y += pulo;
    jogo.alvo.y += pulo;
    const alvo = new THREE.Vector3(0, 2.3, HERO_Z);
    const fim = THREE.MathUtils.smoothstep(t, 0.55, 1);
    camera.lookAt(t < 0.55 ? menu.alvo : alvo.lerp(jogo.alvo, fim));

    const largura = window.innerWidth;
    const altura = window.innerHeight;
    camera.fov = THREE.MathUtils.lerp(menu.fov, jogo.fov, t);
    camera.setViewOffset(largura, altura, menu.dx * (1 - t) * largura, menu.dy * (1 - t) * altura, largura, altura);
}

function ajustarTamanho() {
    gameState.sceneWidth = window.innerWidth;
    gameState.sceneHeight = window.innerHeight;
    gameState.renderer.setSize(gameState.sceneWidth, gameState.sceneHeight);
    gameState.camera.aspect = gameState.sceneWidth / gameState.sceneHeight;
}

// === Capivara ===

// Do pescoço para baixo: macacão branco com luvas, botas e cinto laranja, e a bandeira no peito
const MACACAO = `
    vec2 corpo = vec2(vPelo.x + 0.045, vPelo.y);
    if (corpo.y < 0.92) {
        vec3 tecido = vec3(0.86, 0.85, 0.82) * (0.94 + mancha * 0.1);
        vec3 laranja = vec3(0.87, 0.19, 0.03);
        if (abs(corpo.y + 0.42) < 0.07 || corpo.y < -1.0) tecido = laranja;
        if (abs(corpo.x) > 0.96 && corpo.y < 0.16) tecido = laranja;
        vec2 b = (corpo - vec2(0.0, 0.3)) / vec2(0.3, 0.21);
        if (vPelo.z > 0.0 && max(abs(b.x), abs(b.y)) < 1.0) {
            tecido = vec3(0.0, 0.3, 0.06);
            if (abs(b.x) + abs(b.y) < 0.86) tecido = vec3(1.0, 0.68, 0.0);
            if (length(b * vec2(0.3, 0.21)) < 0.085) tecido = vec3(0.01, 0.03, 0.25);
        }
        diffuseColor.rgb = tecido;
    }`;

// Troca o brilho de plástico por pelo: fosco e com riscos finos.
function vestirDePelo(material, comMacacao) {
    const pelo = new THREE.MeshLambertMaterial({ color: 0xb0764a });
    pelo.name = material.name;
    pelo.onBeforeCompile = (shader) => {
        shader.vertexShader = shader.vertexShader
            .replace('#include <common>', '#include <common>\nvarying vec3 vPelo;')
            .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPelo = position;');
        shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', `#include <common>
                varying vec3 vPelo;
                float hPelo(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
                float nPelo(vec3 p) {
                    vec3 i = floor(p), f = fract(p);
                    f = f * f * (3.0 - 2.0 * f);
                    return mix(
                        mix(mix(hPelo(i), hPelo(i + vec3(1,0,0)), f.x), mix(hPelo(i + vec3(0,1,0)), hPelo(i + vec3(1,1,0)), f.x), f.y),
                        mix(mix(hPelo(i + vec3(0,0,1)), hPelo(i + vec3(1,0,1)), f.x), mix(hPelo(i + vec3(0,1,1)), hPelo(i + 1.0), f.x), f.y),
                        f.z);
                }`)
            .replace('#include <color_fragment>', `#include <color_fragment>
                float risco = nPelo(vPelo * vec3(26.0, 5.0, 26.0));
                float mancha = nPelo(vPelo * 1.6);
                diffuseColor.rgb *= 0.74 + risco * 0.34 + mancha * 0.2;
                ${comMacacao ? MACACAO : ''}`);
    };
    pelo.customProgramCacheKey = () => (comMacacao ? 'macacao' : 'pelo');
    return pelo;
}

function prepararModelo(modelo, nome) {
    const comMacacao = nome === 'astronauta';
    if (comMacacao) modelo.add(equipamento());
    modelo.traverse((no) => {
        if (!no.isMesh) return;
        no.castShadow = no.name !== 'vidro';
        no.frustumCulled = false;
        if (no.material.name === 'Material.014') no.material = vestirDePelo(no.material, comMacacao);
        else if (no.material.name === 'Material.019') no.material.roughness = 0.7;
    });
}

const loader = new GLTFLoader();

function carregarTraje(nome) {
    const pedido = ++pedidoDeTraje;
    traje = nome;
    salvarTraje(nome);
    document.querySelectorAll('.traje').forEach((botao) => {
        botao.setAttribute('aria-pressed', String(botao.dataset.traje === nome));
    });

    loader.load(TRAJES[nome].modelo, (gltf) => {
        // Cliques rápidos: só vale o último traje pedido
        if (pedido !== pedidoDeTraje) return;
        el('falha').hidden = true;
        // O grupo guarda a posição do jogo; o modelo dentro dele desce até pisar no chão
        const capivara = new THREE.Group();
        capivara.add(gltf.scene);
        prepararModelo(gltf.scene, nome);
        capivara.scale.setScalar(0.2);
        capivara.position.set(gameState.currentLane, HERO_BASE_Y, HERO_Z);
        capivara.rotation.y = Math.PI;

        capivara.updateMatrixWorld(true);
        const pes = new THREE.Box3().setFromObject(gltf.scene, true).min.y;
        gltf.scene.position.y -= (pes - ALTURA_DO_CHAO) / 0.2;

        preparar(capivara).then(() => {
            if (pedido !== pedidoDeTraje) return;
            if (gameState.capivara) {
                gameState.scene.remove(gameState.capivara);
                capivara.position.copy(gameState.capivara.position);
            }
            gameState.mixer = new THREE.AnimationMixer(gltf.scene);
            gltf.animations.forEach((clip) => gameState.mixer.clipAction(clip).play());
            gameState.capivara = capivara;
            gameState.scene.add(capivara);
        });
    }, undefined, (error) => {
        console.error('Erro ao carregar modelo:', error);
        if (pedido === pedidoDeTraje) mostrarFalha();
    });
}

// Sem nenhuma capivara na cena não dá para jogar: volta ao menu com o aviso
function mostrarFalha() {
    el('falha').hidden = false;
    if (!gameState.capivara) {
        disableControls();
        mudarTela('menu');
    }
}

function montarTrajes() {
    document.querySelectorAll('.trajes').forEach((lista) => {
        for (const [nome, dados] of Object.entries(TRAJES)) {
            const botao = document.createElement('button');
            botao.type = 'button';
            botao.className = 'traje';
            botao.dataset.traje = nome;
            const imagem = document.createElement('img');
            imagem.src = dados.icone;
            imagem.alt = '';
            const texto = document.createElement('span');
            texto.textContent = dados.nome;
            botao.append(imagem, texto);
            botao.addEventListener('click', () => carregarTraje(nome));
            lista.append(botao);
        }
    });
}

// === Cenário ===

function escolherCenario(nome) {
    cenario = nome;
    salvarCenario(nome);
    const { chamada, obstaculo, batida, petala } = CENARIOS[nome];
    mudarCenario(nome);
    vestirCenario(nome);
    petalas.material.color.set(petala);
    el('chamada').firstChild.data = `${chamada} `;
    el('obstaculo').textContent = obstaculo;
    el('fim-titulo').textContent = batida;
    document.body.dataset.cenario = nome;
    document.querySelectorAll('.cenario').forEach((botao) => {
        botao.setAttribute('aria-pressed', String(botao.dataset.cenario === nome));
    });
}

function montarCenarios() {
    document.querySelectorAll('.cenarios').forEach((lista) => {
        for (const [nome, dados] of Object.entries(CENARIOS)) {
            const botao = document.createElement('button');
            botao.type = 'button';
            botao.className = 'cenario';
            botao.dataset.cenario = nome;
            botao.textContent = dados.nome;
            botao.addEventListener('click', () => escolherCenario(nome));
            lista.append(botao);
        }
    });
}

// === Petalas: o ipe solta flores na batida ===

function criarPetalas() {
    const geometria = new THREE.CircleGeometry(0.045, 5);
    petalas = new THREE.InstancedMesh(
        geometria,
        new THREE.MeshLambertMaterial({ color: 0xd676bb, side: THREE.DoubleSide }),
        PARTICLE_COUNT * 3
    );
    petalas.frustumCulled = false;
    petalas.visible = false;
    petalas.userData.pontos = [];
    gameState.scene.add(petalas);
}

function soltarPetalas() {
    petalas.position.set(gameState.capivara.position.x, gameState.capivara.position.y + 0.6, HERO_Z - 0.3);
    petalas.userData.pontos = Array.from({ length: petalas.count }, () => ({
        p: new THREE.Vector3((Math.random() - 0.5) * 0.4, (Math.random() - 0.3) * 0.4, (Math.random() - 0.5) * 0.4),
        giro: Math.random() * 6,
    }));
    gameState.explosionPower = EXPLOSION_RESET_POWER;
    petalas.visible = true;
}

const pecaPetala = new THREE.Object3D();

function moverPetalas() {
    if (!petalas.visible) return;
    petalas.userData.pontos.forEach((petala, i) => {
        petala.p.multiplyScalar(gameState.explosionPower);
        petala.p.y -= 0.004;
        petala.giro += 0.09;
        pecaPetala.position.copy(petala.p);
        pecaPetala.rotation.set(petala.giro, petala.giro * 0.7, i);
        pecaPetala.updateMatrix();
        petalas.setMatrixAt(i, pecaPetala.matrix);
    });
    petalas.instanceMatrix.needsUpdate = true;
    if (gameState.explosionPower > EXPLOSION_MIN_POWER) gameState.explosionPower -= EXPLOSION_DECAY;
    else petalas.visible = false;
}

// === Partida ===

function atualizarHora() {
    const passou = gameState.score - SKY_TRANSITION_START_SCORE;
    if (passou < 0) return;
    const indice = Math.floor(passou / 100) % SKY_COLORS_HEX.length;
    if (indice !== gameState.currentSkyIndex) {
        gameState.currentSkyIndex = indice;
        gameState.transitionIndex = 0;
    }
    if (gameState.transitionIndex <= SKY_TRANSITION_STEPS) {
        definirHora(indice, gameState.transitionIndex / SKY_TRANSITION_STEPS);
        gameState.transitionIndex++;
    }
}

function atualizarDificuldade() {
    for (const tier of DIFFICULTY_TIERS) {
        if (gameState.score > tier.score) {
            gameState.rollingSpeed = tier.speed;
            if (tier.interval !== undefined) gameState.releaseInterval = tier.interval;
        }
    }
}

function atualizarPulo() {
    if (!gameState.jumping) return;
    gameState.capivara.position.y += gameState.bounceValue;
    gameState.bounceValue -= GRAVITY;
    if (gameState.capivara.position.y <= HERO_BASE_Y) {
        gameState.capivara.position.y = HERO_BASE_Y;
        gameState.jumping = false;
        gameState.bounceValue = 0;
    }
}

const posicaoArvore = new THREE.Vector3();

function verificarArvores() {
    for (const arvore of [...treesInPath]) {
        posicaoArvore.setFromMatrixPosition(arvore.matrixWorld);
        if (posicaoArvore.z > TREE_OUT_OF_VIEW_Z) recolher(arvore);
        else if (posicaoArvore.distanceTo(gameState.capivara.position) <= COLLISION_DISTANCE) gameState.hasCollided = true;
    }
}

function mostrarPontos() {
    el('pontos').textContent = gameState.score;
}

function passo() {
    atualizarDificuldade();
    gameState.rollingGroundSphere.rotation.x += gameState.rollingSpeed;
    atualizarHora();
    atualizarPulo();
    gameState.capivara.position.x += (gameState.currentLane - gameState.capivara.position.x) * LANE_LERP_FACTOR;

    relogioPista += PASSO;
    if (relogioPista > gameState.releaseInterval) {
        relogioPista = 0;
        addPathTree();
        gameState.score += SCORE_INCREMENT;
        mostrarPontos();
    }

    gameState.rollingGroundSphere.updateMatrixWorld();
    verificarArvores();
    if (gameState.hasCollided) terminar();
}

function quadro(agora) {
    requestAnimationFrame(quadro);
    if (gameState.capivara) ajuste.medir(agora - ultimoQuadro);
    const delta = Math.min((agora - ultimoQuadro) / 1000, 0.1);
    ultimoQuadro = agora;

    const jogando = tela === 'jogo' && !gameState.isPaused && gameState.capivara;
    acumulado = Math.min(acumulado + delta, PASSO * MAX_PASSOS_POR_QUADRO);
    while (acumulado >= PASSO) {
        acumulado -= PASSO;
        if (jogando && tela === 'jogo') passo();
        moverPetalas();
    }

    if (jogando) gameState.mixer.update(delta);
    if (!menosMovimento.matches && !gameState.isPaused) {
        animarCenario(agora / 1000);
        // No menu ela respira
        if (tela === 'menu' && gameState.capivara) {
            gameState.capivara.scale.y = 0.2 * (1 + Math.sin(agora / 620) * 0.012);
        }
    }

    atualizarCamera(delta);
    esconderCapimDeTras(gameState.camera);
    if (cenaPronta) gameState.renderer.render(gameState.scene, gameState.camera);
}

function mudarTela(nova) {
    tela = nova;
    document.body.dataset.tela = nova;
    el('gameMenu').hidden = nova !== 'menu';
    el('gameOverMenu').hidden = nova !== 'fim';
}

function mostrarDica() {
    const teclas = getBindings();
    const nome = (acao) => getKeyDisplayName(teclas[acao][0]);
    dica.textContent = window.matchMedia('(pointer: coarse)').matches
        ? 'Arraste para os lados para desviar e para cima para pular'
        : `${nome('moveLeft')} e ${nome('moveRight')} desviam, ${nome('jump')} pula`;
    clearTimeout(cronometroDica);
    cronometroDica = setTimeout(() => { dica.textContent = ''; }, 4500);
}

function comecar() {
    for (const arvore of [...treesInPath]) recolher(arvore);
    gameState.reset();
    gameState.isPaused = false;
    gameState.rollingSpeed = INITIAL_ROLLING_SPEED;
    gameState.releaseInterval = INITIAL_RELEASE_INTERVAL;
    gameState.currentLane = MIDDLE_LANE;
    relogioPista = 0;
    acumulado = 0;
    if (gameState.capivara) {
        gameState.capivara.position.set(MIDDLE_LANE, HERO_BASE_Y, HERO_Z);
        gameState.capivara.scale.setScalar(0.2);
    }
    definirHora(0, 0);
    mostrarPontos();
    mostrarPausa(false);
    mudarTela('jogo');
    document.activeElement?.blur();
    enableControls();
    mostrarDica();
}

function terminar() {
    disableControls();
    soltarPetalas();
    clearTimeout(cronometroDica);
    dica.textContent = '';

    const novo = registrarPartida(gameState.score);
    el('pontos-partida').textContent = gameState.score;
    el('recorde').textContent = novo ? 'Novo recorde!' : `Seu recorde: ${lerRecorde()}`;
    el('recorde').classList.toggle('novo', novo);
    mudarTela('fim');
    el('fim-titulo').focus({ preventScroll: true });
}

// === Pausa ===

function mostrarPausa(pausado) {
    botaoPausa.classList.toggle('paused', pausado);
    botaoPausa.setAttribute('aria-label', pausado ? 'Continuar' : 'Pausar');
}

function alternarPausa() {
    if (tela !== 'jogo' || isRebinding() || cronometroContagem) return;
    // Sem foco no botão, a barra de espaço não dispara a pausa duas vezes
    botaoPausa.blur();

    if (!gameState.isPaused) {
        gameState.isPaused = true;
        mostrarPausa(true);
        dica.textContent = 'Jogo pausado';
        clearTimeout(cronometroDica);
        return;
    }

    dica.textContent = '';
    contarParaVoltar(() => {
        gameState.isPaused = false;
        mostrarPausa(false);
    });
}

function contarParaVoltar(aoFim) {
    let i = 0;
    contagem.hidden = false;
    contagem.textContent = COUNTDOWN_NUMBERS[i];
    cronometroContagem = setInterval(() => {
        i++;
        if (i < COUNTDOWN_NUMBERS.length) {
            contagem.textContent = COUNTDOWN_NUMBERS[i];
            return;
        }
        clearInterval(cronometroContagem);
        cronometroContagem = null;
        contagem.hidden = true;
        aoFim();
    }, COUNTDOWN_INTERVAL_MS);
}

// === Como jogar ===

function montarAjuda() {
    const ajuda = el('ajuda');
    document.querySelectorAll('[data-abre="ajuda"]').forEach((b) => b.addEventListener('click', () => ajuda.showModal()));
    ajuda.querySelector('[data-fecha]').addEventListener('click', () => ajuda.close());
    ajuda.addEventListener('close', () => {
        cancelRebind();
        montarTeclas();
    });
    ajuda.querySelector('.reset-controls-btn').addEventListener('click', () => {
        cancelRebind();
        resetBindings();
        montarTeclas();
    });
    montarTeclas();
}

function montarTeclas() {
    const lista = document.querySelector('.controls-config');
    lista.replaceChildren();
    for (const [acao, teclas] of Object.entries(getBindings())) {
        const linha = document.createElement('div');
        linha.className = 'linha-tecla';
        const nome = document.createElement('span');
        nome.textContent = ACTION_LABELS[acao] || acao;
        const grupo = document.createElement('div');

        teclas.forEach((tecla, posicao) => {
            const botao = document.createElement('button');
            botao.type = 'button';
            botao.className = 'tecla';
            botao.textContent = getKeyDisplayName(tecla);
            botao.setAttribute('aria-label', `${nome.textContent}: ${getKeyDisplayName(tecla)}. Trocar tecla`);
            botao.addEventListener('click', () => {
                montarTeclas();
                const atual = lista.querySelectorAll('.linha-tecla')[Object.keys(getBindings()).indexOf(acao)]
                    .querySelectorAll('.tecla')[posicao];
                atual.classList.add('esperando');
                atual.textContent = 'Aperte uma tecla';
                atual.focus();
                startRebind(acao, posicao, montarTeclas);
            });
            grupo.append(botao);
        });

        linha.append(nome, grupo);
        lista.append(linha);
    }
}

// === Inicio ===

criarCena();
montarTrajes();
montarCenarios();
escolherCenario(cenario);
montarAjuda();
initControls();
carregarTraje(traje);

gameState.onPauseToggle = alternarPausa;
el('tentar').addEventListener('click', () => carregarTraje(traje));
botaoPausa.addEventListener('click', alternarPausa);
el('startButton').addEventListener('click', comecar);
el('restartButton').addEventListener('click', comecar);
document.addEventListener('visibilitychange', () => {
    if (document.hidden && tela === 'jogo' && !gameState.isPaused) alternarPausa();
});

requestAnimationFrame(quadro);
