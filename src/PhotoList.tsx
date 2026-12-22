import { useMemo } from "react";
import { formatDateLabel, formatMonthLabel, monthOf } from "./dateUtils";
import { PhotoThumb } from "./PhotoThumb";
import type { DiaryEntry } from "./types";

// 一覧の「写真」。日記の一覧と同じ新しい順（entries が日付の新しい順で来る）。月ごとに分ける
export function PhotoList({ entries, onOpen }: { entries: readonly DiaryEntry[]; onOpen: (date: string, photoId: string) => void }) {
  const groups = useMemo(() => {
    const result: Array<{ month: string; items: Array<{ id: string; date: string; name: string }> }> = [];
    for (const entry of entries) {
      if (entry.photos.length === 0) continue;
      const month = monthOf(entry.date);
      if (result[result.length - 1]?.month !== month) result.push({ month, items: [] });
      result[result.length - 1].items.push(...entry.photos.map((photo, index) => ({
        id: photo.id, date: entry.date, name: `${formatDateLabel(entry.date)}の写真${entry.photos.length > 1 ? ` ${index + 1}枚目` : ""}。日記を開く`,
      })));
    }
    return result;
  }, [entries]);
  return <>{groups.map((group) => (
    <section className="list-section" key={group.month}>
      <h2 className="section-title">{formatMonthLabel(group.month)}</h2>
      <div className="photo-grid">
        {group.items.map((item) => <PhotoThumb key={item.id} photoId={item.id} date={item.date} label={`${Number(item.date.slice(8, 10))}日`} name={item.name} onOpen={onOpen} />)}
      </div>
    </section>
  ))}</>;
}
