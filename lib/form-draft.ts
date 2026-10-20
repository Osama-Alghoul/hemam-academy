"use client";

import { useCallback, useEffect, useRef } from "react";
import type { FieldValues, UseFormWatch } from "react-hook-form";

// Unsaved form text kept in the browser (localStorage) so a dialog closed by
// mistake, or a submit the BE rejects, never loses what was typed. Nothing is
// sent to the API: the draft lives only on this device, per user.

const PREFIX = "form-draft:";
const MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000;
const SAVE_DELAY_MS = 400;

interface StoredDraft<T> {
  values: Partial<T>;
  savedAt: number;
}

/** The saved draft for `key`, or null when there is none (or it's too old). */
export function readDraft<T extends FieldValues>(key: string): Partial<T> | null {
  try {
    const raw = window.localStorage.getItem(PREFIX + key);
    if (!raw) {
      return null;
    }
    const draft = JSON.parse(raw) as StoredDraft<T>;
    if (!draft?.values || Date.now() - draft.savedAt > MAX_AGE_MS) {
      window.localStorage.removeItem(PREFIX + key);
      return null;
    }
    return draft.values;
  } catch {
    return null;
  }
}

function writeDraft<T>(key: string, values: Partial<T>): void {
  try {
    const draft: StoredDraft<T> = { values, savedAt: Date.now() };
    window.localStorage.setItem(PREFIX + key, JSON.stringify(draft));
  } catch {
    // Storage full or blocked (private mode): autosave is best-effort.
  }
}

export function removeDraft(key: string): void {
  try {
    window.localStorage.removeItem(PREFIX + key);
  } catch {
    // ignore
  }
}

/**
 * Saves the form's values to the draft `key` shortly after each edit the
 * user makes (`reset()`/programmatic loads aren't saved). Pass a null key to
 * turn it off. Call the returned `discardDraft()` after a successful save,
 * which also cancels a save that's still waiting, so it can't bring the
 * draft back.
 */
export function useFormDraft<T extends FieldValues>(
  key: string | null,
  watch: UseFormWatch<T>,
): { discardDraft: () => void } {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pending = useRef<Partial<T> | null>(null);

  useEffect(() => {
    if (!key) {
      return;
    }
    const flush = () => {
      if (timer.current) {
        clearTimeout(timer.current);
        timer.current = null;
      }
      if (pending.current) {
        writeDraft(key, pending.current);
        pending.current = null;
      }
    };
    const subscription = watch((values, { name }) => {
      // `name` is only set for a field change; reset() reports none.
      if (!name) {
        return;
      }
      pending.current = values as Partial<T>;
      if (timer.current) {
        clearTimeout(timer.current);
      }
      timer.current = setTimeout(flush, SAVE_DELAY_MS);
    });
    return () => {
      subscription.unsubscribe();
      flush();
    };
  }, [key, watch]);

  const discardDraft = useCallback(() => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    pending.current = null;
    if (key) {
      removeDraft(key);
    }
  }, [key]);

  return { discardDraft };
}
