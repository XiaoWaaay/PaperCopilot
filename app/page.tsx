import { HomeLibraryPanel } from "@/components/home/HomeLibraryPanel";
import { PdfUploader } from "@/components/upload/PdfUploader";
import { ModelSettingsCard } from "@/components/settings/ModelSettingsCard";
import { listRecentPapers, listTrashedPapers } from "@/lib/papers/service";

export default async function HomePage() {
  const papers = await listRecentPapers();
  const trashedPapers = await listTrashedPapers();

  return (
    <main className="relative overflow-hidden">
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_top_left,#c4b5fd_0,transparent_28%),radial-gradient(circle_at_top_right,#93c5fd_0,transparent_22%),linear-gradient(180deg,#f8fafc_0%,#eef2ff_48%,#ffffff_100%)]" />
      <div className="mx-auto flex min-h-screen w-full max-w-7xl flex-col gap-6 px-6 py-8 lg:px-10">
        <section className="grid gap-5 lg:grid-cols-[0.9fr_1.1fr]">
          <ModelSettingsCard />
          <PdfUploader />
        </section>
        <HomeLibraryPanel papers={papers} trashedPapers={trashedPapers} />
      </div>
    </main>
  );
}
