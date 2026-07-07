import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { createDefaultAnalyzers, summarizeFindings } from "@repolens/analyzer";
import { analyze, summarize } from "@repolens/core";
import { generateDocs, writeDocs } from "@repolens/generator";
import { resolveProvider } from "@repolens/llm";
import { answerQuestion, SearchIndex } from "@repolens/search";
import chalk from "chalk";
import { Command } from "commander";
import ora from "ora";
import {
  banner,
  renderAnswer,
  renderFindingsOverview,
  renderFindingsReport,
  renderSearchResults,
  renderStack,
  renderSummary,
  ui,
} from "./ui.js";

const VERSION = "0.1.0";

const program = new Command();

program
  .name("docgen")
  .description("RepoLens — the AI-powered documentation and codebase intelligence platform.")
  .version(VERSION, "-v, --version");

program
  .command("scan", { isDefault: true })
  .description("Scan a repository and print an intelligence summary")
  .argument("[path]", "path to the repository", ".")
  .option("--no-gitignore", "do not honour .gitignore")
  .option("--cache", "use the incremental cache for faster re-runs")
  .option("-c, --concurrency <n>", "max files parsed at once", (v) => Number.parseInt(v, 10))
  .action(async (path: string, opts: { gitignore: boolean; cache?: boolean; concurrency?: number }) => {
    const root = resolve(process.cwd(), path);
    console.log(banner());

    const spinner = ora({ text: "Scanning repository…", color: "magenta" }).start();
    try {
      const { graph, diagnostics, durationMs, cacheHits } = await analyze(
        { root, respectGitignore: opts.gitignore, concurrency: opts.concurrency, cache: opts.cache },
        {
          analyzers: createDefaultAnalyzers(),
          onProgress: (done, total) => {
            spinner.text = `Analyzing ${done}/${total} files…`;
          },
        },
      );
      spinner.succeed(
        `Analyzed ${chalk.bold(graph.meta.counts.files)} files in ${chalk.bold(`${durationMs}ms`)}` +
          (cacheHits > 0 ? chalk.dim(` · ${cacheHits} cached`) : ""),
      );

      console.log(renderSummary(summarize(graph)));
      const stack = renderStack(graph.stack);
      if (stack) console.log(stack);
      console.log(renderFindingsOverview(summarizeFindings(graph)));

      if (diagnostics.length > 0) {
        console.log(ui.heading(`Diagnostics (${diagnostics.length})`));
        for (const d of diagnostics.slice(0, 10)) {
          console.log(`  ${chalk.yellow("⚠")} ${d.path}: ${ui.dim(d.message)}`);
        }
      }
      console.log();
    } catch (err) {
      spinner.fail("Scan failed");
      console.error(chalk.red(err instanceof Error ? err.message : String(err)));
      process.exitCode = 1;
    }
  });

program
  .command("analyze")
  .description("Analyze a repository and write the RepoGraph as JSON")
  .argument("[path]", "path to the repository", ".")
  .option("-o, --out <file>", "output file", "repograph.json")
  .option("--no-gitignore", "do not honour .gitignore")
  .action(async (path: string, opts: { out: string; gitignore: boolean }) => {
    const root = resolve(process.cwd(), path);
    console.log(banner());

    const spinner = ora({ text: "Building RepoGraph…", color: "magenta" }).start();
    try {
      const { graph, durationMs } = await analyze(
        { root, respectGitignore: opts.gitignore },
        { analyzers: createDefaultAnalyzers() },
      );
      const outPath = resolve(process.cwd(), opts.out);
      await writeFile(outPath, JSON.stringify(graph, null, 2), "utf8");
      spinner.succeed(
        `Wrote RepoGraph (${graph.meta.counts.symbols} symbols) to ${chalk.bold(
          opts.out,
        )} in ${durationMs}ms`,
      );
    } catch (err) {
      spinner.fail("Analyze failed");
      console.error(chalk.red(err instanceof Error ? err.message : String(err)));
      process.exitCode = 1;
    }
  });

program
  .command("build")
  .description("Generate a full documentation set (README + docs/) from the repository")
  .argument("[path]", "path to the repository", ".")
  .option("-o, --out <dir>", "output directory", ".")
  .option("--no-gitignore", "do not honour .gitignore")
  .option("--cache", "use the incremental cache for faster re-runs")
  .action(async (path: string, opts: { out: string; gitignore: boolean; cache?: boolean }) => {
    const root = resolve(process.cwd(), path);
    const outRoot = resolve(process.cwd(), opts.out);
    console.log(banner());

    const spinner = ora({ text: "Analyzing repository…", color: "magenta" }).start();
    try {
      const { graph, durationMs } = await analyze(
        { root, respectGitignore: opts.gitignore, cache: opts.cache },
        {
          analyzers: createDefaultAnalyzers(),
          onProgress: (done, total) => {
            spinner.text = `Analyzing ${done}/${total} files…`;
          },
        },
      );

      spinner.text = "Generating documentation…";
      const result = generateDocs(graph);
      const written = await writeDocs(result, outRoot);
      spinner.succeed(
        `Generated ${chalk.bold(written.length)} files in ${chalk.bold(`${durationMs}ms`)}`,
      );

      console.log(ui.heading("Output"));
      for (const file of written) {
        console.log(`  ${ui.accent("✎")} ${file}`);
      }
      console.log();
    } catch (err) {
      spinner.fail("Build failed");
      console.error(chalk.red(err instanceof Error ? err.message : String(err)));
      process.exitCode = 1;
    }
  });

