import { memo, useEffect, useRef, useState } from "react";
import { loadThumb } from "./thumbs";

// 画面の近くに来た写真だけ読み、離れたら手放す。監視は全部のマスで1つを共有する
const listeners = new WeakMap<Element, (near: boolean) => void>();
let observer: IntersectionObserver | null = null;
function watch(element: Element, listener: (near: boolean) => void): () => void {
  observer ??= new IntersectionObserver((items) => {
    for (const item of items) listeners.get(item.target)?.(item.isIntersecting);
  }, { rootMargin: "600px 0px" });
  listeners.set(element, listener);
  observer.observe(element);
  return () => { observer?.unobserve(element); listeners.delete(element); };
}

/** 一覧とあゆみの写真のマス。押すとその日の日記へ */
export const PhotoThumb = memo(function PhotoThumb({ photoId, date, label, name, onOpen }: {
  photoId: string;
  date: string;
  /** 左下に出す「11月」「3日」 */
  label: string;
  /** 読み上げ用 */
  name: string;
  onOpen: (date: string, photoId: string) => void;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const [near, setNear] = useState(false);
  const [url, setUrl] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => (ref.current ? watch(ref.current, setNear) : undefined), []);
  useEffect(() => {
    if (!near) return;
    let needed = true;
    let created: string | null = null;
    setMissing(false);
    loadThumb(photoId, () => needed)
      .then((blob) => {
        if (!needed) return;
        if (!blob) { setMissing(true); return; }
        created = URL.createObjectURL(blob);
        setUrl(created);
      })
      .catch(() => { if (needed) setMissing(true); });
    return () => {
      needed = false;
      setUrl(null);
      // 画面から外れるのを待ってから手放す（表示中のURLを先に消すと読み込みエラーになる）
      const old = created;
      if (old) window.setTimeout(() => URL.revokeObjectURL(old), 1000);
    };
  }, [near, photoId]);

  return (
    <button ref={ref} className="photo-tile photo-thumb" type="button" aria-label={name} onClick={() => onOpen(date, photoId)}>
      {url ? <img src={url} alt="" /> : missing && <span className="photo-tile-missing">読み込めません</span>}
      <span className="photo-thumb-label">{label}</span>
    </button>
  );
});
