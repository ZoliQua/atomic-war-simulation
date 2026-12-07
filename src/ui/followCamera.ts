import { t } from '../i18n';
import { h, setAttr } from './dom';

/** The camera surface the control needs (`CameraDirector`). */
export interface FollowableCamera {
  readonly userTookOver: boolean;
  onTakeoverChange(cb: (tookOver: boolean) => void): () => void;
  resume(): void;
}

export interface FollowCamera {
  readonly el: HTMLButtonElement;
  /** Follows a scenario's camera director (null: none); replaces the previous binding. */
  bind(camera: FollowableCamera | null): void;
  relabel(): void;
}

/** "Follow scenario camera": shown only while the user has taken over the map; a click hands the camera back. */
export function createFollowCamera(): FollowCamera {
  const el = h('button', 'cam-follow', { type: 'button' });
  el.hidden = true;
  let camera: FollowableCamera | null = null;
  let off: (() => void) | null = null;
  el.addEventListener('click', () => camera?.resume());

  function relabel(): void {
    el.textContent = t('camera.follow');
    setAttr(el, 'title', t('camera.followTitle'));
  }
  relabel();

  return {
    el,
    bind(next) {
      off?.();
      off = null;
      camera = next;
      el.hidden = !next?.userTookOver;
      if (next) off = next.onTakeoverChange((tookOver) => (el.hidden = !tookOver));
    },
    relabel,
  };
}
