'use client';

import { useRef, useState } from 'react';
import type { GameMode, InputState } from '@/game/types';

interface TouchControlsProps {
  mode: GameMode;
  onInput: (partial: Partial<InputState>) => void;
}

export function TouchControls({ mode, onInput }: TouchControlsProps) {
  const [activeDir, setActiveDir] = useState({ left: false, right: false, up: false, down: false });
  const [activeBtn, setActiveBtn] = useState({ jump: false, run: false, spin: false });
  const dpadRef = useRef<HTMLDivElement | null>(null);
  const dpadPointerId = useRef<number | null>(null);

  if (mode !== 'playing' && mode !== 'overworld') return null;

  const updateDpadFromPoint = (clientX: number, clientY: number) => {
    const el = dpadRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const dx = clientX - (rect.left + rect.width / 2);
    const dy = clientY - (rect.top + rect.height / 2);
    const dead = 12;
    const next = {
      left: dx < -dead,
      right: dx > dead,
      up: dy < -dead && Math.abs(dy) >= Math.abs(dx) * 0.55,
      down: dy > dead && Math.abs(dy) >= Math.abs(dx) * 0.55,
    };
    setActiveDir(next);
    onInput(next);
  };

  const resetDpad = () => {
    dpadPointerId.current = null;
    const zero = { left: false, right: false, up: false, down: false };
    setActiveDir(zero);
    onInput(zero);
  };

  const bindBtn = (key: 'jump' | 'run' | 'spin') => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      setActiveBtn((prev) => ({ ...prev, [key]: true }));
      onInput({ [key]: true });
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      setActiveBtn((prev) => ({ ...prev, [key]: false }));
      onInput({ [key]: false });
    },
    onPointerCancel: () => {
      setActiveBtn((prev) => ({ ...prev, [key]: false }));
      onInput({ [key]: false });
    },
  });

  return (
    <div className="touch-controls" aria-hidden="false">
      {/* Multi-touch sliding D-Pad */}
      <div
        ref={dpadRef}
        className="dpad"
        role="group"
        aria-label="Direcional"
        onPointerDown={(e) => {
          e.preventDefault();
          dpadPointerId.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          updateDpadFromPoint(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (dpadPointerId.current !== e.pointerId) return;
          e.preventDefault();
          updateDpadFromPoint(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (dpadPointerId.current === e.pointerId) resetDpad();
        }}
        onPointerCancel={() => resetDpad()}
      >
        <span className={`dpad-arm dpad-up ${activeDir.up ? 'active' : ''}`} />
        <span className={`dpad-arm dpad-down ${activeDir.down ? 'active' : ''}`} />
        <span className={`dpad-arm dpad-left ${activeDir.left ? 'active' : ''}`} />
        <span className={`dpad-arm dpad-right ${activeDir.right ? 'active' : ''}`} />
        <span className="dpad-center" />
      </div>

      {/* Action Buttons (SNES-inspired ergonomic cluster) */}
      <div className="action-cluster" role="group" aria-label="Botões de ação">
        {mode === 'playing' && (
          <button
            type="button"
            className={`pad-btn pad-run ${activeBtn.run ? 'active' : ''}`}
            aria-label="Correr, fogo ou língua do dino"
            {...bindBtn('run')}
          >
            <span>Y</span>
            <small>FOGO</small>
          </button>
        )}
        {mode === 'playing' && (
          <button
            type="button"
            className={`pad-btn pad-spin ${activeBtn.spin ? 'active' : ''}`}
            aria-label="Pulo giratório"
            {...bindBtn('spin')}
          >
            <span>A</span>
            <small>GIRO</small>
          </button>
        )}
        <button
          type="button"
          className={`pad-btn pad-jump ${activeBtn.jump ? 'active' : ''}`}
          aria-label={mode === 'overworld' ? 'Entrar na fase' : 'Pular'}
          {...bindBtn('jump')}
        >
          <span>B</span>
          <small>{mode === 'overworld' ? 'ENTRAR' : 'PULO'}</small>
        </button>
      </div>
    </div>
  );
}
