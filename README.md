# Capi3D

Jogo de corrida em 3D que roda no navegador: uma capivara corre por uma colina que não acaba e você desvia dos obstáculos, no computador ou no celular.

**[Jogar agora](https://andreruperto.github.io/Capi3D/)**

![Menu na beira do rio e partida desviando dos ipês-roxos](docs/visual/rio.webp)

![Menu na Lua com a capivara astronauta e partida desviando dos meteoritos](docs/visual/lua.webp)

## O jogo

- **Dois cenários:** a beira do rio, com ipês-roxos no caminho, e a Lua, com meteoritos e a Terra no céu.
- **Cinco trajes:** natural, óculos, samurai, nobre e astronauta.
- **Regra:** cada fileira tem dois obstáculos e deixa uma pista livre. Vá para ela ou pule por cima. Bateu, acabou.
- **Pontos:** cada fileira vale 2 pontos. A corrida acelera aos poucos até os 1.100 pontos e a cor do céu muda no caminho.
- **Recorde, traje e cenário** ficam guardados no seu navegador.

| Ação | Teclado | Celular |
|---|---|---|
| Mudar de pista | ← → ou A e D | Arrastar para os lados |
| Pular | ↑ ou W | Arrastar para cima |
| Pausar | Espaço | Botão no canto da tela |

As teclas podem ser trocadas em "Como jogar".

## Como funciona

- **O mundo gira, a capivara não anda.** A colina é uma esfera de raio 26 que roda embaixo dela, e os obstáculos são plantados na superfície, fora da vista.
- **Obstáculos reaproveitados:** 70 peças ficam prontas e voltam para a fila quando saem da tela, sem criar objetos durante a partida.
- **Colisão por distância** entre a capivara e cada obstáculo na pista. O custo cresce só com a quantidade deles na tela, O(n).
- **Mesma velocidade em qualquer tela:** a partida avança em passos fixos de 1/60 de segundo, em monitor de 60 ou de 120 Hz.
- **Qualidade automática:** se o aparelho não dá conta, o jogo baixa a resolução e tira a sombra.
- **Cenário feito em código:** árvores, meteoritos, céu, rio e Terra são gerados na hora. Só as capivaras vêm de modelos do Blender.

## Tecnologias

JavaScript, Three.js, GLSL, Blender, Parcel, Vitest, ESLint e GitHub Actions, que testa e publica no GitHub Pages a cada merge.

## Rodar no seu computador

Precisa do [Node.js](https://nodejs.org/).

```bash
git clone https://github.com/AndreRuperto/Capi3D.git
cd Capi3D
npm install
npm start
```

O jogo abre em http://localhost:1234. Para conferir o código, `npm test` e `npm run lint`.

| Arquivo em `src/js` | O que faz |
|---|---|
| `main.js` | Partida, câmera, capivara e telas |
| `cenario.js` | Céu, luz, chão e troca de cenário |
| `espaco.js` | Peças da Lua, Terra e traje de astronauta |
| `trees.js` | Obstáculos e o que fica em volta da trilha |
| `controls.js` | Teclado e toque |
| `qualidade.js` | Ajuste ao desempenho do aparelho |
| `placar.js` | Recorde e escolhas guardadas |

## Quem fez

Trabalho em grupo da disciplina de Computabilidade e Complexidade de Algoritmos, no 6º semestre de Ciência da Computação da UDF, com a professora Kadidja Valéria.

- [André Ruperto](https://github.com/AndreRuperto)
- [José Henrique](https://github.com/jhenriquedsm)
- [Julio Augusto](https://github.com/Julio-A-Tec)
- [Miguel de Moraes](https://github.com/miguel-mb-cell)

O visual atual, a Lua, o traje de astronauta e o controle por toque foram feitos depois da entrega, em dezembro de 2026.
