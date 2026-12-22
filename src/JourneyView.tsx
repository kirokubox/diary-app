import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { addMonths, formatDateLabel, formatMonthLabel, monthOf } from "./dateUtils";
import { Icon } from "./Icon";
import {
  amountLevel, amountThresholds, calendarCells, comparisonNames, journeyMonthLine, journeyTotals, monthComparison, nextShuffleRound,
  periodStats, pickJourneyPhotos, relativeMonthName, yearComparison, yearMonths,
} from "./journey";
import type { JourneyDay, JourneyMode, PeriodStats } from "./journey";
import { loadShuffle, saveShuffle } from "./journeyPrefs";
import { PhotoThumb } from "./PhotoThumb";
import { IconButton, Segmented } from "./ui";

// 年の合計は6桁になりタイルに入らないので、10万字からは「18.4万字」
function charactersText(value: number): string {
  return value >= 100000 ? `${(Math.floor(value / 1000) / 10).toLocaleString()}万字` : `${value.toLocaleString()}字`;
}
const monthNumber = (month: string) => Number(month.slice(5, 7));

function MonthLine({ stats }: { stats: PeriodStats }) {
  return <span>{journeyMonthLine(stats).split("・").map((part, index) => <span className="nowrap" key={index}>{index > 0 && "・"}{part}</span>)}</span>;
}

// 並び（2026-12-22 本人決定）：目標と振り返り → 月・年と期間の移動 → 数字 → 写真 → 月はカレンダー／年は文字数グラフ → これまで
export function JourneyView({ days, today, mode, month, photoIds, showCalendar, onModeChange, onMonthChange, onOpenSettings, onOpenList, onOpenDate, children }: {
  days: readonly JourneyDay[];
  today: string;
  mode: JourneyMode;
  /** 見ている月。年の画面では、この月の年を見せる */
  month: string;
  photoIds: ReadonlySet<string> | null;
  showCalendar: boolean;
  onModeChange: (mode: JourneyMode) => void;
  onMonthChange: (month: string) => void;
  onOpenSettings: () => void;
  onOpenList: (period: string, view: "diary" | "photos") => void;
  onOpenDate: (date: string, photoId?: string) => void;
  children?: ReactNode;
}) {
  const isYear = mode === "year";
  const thisMonth = monthOf(today);
  const firstMonth = days[0] && monthOf(days[0].date) < thisMonth ? monthOf(days[0].date) : thisMonth;
  const year = month.slice(0, 4);
  const period = isYear ? year : month;
  const isNow = isYear ? year === today.slice(0, 4) : month === thisMonth;
  const atFirst = isYear ? year === firstMonth.slice(0, 4) : month === firstMonth;

  // 上の「目標と振り返り」を開いたまま月を動かすと週の数で高さが変わる。押したボタンが動かないように差を戻す
  const navRef = useRef<HTMLDivElement>(null);
  const navTop = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (navTop.current === null || !navRef.current) return;
    window.scrollBy(0, navRef.current.getBoundingClientRect().top - navTop.current);
    navTop.current = null;
  }, [mode, month]);
  const keepPosition = (action: () => void) => {
    navTop.current = navRef.current?.getBoundingClientRect().top ?? null;
    action();
  };

  const stats = useMemo(() => periodStats(days, period, today), [days, period, today]);
  const comparison = useMemo(() => (isYear ? yearComparison(days, year, today) : monthComparison(days, month, today)), [days, isYear, year, month, today]);
  const names = comparison && comparisonNames(comparison, period, today);
  const totals = useMemo(() => journeyTotals(days, today), [days, today]);
  const tiles: Array<[string, string, string | null]> = [
    ["書いた日", `${stats.days}日`, comparison && `${comparison.days}日`],
    ["文字数", charactersText(stats.characters), comparison && charactersText(comparison.characters)],
    ["写真", `${stats.photos}枚`, comparison && `${comparison.photos}枚`],
  ];

  return <div className="screen journey-screen"><div className="app-bar"><h1 className="app-bar-title">あゆみ</h1><span className="spacer" /><button className="icon-btn" type="button" aria-label="設定" onClick={onOpenSettings}><Icon name="settings" size={20} /></button></div>
    <div className="screen-body">
      {children}
      <div className="journey-period" ref={navRef}>
        <Segmented label="期間の単位" value={mode} options={[["month", "月"], ["year", "年"]]} onChange={(value) => keepPosition(() => onModeChange(value))} />
        <div className="journey-nav">
          <IconButton icon="chevron-left" label={isYear ? "前の年" : "前の月"} disabled={atFirst} onClick={() => keepPosition(() => onMonthChange(addMonths(month, isYear ? -12 : -1)))} />
          <strong aria-live="polite">{isYear ? `${Number(year)}年` : formatMonthLabel(month)}</strong>
          <IconButton icon="chevron-right" label={isYear ? "次の年" : "次の月"} disabled={isNow} onClick={() => keepPosition(() => onMonthChange(addMonths(month, isYear ? 12 : 1)))} />
          {!isNow && <button className="today-btn journey-now" type="button" onClick={() => keepPosition(() => onMonthChange(thisMonth))}>{isYear ? "今年" : "今月"}</button>}
        </div>
      </div>

      <section className="card journey-card">
        <div className="journey-stats">
          {tiles.map(([label, value, previous]) => <div key={label} className="journey-stat"><span className="journey-stat-label">{label}</span><strong className="journey-stat-value nowrap">{value}</strong>{previous && names && <span className="journey-stat-previous"><span className="nowrap">{names.short}</span> <span className="nowrap">{previous}</span></span>}</div>)}
        </div>
        {names && comparison && <p className="journey-compare">{names.title}と比較</p>}
        {!isYear && comparison && <button className="text-toggle" type="button" onClick={() => onOpenList(comparison.period, "diary")}>{relativeMonthName(comparison.period, today)}の日記を見る</button>}
      </section>

      <JourneyPhotos days={days} mode={mode} period={period} today={today} photoIds={photoIds} onOpenDate={onOpenDate} onOpenAll={() => onOpenList(period, "photos")} />
      {isYear ? <YearChart key={year} days={days} year={year} today={today} /> : showCalendar && <AmountCalendar days={days} month={month} today={today} onOpenDate={onOpenDate} />}

      <section className="card journey-card">
        <h2>これまで</h2>
        <div className="journey-stats two">
          <div className="journey-stat"><span className="journey-stat-label">書いた日</span><strong className="journey-stat-value nowrap">{totals.totalDays.toLocaleString()}日</strong></div>
          <div className="journey-stat"><span className="journey-stat-label">文字数</span><strong className="journey-stat-value nowrap">{totals.totalCharacters.toLocaleString()}字</strong></div>
          <div className="journey-stat"><span className="journey-stat-label">連続日数</span><strong className="journey-stat-value nowrap">{totals.streak}日</strong></div>
          <div className="journey-stat"><span className="journey-stat-label">いちばん古い日記</span><strong className="journey-stat-value small">{totals.oldest ? `${Number(totals.oldest.slice(0, 4))}年${Number(totals.oldest.slice(5, 7))}月${Number(totals.oldest.slice(8, 10))}日` : "—"}</strong></div>
        </div>
      </section>
    </div></div>;
}

