import {
    LEFT_LANE,
    RIGHT_LANE,
    INITIAL_BOUNCE_VALUE,
} from './constants.js';
import gameState from './gameState.js';

// Teclas padrao
const DEFAULT_BINDINGS = {
    moveLeft: ['ArrowLeft', 'KeyA'],
    moveRight: ['ArrowRight', 'KeyD'],
    jump: ['ArrowUp', 'KeyW'],
    pause: ['Space'],
};

// Nomes amigaveis para exibicao
const KEY_DISPLAY_NAMES = {
    ArrowLeft: '←',
    ArrowRight: '→',
    ArrowUp: '↑',
    ArrowDown: '↓',
    KeyA: 'A',
    KeyB: 'B',
    KeyC: 'C',
    KeyD: 'D',
    KeyE: 'E',
    KeyF: 'F',
    KeyG: 'G',
    KeyH: 'H',
    KeyI: 'I',
    KeyJ: 'J',
    KeyK: 'K',
    KeyL: 'L',
    KeyM: 'M',
    KeyN: 'N',
    KeyO: 'O',
    KeyP: 'P',
    KeyQ: 'Q',
    KeyR: 'R',
    KeyS: 'S',
    KeyT: 'T',
    KeyU: 'U',
    KeyV: 'V',
    KeyW: 'W',
    KeyX: 'X',
    KeyY: 'Y',
    KeyZ: 'Z',
    Space: 'Espaço',
    Enter: 'Enter',
    ShiftLeft: 'Shift E',
    ShiftRight: 'Shift D',
    ControlLeft: 'Ctrl E',
    ControlRight: 'Ctrl D',
};

const STORAGE_KEY = 'capi3d_keybindings';

// Estado dos controles
let bindings = loadBindings();
let enabled = false;
let rebindingAction = null;
let rebindingSlot = null;
let onRebindComplete = null;

function loadBindings() {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
            const parsed = JSON.parse(saved);
            // Valida que tem todas as acoes
            for (const action of Object.keys(DEFAULT_BINDINGS)) {
                if (!parsed[action] || !Array.isArray(parsed[action])) {
                    return structuredClone(DEFAULT_BINDINGS);
                }
            }
            return parsed;
        }
    } catch (_e) {
        // localStorage indisponivel ou dados corrompidos
    }
    return structuredClone(DEFAULT_BINDINGS);
}

function saveBindings() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(bindings));
    } catch (_e) {
        // localStorage indisponivel
    }
}

export function resetBindings() {
    bindings = structuredClone(DEFAULT_BINDINGS);
    saveBindings();
}

export function getBindings() {
    return bindings;
}

export function getKeyDisplayName(code) {
    return KEY_DISPLAY_NAMES[code] || code;
}

// Inicia modo de rebind: o proximo keydown sera capturado
export function startRebind(action, slot, callback) {
    rebindingAction = action;
    rebindingSlot = slot;
    onRebindComplete = callback;
}

export function cancelRebind() {
    rebindingAction = null;
    rebindingSlot = null;
    onRebindComplete = null;
}

export function isRebinding() {
    return rebindingAction !== null;
}

function handleRebind(event) {
    if (!rebindingAction) return false;

    event.preventDefault();
    event.stopPropagation();

    const code = event.code;

    // Escape cancela o rebind
    if (code === 'Escape') {
        rebindingAction = null;
        rebindingSlot = null;
        if (onRebindComplete) onRebindComplete(false);
        onRebindComplete = null;
        return true;
    }

    // Atualiza o binding
    bindings[rebindingAction][rebindingSlot] = code;
    saveBindings();

    const completedAction = rebindingAction;
    rebindingAction = null;
    rebindingSlot = null;
    if (onRebindComplete) onRebindComplete(true, completedAction);
    onRebindComplete = null;

    return true;
}

// Handler principal de teclas do jogo
function handleGameKeyDown(event) {
    // Se estiver em modo rebind, captura a tecla
    if (handleRebind(event)) return;

    // Se controles desativados, ignora
    if (!enabled) return;

    const code = event.code;

    if (bindings.moveLeft.includes(code)) {
        mudarPista(-1);
    } else if (bindings.moveRight.includes(code)) {
        mudarPista(1);
    } else if (bindings.jump.includes(code)) {
        pular();
    } else if (bindings.pause.includes(code)) {
        event.preventDefault();
        if (gameState.onPauseToggle) {
            gameState.onPauseToggle();
        }
    }
}

export function mudarPista(lado) {
    gameState.currentLane = Math.min(RIGHT_LANE, Math.max(LEFT_LANE, gameState.currentLane + lado));
}

export function pular() {
    if (gameState.jumping) return;
    gameState.bounceValue = INITIAL_BOUNCE_VALUE;
    gameState.jumping = true;
}

// === Toque: arrastar para os lados muda de pista, para cima pula ===

const ARRASTO_MINIMO = 26;
let arrasto = null;

// Direcao de um arrasto, ou null enquanto ele for curto demais
export function direcaoDoArrasto(dx, dy) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) < ARRASTO_MINIMO) return null;
    if (Math.abs(dx) > Math.abs(dy)) return dx < 0 ? 'esquerda' : 'direita';
    return dy < 0 ? 'cima' : 'baixo';
}

function aoTocar(event) {
    if (!enabled || !event.isPrimary || event.target.closest('button, a, dialog')) return;
    arrasto = { id: event.pointerId, x: event.clientX, y: event.clientY };
}

// Responde no meio do gesto, sem esperar o dedo sair da tela
function aoArrastar(event) {
    if (!enabled || !arrasto || event.pointerId !== arrasto.id) return;
    const direcao = direcaoDoArrasto(event.clientX - arrasto.x, event.clientY - arrasto.y);
    if (!direcao) return;
    if (direcao === 'esquerda') mudarPista(-1);
    else if (direcao === 'direita') mudarPista(1);
    else if (direcao === 'cima') pular();
    arrasto = null;
}

function aoSoltar() {
    arrasto = null;
}

// Previne scroll da pagina com setas
function preventDefaultArrows(event) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
    }
}

export function enableControls() {
    enabled = true;
}

export function disableControls() {
    enabled = false;
}

export function initControls() {
    document.addEventListener('keydown', handleGameKeyDown);
    document.addEventListener('keydown', preventDefaultArrows);
    document.addEventListener('pointerdown', aoTocar);
    document.addEventListener('pointermove', aoArrastar);
    document.addEventListener('pointerup', aoSoltar);
    document.addEventListener('pointercancel', aoSoltar);
}

export function isEnabled() {
    return enabled;
}
