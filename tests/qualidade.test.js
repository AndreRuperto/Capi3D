import { describe, it, expect, vi } from 'vitest';
import { criarAjuste, NIVEIS } from '../src/js/qualidade.js';

const rodar = (ajuste, ms, tempo) => { for (let t = 0; t < tempo; t += ms) ajuste.medir(ms); };

describe('ajuste de qualidade', () => {
    it('não mexe em nada a 60 quadros por segundo', () => {
        const aplicar = vi.fn();
        const ajuste = criarAjuste(aplicar);
        rodar(ajuste, 16.7, 20000);
        expect(ajuste.nivel).toBe(0);
        expect(aplicar).toHaveBeenCalledTimes(1);
    });

    it('não cai por causa dos engasgos da abertura', () => {
        const ajuste = criarAjuste(() => {});
        [400, 350, 16.7, 16.7, 16.7, 16.7, 16.7, 300].forEach((ms) => ajuste.medir(ms));
        rodar(ajuste, 16.7, 5000);
        expect(ajuste.nivel).toBe(0);
    });

    it('desce até o nível mais leve enquanto a descida ajuda', () => {
        const ajuste = criarAjuste(() => {});
        for (let i = 0; i < 6; i++) rodar(ajuste, 200 / (ajuste.nivel + 1), 1100);
        expect(ajuste.nivel).toBe(NIVEIS.length - 1);
    });

    it('devolve a qualidade quando baixar não adianta', () => {
        const aplicar = vi.fn();
        const ajuste = criarAjuste(aplicar);
        rodar(ajuste, 33.3, 10000);
        expect(ajuste.nivel).toBe(0);
        expect(aplicar).toHaveBeenLastCalledWith(NIVEIS[0]);
    });

    it('ignora janela minimizada, que cai para um quadro por segundo', () => {
        const ajuste = criarAjuste(() => {});
        rodar(ajuste, 1000, 20000);
        expect(ajuste.nivel).toBe(0);
    });
});
