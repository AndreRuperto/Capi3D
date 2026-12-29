import { describe, it, expect, beforeEach, vi } from 'vitest';

function guardaFalsa() {
    const dados = new Map();
    return { getItem: (k) => dados.get(k) ?? null, setItem: (k, v) => dados.set(k, v) };
}

async function abrir() {
    vi.resetModules();
    return import('../src/js/placar.js');
}

describe('Placar', () => {
    beforeEach(() => vi.stubGlobal('localStorage', guardaFalsa()));

    it('guarda o recorde entre visitas', async () => {
        const placar = await abrir();
        expect(placar.registrarPartida(40)).toBe(true);
        expect(placar.registrarPartida(12)).toBe(false);
        expect((await abrir()).lerRecorde()).toBe(40);
    });

    it('funciona mesmo sem armazenamento', async () => {
        vi.stubGlobal('localStorage', undefined);
        const placar = await abrir();
        expect(placar.registrarPartida(8)).toBe(true);
        expect(placar.lerRecorde()).toBe(8);
    });

    it('guarda o cenário e ignora um que não existe', async () => {
        const placar = await abrir();
        placar.salvarCenario('espaco');
        expect(placar.lerCenario(['rio', 'espaco'], 'rio')).toBe('espaco');
        placar.salvarCenario('marte');
        expect(placar.lerCenario(['rio', 'espaco'], 'rio')).toBe('rio');
    });

    it('ignora valor estragado no navegador', async () => {
        localStorage.setItem('capi3d_recorde', 'abc');
        localStorage.setItem('capi3d_traje', 'astronauta');
        const placar = await abrir();
        expect(placar.lerRecorde()).toBe(0);
        expect(placar.lerTraje(['capivara', 'samurai'], 'capivara')).toBe('capivara');
    });
});
