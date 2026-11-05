import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

export type FilterTone = "danger" | "warning" | "info" | "success" | "neutral";

const toneClass: Record<FilterTone, string> = {
  danger: "border-primary bg-primary",
  warning: "border-warning bg-warning",
  info: "border-info bg-info",
  success: "border-success bg-success",
  neutral: "border-muted-foreground bg-muted-foreground",
};

export type StatusFilterOption<K extends string> = { key: K; label: string; count?: number; tone?: FilterTone | undefined };

/** Danh sách trạng thái dạng checkbox màu theo chuẩn vOffice, dùng chung cho mọi vai trò. */
export function StatusFilterList<K extends string>({
  label,
  options,
  isChecked,
  onToggle,
}: {
  label: string;
  options: StatusFilterOption<K>[];
  isChecked: (key: K) => boolean;
  onToggle: (key: K) => void;
}) {
  return (
    <div role="group" aria-label={label}>
      <div className="mb-3 border-b pb-3 font-medium">{label}</div>
      <div className="space-y-1">
        {options.map((o) => {
          const checked = isChecked(o.key);
          return (
            <button
              type="button"
              role="checkbox"
              aria-checked={checked}
              key={o.key}
              onClick={() => onToggle(o.key)}
              className="flex w-full items-center gap-2.5 rounded-md px-1 py-1.5 text-left hover:bg-card"
            >
              <span
                className={cn(
                  "flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded border-2",
                  checked ? toneClass[o.tone ?? "info"] : "border-border bg-card",
                )}
              >
                {checked && <Check className="h-3 w-3 text-primary-foreground [stroke-width:3.5]" />}
              </span>
              <span className="flex-1">{o.label}</span>
              {o.count !== undefined && <span className="text-xs tabular-nums text-muted-foreground">{o.count}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
