import type { JourneyMode } from "./journey";

// あゆみの見方だけを、この端末に覚える。日記の内容は入れない。
// 同じ場所をほかの自作アプリと共有するため、名前の頭に季節日記の印を付ける。
const MODE_KEY = "yuki-diary-app.journey.mode";
const SHUFFLE_KEY = "yuki-diary-app.journey.shuffle";

export function loadJourneyMode(): JourneyMode {
  try { return localStorage.getItem(MODE_KEY) === "month" ? "month" : "year"; } catch { return "year"; }
}
export function saveJourneyMode(mode: JourneyMode) {
  try { localStorage.setItem(MODE_KEY, mode); } catch { /* 覚えられなくても使える */ }
}

/** 入れ替えた回数。日付が変わったら使わない */
export function loadShuffle(today: string): Record<string, number> {
  try {
    const value = JSON.parse(localStorage.getItem(SHUFFLE_KEY) ?? "null") as { day?: unknown; rounds?: unknown } | null;
    if (!value || value.day !== today || !value.rounds || typeof value.rounds !== "object") return {};
    return Object.fromEntries(Object.entries(value.rounds).filter((item): item is [string, number] => Number.isInteger(item[1]) && item[1] >= 0));
  } catch { return {}; }
}
export function saveShuffle(today: string, rounds: Record<string, number>) {
  try { localStorage.setItem(SHUFFLE_KEY, JSON.stringify({ day: today, rounds })); } catch { /* 同上 */ }
}
export function clearJourneyPrefs() {
  try { localStorage.removeItem(MODE_KEY); localStorage.removeItem(SHUFFLE_KEY); } catch { /* 同上 */ }
}
