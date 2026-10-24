import { useEffect, useState } from 'react';

/**
 * Erkennt grobe Zeiger (Finger). Die Anfasser sind dann mindestens 44 px groß,
 * mit Maus oder Stift bleiben sie klein, damit auch flache Felder noch
 * anklickbar sind (Phase 1.2 und 2.1).
 */
export function useCoarsePointer(): boolean {
  const [coarse, setCoarse] = useState(() =>
    typeof window === 'undefined' ? false : window.matchMedia('(pointer: coarse)').matches,
  );

  useEffect(() => {
    const query = window.matchMedia('(pointer: coarse)');
    const update = () => setCoarse(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  return coarse;
}
