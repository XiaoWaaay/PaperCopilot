import { ThreadChat } from "@/components/chat/ThreadChat";
import { CollapsibleCard } from "@/components/common/CollapsibleCard";

export function LocalThreadPanel({
  thread,
}: {
  thread: {
    id: string;
    title: string;
    messages: Array<{ id: string; role: string; content: string }>;
  } | null;
}) {
  if (!thread) {
    return (
      <div className="rounded-3xl border border-dashed border-slate-300 bg-white/70 p-6 text-sm leading-7 text-slate-500">
        选中正文中的一段文字并创建彩色下划线后，局部分析会显示在这里。
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <CollapsibleCard title={thread.title}>
        <ThreadChat threadId={thread.id} initialMessages={thread.messages} />
      </CollapsibleCard>
    </div>
  );
}
