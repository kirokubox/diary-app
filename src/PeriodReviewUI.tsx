import { useEffect, useMemo, useState } from "react";
import {
  addDays,
  addMonths,
  formatMonthLabel,
  isFirstDayOfMonth,
  isLastDayOfMonth,
  isSunday,
  monthOf,
  weekStartOf,
  weekStartsEndingInMonth,
} from "./dateUtils";
import { Icon } from "./Icon";
import { formatWeekRange, weeklyGoalSummary } from "./periodReviews";
import { AutoGrowTextarea, confirmUnsavedChanges, IconButton } from "./ui";
import type { MonthlyReview, WeeklyReview } from "./types";

export function DiscardPrompt({ onDiscard, onCancel }: { onDiscard: () => void; onCancel: () => void }) {
  return <div className="discard-overlay"><div className="discard-dialog" role="alertdialog" aria-modal="true" aria-label="入力を破棄"><p>入力した内容を破棄しますか？</p><div className="action-row"><button className="btn" type="button" data-dismiss onClick={onCancel}>キャンセル</button><button className="btn danger" type="button" onClick={onDiscard}>破棄</button></div></div></div>;
}

type SaveWeekly = (weekStart: string, goalTheme: string, reflection: string) => void | Promise<void>;
type SaveMonthly = (month: string, goalTheme: string, reflection: string) => void | Promise<void>;

export function PeriodGoalSummary({ weekly, monthly }: { weekly?: WeeklyReview; monthly?: MonthlyReview }) {
  const [expanded, setExpanded] = useState<"week" | "month" | null>(null);
  const weekText = weekly?.goalTheme.trim() ?? "";
  const weekSummary = weeklyGoalSummary(weekText);
  const monthText = monthly?.goalTheme.trim() ?? "";

  useEffect(() => setExpanded(null), [weekly?.weekStart, monthly?.month]);
  if (!weekText && !monthText) return null;

  return (
    <section className="period-goals" aria-label="今週と今月の目標・テーマ">
      {weekText && (
        <div className="period-goal-item primary-goal">
          <p className="period-goal-label">今週</p>
          <p className={expanded === "week" ? "period-goal-text expanded" : "period-goal-text week-preview"}>{expanded === "week" ? weekText : weekSummary}</p>
          <button className="text-toggle" type="button" onClick={() => setExpanded(expanded === "week" ? null : "week")}>
            {expanded === "week" ? "閉じる" : "続きを読む"}
          </button>
        </div>
      )}
      {monthText && (
        <div className="period-goal-item">
          <p className="period-goal-label">今月</p>
          <p className={expanded === "month" ? "period-goal-text expanded" : "period-goal-text month-preview"}>{monthText}</p>
          <button className="text-toggle" type="button" onClick={() => setExpanded(expanded === "month" ? null : "month")}>
            {expanded === "month" ? "閉じる" : "続きを読む"}
          </button>
        </div>
      )}
    </section>
  );
}

