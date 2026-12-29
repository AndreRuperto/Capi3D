// Ajusta a qualidade ao aparelho: se os quadros demoram, diminui a resolução e tira a sombra.

export const NIVEIS = [
    { escala: 1.5, sombra: true },
    { escala: 1, sombra: true },
    { escala: 0.8, sombra: false },
    { escala: 0.55, sombra: false },
    { escala: 0.35, sombra: false },
];

const JANELA_MS = 1000;
const LIMITE_MS = 22; // abaixo de uns 45 quadros por segundo
const MUITO_LENTO_MS = 45;
const PAUSA_DO_NAVEGADOR_MS = 600; // aba escondida ou janela minimizada, não é lentidão
const GANHO_MINIMO = 0.92;

export function criarAjuste(aplicar, inicial = 0) {
    let nivel = inicial;
    let soma = 0;
    let quadros = [];
    let anterior = null; // { nivel, tipico } antes da última descida
    let parado = false;

    const zerar = () => { soma = 0; quadros = []; };
    const mudar = (novo) => { nivel = novo; zerar(); aplicar(NIVEIS[nivel]); };

    aplicar(NIVEIS[nivel]);

    return {
        get nivel() { return nivel; },
        zerar,
        medir(ms) {
            if (parado) return;
            if (ms > PAUSA_DO_NAVEGADOR_MS) { zerar(); return; }
            soma += ms;
            quadros.push(ms);
            if (soma < JANELA_MS) return;

            // Mediana: um engasgo solto, como o da abertura, não derruba a qualidade
            const tipico = quadros.sort((a, b) => a - b)[quadros.length >> 1];
            zerar();
            // Baixar não adiantou: o limite é outro (como economia de bateria a 30 quadros), então devolve a qualidade
            if (anterior && tipico > anterior.tipico * GANHO_MINIMO) {
                parado = true;
                mudar(anterior.nivel);
                return;
            }
            anterior = null;
            if (tipico <= LIMITE_MS || nivel === NIVEIS.length - 1) return;
            anterior = { nivel, tipico };
            mudar(Math.min(NIVEIS.length - 1, nivel + (tipico > MUITO_LENTO_MS ? 2 : 1)));
        },
    };
}

// Sem placa de vídeo o navegador desenha tudo no processador: já começa leve
export function semPlacaDeVideo() {
    const gl = document.createElement('canvas').getContext('webgl');
    if (!gl) return false;
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const nome = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '';
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /swiftshader|llvmpipe|basic render/i.test(nome);
}
