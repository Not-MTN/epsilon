export type Skin = 'hybrid' | 'editorial' | 'tactile';

export const SKINS: {key: Skin; label: string; hint: string}[] = [
  {key: 'hybrid', label: 'مدرن ترکیبی', hint: 'روشن، تمیز و پرانرژی'},
  {key: 'editorial', label: 'تحریریه آرام', hint: 'کاغذی، آرام و خوانا'},
  {key: 'tactile', label: 'پویا و لمسی', hint: 'رنگی، برجسته و بازی‌گونه'},
];

export const SKIN_KEY = 'epsilon_skin';

export const isSkin = (value: unknown): value is Skin =>
  value === 'hybrid' || value === 'editorial' || value === 'tactile';

export const nextSkin = (skin: Skin): Skin =>
  skin === 'hybrid' ? 'editorial' : skin === 'editorial' ? 'tactile' : 'hybrid';

export const skinLabel = (skin: Skin): string => SKINS.find(s => s.key === skin)?.label ?? SKINS[0].label;

/** Apply the skin to `<html>` so every CSS token group switches in one frame. */
export function applySkin(skin: Skin) {
  if (typeof document !== 'undefined') document.documentElement.dataset.skin = skin;
}
