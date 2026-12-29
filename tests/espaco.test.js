import { describe, it, expect } from 'vitest';
import { emTerraFirme, modelosDoEspaco } from '../src/js/espaco.js';

describe('Terra vista da Lua', () => {
    it('põe terra e mar no lugar certo', () => {
        expect(emTerraFirme(-47.9, -15.8)).toBe(true); // Brasília
        expect(emTerraFirme(20, 5)).toBe(true); // África Central
        expect(emTerraFirme(-25, -15)).toBe(false); // Atlântico Sul
        expect(emTerraFirme(-140, 0)).toBe(false); // Pacífico
    });
});

describe('peças da Lua', () => {
    it('têm cor em todos os vértices', () => {
        const { obstaculo, entorno } = modelosDoEspaco();
        for (const g of [...obstaculo, ...entorno]) {
            expect(g.attributes.color.count).toBe(g.attributes.position.count);
        }
    });

    it('meteorito tem altura que o pulo vence', () => {
        for (const g of modelosDoEspaco().obstaculo) {
            g.computeBoundingBox();
            expect(g.boundingBox.max.y).toBeLessThan(1.1);
        }
    });
});
