import { describe, it, expect, beforeEach } from 'vitest';
import gameState from '../src/js/gameState.js';
import { direcaoDoArrasto, initControls, enableControls, disableControls } from '../src/js/controls.js';

function gesto(dx, dy) {
    const evento = (tipo, x, y) => {
        const e = new MouseEvent(tipo, { bubbles: true, clientX: x, clientY: y });
        Object.assign(e, { pointerId: 1 });
        Object.defineProperty(e, 'isPrimary', { value: true });
        document.body.dispatchEvent(e);
    };
    evento('pointerdown', 200, 400);
    evento('pointermove', 200 + dx, 400 + dy);
    evento('pointerup', 200 + dx, 400 + dy);
}

initControls();

describe('Controle por toque', () => {
    beforeEach(() => {
        gameState.reset();
        enableControls();
    });

    it('ignora toque curto', () => {
        expect(direcaoDoArrasto(10, -12)).toBeNull();
    });

    it('usa o eixo com maior movimento', () => {
        expect(direcaoDoArrasto(-60, 20)).toBe('esquerda');
        expect(direcaoDoArrasto(60, -20)).toBe('direita');
        expect(direcaoDoArrasto(15, -70)).toBe('cima');
    });

    it('muda uma pista por gesto e para na borda', () => {
        gesto(-80, 0);
        expect(gameState.currentLane).toBe(-1);
        gesto(-80, 0);
        expect(gameState.currentLane).toBe(-1);
        gesto(80, 0);
        expect(gameState.currentLane).toBe(0);
    });

    it('arrastar para cima pula', () => {
        gesto(0, -80);
        expect(gameState.jumping).toBe(true);
    });

    it('fora da partida o gesto nao faz nada', () => {
        disableControls();
        gesto(80, 0);
        expect(gameState.currentLane).toBe(0);
    });
});
