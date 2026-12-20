# Super Dino World

Jogo de plataforma 2D inspirado nos clássicos 16-bit do Super Nintendo, desenvolvido com **Next.js**, **React**, **TypeScript**, **HTML5 Canvas 2D**, **Web Audio API** e suporte completo a **PWA offline** para PC e Android.

Todo o visual, os cenários, os efeitos sonoros e as músicas são gerados **por código** — não há dependências de CDNs, APIs externas, imagens de sprites ou arquivos MP3/OGG.

---

## Sumário

- [Visão geral do jogo](#visão-geral-do-jogo)
- [Tecnologias utilizadas e o que cada uma faz](#tecnologias-utilizadas-e-o-que-cada-uma-faz)
- [Arquitetura e estrutura de arquivos](#arquitetura-e-estrutura-de-arquivos)
- [Técnicas de engenharia de jogos utilizadas](#técnicas-de-engenharia-de-jogos-utilizadas)
  - [Loop de jogo com passo de tempo fixo (Fixed Timestep)](#1-loop-de-jogo-com-passo-de-tempo-fixo-fixed-timestep)
  - [Máquina de estados (GameMode)](#2-máquina-de-estados-gamemode)
  - [Física de plataforma e "game feel"](#3-física-de-plataforma-e-game-feel)
  - [Sistema de colisão e representação de mapas](#4-sistema-de-colisão-e-representação-de-mapas)
  - [Renderização 2D HD, cel-shading e nitidez](#5-renderização-2d-hd-cel-shading-e-nitidez)
  - [Parallax, iluminação atmosférica e efeitos visuais](#6-parallax-iluminação-atmosférica-e-efeitos-visuais)
  - [Inteligência artificial de inimigos e chefe](#7-inteligência-artificial-de-inimigos-e-chefe)
  - [Áudio procedural com Web Audio API](#8-áudio-procedural-com-web-audio-api)
  - [Geração estruturada de fases](#9-geração-estruturada-de-fases)
  - [Persistência local com localStorage](#10-persistência-local-com-localstorage)
  - [Controles virtuais multi-toque para Android](#11-controles-virtuais-multi-toque-para-android)
  - [PWA e funcionamento 100% offline](#12-pwa-e-funcionamento-100-offline)
- [Como jogar offline no Android](#como-jogar-offline-no-android)
- [Controles (PC e Android)](#controles-pc-e-android)
- [Como executar e gerar builds](#como-executar-e-gerar-builds)

---

## Visão geral do jogo

- **8 fases** em **7 temas/biomas visuais**:
  - `1-1` — **Colina Verde** (`plains`)
  - `1-2` — **Vale das Flores** (`plains`, com saída secreta para o Palácio Verde)
  - `P-1` — **Palácio Verde** (`palace`, ativa os blocos `!` verdes em todas as fases)
  - `1-3` — **Gruta de Cristal** (`underground`)
  - `1-4` — **Bosque Dourado** (`forest`)
  - `1-5` — **Mansão Sombria** (`ghost`)
  - `1-6` — **Picos de Brasa** (`volcano`)
  - `1-7` — **Fortaleza de Ignis** (`castle`, batalha final contra o **Rei Ignis**)
- **Mapa-múndi interativo** em estilo ilha com caminhos desbloqueáveis, indicador de fase concluída e contagem de moedas dragão (`5` por fase).
- **Power-ups e mecânicas clássicas**: Cogumelo (`super`), Flor de Fogo (`fire`), Pena/Capa (`cape` com voo por P-Meter e planagem), Estrela (`star`), `1UP`, item na reserva (`reserve`), e o **ovo do Pip** (dinossauro montável com língua extensível, *flutter jump* e baforada de fogo ao engolir inimigos de fogo).
- **10 tipos de inimigos**, incluindo o chefe **Rei Ignis** (`shroom`, `turtle_green`, `turtle_red`, `flyer`, `piranha`, `boo`, `thwomp`, `lava_bubble`, `spiky` e `boss_ignis`).

---

## Tecnologias utilizadas e o que cada uma faz

| Tecnologia | Versão / Tipo | O que faz neste projeto |
| :--- | :--- | :--- |
| **Next.js** | `^15.2.0` (App Router) | Estrutura da aplicação web, empacotamento (bundling), pré-renderização estática da página inicial e suporte opcional a exportação estática (`STATIC_EXPORT=true`). |
| **React** | `^19.0.0` | Camada de interface (HUD, tela inicial, pausa, Game Over, tela de vitória, diálogos nativos `<dialog>` e controles virtuais). Não roda a física do jogo — recebe snapshots periódicos (`HudSnapshot`) do motor. |
| **TypeScript** | `^5.7.0` | Tipagem estática rigorosa para entidades, física, tiles, estados do jogo, save e snapshots de HUD (`npm run typecheck`). |
| **HTML5 Canvas 2D** | API nativa do navegador | Renderiza todo o mundo em 60 FPS: cenários com parallax, tiles chanfrados, sprites vetoriais *cel-shaded*, sombras, partículas, projéteis e transição *iris wipe*. |
| **Web Audio API** | API nativa do navegador | Sintetiza em tempo real **11 trilhas musicais** e **27 efeitos sonoros** usando osciladores (`triangle`, `square`, etc.) e envelopes de ganho, sem baixar nenhum arquivo de áudio. |
| **CSS moderno** | `src/app/globals.css` | Layout responsivo `16:9`, `100dvh`, `env(safe-area-inset-*)` para entalhes de celulares, `touch-action: none`, *media queries* de `pointer: coarse` para controles móveis e `<dialog>` nativo. |
| **Pointer Events API** | API nativa do navegador | Permite controle virtual multi-toque no Android com `setPointerCapture()`, possibilitando deslizar o dedo no D-Pad enquanto segura Pulo e Correr/Fogo ao mesmo tempo. |
| **ResizeObserver** | API nativa do navegador | Observa mudanças no tamanho da tela/rotação do celular e ajusta automaticamente a resolução interna do canvas (`syncCanvasSize`). |
| **localStorage** | API nativa do navegador | Salva progresso localmente (fases concluídas, saída secreta, moedas dragão, bloco verde ativado, vidas, moedas, pontuação, power-up, reserva, montaria no Pip e estado de mudo). |
| **PWA (Web App Manifest + Service Worker)** | API nativa do navegador | Permite instalar o jogo como app em tela cheia na tela inicial do Android e executá-lo **100% offline** através de cache de assets e chunks gerados pelo Next.js. |
| **Node.js (`zlib`)** | `scripts/generate-icons.mjs` | Script standalone com codificador PNG mínimo (CRC32 + `IDAT` via `zlib`) que gera os ícones `192×192`, `512×512`, `maskable` e `apple-touch-icon` sem depender de bibliotecas externas. |

---

## Arquitetura e estrutura de arquivos

O projeto separa claramente a **interface React** da **lógica e renderização do jogo** (arquitetura desacoplada):

```text
├── public/
│   ├── manifest.json         # Metadados PWA (nome, ícones, orientação paisagem, modo fullscreen/standalone)
│   ├── sw.js                 # Service Worker v2 (pré-cache automático de chunks Next.js + modo offline)
│   └── icons/                # Ícones PNG gerados proceduralmente (192, 512, maskable, apple-touch)
├── scripts/
│   └── generate-icons.mjs    # Gerador procedural de ícones PNG usando apenas fs/path/zlib
├── src/
│   ├── app/
│   │   ├── layout.tsx        # Metadados, manifest, ícones e viewport-fit=cover
│   │   ├── page.tsx          # Página principal que monta o componente GameClient
│   │   └── globals.css       # Estilos do gabinete 16:9, HUD, overlays, diálogos e gamepad touch
│   ├── components/
│   │   ├── GameClient.tsx    # Integra React com SuperDinoEngine, teclado, fullscreen, diálogo e registro do SW
│   │   └── TouchControls.tsx # Gamepad virtual multi-toque para telas sensíveis ao toque / Android
│   └── game/
│       ├── types.ts          # Constantes (TILE=16, VIEW_W=480, VIEW_H=270, FIXED_DT=1/60), enums e interfaces
│       ├── engine.ts         # Motor do jogo: loop fixo, física, colisões, IA, câmera, transições e emissão de HUD
│       ├── renderer.ts       # Cenários com parallax, nuvens, portão de meta, sombras de contato e mapa-múndi
│       ├── sprites.ts        # Desenho procedural HD em cel-shading: tiles, itens, Marco, Pip, inimigos e Rei Ignis
│       ├── levels.ts         # Construtor e definição das 8 fases + grafo de nós do mapa-múndi (WORLD_NODES)
│       ├── audio.ts          # Sintetizador chiptune 16-bit (RetroAudio) com trilhas e efeitos sonoros
│       └── storage.ts        # Carregamento, persistência e reset do progresso em localStorage
├── next.config.mjs           # Configuração do Next.js (com suporte opcional a STATIC_EXPORT=true)
├── package.json              # Scripts e dependências (Next.js, React, TypeScript)
└── tsconfig.json             # Configuração do compilador TypeScript
```

**Por que essa separação é importante?**
- O `requestAnimationFrame` roda exclusivamente dentro de `SuperDinoEngine` (`src/game/engine.ts`), evitando re-renders caros do React a cada frame.
- O React (`GameClient.tsx`) só atualiza o DOM quando há mudança de HUD (em média a cada `0.08s`, ou imediatamente em eventos como pausa, vitória e coleta de item).

---

## Técnicas de engenharia de jogos utilizadas

### 1. Loop de jogo com passo de tempo fixo (Fixed Timestep)
Implementado em `SuperDinoEngine.start()` (`src/game/engine.ts`):
- Usa `requestAnimationFrame` para agendar a renderização sincronizada com a taxa de atualização da tela.
- Usa um **acumulador de tempo** com `FIXED_DT = 1 / 60` (`~16.67 ms`): enquanto `accum >= FIXED_DT`, a simulação avança em passos determinísticos iguais, independentemente de o dispositivo ser 60 Hz, 90 Hz ou 120 Hz.
- Limita `rawDt` em `0.05s` (*frame clamping*) para evitar saltos bruscos ou atravessar plataformas se a aba congelar temporariamente.
- Ao ocultar a aba (`visibilitychange`), a renderização e simulação são pausadas para economizar bateria no celular.

### 2. Máquina de estados (`GameMode`)
Os estados possíveis ficam centralizados em `src/game/types.ts`:
- `title` (tela inicial com rolagem automática da fase `1-1`)
- `overworld` (mapa-múndi interativo)
- `playing` (gameplay ativo)
- `paused` (pausa)
- `stage_clear` (celebração e bônus de tempo antes da transição *iris wipe* para o mapa ou final)
- `player_dead` (animação de derrota com salto parabólico)
- `game_over` (tela de fim de jogo)
- `ending` (final da campanha após derrotar o Rei Ignis em `1-7`)

A transição de saída de fase usa uma flag de guarda (`stageClearTransitioning`) e proteção contra reentrada em `triggerIrisClose()` para garantir que a animação de fechamento da íris nunca reinicie em loop.

### 3. Física de plataforma e "game feel"
Implementados em `stepPlayer()` (`src/game/engine.ts`):
- **Coyote time (`0.11s`)**: permite pular por alguns instantes após sair da borda de uma plataforma.
- **Jump buffering (`0.12s`)**: registra o comando de pulo um pouco antes de tocar o chão e executa assim que aterrissa.
- **Gravidade variável**: segurar o botão de pulo reduz a gravidade durante a subida (`540` normal / `460` voando de capa vs `820` padrão), dando controle fino da altura.
- **Aceleração, atrito e derrapagem (*skidding*)**: virar em alta velocidade gera fumaça sob os pés.
- **P-Meter (`runCharge`)**: correr em alta velocidade carrega a barra; com carga `>= 0.85`, o jogador de Capa decola em voo.
- **Planagem de Capa (`capeGlide`)**: segurar pulo na queda limita a velocidade vertical e diminui a gravidade.
- **Pulo flutuante do Pip (`dinoFlutterUsed`)**: permite um segundo impulso aéreo montado no dinossauro.
- **Pulo giratório (`spinJumping`)**: quica sobre espinhos e certos inimigos perigosos e quebra blocos amarelos quando grande.
- **Hit-stop (`hitStop`) e Screen Shake (`shake`)**: micro-pausas de impacto e tremor de câmera ao pisar inimigos, bater no Rei Ignis ou acionar o botão verde.
- **Rampas de 45°**: cálculo contínuo da superfície via `localX` em `SlopeUpRight` e `SlopeDownRight`.

### 4. Sistema de colisão e representação de mapas
- Os cenários são armazenados em um array tipado **`Uint8Array`** (`width * height`), ocupando apenas 1 byte por tile para leitura rápida e baixo uso de memória.
- Colisões eixo-separado (**X** depois **Y**) com caixas delimitadoras **AABB** (`rectsOverlap`), evitando travar em quinas.
- **Plataformas unidirecionais** (`Platform`, `CloudTop`, `BossBridge` e plataformas móveis): só bloqueiam quando o jogador está caindo (`vy >= 0`) e o pé anterior estava próximo ou acima do topo (`prevBottom <= topo + tolerância`).
- **Acesso eficiente**: apenas os tiles visíveis dentro da janela da câmera (`startX..endX`, `startY..endY`) são desenhados a cada frame.

### 5. Renderização 2D HD, cel-shading e nitidez
Mesmo trabalhando em coordenadas virtuais clássicas `480×270` (16:9, com `TILE = 16`), todos os elementos são desenhados como **gráficos vetoriais de alta precisão** diretamente na resolução física da tela:
- **Canvas com `alpha: false`**: composição mais limpa e rápida.
- **Escala DPR adaptativa (`syncCanvasSize`)**: usa `Math.min(window.devicePixelRatio || 1, 3)` com buffer mínimo de `3×` (`1440×810`) e teto de `2880px` de largura, garantindo contornos nítidos sem estourar memória de GPU em celulares.
- **Pixel snapping da câmera**: `camX`, `camY` e o *shake* são arredondados para pixels reais do backing store (`Math.round(v * scale) / scale`) para evitar tremulação sub-pixel e frestas entre tiles durante o deslocamento.
- **Cel-shading nítido em `src/game/sprites.ts`**:
  - `celDraw(ctx, trace, base, detail, stroke, lineWidth)`: preenche a cor base, recorta (`clip`) para aplicar bandas de sombra e brilho direcional (luz fixa vinda do canto superior esquerdo), restaura o contexto e **retraça o contorno externo** — evitando que o `ctx.clip()` corrompa ou apague o traço.
  - `celOval(...)`: versão compacta para formas elípticas (botas, botões, focinhos, membros, cascos).
  - `drawEye(...)`: esclera contornada, sombra sutil de pálpebra superior, íris com realce inferior, pupila e **brilho duplo**.
  - **Proporção de traços**: contornos externos equilibrados (`0.72–0.95`) em tom `#1a0f22` e traços internos mais finos (`0.42–0.70`) para preservar detalhes em tamanho real.
- **Sombra de contato (`drawContactShadow`)**: elipse escura sutil sob inimigos e jogador no chão para ancorar visualmente os personagens.
- **Transição *Iris Wipe***: recorte circular clássico em `evenodd` que abre e fecha ao redor do jogador ao entrar e sair de fases.

### 6. Parallax, iluminação atmosférica e efeitos visuais
Em `src/game/renderer.ts`:
- **Parallax multicamadas** (nuvens fofas, montanhas distantes e colinas movendo-se em velocidades diferentes `0.09`, `0.16`, `0.32` da câmera) para sensação de profundidade.
- **Efeitos por bioma**: halo solar nas planícies e floresta, cristais brilhantes e poeira flutuante na caverna, folhas douradas na floresta, lua e névoa na mansão, montanhas vulcânicas e brasas subindo no vulcão/castelo.
- **Sistema de partículas e popups**: faíscas, fumaça, estilhaços de tijolos, anéis de impacto e textos flutuantes com contorno (`strokeText` + `fillText`).

### 7. Inteligência artificial de inimigos e chefe
Em `stepEnemies()` e `stepBoss()` (`src/game/engine.ts`):
- **Culling por distância**: inimigos comuns distantes (`> VIEW_W * 1.35`) não são simulados até chegarem perto.
- **Comportamentos distintos**:
  - `turtle_red`: verifica o tile à frente/abaixo para não cair de plataformas.
  - `boo`: entra no estado `shy` e para quando o jogador olha para ele; persegue em diagonal quando o jogador vira de costas.
  - `thwomp`: ciclo de estados `idle → fall → wait → rise` acionado pela proximidade horizontal.
  - `piranha`: emerge em senoide, evitando sair se o jogador estiver bem em cima do cano.
  - `lava_bubble`: salto periódico em arco senoidal.
  - `shell`: pode ser chutado, quica em paredes e derrota outros inimigos no caminho.
  - **`boss_ignis`**: patrulha a ponte entre os tiles `100..126`, alterna entre saltos e baforadas de fogo, entra em modo **enfurecido** quando `hp <= 2` (mais rápido e dispara 2 bolas de fogo) e conclui a campanha ao chegar a `0` HP.

### 8. Áudio procedural com Web Audio API
Implementado em `RetroAudio` (`src/game/audio.ts`):
- **Zero arquivos de som**: tudo é sintetizado em código usando `AudioContext`, `OscillatorNode` e `GainNode`.
- **11 trilhas em loop** (`title`, `overworld`, `plains`, `underground`, `forest`, `ghost`, `volcano`, `castle`, `palace`, `star`, `boss`), cada uma definida por `tempo`, forma de onda (`leadWave`/`bassWave`), ganhos e sequências de notas convertidas via tabela `NOTE_FREQ`.
- **27 efeitos sonoros** (`jump`, `spin`, `coin`, `dragon_coin`, `oneup`, `powerup`, `hurt`, `stomp`, `kick`, `fire`, `bump`, `break`, `spring`, `cape`, `dino_tongue`, `dino_mount`, `switch`, `checkpoint`, `goal`, `boss_roar`, `boss_hit`, `boss_defeat`, `death`, `gameover`, `map_move`, `map_enter`, `pause`, `reserve`).
- Desbloqueio automático do `AudioContext` na primeira interação do usuário (exigência dos navegadores modernos e Android).

### 9. Geração estruturada de fases
Em `src/game/levels.ts`:
- Um builder declarativo (`createBuilder`) fornece utilitários de alto nível: `ground()`, `pipe()`, `coinArc()`, `coinRow()`, `stair()`, `lavaPit()`, `fillRect()` e `decor()`.
- Cada fase retorna um objeto `LevelData` contendo o mapa em `Uint8Array`, lista de spawns de inimigos, plataformas móveis, meta normal/secreta e música do bioma.
- O mapa-múndi é definido por um grafo de nós (`WORLD_NODES`) com ligações direcionais (`left`, `right`, `up`, `down`) e condições de desbloqueio.

### 10. Persistência local com `localStorage`
Em `src/game/storage.ts`:
- Toda a evolução é serializada em JSON sob a chave `super-dino-world-save-v1`.
- Protegido contra ambiente SSR (`typeof window === 'undefined'`), modo privado/quota excedida (`try/catch`) e saves parciais (faz merge com `DEFAULT_SAVE`).
- Funciona normalmente mesmo sem conexão com a internet.

### 11. Controles virtuais multi-toque para Android
Em `src/components/TouchControls.tsx` e `src/app/globals.css`:
- Ativados automaticamente em telas sensíveis ao toque (`@media (pointer: coarse)`) ou janelas menores que `900px`.
- **D-Pad deslizante**: usa `onPointerDown` + `setPointerCapture` + `onPointerMove`, calculando direção a partir do vetor `(dx, dy)` com *dead zone* de `12px`.
- **Botões independentes** (`Y` Fogo/Correr/Língua, `A` Pulo Giratório, `B` Pular/Entrar), cada um capturando seu próprio `pointerId` para multi-toque real.
- `touch-action: none` impede zoom acidental e rolagem da tela durante o jogo.
- Botão de **tela cheia** tenta travar a orientação em paisagem (`screen.orientation.lock('landscape')`).

### 12. PWA e funcionamento 100% offline
Configurado em `public/manifest.json`, `public/sw.js`, `src/app/layout.tsx` e `src/components/GameClient.tsx`:
- **Web App Manifest (`public/manifest.json`)**: define `display: "standalone"`, `display_override: ["fullscreen", "standalone"]`, `orientation: "landscape"`, cores do tema e ícones `any` + `maskable` (que se adaptam aos recortes de ícones redondos/quadrados do Android).
- **Service Worker v2 (`public/sw.js`)**:
  - **Pré-cache na instalação (`install`)**: salva os recursos essenciais (`/`, `manifest.json`, ícones) e lê o HTML de `/` para **descobrir e cachear automaticamente todos os chunks `/_next/static/`** (JS, CSS e fontes com hash).
  - **Sincronização em tempo de execução (`CACHE_URLS`)**: assim que o Service Worker fica pronto na primeira visita, o `GameClient.tsx` envia a lista completa de scripts/estilos e recursos carregados via `document.querySelectorAll` e `performance.getEntriesByType('resource')`, garantindo que 100% do bundle fique salvo mesmo no primeiro acesso.
  - **Estratégia de rede**:
    - Navegações HTML (`request.mode === 'navigate'`): *network-first* com fallback offline usando `ignoreSearch: true` (funciona mesmo se aberto com parâmetros de URL).
    - Assets estáticos (`/_next/static/`, ícones, manifest): *cache-first* com atualização em segundo plano (*stale-while-revalidate*).
  - **Limpeza de caches antigos**: no evento `activate`, remove versões anteriores e assume controle imediatamente (`clients.claim()`).

---

## Como jogar offline no Android

> **Importante (requisito de segurança do Chrome/Edge no Android):**
> Service Workers e instalação de PWA só funcionam em conexões **HTTPS** (ou `localhost`). Se você abrir apenas via `http://192.168.x.x:3000` na rede local sem HTTPS, o Android permite jogar online, mas **não habilita** o modo offline nem o botão "Instalar app".

### Opção 1 — Publicar grátis em HTTPS (recomendado)
1. **Vercel** ou **Netlify** ou **Cloudflare Pages**:
   - Suba o repositório para o GitHub e conecte ao serviço.
   - Ele já gera um endereço `https://...` automaticamente com Next.js.
   - (Se preferir hospedar apenas arquivos estáticos, como no GitHub Pages, gere a pasta `out/` com `STATIC_EXPORT=true npm run build`.)
2. **No celular Android (Chrome ou Edge)**:
   - Abra o link `https://...` **uma vez com internet** e espere o jogo carregar por completo (isso aciona o Service Worker e baixa todos os chunks para o cache offline).
   - Toque em **📲 Instalar App** (ou no menu **⋮ → Instalar app / Adicionar à tela inicial**).
   - Pronto! Depois de instalado, você pode ativar o **Modo Avião** e jogar em tela cheia, com som e progresso salvo, **100% offline**.

### Opção 2 — Testar offline pelo computador via cabo USB (`localhost` no Android)
1. No PC, execute a build de produção:
   ```bash
   npm run build
   npm run start
   ```
2. Conecte o Android ao PC via USB com **Depuração USB** ativada.
3. No Chrome do PC, abra `chrome://inspect/#devices`, clique em **Port forwarding** e mapeie a porta `3000 → localhost:3000`.
4. No Chrome do Android, abra `http://localhost:3000` — por ser `localhost`, o Chrome ativa o Service Worker e permite instalar o app offline!

### Dicas para a melhor experiência no Android
- Vire o celular na horizontal (**modo paisagem**).
- Toque no ícone de tela cheia (**⛶**) no canto superior direito do HUD para aproveitar toda a tela.
- Você pode atualizar o cache offline automaticamente quando publicar uma nova versão: ao abrir com internet, o Service Worker baixa os novos arquivos e o jogo usa o cache atualizado na próxima abertura.

---

## Controles (PC e Android)

### Teclado (PC)
| Tecla | Ação |
| :--- | :--- |
| `←` `→` `↑` `↓` ou `W` `A` `S` `D` | Mover, olhar, agachar e navegar no mapa-múndi |
| `Espaço` / `Z` / `K` / `Enter` | Pular · Planar com a Capa · Flutter Jump do Pip · Entrar na fase |
| `X` / `Shift` / `J` | Correr · Bola de Fogo · Língua/Fogo do Pip |
| `C` / `E` / `L` | Pulo giratório (quica em espinhos e quebra blocos amarelos) |
| `R` / `Tab` | Soltar item guardado na reserva |
| `P` / `Esc` | Pausar / retomar |
| `M` | Silenciar / ativar som |

### Toque (Android)
- **D-Pad (esquerda)**: direcional deslizante multi-toque.
- **`B` (PULO / ENTRAR)**: pular, planar ou entrar na fase selecionada.
- **`Y` (FOGO)**: correr, lançar bola de fogo ou usar a língua/fogo do Pip.
- **`A` (GIRO)**: pulo giratório.

---

## Como executar e gerar builds

```bash
# Instalar dependências
npm install

# Ambiente de desenvolvimento
npm run dev

# Checagem de tipos TypeScript
npm run typecheck

# Build de produção Next.js + servidor
npm run build
npm run start

# Gerar exportação estática (pasta out/) — Linux/macOS
STATIC_EXPORT=true npm run build

# Gerar exportação estática (pasta out/) — Windows PowerShell
$env:STATIC_EXPORT='true'; npm run build

# Regerar os ícones PWA (192, 512, maskable, apple-touch)
node scripts/generate-icons.mjs
```
