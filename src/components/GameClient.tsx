'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { SuperDinoEngine } from '@/game/engine';
import { HudSnapshot, InputState, ItemKind, VIEW_H, VIEW_W } from '@/game/types';
import { TouchControls } from './TouchControls';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const INITIAL_HUD: HudSnapshot = {
  mode: 'title',
  levelCode: '1-1',
  levelName: 'Colina Verde',
  score: 0,
  coins: 0,
  lives: 5,
  time: 300,
  dragonCoins: 0,
  power: 'small',
  reserve: null,
  greenSwitch: false,
  ridingDino: false,
  bossHp: 0,
  bossMaxHp: 0,
  muted: false,
  runCharge: 0,
  clearSecret: false,
  clearBonus: 0,
  currentNodeName: 'Colina Verde',
  currentNodeCode: '1-1',
  currentNodeCleared: false,
  currentNodeDragonCoins: 0,
  totalCleared: 0,
  totalStages: 8,
};

function reserveLabel(kind: ItemKind | null): string {
  switch (kind) {
    case 'mushroom':
      return '🍄';
    case 'flower':
      return '🔥';
    case 'feather':
      return '🪶';
    case 'star':
      return '⭐';
    case 'oneup':
      return '1UP';
    case 'egg':
      return '🥚';
    default:
      return '—';
  }
}

