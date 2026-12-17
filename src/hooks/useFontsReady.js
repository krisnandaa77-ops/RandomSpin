import { useEffect, useState } from 'react';
import { STAGE_FONTS } from '../config/stageFonts';
import { canvasFont, clearTextCache } from '../utils/textMeasure';

// Changes value once the web fonts are in, so text measured with a fallback font is redone.
export function useFontsReady() {
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let active = true;
    Promise.allSettled(Object.values(STAGE_FONTS).map((font) => document.fonts.load(canvasFont(font))))
      .then(() => {
        if (!active) return;
        clearTextCache();
        setVersion((v) => v + 1);
      });
    return () => { active = false; };
  }, []);

  return version;
}