program
  .command("security")
  .description("Run the deterministic security & code-health report")
  .argument("[path]", "path to the repository", ".")
  .option("--min <severity>", "minimum severity to show (critical|high|medium|low)", "low")
  .action(async (path: string, opts: { min: string }) => {
    const root = resolve(process.cwd(), path);
    console.log(banner());

    const spinner = ora({ text: "Auditing repository…", color: "magenta" }).start();
    try {
      const { graph, durationMs } = await analyze({ root }, { analyzers: createDefaultAnalyzers() });
      const summary = summarizeFindings(graph);
      spinner.succeed(`Audited ${chalk.bold(graph.meta.counts.files)} files in ${durationMs}ms`);

      const order = ["critical", "high", "medium", "low", "info"];
      const cutoff = order.indexOf(opts.min);
      const shown = summary.ranked.filter((f) => order.indexOf(f.severity) <= (cutoff < 0 ? 4 : cutoff));

      console.log(renderFindingsOverview(summary));
      console.log(renderFindingsReport(shown));
      console.log();

      // Non-zero exit when critical/high issues exist — useful in CI.
      if (summary.bySeverity.critical > 0 || summary.bySeverity.high > 0) {
        process.exitCode = 2;
      }
    } catch (err) {
      spinner.fail("Audit failed");
      console.error(chalk.red(err instanceof Error ? err.message : String(err)));
      process.exitCode = 1;
    }
  });

program
  .command("ask")
  .description("Ask a question about the repository (RAG over the RepoGraph)")
  .argument("<question>", "your question, in quotes")
  .argument("[path]", "path to the repository", ".")
  .option("--provider <name>", "ollama | openai | anthropic | gemini | openrouter")
  .option("--model <model>", "model id override")
  .action(async (question: string, path: string, opts: { provider?: string; model?: string }) => {
    const root = resolve(process.cwd(), path);
    console.log(banner());

    const spinner = ora({ text: "Reading the repository…", color: "magenta" }).start();
    try {
      const { graph } = await analyze({ root }, { analyzers: createDefaultAnalyzers() });
      spinner.text = "Indexing…";
      const index = await SearchIndex.build(graph);

      const provider = resolveProvider({
        provider: opts.provider as never,
        model: opts.model,
      });
      spinner.text = `Thinking${(await provider.isAvailable()) ? ` (${provider.id})` : " (offline)"}…`;
      const result = await answerQuestion(question, index, provider);
      spinner.stop();

      if (result.warning) {
        console.log(`${chalk.yellow("⚠")} ${ui.dim(result.warning)}`);
      }
      console.log(renderAnswer(result.answer, result.sources, result.usedModel));
      console.log();
    } catch (err) {
      spinner.fail("Ask failed");
      console.error(chalk.red(err instanceof Error ? err.message : String(err)));
      process.exitCode = 1;
    }
  });

program
  .command("search")
  .description("Semantic + lexical search over files, symbols, endpoints and more")
  .argument("<query>", "search query, in quotes")
  .argument("[path]", "path to the repository", ".")
  .option("-k, --limit <n>", "number of results", (v) => Number.parseInt(v, 10), 10)
  .action(async (query: string, path: string, opts: { limit: number }) => {
    const root = resolve(process.cwd(), path);
    console.log(banner());

    const spinner = ora({ text: "Indexing repository…", color: "magenta" }).start();
    try {
      const { graph } = await analyze({ root }, { analyzers: createDefaultAnalyzers() });
      const index = await SearchIndex.build(graph);
      const results = await index.search(query, opts.limit);
      spinner.succeed(`${results.length} result(s) for ${chalk.bold(query)}`);
      console.log();
      console.log(renderSearchResults(results));
      console.log();
    } catch (err) {
      spinner.fail("Search failed");
      console.error(chalk.red(err instanceof Error ? err.message : String(err)));
      process.exitCode = 1;
    }
  });

program.parseAsync(process.argv).catch((err) => {
  console.error(chalk.red(err instanceof Error ? err.message : String(err)));
  process.exitCode = 1;
});