function JourneyPhotos({ days, mode, period, today, photoIds, onOpenDate, onOpenAll }: {
  days: readonly JourneyDay[]; mode: JourneyMode; period: string; today: string; photoIds: ReadonlySet<string> | null;
  onOpenDate: (date: string, photoId?: string) => void; onOpenAll: () => void;
}) {
  const [shuffle, setShuffle] = useState(() => ({ day: today, rounds: loadShuffle(today) }));
  const rounds = shuffle.day === today ? shuffle.rounds : {};
  const round = rounds[period] ?? 0;
  const { cells, canShuffle } = useMemo(() => pickJourneyPhotos(days, mode, period, today, round, photoIds), [days, mode, period, today, round, photoIds]);
  // 写真を使わない人には節ごと出さない（写真を足すようには促さない）
  if (!days.some((day) => day.photos.length > 0)) return null;
  const hasPhoto = cells.some((cell) => cell.item);
  const registered = periodStats(days, period, today).photos > 0;

  function reshuffle() {
    const next = { ...rounds, [period]: nextShuffleRound(days, mode, period, today, round, photoIds) };
    setShuffle({ day: today, rounds: next });
    saveShuffle(today, next);
  }

  return <section className="card journey-card">
    <div className="journey-head">
      <h2>写真</h2>
      {hasPhoto && canShuffle && <button className="head-btn" type="button" onClick={reshuffle}><Icon name="shuffle" size={14} />入れ替え</button>}
      {registered && <button className="head-btn" type="button" onClick={onOpenAll}>すべて見る<Icon name="chevron-right" size={14} /></button>}
    </div>
    {hasPhoto ? <div className="photo-grid">
      {cells.map(({ key, item }) => {
        const label = mode === "year" ? `${monthNumber(key)}月` : `${Number(key.slice(8, 10))}日`;
        return item
          ? <PhotoThumb key={key} photoId={item.photo.id} date={item.date} label={label} name={`${formatDateLabel(item.date, today)}の写真。日記を開く`} onOpen={onOpenDate} />
          : <div key={key} className="photo-tile photo-blank" role="img" aria-label={`${label}は表示できる写真なし`}><span className="photo-thumb-label">{label}</span></div>;
      })}
    </div> : <p className="journey-none">{registered ? "この端末に画像がありません。写真つきバックアップから戻せます。" : `この${mode === "year" ? "年" : "月"}の写真はありません。`}</p>}
  </section>;
}

