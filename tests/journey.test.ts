import assert from "node:assert/strict";
import test from "node:test";
import {
  amountLevel, amountThresholds, calendarCells, clampMonth, comparisonNames, entryCharacters, journeyDays, journeyMonthLine, journeyTotals, monthComparison,
  nextShuffleRound, periodRange, periodStats, pickJourneyPhotos, rangeName, yearComparison, yearMonths,
} from "../src/journey";
import { addDays, pickDailyStable } from "../src/dateUtils";
import type { DiaryEntry } from "../src/types";

const entry = (date: string, body: string, photos = 0): DiaryEntry => ({ date, body, photos: Array.from({ length: photos }, (_, index) => ({ id: `${date}-${index}` })) } as DiaryEntry);
const range = (from: string, to: string, make: (date: string) => DiaryEntry) => {
  const rows: DiaryEntry[] = [];
  for (let date = from; date <= to; date = addDays(date, 1)) rows.push(make(date));
  return rows;
};
const ids = (result: ReturnType<typeof pickJourneyPhotos>) => result.cells.map((cell) => cell.item?.photo.id ?? null);

test("見出し・未記入欄は数えない。書いた日は本文がある日だけ、写真だけの日は写真だけ数える", () => {
  const row = entry("2026-11-22", "■振り返り\n今日は：\n晴れた\n\n■日記", 2);
  assert.equal(entryCharacters(row), 3);
  const days = journeyDays([row, entry("2026-11-23", "", 1), entry("2026-11-24", "■見出し\n今日は：")]);
  assert.deepEqual(days.map((day) => day.date), ["2026-11-22", "2026-11-23"]);
  assert.deepEqual(periodStats(days, "2026-11", "2026-11-23"), { days: 1, characters: 3, photos: 3 });
  assert.equal(journeyMonthLine({ days: 20, characters: 12345, photos: 0 }), "12,345字・20日・写真0枚");
  assert.deepEqual(journeyTotals(days, "2026-11-23"), { totalDays: 1, totalCharacters: 3, oldest: "2026-11-22", streak: 1 });
});

test("月の比較：前年の同じ月 → 前の月 → なし", () => {
  const today = "2026-12-22";
  const all = journeyDays([entry("2025-11-05", "去年"), entry("2026-10-05", "前の月"), entry("2026-11-05", "今")]);
  assert.equal(monthComparison(all, "2026-11", today)?.period, "2025-11");
  assert.equal(monthComparison(all.slice(1), "2026-11", today)?.period, "2026-10");
  assert.equal(monthComparison(all.slice(2), "2026-11", today), null);
  // 写真だけの月も記録あり
  assert.equal(monthComparison(journeyDays([entry("2025-11-05", "", 1), entry("2026-11-05", "今")]), "2026-11", today)?.photos, 1);
  // 1月の前の月は去年の12月
  const january = monthComparison(journeyDays([entry("2026-12-05", "十二月")]), "2027-01", "2027-01-08")!;
  assert.deepEqual([january.period, january.until], ["2026-12", "2026-12-08"]);
  assert.deepEqual(comparisonNames(january, "2027-01", "2027-01-08"), { title: "去年の12月8日まで", short: "12月" });
});

test("進行中の月・年は同じ日まで、終わった期間は全部で比べる", () => {
  const days = journeyDays(range("2025-01-01", "2026-12-22", (date) => entry(date, "一")));
  assert.equal(monthComparison(days, "2026-12", "2026-12-22")?.days, 22);
  assert.equal(monthComparison(days, "2026-11", "2026-12-22")?.days, 30);
  const year = yearComparison(days, "2026", "2026-12-22")!;
  assert.deepEqual([year.days, year.until], [356, "2025-12-22"]);
  assert.equal(comparisonNames(year, "2026", "2026-12-22").title, "去年の12月22日まで");
  assert.equal(yearComparison(days, "2025", "2026-12-22"), null);
  assert.equal(yearComparison(days, "2026", "2027-01-05")?.days, 365);
});

test("相手に同じ日が無いときは月末まで（31日・うるう日）", () => {
  const days = journeyDays([entry("2026-09-30", "月末"), entry("2026-10-31", "今"), entry("2027-02-28", "二月")]);
  assert.equal(monthComparison(days, "2026-10", "2026-10-31")?.until, "2026-09-30");
  assert.equal(monthComparison(days, "2028-02", "2028-02-29")?.until, "2027-02-28");
  assert.equal(yearComparison(days, "2028", "2028-02-29")?.until, "2027-02-28");
});

