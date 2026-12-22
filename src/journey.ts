import { addDays, addMonths, mixedHash, monthOf, weekdayOf } from "./dateUtils";
import { classifyBodyLines } from "./summary";
import type { DiaryEntry, DiaryPhoto } from "./types";

export type JourneyMode = "year" | "month";
export interface JourneyMonth { month: string; days: number; characters: number; photos: number }
/** 日記1日分の数字。文字数の数え直しを避けるため、日記を読み込んだときに1回だけ作る */
export interface JourneyDay { date: string; characters: number; photos: readonly DiaryPhoto[] }
export interface PeriodStats { days: number; characters: number; photos: number }
export interface JourneyComparison extends PeriodStats {
  /** 比べる相手の月（YYYY-MM）か年（YYYY） */
  period: string;
  /** 途中の月・年なら、相手も同じ日で区切る。終わった期間なら null */
  until: string | null;
}
export interface JourneyPhoto { date: string; photo: DiaryPhoto }

export const JOURNEY_PHOTO_LIMIT = 12;

export function entryCharacters(entry: DiaryEntry): number {
  return classifyBodyLines(entry.body)
    .filter((line) => line.type === "text")
    .reduce((sum, line) => sum + Array.from(line.text.trim()).length, 0);
}

/** 記録のある日（本文1文字以上か、写真1枚以上）だけを日付順に並べる */
export function journeyDays(entries: readonly DiaryEntry[]): JourneyDay[] {
  return entries
    .map((entry) => ({ date: entry.date, characters: entryCharacters(entry), photos: entry.photos }))
    .filter((day) => day.characters > 0 || day.photos.length > 0)
    .sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * 月（YYYY-MM）か年（YYYY）の中の日。until を渡すとその日まで。
 * 見ている月・年の側は必ず today を渡す。先の日付の日記もあるので、渡さないと比べる相手と範囲がずれる
 */
function daysIn(days: readonly JourneyDay[], period: string, until: string | null): JourneyDay[] {
  return days.filter((day) => day.date.startsWith(`${period}-`) && (until === null || day.date <= until));
}

function sumDays(days: readonly JourneyDay[]): PeriodStats {
  return {
    days: days.filter((day) => day.characters > 0).length,
    characters: days.reduce((sum, day) => sum + day.characters, 0),
    photos: days.reduce((sum, day) => sum + day.photos.length, 0),
  };
}

/** 今日までの数字。終わった月・年は全部の日になる */
export function periodStats(days: readonly JourneyDay[], period: string, today: string): PeriodStats {
  return sumDays(daysIn(days, period, today));
}

export function lastDayOfMonth(month: string): string {
  return addDays(`${addMonths(month, 1)}-01`, -1);
}

/** 相手の月の「同じ日」。その日が無い月は月末（2/29 → 2/28、10/31 → 9/30） */
function sameDayIn(month: string, today: string): string {
  const last = lastDayOfMonth(month);
  const same = `${month}-${today.slice(8, 10)}`;
  return same < last ? same : last;
}

/** 相手に記録があり、比べる範囲の終わりまでに日記を始めているときだけ比べる */
function compareWith(days: readonly JourneyDay[], period: string, until: string | null): JourneyComparison | null {
  const all = daysIn(days, period, null);
  if (all.length === 0) return null;
  if (until !== null && days[0].date > until) return null;
  return { period, until, ...sumDays(daysIn(all, period, until)) };
}

/** 月は前年の同じ月 → 前の月 → 比較なし。進行中の月は相手も同じ日まで */
export function monthComparison(days: readonly JourneyDay[], month: string, today: string): JourneyComparison | null {
  const ongoing = month === monthOf(today);
  for (const target of [addMonths(month, -12), addMonths(month, -1)]) {
    const result = compareWith(days, target, ongoing ? sameDayIn(target, today) : null);
    if (result) return result;
  }
  return null;
}

export function yearComparison(days: readonly JourneyDay[], year: string, today: string): JourneyComparison | null {
  const target = String(Number(year) - 1).padStart(4, "0");
  const ongoing = year === today.slice(0, 4);
  return compareWith(days, target, ongoing ? sameDayIn(`${target}-${today.slice(5, 7)}`, today) : null);
}

/** 年のグラフ。前年の同じ月だけと比べる。記録のない月は null（棒も明細も出さない） */
export function yearMonths(days: readonly JourneyDay[], year: string, today: string) {
  return Array.from({ length: 12 }, (_, index) => {
    const month = `${year}-${String(index + 1).padStart(2, "0")}`;
    const matching = daysIn(days, month, today);
    const previousMonth = addMonths(month, -12);
    const previous = compareWith(days, previousMonth, month === monthOf(today) ? sameDayIn(previousMonth, today) : null);
    return { month, current: matching.length > 0 ? { month, ...sumDays(matching) } as JourneyMonth : null, previous };
  });
}

/** 押した月の1行（v3.2.0）：「1,234字・12日・写真3枚」 */
export function journeyMonthLine(month: PeriodStats): string {
  return `${month.characters.toLocaleString()}字・${month.days}日・写真${month.photos}枚`;
}

export function journeyTotals(allDays: readonly JourneyDay[], today: string) {
  const days = allDays.filter((day) => day.date <= today);
  const written = days.filter((day) => day.characters > 0).map((day) => day.date);
  const dates = new Set(written);
  let cursor = dates.has(today) ? today : addDays(today, -1);
  let streak = 0;
  while (dates.has(cursor)) { streak++; cursor = addDays(cursor, -1); }
  return { totalDays: written.length, totalCharacters: days.reduce((sum, day) => sum + day.characters, 0), oldest: written[0] ?? null, streak };
}

/* ---------- 写真 ---------- */

function best<T>(items: readonly T[], scoreOf: (item: T) => number): T {
  return items.reduce((top, item) => (scoreOf(item) > scoreOf(top) ? item : top));
}

/**
 * その日の写真。写真ごとに点を付けて上から選ぶので、同じ日・同じ回数なら同じ結果になり、
 * 1枚の追加・削除で入れ替わるのは多くて1マス。
 * available は端末に画像がある写真のID（文字だけのバックアップから戻した写真を選ばないため）
 */
export function pickJourneyPhotos(
  days: readonly JourneyDay[], mode: JourneyMode, period: string, today: string, round: number, available: ReadonlySet<string> | null,
) {
  const seed = `${today}|${period}|${round}`;
  const candidates = daysIn(days, period, today)
    .map((day) => ({ date: day.date, photos: day.photos.filter((photo) => !available || available.has(photo.id)) }))
    .filter((day) => day.photos.length > 0);
  const dayScore = (day: { date: string }) => mixedHash(`${seed}|${day.date}`);
  const onePhoto = (day: (typeof candidates)[number]): JourneyPhoto => ({ date: day.date, photo: best(day.photos, (photo) => mixedHash(`${seed}|${photo.id}`)) });

  if (mode === "month") {
    const picked = [...candidates].sort((a, b) => dayScore(b) - dayScore(a)).slice(0, JOURNEY_PHOTO_LIMIT)
      .sort((a, b) => a.date.localeCompare(b.date));
    return {
      cells: picked.map((day) => ({ key: day.date, item: onePhoto(day) as JourneyPhoto | null })),
      canShuffle: candidates.length > JOURNEY_PHOTO_LIMIT || candidates.some((day) => day.photos.length > 1),
    };
  }
  // 年は日記のある月だけ。これからの月・始める前の月は並べない
  const months = [...new Set(daysIn(days, period, today).map((day) => monthOf(day.date)))];
  let canShuffle = false;
  const cells = months.map((month) => {
    const inMonth = candidates.filter((day) => monthOf(day.date) === month);
    if (inMonth.length > 1 || inMonth.some((day) => day.photos.length > 1)) canShuffle = true;
    return { key: month, item: inMonth.length > 0 ? onePhoto(best(inMonth, dayScore)) : null };
  });
  return { cells, canShuffle };
}

/** 入れ替え。押したのに同じ写真のまま、にならない回数まで進める */
export function nextShuffleRound(
  days: readonly JourneyDay[], mode: JourneyMode, period: string, today: string, round: number, available: ReadonlySet<string> | null,
): number {
  const ids = (value: number) => pickJourneyPhotos(days, mode, period, today, value, available).cells.map((cell) => cell.item?.photo.id ?? "").join(",");
  const before = ids(round);
  for (let next = round + 1; next <= round + 50; next += 1) if (ids(next) !== before) return next;
  return round + 1;
}

/* ---------- 書いた量のカレンダー ---------- */

/** その人の最近1年の書いた日を、少ない順に4つに分ける境目 */
export function amountThresholds(days: readonly JourneyDay[], today: string): number[] {
  const from = addDays(today, -364);
  const values = days.filter((day) => day.characters > 0 && day.date >= from && day.date <= today).map((day) => day.characters).sort((a, b) => a - b);
  if (values.length === 0) return [];
  return [0.25, 0.5, 0.75].map((rate) => values[Math.floor((values.length - 1) * rate)]);
}

export function amountLevel(characters: number, thresholds: readonly number[]): number {
  return characters <= 0 ? 0 : 1 + thresholds.filter((value) => characters > value).length;
}

/** 月曜始まり。先頭の空きは null */
export function calendarCells(month: string): Array<string | null> {
  const lead = "月火水木金土日".indexOf(weekdayOf(`${month}-01`));
  const count = Number(lastDayOfMonth(month).slice(8, 10));
  return [...Array.from({ length: lead }, () => null), ...Array.from({ length: count }, (_, index) => `${month}-${String(index + 1).padStart(2, "0")}`)];
}

/* ---------- 期間の名前と移動 ---------- */

export function clampMonth(month: string, first: string, last: string): string {
  return month < first ? first : month > last ? last : month;
}

/** 今年は「11月」、去年は「去年の11月」、それより前は「2024年11月」 */
export function relativeMonthName(month: string, today: string): string {
  const year = Number(month.slice(0, 4));
  const name = `${Number(month.slice(5, 7))}月`;
  const current = Number(today.slice(0, 4));
  return year === current ? name : year === current - 1 ? `去年の${name}` : `${year}年${name}`;
}

export function comparisonNames(comparison: JourneyComparison, shownPeriod: string, today: string): { title: string; short: string } {
  const year = Number(comparison.period.slice(0, 4));
  const yearName = year === Number(today.slice(0, 4)) - 1 ? "去年" : `${year}年`;
  if (comparison.period.length === 4) {
    const until = comparison.until ? `${yearName}の${Number(comparison.until.slice(5, 7))}月${Number(comparison.until.slice(8, 10))}日まで` : yearName;
    return { title: until, short: yearName };
  }
  const isYearBefore = comparison.period === addMonths(shownPeriod, -12);
  const name = relativeMonthName(comparison.period, today);
  return {
    title: comparison.until ? `${name}${Number(comparison.until.slice(8, 10))}日まで` : name,
    short: isYearBefore ? yearName : `${Number(comparison.period.slice(5, 7))}月`,
  };
}

/** 一覧の期間が、ちょうど1か月・1年のときの名前 */
export function rangeName(from: string, to: string, today: string): string | null {
  if (!from || !to) return null;
  if (from.endsWith("-01-01") && to === `${from.slice(0, 4)}-12-31`) return `${Number(from.slice(0, 4))}年`;
  if (from.endsWith("-01") && to === lastDayOfMonth(monthOf(from))) {
    const name = `${Number(from.slice(5, 7))}月`;
    return from.slice(0, 4) === today.slice(0, 4) ? name : `${Number(from.slice(0, 4))}年${name}`;
  }
  return null;
}

export function periodRange(period: string): { from: string; to: string } {
  return period.length === 4 ? { from: `${period}-01-01`, to: `${period}-12-31` } : { from: `${period}-01`, to: lastDayOfMonth(period) };
}
