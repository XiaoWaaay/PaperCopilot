"use client";

export function HighlightUnderline({
  highlightId,
  color,
  text,
  active,
  onClick,
  showUnderline = true,
}: {
  highlightId: string;
  color: string;
  text: string;
  active: boolean;
  onClick: (highlightId: string) => void;
  showUnderline?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={() => onClick(highlightId)}
      className="inline rounded-sm px-0.5 text-left transition"
      style={{
        textDecorationLine: showUnderline ? "underline" : "none",
        textDecorationColor: color,
        textDecorationThickness: active ? "3px" : "2px",
        backgroundColor: active ? `${color}20` : "transparent",
      }}
    >
      {text}
    </button>
  );
}