test("比べる日までに日記を始めていなければ、その相手は使わない", () => {
  const days = journeyDays([entry("2025-12-20", "始めた日"), entry("2026-11-02", "十一月"), entry("2026-12-02", "今")]);
  assert.equal(monthComparison(days, "2026-12", "2026-12-10")?.period, "2026-11");
  assert.equal(monthComparison(days, "2026-12", "2026-12-20")?.period, "2025-12");
});

test("先の日付の日記は、進行中の月・年・棒・写真・これまでに数えない。終わった期間は全部数える", () => {
  // 前年と今年の12月10日・28日に、同じ100字と写真1枚
  const body = "あ".repeat(100);
  const days = journeyDays(["2025-12-10", "2025-12-28", "2026-12-10", "2026-12-28"].map((date) => entry(date, body, 1)));
  const today = "2026-12-22";
  const one = { days: 1, characters: 100, photos: 1 };
  const two = { days: 2, characters: 200, photos: 2 };
  const numbers = (stats: typeof one | null | undefined) => stats && { days: stats.days, characters: stats.characters, photos: stats.photos };
  assert.deepEqual(periodStats(days, "2026-12", today), one);
  assert.deepEqual(numbers(monthComparison(days, "2026-12", today)), one);
  assert.deepEqual(periodStats(days, "2026", today), one);
  assert.deepEqual(numbers(yearComparison(days, "2026", today)), one);
  const bar = yearMonths(days, "2026", today)[11];
  assert.deepEqual([numbers(bar.current), numbers(bar.previous)], [one, one]);
  assert.deepEqual(ids(pickJourneyPhotos(days, "month", "2026-12", today, 0, null)), ["2026-12-10-0"]);
  assert.deepEqual(ids(pickJourneyPhotos(days, "year", "2026", today, 0, null)), ["2026-12-10-0"]);
  assert.equal(journeyTotals(days, today).totalDays, 3);
  // 今日の分は入る。年が明ければ、両方とも全部
  assert.deepEqual(periodStats(days, "2026-12", "2026-12-28"), two);
  assert.deepEqual(periodStats(days, "2025", today), two);
  assert.deepEqual(periodStats(days, "2026", "2027-01-05"), two);
  assert.deepEqual(numbers(yearComparison(days, "2027", "2028-01-05")), two);
  assert.deepEqual(numbers(yearComparison(days, "2026", "2027-01-05")), two);
  const closed = yearMonths(days, "2026", "2027-01-05")[11];
  assert.deepEqual([numbers(closed.current), numbers(closed.previous)], [two, two]);
  // これからの月に先の日記だけがあるとき、棒は出さない
  assert.equal(yearMonths(days, "2026", "2026-11-22")[11].current, null);
});

test("年のグラフ：記録のない月は出さず、進行中の月だけ前年も同じ日まで", () => {
  const days = journeyDays([entry("2025-12-10", "あ"), entry("2025-12-30", "いい"), entry("2026-12-02", "う")]);
  const months = yearMonths(days, "2026", "2026-12-22");
  assert.equal(months[0].current, null);
  assert.equal(months[0].previous, null);
  assert.deepEqual([months[11].current?.characters, months[11].previous?.characters], [1, 1]);
  assert.equal(yearMonths(days, "2026", "2027-01-05")[11].previous?.characters, 3);
});

test("日替わりは特定の日に偏らない（以前は11月なら毎日11月30日だった）", () => {
  const november = range("2026-11-01", "2026-11-30", (date) => entry(date, "一", 1));
  const single = new Map<string, number>();
  const strip = new Map<string, number>();
  for (let day = "2027-01-01"; day <= "2027-12-31"; day = addDays(day, 1)) {
    const one = pickDailyStable(november, (item) => item.date, day)!.date;
    single.set(one, (single.get(one) ?? 0) + 1);
    for (const cell of pickJourneyPhotos(journeyDays(november), "month", "2026-11", day, 0, null).cells) strip.set(cell.key, (strip.get(cell.key) ?? 0) + 1);
  }
  assert.ok(single.size >= 28 && Math.max(...single.values()) < 30, `${single.size}日 / 最大${Math.max(...single.values())}回`);
  // 期待値は 365*12/30 = 146回
  assert.equal(strip.size, 30);
  assert.ok(Math.min(...strip.values()) > 100 && Math.max(...strip.values()) < 192);
});

