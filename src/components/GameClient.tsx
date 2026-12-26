'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { SuperDinoEngine } from '@/game/engine';
import { HudSnapshot, InputState, ItemKind, SaveSlotId, SaveSlotSummary, VIEW_H, VIEW_W } from '@/game/types';
import { TouchControls } from './TouchControls';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const INITIAL_HUD: HudSnapshot = {
  mode: 'title',
  levelCode: '1-1',
  levelName: 'Colina Verde',
  currentWorldId: 1,
  worldName: 'Ilha dos Dinos',
  worldSubtitle: 'Colinas, Grutas & Fortaleza de Ignis',
  worldAccent: '#42e66b',
  unlockedWorlds: [1],
  worldProgress: [
    { id: 1, code: 'M1', name: 'Ilha dos Dinos', cleared: 0, total: 8, unlocked: true, accent: '#42e66b' },
    { id: 2, code: 'M2', name: 'Planície Donut', cleared: 0, total: 6, unlocked: false, accent: '#ffd93d' },
    { id: 3, code: 'M3', name: 'Cúpula Celeste', cleared: 0, total: 5, unlocked: false, accent: '#5ce1ff' },
    { id: 4, code: 'M4', name: 'Estrada Estrela', cleared: 0, total: 5, unlocked: false, accent: '#ff70c8' },
  ],
  score: 0,
  coins: 0,
  lives: 5,
  time: 300,
  dragonCoins: 0,
  power: 'small',
  reserve: null,
  greenSwitch: false,
  switches: { green: false, yellow: false, blue: false, red: false },
  pSwitchTimer: 0,
  hasKey: false,
  carryingShell: false,
  nearDoorLabel: null,
  nearPipeLabel: null,
  ridingDino: false,
  bossHp: 0,
  bossMaxHp: 0,
  bossName: 'Rei Ignis',
  muted: false,
  runCharge: 0,
  clearSecret: false,
  clearBonus: 0,
  clearLabel: 'Fase Concluída!',
  currentNodeName: 'Colina Verde',
  currentNodeCode: '1-1',
  currentNodeId: '1-1',
  currentNodeCleared: false,
  currentNodeDragonCoins: 0,
  totalCleared: 0,
  totalStages: 24,
  worldUnlockBanner: null,
  activeSlot: 1,
  savedStage: null,
  saveToast: null,
};

