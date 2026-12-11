import React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileText,
  Package,
  RotateCcw,
  Truck,
  XCircle,
} from "lucide-react";
import { ADMIN_STATUS_CONFIG, type StatusIconKey, type StatusSemanticTone } from "@/config/admin";

const TONE_STYLES: Record<StatusSemanticTone, string> = {
  green: "bg-[#16A34A]/10 text-[#16A34A] border-[#16A34A]/25",
  amber: "bg-[#D97706]/10 text-[#D97706] border-[#D97706]/25",
  red: "bg-[#DC2626]/10 text-[#DC2626] border-[#DC2626]/25",
  blue: "bg-[#2563EB]/10 text-[#2563EB] border-[#2563EB]/25",
  grey: "bg-[#6B7280]/10 text-[#6B7280] border-[#6B7280]/25",
};

function renderIcon(key: StatusIconKey) {
  const cls = "w-3.5 h-3.5 shrink-0";
  switch (key) {
    case "check":
      return <CheckCircle2 className={cls} aria-hidden="true" />;
    case "clock":
      return <Clock className={cls} aria-hidden="true" />;
    case "alert":
      return <AlertTriangle className={cls} aria-hidden="true" />;
    case "x":
      return <XCircle className={cls} aria-hidden="true" />;
    case "package":
      return <Package className={cls} aria-hidden="true" />;
    case "truck":
      return <Truck className={cls} aria-hidden="true" />;
    case "file":
      return <FileText className={cls} aria-hidden="true" />;
    case "rotate":
      return <RotateCcw className={cls} aria-hidden="true" />;
  }
}

export function StatusBadge({
  status,
  customLabel,
  labelOverride,
}: {
  status: string;
  customLabel?: string;
  labelOverride?: string;
}) {
  const cfg = ADMIN_STATUS_CONFIG[status.toLowerCase()] ?? {
    label: status.replace(/_/g, " "),
    tone: "grey" as const,
    icon: "file" as const,
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[12px] font-medium border whitespace-nowrap ${TONE_STYLES[cfg.tone]}`}
    >
      {renderIcon(cfg.icon)}
      <span>{customLabel ?? labelOverride ?? cfg.label}</span>
    </span>
  );
}