function BoundaryPanel({
  title,
  reflectionLabel,
  goalLabel,
  reflection,
  goalTheme,
  goalTemplate,
  onSave,
}: {
  title: string;
  reflectionLabel: string;
  goalLabel: string;
  reflection: string;
  goalTheme: string;
  goalTemplate?: string;
  onSave: (reflection: string, goalTheme: string) => void | Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [reflectionDraft, setReflectionDraft] = useState(reflection);
  const [goalDraft, setGoalDraft] = useState(goalTheme.trim() ? goalTheme : goalTemplate ?? "");
  const [saving, setSaving] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const dirty = reflectionDraft !== reflection || goalDraft !== (goalTheme.trim() ? goalTheme : goalTemplate ?? "");

  useEffect(() => {
    setOpen(false);
    setReflectionDraft(reflection);
    setGoalDraft(goalTheme.trim() ? goalTheme : goalTemplate ?? "");
  }, [title, reflection, goalTheme, goalTemplate]);

  async function save() {
    setSaving(true);
    try {
      await onSave(reflectionDraft, goalDraft);
      setOpen(false);
    } finally {
      setSaving(false);
    }
  }

  function toggleOpen() {
    if (!open) { setOpen(true); return; }
    if (dirty) { setConfirmDiscard(true); return; }
    setReflectionDraft(reflection);
    setGoalDraft(goalTheme.trim() ? goalTheme : goalTemplate ?? "");
    setOpen(false);
  }

  return (
    <div className="boundary-review">
      <button className="btn dashed wide" type="button" aria-expanded={open} onClick={toggleOpen}>
        <Icon name={open ? "x" : "pencil"} size={16} />
        {open ? "閉じる" : title}
      </button>
      {open && (
        <div className="period-editor-panel">
          <label>
            {reflectionLabel}
            <AutoGrowTextarea
              className="period-reflection-input"
              data-unsaved={reflectionDraft !== reflection}
              value={reflectionDraft}
              onChange={(event) => setReflectionDraft(event.target.value)}
              placeholder="その期間をどう捉えたか、自分の言葉で書く"
            />
          </label>
          <label>
            {goalLabel}
            <AutoGrowTextarea
              className="period-goal-input"
              data-unsaved={goalDraft !== (goalTheme.trim() ? goalTheme : goalTemplate ?? "")}
              value={goalDraft}
              onChange={(event) => setGoalDraft(event.target.value)}
              placeholder="理由、迷い、優先順位も含めて書く"
            />
          </label>
          <p className="help">書いた文は、まとめ直さずそのまま保存します。</p>
          <div className="period-save-bar"><button className="btn primary" type="button" disabled={saving} onClick={() => void save()}>
            {saving ? "保存中" : "保存"}
          </button></div>
        </div>
      )}
      {confirmDiscard && <DiscardPrompt onCancel={() => setConfirmDiscard(false)} onDiscard={() => { setConfirmDiscard(false); setReflectionDraft(reflection); setGoalDraft(goalTheme.trim() ? goalTheme : goalTemplate ?? ""); setOpen(false); }} />}
    </div>
  );
}

export function BoundaryReviewEntries({
  date,
  weeklyReviews,
  monthlyReviews,
  onSaveWeekly,
  onSaveMonthly,
  weeklyGoalTemplate,
}: {
  date: string;
  weeklyReviews: WeeklyReview[];
  monthlyReviews: MonthlyReview[];
  onSaveWeekly: SaveWeekly;
  onSaveMonthly: SaveMonthly;
  weeklyGoalTemplate: string;
}) {
  const currentWeekStart = weekStartOf(date);
  const nextWeekStart = addDays(currentWeekStart, 7);
  const currentMonth = monthOf(date);
  const previousMonth = addMonths(currentMonth, -1);
  const nextMonth = addMonths(currentMonth, 1);
  const currentWeek = weeklyReviews.find((item) => item.weekStart === currentWeekStart);
  const nextWeek = weeklyReviews.find((item) => item.weekStart === nextWeekStart);
  const currentMonthReview = monthlyReviews.find((item) => item.month === currentMonth);
  const previousMonthReview = monthlyReviews.find((item) => item.month === previousMonth);
  const nextMonthReview = monthlyReviews.find((item) => item.month === nextMonth);

  return (
    <section className="period-entry-area">
      {isSunday(date) && (
        <BoundaryPanel
          key={`${date}-week`}
          title="週の振り返りと目標"
          reflectionLabel="今週の振り返り"
          goalLabel="来週の目標・テーマ"
          reflection={currentWeek?.reflection ?? ""}
          goalTheme={nextWeek?.goalTheme ?? ""}
          goalTemplate={weeklyGoalTemplate}
          onSave={async (reflection, goalTheme) => {
            await onSaveWeekly(currentWeekStart, currentWeek?.goalTheme ?? "", reflection);
            await onSaveWeekly(nextWeekStart, goalTheme, nextWeek?.reflection ?? "");
          }}
        />
      )}
      {isLastDayOfMonth(date) && (
        <BoundaryPanel
          key={`${date}-month-end`}
          title="月の振り返りと目標"
          reflectionLabel="今月の振り返り"
          goalLabel="来月の目標・テーマ"
          reflection={currentMonthReview?.reflection ?? ""}
          goalTheme={nextMonthReview?.goalTheme ?? ""}
          onSave={async (reflection, goalTheme) => {
            await onSaveMonthly(currentMonth, currentMonthReview?.goalTheme ?? "", reflection);
            await onSaveMonthly(nextMonth, goalTheme, nextMonthReview?.reflection ?? "");
          }}
        />
      )}
      {isFirstDayOfMonth(date) && (
        <BoundaryPanel
          key={`${date}-month-start`}
          title="月の振り返りと目標"
          reflectionLabel="先月の振り返り"
          goalLabel="今月の目標・テーマ"
          reflection={previousMonthReview?.reflection ?? ""}
          goalTheme={currentMonthReview?.goalTheme ?? ""}
          onSave={async (reflection, goalTheme) => {
            await onSaveMonthly(previousMonth, previousMonthReview?.goalTheme ?? "", reflection);
            await onSaveMonthly(currentMonth, goalTheme, currentMonthReview?.reflection ?? "");
          }}
        />
      )}
    </section>
  );
}

function ReviewAccordion({
  label,
  goalTheme,
  reflection,
  onSave,
  goalTemplate,
  summarizeGoal = false,
}: {
  label: string;
  goalTheme: string;
  reflection: string;
  onSave: (goalTheme: string, reflection: string) => void | Promise<void>;
  goalTemplate?: string;
  summarizeGoal?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [goalDraft, setGoalDraft] = useState(goalTheme.trim() ? goalTheme : goalTemplate ?? "");
  const [reflectionDraft, setReflectionDraft] = useState(reflection);
  const [pendingClose, setPendingClose] = useState<"cancel" | "collapse" | null>(null);
  const dirty = goalDraft !== (goalTheme.trim() ? goalTheme : goalTemplate ?? "") || reflectionDraft !== reflection;

  useEffect(() => {
    setOpen(false);
    setEditing(false);
    setGoalDraft(goalTheme.trim() ? goalTheme : goalTemplate ?? "");
    setReflectionDraft(reflection);
  }, [label, goalTheme, reflection, goalTemplate]);

  async function save() {
    await onSave(goalDraft, reflectionDraft);
    setEditing(false);
    setOpen(true);
  }

  function cancelEditing() {
    if (dirty) { setPendingClose("cancel"); return; }
    setGoalDraft(goalTheme.trim() ? goalTheme : goalTemplate ?? "");
    setReflectionDraft(reflection);
    setEditing(false);
  }

  return (
    <article className="period-record">
      <button className="period-record-heading" type="button" aria-expanded={open} onClick={() => { if (open && editing) { if (dirty) { setPendingClose("collapse"); return; } setGoalDraft(goalTheme.trim() ? goalTheme : goalTemplate ?? ""); setReflectionDraft(reflection); setEditing(false); } setOpen(!open); }}>
        <span className={open ? "fold-caret open" : "fold-caret"}>
          <Icon name="chevron-right" size={18} />
        </span>
        <strong>{label}</strong>
      </button>
      {!open && goalTheme.trim() && <p className="period-record-preview">{summarizeGoal ? weeklyGoalSummary(goalTheme) : goalTheme}</p>}
      {open && !editing && (
        <div className="period-record-body">
          <h3>目標・テーマ</h3>
          <p>{goalTheme.trim() || "未入力"}</p>
          <h3>振り返り</h3>
          <p>{reflection.trim() || "未入力"}</p>
          <button className="btn" type="button" onClick={() => setEditing(true)}>
            <Icon name="pencil" size={16} />
            編集
          </button>
        </div>
      )}
      {open && editing && (
        <div className="period-editor-panel">
          <label>
            目標・テーマ
            <AutoGrowTextarea className="period-goal-input" data-unsaved={goalDraft !== (goalTheme.trim() ? goalTheme : goalTemplate ?? "")} value={goalDraft} onChange={(event) => setGoalDraft(event.target.value)} />
          </label>
          <label>
            振り返り
            <AutoGrowTextarea className="period-reflection-input" data-unsaved={reflectionDraft !== reflection} value={reflectionDraft} onChange={(event) => setReflectionDraft(event.target.value)} />
          </label>
          <p className="help">書いた文は、まとめ直さずそのまま保存します。</p>
          <div className="action-row"><button className="btn" type="button" onClick={cancelEditing}>キャンセル</button></div>
          <div className="action-row period-save-bar">
            <button className="btn primary" type="button" onClick={() => void save()}>保存</button>
          </div>
        </div>
      )}
      {pendingClose && <DiscardPrompt onCancel={() => setPendingClose(null)} onDiscard={() => { const collapse = pendingClose === "collapse"; setPendingClose(null); setGoalDraft(goalTheme.trim() ? goalTheme : goalTemplate ?? ""); setReflectionDraft(reflection); setEditing(false); if (collapse) setOpen(false); }} />}
    </article>
  );
}

export function MonthlyReviewHub({
  open,
  onOpenChange: setOpen,
  selectedMonth,
  onMonthChange,
  weeklyReviews,
  monthlyReviews,
  onSaveWeekly,
  onSaveMonthly,
  weeklyGoalTemplate,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selectedMonth: string;
  onMonthChange: (month: string) => void;
  weeklyReviews: WeeklyReview[];
  monthlyReviews: MonthlyReview[];
  onSaveWeekly: SaveWeekly;
  onSaveMonthly: SaveMonthly;
  weeklyGoalTemplate: string;
}) {
  const monthReview = monthlyReviews.find((item) => item.month === selectedMonth);
  const weeks = useMemo(() => weekStartsEndingInMonth(selectedMonth), [selectedMonth]);
  const monthLabel = formatMonthLabel(selectedMonth);
  const afterDiscard = (action: () => void) => { void confirmUnsavedChanges().then((confirmed) => { if (confirmed) action(); }); };

  return (
    <section className="fold monthly-review-hub">
      <button className="fold-head" type="button" aria-expanded={open} onClick={() => { if (!open) setOpen(true); else afterDiscard(() => setOpen(false)); }}>
        <span className={open ? "fold-caret open" : "fold-caret"}>
          <Icon name="chevron-right" size={18} />
        </span>
        <span className="fold-title">目標と振り返り</span>
        <span className="fold-status">{monthLabel}</span>
      </button>
      {open && (
        <div className="hub-body">
          <div className="month-switcher">
            <IconButton icon="chevron-left" label="前の月" onClick={() => afterDiscard(() => onMonthChange(addMonths(selectedMonth, -1)))} />
            <label className="date-jump">
              <span className="date-label">{monthLabel}</span>
              <input
                aria-label="表示する月"
                type="month"
                value={selectedMonth}
                onChange={(event) => {
                  const month = event.target.value;
                  if (month) afterDiscard(() => onMonthChange(month));
                }}
              />
            </label>
            <IconButton icon="chevron-right" label="次の月" onClick={() => afterDiscard(() => onMonthChange(addMonths(selectedMonth, 1)))} />
          </div>
          <div className="period-record-list">
            {/* 月ごとに作り直す。作り直さないと、どちらの月も空のとき前の月の下書きが残り、別の月へ保存される */}
            <ReviewAccordion
              key={selectedMonth}
              label="月の目標・テーマと振り返り"
              goalTheme={monthReview?.goalTheme ?? ""}
              reflection={monthReview?.reflection ?? ""}
              onSave={(goalTheme, reflection) => onSaveMonthly(selectedMonth, goalTheme, reflection)}
            />
          </div>
          <h3 className="week-records-title">週ごとの記録</h3>
          <div className="period-record-list">
            {weeks.map((weekStart) => {
              const review = weeklyReviews.find((item) => item.weekStart === weekStart);
              return (
                <ReviewAccordion
                  key={weekStart}
                  label={formatWeekRange(weekStart)}
                  goalTheme={review?.goalTheme ?? ""}
                  reflection={review?.reflection ?? ""}
                  goalTemplate={weeklyGoalTemplate}
                  summarizeGoal
                  onSave={(goalTheme, reflection) => onSaveWeekly(weekStart, goalTheme, reflection)}
                />
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
