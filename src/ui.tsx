import { useLayoutEffect, useRef, useState } from "react";
import type { ComponentProps, ReactNode } from "react";
import { addDays, splitDateLabel, toDateInputValue } from "./dateUtils";
import { Icon } from "./Icon";
import type { IconName } from "./Icon";

export function IconButton({
  icon,
  label,
  onClick,
  disabled,
}: {
  icon: IconName;
  label: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button className="icon-btn" type="button" aria-label={label} title={label} disabled={disabled} onClick={onClick}>
      <Icon name={icon} />
    </button>
  );
}

// 画面の中の切り替え（「月｜年」「日記｜写真」）
export function Segmented<T extends string>({ label, value, options, onChange }: {
  label: string;
  value: T;
  options: ReadonlyArray<readonly [T, string]>;
  onChange: (value: T) => void;
}) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map(([key, text]) => (
        <button key={key} type="button" className={value === key ? "on" : ""} aria-pressed={value === key} onClick={() => { if (value !== key) onChange(key); }}>
          {text}
        </button>
      ))}
    </div>
  );
}

// 「◀ 日付 ▶ 今日」。日付の文字を押すとブラウザ標準の日付選択が開く。
// 「今日」は今日以外の日を開いているときだけ出す（過去の日記を読んだあと・前日の振り返りを追記したあとに戻る用）
export function DateSwitcher({ date, onMove }: { date: string; onMove: (date: string) => void | Promise<void> }) {
  const today = toDateInputValue();
  const label = splitDateLabel(date, today);
  return (
    <div className="date-switcher">
      <IconButton icon="chevron-left" label="前の日" onClick={() => void onMove(addDays(date, -1))} />
      <label className="date-jump">
        <span className={`date-label${label.year ? " with-year" : ""}`}>
          {label.year && <span className="date-year">{label.year}</span>}
          <span>{label.day}</span>
        </span>
        <input
          aria-label="日付を選ぶ"
          type="date"
          value={date}
          onClick={(event) => {
            try {
              event.currentTarget.showPicker?.();
            } catch {
              // showPicker が使えない環境では、標準の入力欄の動きに任せる
            }
          }}
          onChange={(event) => {
            if (event.target.value) void onMove(event.target.value);
          }}
        />
      </label>
      <IconButton icon="chevron-right" label="次の日" onClick={() => void onMove(addDays(date, 1))} />
      {date !== today && (
        <button className="today-btn" type="button" onClick={() => void onMove(today)}>
          今日
        </button>
      )}
    </div>
  );
}

export function AutoGrowTextarea(props: ComponentProps<"textarea">) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    if (typeof CSS !== "undefined" && CSS.supports("field-sizing", "content")) return;
    const resize = () => {
      const element = ref.current;
      if (!element) return;
      element.style.height = "auto";
      element.style.height = `${element.scrollHeight}px`;
    };
    resize();
    const details = ref.current?.closest("details");
    details?.addEventListener("toggle", resize);
    window.addEventListener("resize", resize);
    return () => {
      details?.removeEventListener("toggle", resize);
      window.removeEventListener("resize", resize);
    };
  }, [props.value]);
  return <textarea {...props} className={`auto-grow ${props.className ?? ""}`} ref={ref} />;
}

export function confirmUnsavedChanges(): Promise<boolean> {
  if (!document.querySelector('[data-unsaved="true"]')) return Promise.resolve(true);
  return new Promise((resolve) => {
    const overlay = document.createElement("div");
    overlay.className = "discard-overlay";
    const dialog = document.createElement("div");
    dialog.className = "discard-dialog";
    dialog.setAttribute("role", "alertdialog");
    dialog.setAttribute("aria-modal", "true");
    dialog.setAttribute("aria-label", "入力を破棄");
    const message = document.createElement("p");
    message.textContent = "入力した内容を破棄しますか？";
    const actions = document.createElement("div");
    actions.className = "action-row";
    const finish = (discard: boolean) => { overlay.remove(); resolve(discard); };
    const cancel = document.createElement("button");
    cancel.type = "button";
    cancel.dataset.dismiss = "";
    cancel.className = "btn";
    cancel.textContent = "キャンセル";
    cancel.onclick = () => finish(false);
    const discard = document.createElement("button");
    discard.type = "button";
    discard.className = "btn danger";
    discard.textContent = "破棄";
    discard.onclick = () => finish(true);
    actions.append(cancel, discard);
    dialog.append(message, actions);
    overlay.append(dialog);
    document.body.append(overlay);
    cancel.focus();
  });
}

export type MenuItem = {
  label: string;
  icon: IconName;
  danger?: boolean;
  narrowOnly?: boolean;
  onSelect: () => void;
};

// 右上の「…」メニュー。まれにしか使わない操作（書き出し・削除など）を入れる
export function OverflowMenu({ items, compactOnly = false }: { items: MenuItem[]; compactOnly?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={compactOnly ? "menu-wrap compact-only" : "menu-wrap"}>
      <IconButton icon="more" label="その他の操作" onClick={() => setOpen((value) => !value)} />
      {open && (
        <>
          <div className="menu-backdrop" onClick={() => setOpen(false)} />
          <div className="menu" role="menu">
            {items.map((item) => (
              <button
                className={`menu-item${item.danger ? " danger" : ""}${item.narrowOnly ? " narrow-only" : ""}`}
                key={item.label}
                role="menuitem"
                type="button"
                onClick={() => {
                  setOpen(false);
                  item.onSelect();
                }}
              >
                <Icon name={item.icon} size={18} />
                {item.label}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export function AppBar({ children }: { children: ReactNode }) {
  return <header className="app-bar">{children}</header>;
}
