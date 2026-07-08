import GuideContent from "@/components/GuideContent";

export const metadata = {
  title: "Guide — RepoLens",
  description: "An in-depth guide to RepoLens: the CLI, how it works, configuration, AI, and architecture.",
};

export default function GuidePage() {
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Documentation</h1>
        <p className="mt-1 text-muted">
          Everything you need to understand and use RepoLens — the CLI, the pipeline, configuration,
          the AI layer, and how the project is built.
        </p>
      </header>
      <GuideContent />
    </div>
  );
}
