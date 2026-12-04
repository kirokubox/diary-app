import { formatDateLabel } from "./dateUtils";
import { Icon } from "./Icon";
import { buildEntrySummary } from "./summary";
import type { SearchHit } from "./summary";
import type { DiaryEntry } from "./types";

export function CompactEntryCard({
  entry,
  hits,
  onOpen,
}: {
  entry: DiaryEntry;
  hits?: { first: SearchHit; more: number } | null;
  onOpen: (date: string) => void | Promise<void>;
}) {
  const summary = hits ? "" : buildEntrySummary(entry);
  return (
    <button className="entry-row" onClick={() => onOpen(entry.date)} type="button">
      <span className="entry-main">
        <span className="entry-date">
          {formatDateLabel(entry.date)}
          {/* 写真がある日だけ枚数を足す（1行に収め、行を高くしない） */}
          {entry.photos.length > 0 && (
            <span className="entry-photos">
              <Icon name="image" size={14} />
              {entry.photos.length}
            </span>
          )}
        </span>
        {hits ? (
          <>
            <span className="entry-hit-place">{hits.first.place}{hits.more > 0 && <span className="entry-hit-more">ほか{hits.more}か所</span>}</span>
            {(hits.first.before || hits.first.match || hits.first.after) && <span className="entry-summary">
              {hits.first.before}
              {hits.first.match && <mark>{hits.first.match}</mark>}
              {hits.first.after}
            </span>}
          </>
        ) : (
          summary && <span className="entry-summary">{summary}</span>
        )}
      </span>
      <span className="entry-chevron">
        <Icon name="chevron-right" size={18} />
      </span>
    </button>
  );
}
