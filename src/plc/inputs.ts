import type { KeyboardEvent, MouseEvent, PointerEvent } from 'react';
import type { Controls, Device } from './panel';

export const tdeKeys = ['F1', 'F2', 'F3', 'F4'] as const;
export const pushbuttons = ['START', 'STOP', 'S1', 'S2', ...tdeKeys] as const;
export type Pushbutton = (typeof pushbuttons)[number];
export type Press = (key: Pushbutton, source: string, down: boolean) => void;
export const isPushbutton = (key: Device): key is Pushbutton => pushbuttons.some((k) => k === key);

export function released(controls: Controls): Controls {
  const next = { ...controls };
  for (const key of pushbuttons) delete next[key];
  return next;
}

// Pointer capture follows the finger outside the cap. Each finger or keyboard key owns its own press.
export function pressEvents(key: Pushbutton, area: string, press: Press) {
  const pointer = (e: PointerEvent<Element>) => area + '/p' + e.pointerId;
  const release = (e: PointerEvent<Element>) => press(key, pointer(e), false);
  function keyboard(e: KeyboardEvent<Element>, down: boolean) {
    if (e.key !== ' ' && e.key !== 'Enter') return;
    e.preventDefault();
    if (!e.repeat) press(key, area + '/' + e.key, down);
  }
  return {
    onPointerDown(e: PointerEvent<Element>) {
      if (e.button !== 0) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      press(key, pointer(e), true);
    },
    onPointerUp: release,
    onPointerCancel: release,
    onLostPointerCapture: release,
    onKeyDown: (e: KeyboardEvent<Element>) => keyboard(e, true),
    onKeyUp: (e: KeyboardEvent<Element>) => keyboard(e, false),
    onBlur() {
      press(key, area + '/ ', false);
      press(key, area + '/Enter', false);
    },
    onClick(e: MouseEvent<Element>) {
      // Assistive technologies can activate a button without generating pointer or key events.
      if (e.detail === 0) {
        press(key, area + '/activate', true);
        press(key, area + '/activate', false);
      }
    },
    onContextMenu: (e: MouseEvent<Element>) => e.preventDefault(),
  };
}
