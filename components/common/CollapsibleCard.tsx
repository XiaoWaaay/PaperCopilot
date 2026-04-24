"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export function CollapsibleCard({
  title,
  children,
  defaultCollapsed = false,
}: {
  title: string;
  children: React.ReactNode;
  defaultCollapsed?: boolean;
}) {
  const [collapsed, setCollapsed] = useState(defaultCollapsed);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <button
        type="button"
        onClick={() => setCollapsed((value) => !value)}
        className="flex w-full items-center justify-between gap-3 text-left"
      >
        <span className="font-semibold text-slate-900">{title}</span>
        <ChevronDown className={cn("h-4 w-4 text-slate-500 transition", collapsed && "rotate-180")} />
      </button>
      {!collapsed ? <div className="mt-3 text-sm leading-7 text-slate-700">{children}</div> : null}
    </div>
  );
}
