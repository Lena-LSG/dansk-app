// The app's single source of truth: the event log (persisted), the cards derived from it, settings and meta.
// On first start it carries over what the 2.x app left on this device (lib/legacy), once.
import { applyEvent, byTime, legacyAnswers, replay, scheduler, sm2Seeds, type CardState, type StudyEvent } from "@dansk/core";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Lang } from "@/i18n";
import { newId } from "@/lib/id";
import { readLegacy } from "@/lib/legacy";
import type { QLang } from "@/lib/questions";
import { store } from "@/storage/store";

export interface Settings {
  uiLang: Lang;
  /** The language the citizenship questions are asked in (the real test is in Danish). */
  qLang: QLang;
  theme: "system" | "light" | "dark";
  /** New citizenship questions per day. */
  newPerDay: number;
  /** FSRS's target: the chance of remembering a card when it comes up. Higher means more, shorter-spaced reviews. */
  retention: number;
  /** What the home screen calls you; empty means no name. */
  name: string;
  /** Answers a day the language mode aims for (due words always come, beyond it too). */
  langTarget: number;
  /** How language sessions ask: pick from four, or type the word. */
  langMode: "mc" | "typed";
}
export const DEFAULT_SETTINGS: Settings = { uiLang: "da", qLang: "da", theme: "system", newPerDay: 10, retention: 0.9, name: "", langTarget: 30, langMode: "mc" };

export interface ExamRun { at: number; right: number; total: number; valuesRight: number; valuesTotal: number; passed: boolean }

export interface Meta {
  settings: Settings;
  /** Finished mock exams, newest last. */
  exams: ExamRun[];
  /** When the 2.x data on this device was carried over (0: not yet), and how much. */
  legacy: { at: number; cards: number; answers: number };
}
const DEFAULT_META: Meta = { settings: DEFAULT_SETTINGS, exams: [], legacy: { at: 0, cards: 0, answers: 0 } };

/** An event before it has an id and a time. */
export type Draft = StudyEvent extends infer E ? (E extends StudyEvent ? Omit<E, "id" | "at"> & { at?: number } : never) : never;

interface AppState {
  ready: boolean;
  events: readonly StudyEvent[];
  cards: ReadonlyMap<string, CardState>;
  meta: Meta;
  /** Persists events and updates the cards. Returns the stored events. */
  record: (drafts: Draft[]) => StudyEvent[];
  /** Merges events that already have ids (import, sync). */
  ingest: (events: StudyEvent[]) => void;
  setMeta: <K extends keyof Meta>(key: K, value: Meta[K]) => void;
}

const Ctx = createContext<AppState | null>(null);

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [events, setEvents] = useState<StudyEvent[]>([]);
  const [cards, setCards] = useState<Map<string, CardState>>(new Map());
  const [meta, setMetaState] = useState<Meta>(DEFAULT_META);
  const retention = meta.settings.retention;
  const f = useMemo(() => scheduler({ requestRetention: retention }), [retention]);
  const eventsRef = useRef<StudyEvent[]>([]);
  const cardsRef = useRef(cards);

  const commit = useCallback((evs: StudyEvent[]) => {
    const last = eventsRef.current[eventsRef.current.length - 1];
    const inOrder = evs.every((e) => !last || byTime(last, e) < 0);
    eventsRef.current = [...eventsRef.current, ...evs].sort(byTime);
    if (inOrder) {
      const next = new Map(cardsRef.current);
      for (const e of [...evs].sort(byTime)) applyEvent(next, e, f);
      cardsRef.current = next;
    } else {
      cardsRef.current = replay(eventsRef.current, { requestRetention: retention });
    }
    setEvents(eventsRef.current);
    setCards(cardsRef.current);
    store.append(evs).catch((e) => console.error("DANSK: could not save events", e));
  }, [f, retention]);

  const ingest = useCallback((incoming: StudyEvent[]) => {
    const have = new Set(eventsRef.current.map((e) => e.id));
    const fresh = incoming.filter((e) => !have.has(e.id));
    if (fresh.length) commit(fresh);
  }, [commit]);

  const setMeta = useCallback(<K extends keyof Meta>(key: K, value: Meta[K]) => {
    setMetaState((m) => ({ ...m, [key]: value }));
    store.setMeta(key, value).catch((e) => console.error("DANSK: could not save", key, e));
  }, []);

  useEffect(() => {
    (async () => {
      const [evs, stored] = await Promise.all([store.loadEvents(), store.allMeta()]);
      const m: Meta = { ...DEFAULT_META, ...(stored as Partial<Meta>) };
      m.settings = { ...DEFAULT_SETTINGS, ...m.settings };
      eventsRef.current = evs.sort(byTime);
      cardsRef.current = replay(eventsRef.current, { requestRetention: m.settings.retention });
      setEvents(eventsRef.current);
      setCards(cardsRef.current);
      setMetaState(m);
      setReady(true);
      if (!m.legacy.at) {
        // Once per device. Deterministic ids make a repeat (a crash halfway, a reinstall) harmless.
        const old = await readLegacy();
        const carried = [...sm2Seeds(old.progress), ...legacyAnswers(old.history)];
        const have = new Set(eventsRef.current.map((e) => e.id));
        const fresh = carried.filter((e) => !have.has(e.id));
        if (fresh.length) {
          eventsRef.current = [...eventsRef.current, ...fresh].sort(byTime);
          cardsRef.current = replay(eventsRef.current, { requestRetention: m.settings.retention });
          setEvents(eventsRef.current);
          setCards(cardsRef.current);
          await store.append(fresh);
        }
        const legacy = { at: Date.now(), cards: old.progress.length, answers: carried.length - old.progress.length };
        setMetaState((x) => ({ ...x, legacy }));
        await store.setMeta("legacy", legacy);
      }
    })().catch((e) => {
      console.error("DANSK: could not open local storage", e);
      setReady(true);
    });
  }, []);

  // The schedule follows the retention setting: replaying the log recomputes every card, nothing is lost.
  const loaded = useRef(false);
  useEffect(() => {
    if (!ready) return;
    if (!loaded.current) { loaded.current = true; return; } // the load already replayed with this setting
    cardsRef.current = replay(eventsRef.current, { requestRetention: retention });
    setCards(cardsRef.current);
  }, [ready, retention]);

  const record = useCallback((drafts: Draft[]) => {
    const now = Date.now();
    const evs: StudyEvent[] = drafts.map((d, i) => ({ ...d, id: newId(), at: d.at ?? now + i }));
    commit(evs);
    return evs;
  }, [commit]);

  const value = useMemo(() => ({ ready, events, cards, meta, record, ingest, setMeta }), [ready, events, cards, meta, record, ingest, setMeta]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp(): AppState {
  const v = useContext(Ctx);
  if (!v) throw new Error("useApp outside AppStateProvider");
  return v;
}

/** Re-render once a minute, so "due today" and greetings move with the clock (and the 04:00 rollover). */
export function useNow(intervalMs = 60_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}
