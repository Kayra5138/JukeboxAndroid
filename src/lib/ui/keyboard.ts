import { useEffect, useRef } from 'react';
import { Keyboard } from 'react-native';

/**
 * The keyboard goes with what was shown [visible]: a card or a page with a
 * box to write in. A card that asked for a name took the cursor with it as it
 * went, and left the keyboard up over a page with nothing in it to type into
 * (24 Nov, Kayra); as it goes, or is taken away while up, whatever was being
 * written goes too. Only once it has been up, so that a card never opened
 * does not put away a keyboard somebody else has.
 */
export function useKeyboardGoesWith(visible: boolean) {
  const wasUp = useRef(false);
  useEffect(() => {
    if (visible) {
      wasUp.current = true;
      return;
    }
    if (!wasUp.current) return;
    wasUp.current = false;
    Keyboard.dismiss();
  }, [visible]);
  useEffect(
    () => () => {
      if (wasUp.current) Keyboard.dismiss();
    },
    []
  );
}