test("月の写真：同じ日は同じ、翌日と入れ替えで変わる。異なる最大12日を日付順", () => {
  const days = journeyDays(range("2026-11-01", "2026-11-30", (date) => entry(date, "一", 2)));
  const pick = (today: string, round = 0) => pickJourneyPhotos(days, "month", "2026-11", today, round, null);
  const first = pick("2026-12-22");
  assert.deepEqual(first, pick("2026-12-22"));
  assert.equal(new Set(first.cells.map((cell) => cell.key)).size, 12);
  assert.deepEqual(first.cells.map((cell) => cell.key), first.cells.map((cell) => cell.key).sort());
  assert.notDeepEqual(ids(first), ids(pick("2026-12-23")));
  assert.notDeepEqual(ids(first), ids(pick("2026-12-22", nextShuffleRound(days, "month", "2026-11", "2026-12-22", 0, null))));
});

test("写真1枚の追加・削除で変わるのは多くて1マス", () => {
  const rows = range("2026-11-01", "2026-11-25", (date) => entry(date, "一", 1));
  const base = ids(pickJourneyPhotos(journeyDays(rows), "month", "2026-11", "2026-12-22", 0, null));
  for (let index = 0; index < rows.length; index += 1) {
    const after = ids(pickJourneyPhotos(journeyDays(rows.filter((_, item) => item !== index)), "month", "2026-11", "2026-12-22", 0, null));
    assert.ok(base.filter((id) => !after.includes(id)).length <= 1);
  }
});

test("少ない月はある分だけ。端末に画像がない写真は選ばない。変えようがなければ入れ替えを出さない", () => {
  const days = journeyDays([entry("2026-11-03", "一", 1), entry("2026-11-09", "一", 2), entry("2026-11-20", "一", 1)]);
  const pick = (available: string[] | null) => pickJourneyPhotos(days, "month", "2026-11", "2026-12-22", 0, available && new Set(available));
  assert.equal(pick(null).cells.length, 3);
  assert.equal(pick(null).canShuffle, true);
  assert.deepEqual(ids(pick(["2026-11-03-0", "2026-11-09-1"])), ["2026-11-03-0", "2026-11-09-1"]);
  assert.equal(pick(["2026-11-03-0", "2026-11-09-1"]).canShuffle, false);
  // 変わる候補が2枚しかなくても、押せば必ず変わる
  for (let round = 0; round < 20; round += 1) {
    const next = nextShuffleRound(days, "month", "2026-11", "2026-12-22", round, null);
    assert.notDeepEqual(ids(pickJourneyPhotos(days, "month", "2026-11", "2026-12-22", round, null)), ids(pickJourneyPhotos(days, "month", "2026-11", "2026-12-22", next, null)));
  }
});

test("年の写真：日記のある月だけ月順に1枚。写真のない月は空欄、これからの月と始める前の月は出さない", () => {
  const days = journeyDays([entry("2026-03-03", "一", 1), entry("2026-04-03", "写真なし"), entry("2026-06-03", "一", 1), entry("2026-12-25", "先の日", 1)]);
  const { cells } = pickJourneyPhotos(days, "year", "2026", "2026-11-22", 0, null);
  assert.deepEqual(cells.map((cell) => [cell.key, Boolean(cell.item)]), [["2026-03", true], ["2026-04", false], ["2026-06", true]]);
});

test("書いた量は最近1年の本人の字数で4段階。カレンダーは月曜始まり", () => {
  const days = journeyDays([entry("2024-01-01", "あ".repeat(999)), ...[1, 2, 3, 4, 5, 6, 7, 8].map((count) => entry(`2026-11-0${count}`, "あ".repeat(count * 10)))]);
  const thresholds = amountThresholds(days, "2026-12-22");
  assert.deepEqual([0, 10, 30, 50, 80].map((value) => amountLevel(value, thresholds)), [0, 1, 2, 3, 4]);
  const cells = calendarCells("2026-11");
  assert.equal(cells.indexOf("2026-11-01"), 6);
  assert.equal(cells[cells.length - 1], "2026-11-30");
  assert.equal(calendarCells("2028-02").filter(Boolean).length, 29);
});

test("期間の境目と名前", () => {
  assert.deepEqual(periodRange("2026-11"), { from: "2026-11-01", to: "2026-11-30" });
  assert.deepEqual(periodRange("2028-02"), { from: "2028-02-01", to: "2028-02-29" });
  assert.deepEqual(periodRange("2025"), { from: "2025-01-01", to: "2025-12-31" });
  assert.equal(rangeName("2026-11-01", "2026-11-30", "2026-12-22"), "11月");
  assert.equal(rangeName("2025-12-01", "2025-12-31", "2026-12-22"), "2025年12月");
  assert.equal(rangeName("2025-01-01", "2025-12-31", "2026-12-22"), "2025年");
  assert.equal(rangeName("2026-11-02", "2026-11-30", "2026-12-22"), null);
  assert.equal(clampMonth("2025-01", "2025-10", "2026-12"), "2025-10");
});
