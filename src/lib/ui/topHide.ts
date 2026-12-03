import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { AccessibilityInfo, Animated, Keyboard, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';

import { SETTINGS } from '../db/index';
import { outAfter, settle, startHiding } from './hideOnScroll';
import { motionReduced } from './motion';
import { createStore } from './store';
import { switchSetting } from './switchSetting';

/**
 * The bar along the top of every tab going out of the way with its list as
 * the list is scrolled down, and back when it is pulled back quickly or
 * comes back to its top (1–2 Dec, Kayra): a switch in Screen layout, off unless turned on. The rule is
 * `hideOnScroll.ts`; this is the switch, how far the bar is out of the way
 * now, and what each list hands its scrolling to.
 */
export const topAutoHide = switchSetting(SETTINGS.topAutoHide, false);

/**
 * How far the bar along the top of the open tab is out of the way, in
 * points: nought, all there, to its height, all gone. A value the phone
 * draws by on its own thread (React Native's `Animated`, driven natively),
 * set from each step of the list's scrolling as the finger goes and moved
 * there by itself only when it settles. One for all the tabs, only one being
 * open.
 */
export const barOut = new Animated.Value(0);

/** Whether the bar is wholly out of the way, for what a finger may land on. */
export const topHidden = createStore(false);

/** The bar's height, which the lists begin under: told by the bar as it is laid out. */
let barRoom = 0;
export function noteBarRoom(height: number) {
  barRoom = height;
}

/*
  Where the bar is now, as last set, and which list set it. Every list keeps
  its own count of how far it has gone; the bar is the one on the screen.
*/
let outNow = 0;
let settling: ReturnType<typeof setTimeout> | null = null;
/** Bumped whenever the bar is brought back by itself, so that each list starts again from its being there. */
let backs = 0;

function place(out: number) {
  if (Math.abs(out - outNow) < 0.5) return;
  outNow = out;
  barOut.stopAnimation();
  barOut.setValue(out);
  const gone = out >= barRoom && barRoom > 0;
  if (gone !== topHidden.get()) topHidden.set(gone);
}

/** The bar all there again, at once: its tab or page come back to, a screen reader, the keyboard. */
export function bringBarBack() {
  backs++;
  if (settling) clearTimeout(settling);
  settling = null;
  outNow = 0;
  barOut.stopAnimation();
  barOut.setValue(0);
  if (topHidden.get()) topHidden.set(false);
}

/** How long after the last step of a scroll the list is taken to have come to rest. */
const REST_MS = 140;

/*
  Never with a screen reader on: what it reads would be going in and out of
  reach as the list moved. Asked once, and kept up as it is turned.
*/
let reading = false;
let listening = false;
function listenForReader() {
  if (listening) return;
  listening = true;
  void AccessibilityInfo.isScreenReaderEnabled()
    .then((on) => {
      reading = on;
    })
    .catch(() => {});
  AccessibilityInfo.addEventListener('screenReaderChanged', (on) => {
    reading = on;
    if (on) bringBarBack();
  });
}

/** What a list going up and down tells of each step of its scrolling: the event, or where it is and how tall. */
export type TopHider = {
  onEvent: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
  at: (y: number, content: number, frame: number) => void;
  /** Whether the list's tab or page is the one open: see [useOpenHider]. */
  open: (on: boolean) => void;
};

/** A frame at the phone's quickest, in milliseconds. */
const FRAME_MS = 1000 / 120;

/** How long the bar takes to come back, or to go the rest of the way. */
const MOVE_MS = 180;

function moveTo(to: number) {
  outNow = to;
  Animated.timing(barOut, { toValue: to, duration: motionReduced() ? 0 : MOVE_MS, useNativeDriver: true }).start();
  const gone = to >= barRoom && barRoom > 0;
  if (gone !== topHidden.get()) topHidden.set(gone);
}

/**
 * What a list going up and down hands each step of its scrolling to: the
 * list's own, carrying where it was from one step to the next. Nothing at
 * all while the switch is off. Only for a list that scrolls up and down: a
 * row that slides sideways is always at its top.
 */
export function makeTopHider(): TopHider {
  const state = startHiding();
  let since = backs;
  // Where the list was and when, for how fast it goes where the step does not say.
  let lastY = 0;
  let lastAt = 0;
  let open = false;
  listenForReader();
  const at = (y: number, content: number, frame: number) => {
    if (!topAutoHide.isOn() || !open) return;
    // Not before the list knows how long it is: taken as too short, it put the bar back at every step.
    if (content <= 0 || frame <= 0) return;
    // Not while something is being typed into the bar, nor for a screen reader.
    if (reading || Keyboard.isVisible()) {
      if (outNow > 0) bringBarBack();
      return;
    }
    if (since !== backs) {
      since = backs;
      state.out = 0;
    }
    /*
      How fast, from where it was and when: never over less than a frame,
      so that steps held up behind something else and handed over all
      together are not taken for a flick.
    */
    const now = Date.now();
    const speed = Math.abs(y - lastY) / Math.max(FRAME_MS, now - lastAt);
    lastY = y;
    lastAt = now;
    const { out, back } = outAfter(state, y, speed, content, frame, barRoom);
    if (back) moveTo(0);
    else place(out);
    // Gone the rest of the way, or come back near the top, once the list comes to rest.
    if (settling) clearTimeout(settling);
    settling = setTimeout(() => {
      settling = null;
      const to = settle(state, barRoom);
      if (Math.abs(to - outNow) >= 0.5) moveTo(to);
    }, REST_MS);
  };
  return {
    at,
    open: (on) => {
      open = on;
      if (!on) lastY = 0;
    },
    onEvent: (event) => {
      const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
      at(contentOffset.y, contentSize.height, layoutMeasurement.height);
    },
  };
}

/**
 * The bar moved only by the lists of the tab or page open: a list in a tab
 * left still going, flung and the tab changed before it came to rest, went
 * on telling the bar of its scrolling behind the tab opened, and sent the
 * bar there out of the way over a list at its top (2 Dec, Kayra). Told as
 * its screen is opened and left, which draws nothing again.
 */
export function useOpenHider(hider: TopHider) {
  useFocusEffect(
    useCallback(() => {
      hider.open(true);
      return () => hider.open(false);
    }, [hider])
  );
}

/** [makeTopHider]'s handler of a list's `onScroll`, one for the list it is used in, and only while its screen is open. */
export function useTopHider(): (event: NativeSyntheticEvent<NativeScrollEvent>) => void {
  const [hider] = useState(makeTopHider);
  useOpenHider(hider);
  return hider.onEvent;
}
