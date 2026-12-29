# Duelo Palito

Luta 2D com bonecos ragdoll e multiplayer online para 2 jogadores, inspirada em *Supreme Duelist Stickman*.
Só HTML, CSS e JavaScript: roda no GitHub Pages sem servidor próprio.

## Publicar
1. Crie em github.com um repositório **público** (ex.: `duelo-palito`).
2. *Add file → Upload files*: envie `index.html` e todos os `.js` na **raiz** do repositório. *Commit changes*.
3. *Settings → Pages → Build and deployment*: Source = *Deploy from a branch*, Branch = `main`, pasta `/ (root)`. *Save*.
4. Espere um ou dois minutos e abra `https://SEU-USUARIO.github.io/duelo-palito/`.

## Jogar com um amigo
1. Você toca em **Criar Sala** e manda o código (ou o botão *Compartilhar link*).
2. Seu amigo abre o mesmo site, digita o código e toca em **Entrar na Sala**.

Quem cria a sala deve deixar o jogo aberto na tela: o aparelho dele roda a partida.

## Controles
- PC: WASD ou setas (cima = pulo e pulo duplo, baixo no ar = queda rápida), Espaço/J = especial.
- Celular: arraste no lado esquerdo; botão redondo = especial.

## Arquivos
| arquivo | conteúdo |
|---|---|
| `index.html` | telas e estilo |
| `dados.js` | armas e arenas (edite para criar as suas) |
| `fisica.js` | ragdoll e movimentação |
| `jogo.js` | regras, golpes, especiais, perigos, bot |
| `desenho.js` | gráficos, partículas, câmera lenta, sons |
| `rede.js` | lobby, controles, conexão e sincronização |

## Se não conectar
Algumas redes (4G/5G, escola, empresa) bloqueiam conexão direta. Teste os dois no mesmo Wi-Fi ou troque de rede.
Para uma solução definitiva, configure um servidor TURN em `PEER_OPCOES`, no começo de `rede.js`.
