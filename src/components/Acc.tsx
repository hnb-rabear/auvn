import type { ReactNode, ToggleEventHandler } from "react";

/** Một phần gập của trang. `flat` = bên trong là thẻ .card tự đóng khung, làm phẳng để không lồng khung. */
export default function Acc({
  id,
  title,
  meta,
  flat = false,
  onToggle,
  children,
}: {
  id: string;
  title: string;
  meta: string;
  flat?: boolean;
  onToggle?: ToggleEventHandler<HTMLDetailsElement>;
  children: ReactNode;
}) {
  return (
    <details className="acc" id={id} onToggle={onToggle}>
      <summary className="acc-sum">
        <span className="acc-sum-text">
          <span className="acc-sum-title">{title}</span>
          <span className="acc-sum-meta">{meta}</span>
        </span>
        <span className="acc-chev" aria-hidden>
          ▸
        </span>
      </summary>
      <div className={`acc-body${flat ? " flat" : ""}`}>{children}</div>
    </details>
  );
}