export function GameClient() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cabinetRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SuperDinoEngine | null>(null);
  const controlsDialogRef = useRef<HTMLDialogElement | null>(null);
  const installDialogRef = useRef<HTMLDialogElement | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);

  const applyInput = useCallback((partial: Partial<InputState>) => {
    engineRef.current?.unlockAudio();
    engineRef.current?.setInputState(partial);
  }, []);

  // Initialize Game Engine + Keyboard + Visibility + PWA Service Worker
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new SuperDinoEngine(canvas, (nextHud) => setHud(nextHud));
    engineRef.current = engine;
    engine.start();

    // Register Service Worker & cache all active runtime bundles for full Android offline play
    if ('serviceWorker' in navigator && window.location.protocol !== 'file:') {
      navigator.serviceWorker
        .register('/sw.js', { scope: '/' })
        .then(async () => {
          const reg = await navigator.serviceWorker.ready;
          const worker = reg.active ?? navigator.serviceWorker.controller;
          if (!worker) return;
          const urls = new Set<string>([window.location.href]);
          document.querySelectorAll('script[src], link[rel="stylesheet"]').forEach((el) => {
            const src = el.getAttribute('src') || el.getAttribute('href');
            if (src) urls.add(new URL(src, window.location.origin).href);
          });
          if (typeof performance !== 'undefined' && performance.getEntriesByType) {
            performance.getEntriesByType('resource').forEach((entry) => {
              if (entry.name.startsWith(window.location.origin)) {
                urls.add(entry.name);
              }
            });
          }
          worker.postMessage({ type: 'CACHE_URLS', urls: Array.from(urls) });
        })
        .catch(() => {
          // Ignore registration errors in restricted dev contexts
        });
    }

    // Track standalone mode
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(standalone);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);

    // Pause heavy rendering when tab is hidden
    const onVisibility = () => {
      engine.setPausedRendering(document.hidden);
    };
    document.addEventListener('visibilitychange', onVisibility);

    // Keyboard bindings (prevent scrolling on arrows/space)
    const keys = new Set<string>();
    const syncKeys = () => {
      engine.setInputState({
        left: keys.has('ArrowLeft') || keys.has('KeyA'),
        right: keys.has('ArrowRight') || keys.has('KeyD'),
        up: keys.has('ArrowUp') || keys.has('KeyW'),
        down: keys.has('ArrowDown') || keys.has('KeyS'),
        jump: keys.has('Space') || keys.has('KeyZ') || keys.has('KeyK'),
        spin: keys.has('KeyC') || keys.has('KeyE') || keys.has('KeyL'),
        run: keys.has('KeyX') || keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('KeyJ'),
      });
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (controlsDialogRef.current?.open || installDialogRef.current?.open) return;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      engine.unlockAudio();

      if (e.code === 'KeyP' || e.code === 'Escape') {
        if (!e.repeat) engine.setInputState({ pausePressed: true });
        return;
      }
      if (e.code === 'KeyM' && !e.repeat) {
        engine.toggleMute();
        return;
      }
      if ((e.code === 'Tab' || e.code === 'KeyR') && !e.repeat) {
        e.preventDefault();
        engine.setInputState({ reservePressed: true });
        return;
      }
      if (e.code === 'Enter' && !e.repeat) {
        engine.setInputState({ jump: true });
        return;
      }
      keys.add(e.code);
      syncKeys();
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Enter') {
        engine.setInputState({ jump: false });
        return;
      }
      keys.delete(e.code);
      syncKeys();
    };

    const onBlur = () => {
      keys.clear();
      syncKeys();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      engine.stop();
      engineRef.current = null;
    };
  }, []);

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') setIsInstalled(true);
      setDeferredPrompt(null);
    } else {
      installDialogRef.current?.showModal();
    }
  };

  const handleFullscreen = async () => {
    const el = cabinetRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) {
        await el.requestFullscreen();
        if ('orientation' in screen && typeof (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock === 'function') {
          await (screen.orientation as ScreenOrientation & { lock: (o: string) => Promise<void> })
            .lock('landscape')
            .catch(() => {});
        }
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen denial on unsupported devices
    }
  };

  const hasProgress = hud.totalCleared > 0 || hud.score > 0;

  return (
    <main className="app-shell">
      <div className="portrait-tip">
        Dica: vire o celular na horizontal (paisagem) para ter a experiência completa de Super Nintendo!
      </div>

      <div ref={cabinetRef} className="cabinet">
        <canvas
          ref={canvasRef}
          width={VIEW_W * 3}
          height={VIEW_H * 3}
          className="game-canvas"
          aria-label="Tela do jogo Super Dino World"
        />

        {/* Top Retro HUD (visible in playing, overworld, paused, stage_clear) */}
        {(hud.mode === 'playing' || hud.mode === 'overworld' || hud.mode === 'paused' || hud.mode === 'stage_clear') && (
          <header className="hud-bar">
            <div className="hud-group">
              <span className="hud-pill gold">❤ {hud.lives}</span>
              <span className="hud-pill gold">🪙 {String(hud.coins).padStart(2, '0')}</span>
              {hud.mode === 'playing' && (
                <>
                  <span className="hud-pill">⭐ {hud.dragonCoins}/5</span>
                  <span className="hud-pill" title="P-Meter de voo">
                    <span className="p-meter">
                      <span style={{ width: `${Math.round(hud.runCharge * 100)}%` }} />
                    </span>
                  </span>
                </>
              )}
              {hud.greenSwitch && <span className="hud-pill green">! ON</span>}
            </div>

            {hud.mode === 'playing' && (
              <div className="hud-group">
                <button
                  type="button"
                  className="reserve-box"
                  onClick={() => engineRef.current?.triggerReserve()}
                  aria-label="Usar item da reserva"
                  title="Item Reserva (R ou Tab)"
                >
                  {reserveLabel(hud.reserve)}
                </button>
              </div>
            )}

            <div className="hud-group">
              <span className="hud-pill">{String(hud.score).padStart(6, '0')}</span>
              {hud.mode === 'playing' && <span className="hud-pill gold">⏱ {hud.time}</span>}
              <button
                type="button"
                className="icon-btn"
                aria-label={hud.muted ? 'Ativar som' : 'Silenciar som'}
                onClick={() => engineRef.current?.toggleMute()}
              >
                {hud.muted ? '🔇' : '🔊'}
              </button>
              <button
                type="button"
                className="icon-btn"
                aria-label="Tela cheia"
                onClick={handleFullscreen}
              >
                ⛶
              </button>
              {hud.mode === 'playing' && (
                <button
                  type="button"
                  className="icon-btn"
                  aria-label="Pausar jogo"
                  onClick={() => engineRef.current?.togglePause()}
                >
                  ❚❚
                </button>
              )}
            </div>
          </header>
        )}

        {/* Title Screen Overlay */}
        {hud.mode === 'title' && (
          <section className="overlay-center">
            <span className="title-badge">Edição 16-bit • PC &amp; Android</span>
            <h1 className="game-title">SUPER DINO<br />WORLD</h1>
            <p className="subtitle">
              8 fases em 5 biomas, mapa-múndi interativo, dinossauro montável, capa voadora,
              saída secreta, Palácio do Botão Verde e batalha contra o Rei Ignis!
            </p>
            <div className="cta-row">
              {hasProgress ? (
                <>
                  <button
                    type="button"
                    className="btn-primary emerald"
                    onClick={() => engineRef.current?.continueGame()}
                  >
                    ▶ Continuar ({hud.totalCleared}/{hud.totalStages})
                  </button>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => engineRef.current?.startNewGame()}
                  >
                    Novo Jogo
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => engineRef.current?.startNewGame()}
                >
                  ▶ Jogar Agora
                </button>
              )}
              <button
                type="button"
                className="btn-secondary"
                onClick={() => controlsDialogRef.current?.showModal()}
              >
                🎮 Controles
              </button>
              {!isInstalled && (
                <button type="button" className="btn-secondary" onClick={handleInstallClick}>
                  📲 Instalar App
                </button>
              )}
            </div>
          </section>
        )}

        {/* Overworld Stage Selector Bar */}
        {hud.mode === 'overworld' && (
          <div className="overworld-strip">
            <strong>
              {hud.currentNodeCode} — {hud.currentNodeName}
            </strong>
            <small>
              ⭐ {hud.currentNodeDragonCoins}/5 {hud.currentNodeCleared ? '• ✓ Concluída' : ''}
            </small>
            <button
              type="button"
              className="btn-primary emerald"
              onClick={() => engineRef.current?.enterStage(hud.currentNodeCode.toLowerCase())}
            >
              Entrar
            </button>
          </div>
        )}

        {/* Helpful stage hint on desktop */}
        {hud.mode === 'playing' && hud.hint && <div className="stage-hint">{hud.hint}</div>}

        {/* Pause Overlay */}
        {hud.mode === 'paused' && (
          <section className="overlay-center">
            <h2 className="game-title" style={{ fontSize: 'clamp(1.6rem, 3.2vw, 2.8rem)' }}>
              PAUSADO
            </h2>
            <p className="subtitle">
              {hud.levelCode} — {hud.levelName}
            </p>
            <div className="cta-row">
              <button
                type="button"
                className="btn-primary"
                onClick={() => engineRef.current?.togglePause()}
              >
                ▶ Continuar
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => engineRef.current?.restartCurrentStage()}
              >
                ↺ Reiniciar Fase
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => engineRef.current?.openOverworld()}
              >
                🗺 Mapa
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => controlsDialogRef.current?.showModal()}
              >
                🎮 Controles
              </button>
            </div>
          </section>
        )}

        {/* Stage Clear Banner */}
        {hud.mode === 'stage_clear' && (
          <section className="overlay-center" style={{ background: 'rgba(8, 16, 40, 0.35)' }}>
            <span className="title-badge">
              {hud.clearSecret ? '🌟 Saída Secreta Encontrada!' : '🏆 Fase Concluída!'}
            </span>
            <h2 className="game-title" style={{ fontSize: 'clamp(1.6rem, 3.5vw, 3rem)' }}>
              +{hud.clearBonus} BÔNUS
            </h2>
          </section>
        )}

        {/* Game Over */}
        {hud.mode === 'game_over' && (
          <section className="overlay-center">
            <h2 className="game-title">GAME OVER</h2>
            <p className="subtitle">Pontuação final: {hud.score.toLocaleString('pt-BR')}</p>
            <div className="cta-row">
              <button
                type="button"
                className="btn-primary"
                onClick={() => engineRef.current?.startNewGame()}
              >
                ↺ Jogar Novamente
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => engineRef.current?.openOverworld()}
              >
                🗺 Voltar ao Mapa
              </button>
            </div>
          </section>
        )}

        {/* Victory Ending */}
        {hud.mode === 'ending' && (
          <section className="overlay-center">
            <span className="title-badge">👑 Campanha Concluída!</span>
            <h2 className="game-title">PARABÉNS!</h2>
            <p className="subtitle">
              Você derrotou o Rei Ignis e salvou a Ilha dos Dinos!
              <br />
              Pontuação: <strong>{hud.score.toLocaleString('pt-BR')}</strong> • Fases:{' '}
              <strong>
                {hud.totalCleared}/{hud.totalStages}
              </strong>
            </p>
            <div className="cta-row">
              <button
                type="button"
                className="btn-primary emerald"
                onClick={() => engineRef.current?.openOverworld()}
              >
                🗺 Explorar Segredos
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => engineRef.current?.startNewGame()}
              >
                Novo Jogo
              </button>
            </div>
          </section>
        )}

        {/* Touch Virtual Gamepad for Android / Phones */}
        <TouchControls mode={hud.mode} onInput={applyInput} />
      </div>

      {/* Concise Desktop Shortcut Strip */}
      <footer className="desktop-footer">
        <span>
          <kbd>←</kbd> <kbd>→</kbd> / <kbd>A</kbd> <kbd>D</kbd> Mover
        </span>
        <span>
          <kbd>Espaço</kbd> / <kbd>Z</kbd> Pular
        </span>
        <span>
          <kbd>X</kbd> / <kbd>Shift</kbd> Correr · Fogo · Língua do Pip
        </span>
        <span>
          <kbd>C</kbd> / <kbd>E</kbd> Pulo Giratório
        </span>
        <span>
          <kbd>R</kbd> Reserva
        </span>
        <span>
          <kbd>P</kbd> Pausa
        </span>
        {!isInstalled && (
          <button type="button" className="icon-btn" onClick={handleInstallClick}>
            📲 Instalar no Android / PC
          </button>
        )}
      </footer>

      {/* Native Controls Dialog (dismissible via Esc & Android back gesture) */}
      <dialog ref={controlsDialogRef} className="game-dialog" aria-labelledby="controls-title">
        <h2 id="controls-title">🎮 Controles</h2>
        <div className="dialog-grid">
          <kbd>← → ↑ ↓ / WASD</kbd>
          <span>Mover, olhar, navegar no mapa</span>
          <kbd>Espaço / Z</kbd>
          <span>Pular · Planar com a Capa · Entrar na fase</span>
          <kbd>X / Shift</kbd>
          <span>Correr · Bola de Fogo · Língua do Pip</span>
          <kbd>C / E</kbd>
          <span>Pulo giratório (quica em espinhos!)</span>
          <kbd>R / Tab</kbd>
          <span>Soltar item guardado na reserva</span>
          <kbd>P / Esc</kbd>
          <span>Pausar jogo</span>
          <kbd>M</kbd>
          <span>Ligar / desligar som</span>
        </div>
        <p style={{ margin: 0, fontSize: '0.84rem', color: '#cbd5e1' }}>
          No Android, o controle virtual multi-toque aparece automaticamente na tela. Você pode
          deslizar o dedão pelo direcional enquanto segura Correr e Pular!
        </p>
        <div className="dialog-actions">
          <button
            type="button"
            className="btn-primary"
            onClick={() => controlsDialogRef.current?.close()}
          >
            Entendi
          </button>
        </div>
      </dialog>

      {/* Native Install PWA Dialog */}
      <dialog ref={installDialogRef} className="game-dialog" aria-labelledby="install-title">
        <h2 id="install-title">📲 Instalar no Android ou PC</h2>
        <p style={{ fontSize: '0.9rem', lineHeight: 1.5, color: '#e2e8f0' }}>
          Este jogo é um <strong>Web App Progressivo (PWA)</strong> que funciona em tela cheia e
          até offline:
        </p>
        <ul style={{ fontSize: '0.88rem', lineHeight: 1.6, paddingLeft: '1.2rem', color: '#e2e8f0' }}>
          <li>
            <strong>Android (Chrome / Edge):</strong> abra o link <strong>HTTPS</strong> do jogo uma
            vez com internet, toque no menu <strong>⋮</strong> do navegador e escolha{' '}
            <strong>&ldquo;Instalar app&rdquo;</strong> ou{' '}
            <strong>&ldquo;Adicionar à tela inicial&rdquo;</strong>. Depois disso ele abre e salva
            seu progresso <strong>100% offline</strong>.
          </li>
          <li>
            <strong>Computador (Chrome / Edge):</strong> clique no ícone de instalação na barra de
            endereço ou use o menu do navegador.
          </li>
          <li>
            <strong>iPhone (Safari):</strong> toque em <strong>Compartilhar</strong> e depois{' '}
            <strong>&ldquo;Adicionar à Tela de Início&rdquo;</strong>.
          </li>
        </ul>
        <div className="dialog-actions">
          <button
            type="button"
            className="btn-primary"
            onClick={() => installDialogRef.current?.close()}
          >
            Fechar
          </button>
        </div>
      </dialog>
    </main>
  );
}
