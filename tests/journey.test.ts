import assert from "node:assert/strict";
import test from "node:test";
import { entryCharacters, journeyMonthLine, journeySummary } from "../src/journey";
import type { DiaryEntry } from "../src/types";

const entry = (date: string, body: string, photos = 0): DiaryEntry => ({ date, body, photos: Array.from({ length: photos }, (_, index) => ({ id: String(index) })) } as DiaryEntry);

test("見出し・未記入欄・らくがきは数えず、去年の同じ月を集計する", () => {
  const rows = [entry("2026-11-22", "■振り返り\n今日は：\n晴れた\n\n■日記", 2), entry("2025-11-22", "去年")];
  assert.equal(entryCharacters(rows[0]), 3);
  const summary = journeySummary(rows, "2026-11-23");
  assert.deepEqual([summary.thisMonth.days, summary.thisMonth.characters, summary.thisMonth.photos], [1, 3, 2]);
  assert.deepEqual([summary.lastYearMonth.days, summary.lastYearMonth.characters], [1, 2]);
  assert.equal(summary.streak, 1);
});

test("押した月の1行：今年の月と去年の同じ月。去年が0字でも0字・0日・写真0枚と出す（v3.2.0）", () => {
  const rows = [entry("2026-11-02", "一二三四五", 1), entry("2026-11-20", "あいう", 2), entry("2026-10-01", "十月")];
  const summary = journeySummary(rows, "2026-12-02");
  const index = summary.currentMonths.findIndex((item) => item.month === "2026-11");
  assert.equal(journeyMonthLine(summary.currentMonths[index]), "8字・2日・写真3枚");
  assert.equal(summary.previousMonths[index].month, "2025-11");
  assert.equal(journeyMonthLine(summary.previousMonths[index]), "0字・0日・写真0枚");
  assert.equal(journeyMonthLine({ month: "2026-01", days: 20, characters: 12345, photos: 0 }), "12,345字・20日・写真0枚");
});
