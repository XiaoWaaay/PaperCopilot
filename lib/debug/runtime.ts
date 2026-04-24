"use client";

export function isRuntimeDebugEnabled() {
  if (typeof window === "undefined") {
    return false;
  }

  return window.localStorage.getItem("__paper_runtime_debug__") === "1";
}