function formatSavedTime(ts: number | null): string {
  if (!ts) return '';
  try {
    const d = new Date(ts);
    return d.toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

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
    case 'key':
      return '🗝';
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
  const saveDialogRef = useRef<HTMLDialogElement | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [slots, setSlots] = useState<SaveSlotSummary[]>([]);
  const [backupText, setBackupText] = useState('');
  const [backupMsg, setBackupMsg] = useState<string | null>(null);
  const [showBackup, setShowBackup] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);

  const refreshSlots = useCallback(() => {
    const eng = engineRef.current;
    if (!eng) return;
    setSlots(eng.getSaveSlots());
  }, []);

  const openSaveDialog = useCallback(() => {
    refreshSlots();
    setBackupMsg(null);
    setShowBackup(false);
    saveDialogRef.current?.showModal();
  }, [refreshSlots]);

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

    // Auto-save mid-stage progress on Android app switch / tab lock / close!
    const onVisibility = () => {
      if (document.hidden) {
        engine.autoSaveOnBackground();
      }
      engine.setPausedRendering(document.hidden);
    };
    const onPageHide = () => {
      engine.autoSaveOnBackground();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('beforeunload', onPageHide);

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
      if (controlsDialogRef.current?.open || installDialogRef.current?.open || saveDialogRef.current?.open) return;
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
      if (e.code === 'KeyQ' && !e.repeat) {
        engine.cycleWorld(-1);
        return;
      }
      if (e.code === 'PageUp' && !e.repeat) {
        e.preventDefault();
        engine.cycleWorld(-1);
        return;
      }
      if (e.code === 'PageDown' && !e.repeat) {
        e.preventDefault();
        engine.cycleWorld(1);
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
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('beforeunload', onPageHide);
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
                  {hud.pSwitchTimer > 0 && (
                    <span className="hud-pill pswitch">⏱ P {Math.ceil(hud.pSwitchTimer)}s</span>
                  )}
                  {hud.hasKey && <span className="hud-pill gold">🗝 CHAVE</span>}
                  {hud.carryingShell && <span className="hud-pill gold">🐢 CASCO</span>}
                </>
              )}
              <div className="switch-dots" title="Palácios do Botão !">
                <span className={`sw-dot green ${hud.switches.green ? 'on' : ''}`}>!</span>
                <span className={`sw-dot yellow ${hud.switches.yellow ? 'on' : ''}`}>!</span>
                <span className={`sw-dot blue ${hud.switches.blue ? 'on' : ''}`}>!</span>
                <span className={`sw-dot red ${hud.switches.red ? 'on' : ''}`}>!</span>
              </div>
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
                aria-label="Salvar jogo"
                title="Salvar fase agora (memória do navegador / Android)"
                onClick={() => {
                  if (hud.mode === 'playing') {
                    engineRef.current?.saveCurrentStage();
                  } else {
                    openSaveDialog();
                  }
                }}
              >
                💾
              </button>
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
            <span className="title-badge">Edição Expandida • 4 Mundos &amp; 24 Fases</span>
            <h1 className="game-title">SUPER DINO<br />WORLD</h1>
            <p className="subtitle">
              4 mapas-múndi, 24 fases em 11 biomas, natação, gelo, Estrada Estrela,
              portas, canos dourados, P-Switch, 4 Palácios !, carregar cascos, Dry Bones,
              Chave &amp; Fechadura, Pip montável, capa voadora e 4 chefes épicos!
            </p>
            <div className="cta-row">
              {hasProgress ? (
                <>
                  {hud.savedStage ? (
                    <button
                      type="button"
                      className="btn-primary emerald"
                      onClick={() => engineRef.current?.resumeSavedStage()}
                    >
                      ▶ Retomar {hud.savedStage.levelCode}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn-primary emerald"
                      onClick={() => engineRef.current?.continueGame()}
                    >
                      ▶ Continuar ({hud.totalCleared}/{hud.totalStages})
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={openSaveDialog}
                  >
                    💾 Arquivos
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
                <>
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => engineRef.current?.startNewGame()}
                  >
                    ▶ Jogar Agora
                  </button>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={openSaveDialog}
                  >
                    💾 Arquivos
                  </button>
                </>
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

        {/* Overworld World Tabs & Stage Selector Bar */}
        {hud.mode === 'overworld' && (
          <>
            <nav className="world-tabs" aria-label="Selecionar mapa-múndi">
              {hud.worldProgress.map((w) => {
                const active = w.id === hud.currentWorldId;
                return (
                  <button
                    key={w.id}
                    type="button"
                    className={`world-tab ${active ? 'active' : ''} ${w.unlocked ? '' : 'locked'}`}
                    style={active ? { borderColor: w.accent, boxShadow: `0 0 12px ${w.accent}66` } : undefined}
                    disabled={!w.unlocked}
                    onClick={() => engineRef.current?.switchWorld(w.id)}
                    title={w.unlocked ? `${w.name} (${w.cleared}/${w.total})` : `Derrote o chefe do Mundo ${w.id - 1} para abrir!`}
                  >
                    <strong>{w.unlocked ? w.code : '🔒'}</strong>
                    <span>
                      {w.cleared}/{w.total}
                    </span>
                  </button>
                );
              })}
            </nav>

            {hud.worldUnlockBanner && (
              <div className="world-unlock-toast">{hud.worldUnlockBanner}</div>
            )}

            <div className="overworld-strip">
              <span
                style={{
                  color: hud.worldAccent,
                  fontWeight: 900,
                  fontSize: '0.72rem',
                  textTransform: 'uppercase',
                  letterSpacing: '0.04em',
                }}
              >
                {hud.worldName}
              </span>
              <strong>
                {hud.currentNodeCode} — {hud.currentNodeName}
              </strong>
              <small>
                ⭐ {hud.currentNodeDragonCoins}/5 {hud.currentNodeCleared ? '• ✓ Concluída' : ''}
              </small>
              <button
                type="button"
                className="btn-primary emerald"
                onClick={() => engineRef.current?.enterStage(hud.currentNodeId)}
              >
                Entrar
              </button>
              <button
                type="button"
                className="btn-secondary"
                style={{ padding: '0.42rem 0.72rem', fontSize: '0.8rem' }}
                onClick={openSaveDialog}
                title="Arquivos salvos (A / B / C)"
              >
                💾 Salvar
              </button>
            </div>
          </>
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
                className="btn-primary emerald"
                onClick={() => engineRef.current?.saveCurrentStage()}
              >
                💾 Salvar Fase
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={openSaveDialog}
              >
                📂 Arquivos (A/B/C)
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
              {hud.clearSecret ? '🌟 Saída Secreta Encontrada!' : `🏆 ${hud.clearLabel}`}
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
            <span className="title-badge">👑 Todos os 4 Mundos Salvos!</span>
            <h2 className="game-title">PARABÉNS!</h2>
            <p className="subtitle">
              Você derrotou o Rei Ignis Supremo e libertou todos os 4 reinos da Ilha dos Dinos!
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

        {/* Save Toast Notification */}
        {hud.saveToast && <div className="save-toast">{hud.saveToast}</div>}

        {/* Touch Virtual Gamepad for Android / Phones */}
        <TouchControls mode={hud.mode} onInput={applyInput} />
      </div>

      {/* Concise Desktop Shortcut Strip */}
      <footer className="desktop-footer">
        <span>
          <kbd>←</kbd> <kbd>→</kbd> Mover
        </span>
        <span>
          <kbd>↑</kbd> Porta · <kbd>↓</kbd> Cano Dourado
        </span>
        <span>
          <kbd>Espaço</kbd> Pular / Nadar
        </span>
        <span>
          <kbd>X</kbd> / <kbd>Shift</kbd> Correr · Segurar Casco · Fogo · Pip
        </span>
        <span>
          <kbd>C</kbd> Giro / Soltar Pip
        </span>
        <span>
          <kbd>Q</kbd> Trocar Mundo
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
        <h2 id="controls-title">🎮 Controles (Super Dino World)</h2>
        <div className="dialog-grid">
          <kbd>← → ↑ ↓ / WASD</kbd>
          <span>Mover, entrar em portas (↑), descer em canos dourados (↓)</span>
          <kbd>Espaço / Z</kbd>
          <span>Pular · Planar com a Capa · Nadar · Entrar na fase</span>
          <kbd>X / Shift</kbd>
          <span>Correr · Segurar e chutar cascos · Fogo · Capa · Língua do Pip</span>
          <kbd>C / E</kbd>
          <span>Pulo giratório (quica em espinhos / solta o Pip no ar!)</span>
          <kbd>Q / PgUp / PgDn</kbd>
          <span>Alternar entre os 4 mundos desbloqueados no mapa</span>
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

      {/* Native Save Slots Dialog (3 local browser / Android slots + optional backup) */}
      <dialog ref={saveDialogRef} className="game-dialog save-dialog" aria-labelledby="save-title">
        <h2 id="save-title">💾 Arquivos Salvos (Navegador / Android)</h2>
        <p className="save-note">
          Seus saves ficam guardados localmente na memória do navegador (incluindo o app instalado
          no Android). O progresso também é salvo automaticamente ao concluir fases ou ao minimizar
          o aplicativo.
        </p>

        <div className="save-slot-list">
          {slots.map((s) => (
            <div key={s.slot} className={`save-slot-card ${s.active ? 'active' : ''}`}>
              <div className="save-slot-head">
                <strong>
                  {s.label} {s.active && <span className="slot-badge">ATIVO</span>}
                </strong>
                <small>{s.empty ? 'Vazio' : formatSavedTime(s.updatedAt)}</small>
              </div>

              {s.empty ? (
                <p className="save-slot-empty">Nenhum progresso salvo ainda neste arquivo.</p>
              ) : (
                <div className="save-slot-meta">
                  <span>🌍 M{s.worldId} · {s.clearedCount}/24 fases</span>
                  <span>⭐ {s.totalDragonCoins}</span>
                  <span>❤ {s.lives}</span>
                  <span>{s.score.toLocaleString('pt-BR')} pts</span>
                  <span className="slot-switches">
                    <i className={`sw-dot green ${s.switches.green ? 'on' : ''}`}>!</i>
                    <i className={`sw-dot yellow ${s.switches.yellow ? 'on' : ''}`}>!</i>
                    <i className={`sw-dot blue ${s.switches.blue ? 'on' : ''}`}>!</i>
                    <i className={`sw-dot red ${s.switches.red ? 'on' : ''}`}>!</i>
                  </span>
                </div>
              )}

              {s.savedStage && (
                <div className="slot-bookmark">
                  📌 Fase salva: <strong>{s.savedStage.levelCode} — {s.savedStage.levelName}</strong>
                  <span> ({Math.round(s.savedStage.timeLeft)}s restantes)</span>
                </div>
              )}

              <div className="save-slot-actions">
                <button
                  type="button"
                  className="btn-slot save"
                  onClick={() => {
                    engineRef.current?.saveGameToSlot(s.slot);
                    refreshSlots();
                  }}
                >
                  💾 {hud.mode === 'playing' || hud.mode === 'paused' ? 'Salvar Fase Aqui' : 'Salvar Aqui'}
                </button>
                {!s.empty && s.savedStage && (
                  <button
                    type="button"
                    className="btn-slot resume"
                    onClick={() => {
                      saveDialogRef.current?.close();
                      engineRef.current?.loadSaveSlot(s.slot, true);
                    }}
                  >
                    ▶ Retomar {s.savedStage.levelCode}
                  </button>
                )}
                {!s.empty && (
                  <button
                    type="button"
                    className="btn-slot load"
                    onClick={() => {
                      saveDialogRef.current?.close();
                      engineRef.current?.loadSaveSlot(s.slot, false);
                    }}
                  >
                    🗺 Mapa
                  </button>
                )}
                {!s.empty && (
                  <button
                    type="button"
                    className="btn-slot del"
                    onClick={() => {
                      engineRef.current?.deleteSaveSlot(s.slot);
                      refreshSlots();
                    }}
                    aria-label={`Apagar ${s.label}`}
                  >
                    🗑
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="backup-section">
          <button
            type="button"
            className="btn-secondary"
            style={{ width: '100%', fontSize: '0.78rem', padding: '0.4rem 0.7rem' }}
            onClick={() => {
              const next = !showBackup;
              setShowBackup(next);
              setBackupMsg(null);
              if (next) {
                setBackupText(engineRef.current?.exportActiveSlotBackup() ?? '');
              }
            }}
          >
            {showBackup ? '▲ Ocultar backup manual (PC ↔ Android)' : '⇄ Backup manual (copiar / colar entre PC e Android)'}
          </button>
          {showBackup && (
            <div className="backup-box">
              <textarea
                value={backupText}
                onChange={(e) => setBackupText(e.target.value)}
                rows={4}
                aria-label="Código JSON de backup"
                placeholder="Cole aqui um backup JSON para importar no arquivo ativo..."
              />
              <div className="cta-row">
                <button
                  type="button"
                  className="btn-slot load"
                  onClick={async () => {
                    const txt = engineRef.current?.exportActiveSlotBackup() ?? '';
                    setBackupText(txt);
                    try {
                      await navigator.clipboard.writeText(txt);
                      setBackupMsg('✅ Backup copiado! Guarde ou cole no seu celular Android.');
                    } catch {
                      setBackupMsg('Código gerado acima — selecione e copie manualmente.');
                    }
                  }}
                >
                  📋 Copiar Backup
                </button>
                <button
                  type="button"
                  className="btn-slot save"
                  onClick={() => {
                    const target: SaveSlotId = hud.activeSlot;
                    const res = engineRef.current?.importBackupToSlot(target, backupText);
                    if (res && !res.ok) {
                      setBackupMsg(`⚠ ${res.error}`);
                    } else {
                      refreshSlots();
                      setBackupMsg(`✅ Importado para o Arquivo ${target === 1 ? 'A' : target === 2 ? 'B' : 'C'}!`);
                    }
                  }}
                >
                  📥 Importar no Ativo
                </button>
              </div>
              {backupMsg && <p className="backup-msg">{backupMsg}</p>}
            </div>
          )}
        </div>

        <div className="dialog-actions">
          <button
            type="button"
            className="btn-primary"
            onClick={() => saveDialogRef.current?.close()}
          >
            Fechar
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
