export const badge = 'T-014';

export const symbols = [
  { id: 'star', glyph: '★', label: 'Star' },
  { id: 'bell', glyph: '🔔︎', label: 'Bell' },
  { id: 'eye', glyph: '◉', label: 'Eye' },
  { id: 'candle', glyph: '🕯︎', label: 'Candle' },
  { id: 'key', glyph: '⚿', label: 'Key' },
  { id: 'heart', glyph: '♥', label: 'Heart' },
] as const;

export type SymbolId = typeof symbols[number]['id'];
export const demoOrder: readonly SymbolId[] = ['bell', 'heart', 'candle'];

export type Progress = {
  version: 1;
  draft: string;
  loopSeen: boolean;
  receipt: boolean;
  returnsOpen: boolean;
  boxInspected: boolean;
  blankRolled: boolean;
  manualRead: boolean;
  complete: boolean;
};

const saveKey = 'mascot-mayhem.progress';

function newProgress(): Progress {
  return {
    version: 1,
    draft: 'Hi. I’m at my desk. Where is everybody?',
    loopSeen: false,
    receipt: false,
    returnsOpen: false,
    boxInspected: false,
    blankRolled: false,
    manualRead: false,
    complete: false,
  };
}

export function loadProgress(): Progress {
  const defaults = newProgress();

  try {
    const saved = JSON.parse(window.localStorage.getItem(saveKey) ?? 'null');
    if (saved?.version !== defaults.version) return defaults;

    const receipt = saved.receipt === true;
    const returnsOpen = receipt && saved.returnsOpen === true;
    const boxInspected = returnsOpen && saved.boxInspected === true;
    const blankRolled = boxInspected && saved.blankRolled === true;
    const manualRead = blankRolled && saved.manualRead === true;

    return {
      version: 1,
      draft: typeof saved.draft === 'string' ? saved.draft.slice(0, 160) : defaults.draft,
      loopSeen: saved.loopSeen === true,
      receipt,
      returnsOpen,
      boxInspected,
      blankRolled,
      manualRead,
      complete: manualRead && saved.complete === true,
    };
  } catch {
    return defaults;
  }
}

export function saveProgress(progress: Progress): void {
  try {
    window.localStorage.setItem(saveKey, JSON.stringify(progress));
  } catch {
    // A session can still be played when browser storage is unavailable.
  }
}

export function acceptsSequence(input: readonly SymbolId[]): boolean {
  return input.length === demoOrder.length && demoOrder.every((symbol, index) => input[index] === symbol);
}
