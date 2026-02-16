import {
    LEFT_LANE,
    MIDDLE_LANE,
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
        if (gameState.currentLane === MIDDLE_LANE) {
            gameState.currentLane = LEFT_LANE;
        } else if (gameState.currentLane === RIGHT_LANE) {
            gameState.currentLane = MIDDLE_LANE;
        }
    } else if (bindings.moveRight.includes(code)) {
        if (gameState.currentLane === MIDDLE_LANE) {
            gameState.currentLane = RIGHT_LANE;
        } else if (gameState.currentLane === LEFT_LANE) {
            gameState.currentLane = MIDDLE_LANE;
        }
    } else if (bindings.jump.includes(code)) {
        if (gameState.jumping) return;
        gameState.bounceValue = INITIAL_BOUNCE_VALUE;
        gameState.jumping = true;
    } else if (bindings.pause.includes(code)) {
        if (gameState.onPauseToggle) {
            gameState.onPauseToggle();
        }
    }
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
}

export function isEnabled() {
    return enabled;
}