function YearChart({ days, year, today }: { days: readonly JourneyDay[]; year: string; today: string }) {
  // 押した月（v3.2.0）。開いたときは何も選ばない。同じ月をもう一度押すと閉じる
  const [picked, setPicked] = useState<string | null>(null);
  const months = useMemo(() => yearMonths(days, year, today), [days, year, today]);
  const maximum = Math.max(1, ...months.flatMap((item) => [item.current?.characters ?? 0, item.previous?.characters ?? 0]));
  const hasPrevious = months.some((item) => item.previous);
  const pickedMonth = months.find((item) => item.month === picked);
  const previousName = (item: (typeof months)[number]) => {
    const until = item.previous?.until;
    return `${Number(year) - 1}年${monthNumber(item.month)}月${until ? `${Number(until.slice(8, 10))}日まで` : ""}`;
  };
  return <section className="card journey-card">
    <h2>月ごとの文字数</h2>
    <div className={`journey-chart${picked ? " has-pick" : ""}`} role="group" aria-label="月ごとの文字数の棒グラフ（押すと下に数字）">
      {months.map((item) => {
        const isNow = item.month === monthOf(today);
        const on = picked === item.month;
        const spoken = [item.current && `${monthNumber(item.month)}月 ${item.current.characters.toLocaleString()}字`, item.previous && `${previousName(item)} ${item.previous.characters.toLocaleString()}字`].filter(Boolean).join("、");
        return <button type="button" className={`journey-col${on ? " picked" : ""}`} key={item.month} aria-pressed={on} disabled={!item.current && !item.previous}
          aria-label={spoken || `${monthNumber(item.month)}月 記録なし`} onClick={() => setPicked(on ? null : item.month)}>
          <span className="journey-col-bars">
            {item.previous && <span className={`journey-vbar previous${item.previous.characters === 0 ? " empty" : ""}`} style={{ height: `${item.previous.characters / maximum * 100}%` }} />}
            {item.current && <span className={`journey-vbar${isNow ? " now" : ""}${item.current.characters === 0 ? " empty" : ""}`} style={{ height: `${item.current.characters / maximum * 100}%` }} />}
          </span>
          <span className={`journey-col-label${isNow ? " now" : ""}`}>{monthNumber(item.month)}</span>
        </button>;
      })}
    </div>
    {pickedMonth && <div className="journey-pick" role="status">
      {pickedMonth.current && <p><span className="journey-pick-name">{monthNumber(pickedMonth.month)}月</span><MonthLine stats={pickedMonth.current} /></p>}
      {pickedMonth.previous && <p className="previous"><span className="journey-pick-name">{previousName(pickedMonth)}</span><MonthLine stats={pickedMonth.previous} /></p>}
    </div>}
    <div className="journey-legend"><span><i className="journey-dot" />{Number(year)}年</span>{hasPrevious && <span><i className="journey-dot previous" />{Number(year) - 1}年</span>}<span className="journey-legend-max">いちばん多い月 <span className="nowrap">{(maximum > 1 ? maximum : 0).toLocaleString()}字</span></span></div>
  </section>;
}

function AmountCalendar({ days, month, today, onOpenDate }: { days: readonly JourneyDay[]; month: string; today: string; onOpenDate: (date: string) => void }) {
  const thresholds = useMemo(() => amountThresholds(days, today), [days, today]);
  const byDate = useMemo(() => new Map(days.filter((day) => day.date.startsWith(`${month}-`)).map((day) => [day.date, day])), [days, month]);
  const photoOnly = [...byDate.values()].some((day) => day.characters === 0);
  return <section className="card journey-card">
    <h2>書いた量</h2>
    <div className="amount-calendar">
      {[..."月火水木金土日"].map((name) => <span className="amount-weekday" key={name}>{name}</span>)}
      {calendarCells(month).map((date, index) => {
        if (!date) return <span key={`empty-${index}`} />;
        const day = byDate.get(date);
        const number = Number(date.slice(8, 10));
        if (!day) return <span className={`amount-day none${date > today ? " future" : ""}`} key={date}><span>{number}</span></span>;
        const level = amountLevel(day.characters, thresholds);
        return <button type="button" className={`amount-day ${level === 0 ? "photo-only" : `level-${level}`}`} key={date} onClick={() => onOpenDate(date)}
          aria-label={`${formatDateLabel(date, today)} ${day.characters.toLocaleString()}字${day.photos.length > 0 ? `・写真${day.photos.length}枚` : ""}。日記を開く`}><span>{number}</span></button>;
      })}
    </div>
    <div className="amount-legend"><span>少ない</span>{[1, 2, 3, 4].map((level) => <i className={`level-${level}`} key={level} />)}<span>多い</span>{photoOnly && <span className="amount-legend-photo"><i className="photo-only" />写真だけの日</span>}</div>
  </section>;
}
