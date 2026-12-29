// Recorde e traje ficam guardados no navegador de quem joga.
const CHAVE_RECORDE = 'capi3d_recorde';
const CHAVE_TRAJE = 'capi3d_traje';

function ler(chave) {
    try {
        return localStorage.getItem(chave);
    } catch (_e) {
        return null;
    }
}

function gravar(chave, valor) {
    try {
        localStorage.setItem(chave, String(valor));
    } catch (_e) {
        // Sem armazenamento (aba anônima, por exemplo): o jogo segue sem guardar
    }
}

let recorde = Math.max(0, parseInt(ler(CHAVE_RECORDE), 10) || 0);

export function lerRecorde() {
    return recorde;
}

// Devolve true quando a partida bateu o recorde
export function registrarPartida(pontos) {
    if (pontos <= recorde) return false;
    recorde = pontos;
    gravar(CHAVE_RECORDE, pontos);
    return true;
}

export function lerTraje(validos, padrao) {
    const salvo = ler(CHAVE_TRAJE);
    return validos.includes(salvo) ? salvo : padrao;
}

export function salvarTraje(traje) {
    gravar(CHAVE_TRAJE, traje);
}
