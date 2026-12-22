import { EntryReadOnlyContent } from "./EntryReadOnlyContent";
import { toDateInputValue } from "./dateUtils";
import { PeriodGoalSummary } from "./PeriodReviewUI";
import type { DiaryEntry, MonthlyReview, WeeklyReview } from "./types";
import { AppBar, DateSwitcher, IconButton, OverflowMenu } from "./ui";

export function ReadingView({
  entry,
  exists,
  onMoveDate,
  onBack,
  onStartEditing,
  onExportMarkdown,
  onExportHorenso,
  onOpenSettings,
  weeklyReview,
  monthlyReview,
  markedPhotoId,
}: {
  entry: DiaryEntry;
  exists: boolean;
  onMoveDate: (date: string) => void | Promise<void>;
  onBack: () => void;
  onStartEditing: () => void;
  onExportMarkdown: () => void;
  onExportHorenso: () => void;
  onOpenSettings: () => void;
  weeklyReview?: WeeklyReview;
  monthlyReview?: MonthlyReview;
  markedPhotoId?: string | null;
}) {
  return (
    <div className="screen reading-screen">
      <AppBar>
        <IconButton icon="arrow-left" label="戻る" onClick={onBack} />
        <DateSwitcher date={entry.date} onMove={onMoveDate} />
        <span className="spacer" />
        {exists && (
          <>
            <button className="btn primary small" type="button" onClick={onStartEditing}>
              編集
            </button>
            <OverflowMenu items={[
              ...(entry.date !== toDateInputValue() ? [{ label: "今日へ移る", icon: "calendar" as const, narrowOnly: true, onSelect: () => void onMoveDate(toDateInputValue()) }] : []),
              { label: "この日をテキストで書き出す", icon: "text", onSelect: onExportMarkdown },
              { label: "報連相だけ書き出す", icon: "text", onSelect: onExportHorenso },
              { label: "設定", icon: "settings", onSelect: onOpenSettings },
            ]} />
          </>
        )}
        {!exists && entry.date !== toDateInputValue() && <OverflowMenu compactOnly items={[{ label: "今日へ移る", icon: "calendar", onSelect: () => void onMoveDate(toDateInputValue()) }]} />}
      </AppBar>

      <div className="screen-body">
        <PeriodGoalSummary weekly={weeklyReview} monthly={monthlyReview} />

        {!exists ? (
          <div className="empty-state">
            <p>この日の記録はありません。</p>
            <button className="btn primary" type="button" onClick={onStartEditing}>
              書く
            </button>
          </div>
        ) : (
          <EntryReadOnlyContent entry={entry} markedPhotoId={markedPhotoId} />
        )}
      </div>
    </div>
  );
}
