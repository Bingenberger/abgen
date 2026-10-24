/**
 * Tastenkürzel werden als Text notiert: `Mod` steht für Strg (bzw. Cmd auf
 * macOS), dazu `Shift` und `Alt`. Beispiel: `Mod+Shift+Z`.
 */
export interface ParsedShortcut {
  mod: boolean;
  shift: boolean;
  alt: boolean;
  key: string;
}

export function parseShortcut(shortcut: string): ParsedShortcut {
  const parts = shortcut.split('+');
  // `+` als Taste ergibt beim Trennen ein leeres letztes Teil ("Mod++").
  const last = parts.pop() ?? '';
  const key = last === '' ? '+' : last;
  return {
    mod: parts.includes('Mod'),
    shift: parts.includes('Shift'),
    alt: parts.includes('Alt'),
    key: key.toLowerCase(),
  };
}

export function isApple(
  platform = typeof navigator === 'undefined' ? '' : navigator.platform,
): boolean {
  return /mac|iphone|ipad/i.test(platform);
}

interface KeyLike {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
}

/**
 * Zeichen wie `+` oder `?` entstehen auf vielen Tastaturen erst mit Umschalt.
 * Für sie wird die Umschalttaste nicht verglichen.
 */
function shiftAgnostic(key: string): boolean {
  return key.length === 1 && !/^[a-z0-9]$/.test(key);
}

export function matchesShortcut(event: KeyLike, shortcut: string, apple = isApple()): boolean {
  const parsed = parseShortcut(shortcut);
  const modPressed = apple ? event.metaKey : event.ctrlKey;
  if (parsed.mod !== modPressed) return false;
  if (!shiftAgnostic(parsed.key) && parsed.shift !== event.shiftKey) return false;
  if (parsed.alt !== event.altKey) return false;
  const key = event.key.toLowerCase();
  if (parsed.key === key) return true;
  // Plus und Minus sind je nach Tastatur unterschiedlich belegt.
  if (parsed.key === '+' && (key === '+' || key === '=' || key === 'add')) return true;
  if (parsed.key === '-' && (key === '-' || key === 'subtract')) return true;
  return false;
}

const KEY_LABEL: Record<string, string> = {
  arrowup: '↑',
  arrowdown: '↓',
  arrowleft: '←',
  arrowright: '→',
  delete: 'Entf',
  backspace: 'Rück',
  escape: 'Esc',
  enter: 'Eingabe',
  tab: 'Tab',
  ' ': 'Leer',
};

/** Kürzel für die Anzeige in Menü und Hilfe, auf Deutsch. */
export function formatShortcut(shortcut: string, apple = isApple()): string {
  return shortcut
    .split('+')
    .map((part) => {
      if (part === 'Mod') return apple ? '⌘' : 'Strg';
      if (part === 'Shift') return apple ? '⇧' : 'Umschalt';
      if (part === 'Alt') return apple ? '⌥' : 'Alt';
      const lower = part.toLowerCase();
      return KEY_LABEL[lower] ?? part.toUpperCase();
    })
    .join(apple ? '' : '+');
}
