import { existsSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { createDefaultAnalyzers, summarizeFindings } from "@repolens/analyzer";
import { analyze, loadProjectConfig, summarize } from "@repolens/core";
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

/**
 * Map the `--no-gitignore` flag to a config value. Commander always sets
 * `gitignore` to `true` by default, so passing it unconditionally would
 * override `respectGitignore` from repolens.config.json. We only send `false`
 * when the user explicitly disabled it, and `undefined` otherwise (so the
 * config file / built-in default wins).
 */
function respectGitignore(gitignore: boolean): false | undefined {
  return gitignore === false ? false : undefined;
}

const program = new Command();

program
  .name("docgen")
  .description("RepoLens — the AI-powered documentation and codebase intelligence platform.")
  .version(VERSION, "-v, --version")
  .showSuggestionAfterError();

program.addHelpText(
  "after",
  `
Examples:
  $ @onamsharma/repolens                      Scan the current repository
  $ @onamsharma/repolens build --cache        Generate README.md + docs/ (fast re-runs)
  $ @onamsharma/repolens security --min high  Fail CI on high/critical issues
  $ @onamsharma/repolens ask "how does auth work?"
  $ @onamsharma/repolens search "payment logic"
  $ @onamsharma/repolens init                 Create a repolens.config.json

Works fully offline with no API key. Set OPENAI_API_KEY / ANTHROPIC_API_KEY /
GEMINI_API_KEY / OPENROUTER_API_KEY, or run Ollama, to enable AI answers.
`,
);

program
  .command("scan", { isDefault: true })
  .description("Scan a repository and print an intelligence summary")
  .argument("[path]", "path to the repository", ".")
  .option("--no-gitignore", "do not honour .gitignore")
  .option("--cache", "use the incremental cache for faster re-runs")
  .option("--json", "output machine-readable JSON (for CI/tooling)")
  .option("-c, --concurrency <n>", "max files parsed at once", (v) => Number.parseInt(v, 10))
  .action(
    async (
      path: string,
      opts: { gitignore: boolean; cache?: boolean; json?: boolean; concurrency?: number },
    ) => {
      const root = resolve(process.cwd(), path);
      if (!opts.json) console.log(banner());

      const spinner = opts.json
        ? undefined
        : ora({ text: "Scanning repository…", color: "magenta" }).start();
      try {
        const { graph, diagnostics, durationMs, cacheHits } = await analyze(
          {
            root,
            respectGitignore: respectGitignore(opts.gitignore),
            concurrency: opts.concurrency,
            cache: opts.cache,
          },
          {
            analyzers: createDefaultAnalyzers(),
            onProgress: (done, total) => {
              if (spinner) spinner.text = `Analyzing ${done}/${total} files…`;
            },
          },
        );

        const summary = summarize(graph);
        if (opts.json) {
          console.log(
            JSON.stringify(
              { summary, findings: summarizeFindings(graph), stack: graph.stack, durationMs },
              null,
              2,
            ),
          );
          return;
        }

        spinner!.succeed(
          `Analyzed ${chalk.bold(graph.meta.counts.files)} files in ${chalk.bold(`${durationMs}ms`)}` +
            (cacheHits > 0 ? chalk.dim(` · ${cacheHits} cached`) : ""),
        );

        if (graph.meta.counts.files === 0) {
          console.log(
            `\n${chalk.yellow("No files found to analyze.")} ${ui.dim(
              "Check the path, or pass --no-gitignore if everything is ignored.",
            )}\n`,
          );
          return;
        }

        console.log(renderSummary(summary));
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
        spinner?.fail("Scan failed");
        console.error(chalk.red(err instanceof Error ? err.message : String(err)));
        process.exitCode = 1;
      }
    },
  );

program
  .command("analyze")
  .description("Analyze a repository and write the RepoGraph as JSON")
  .argument("[path]", "path to the repository", ".")
  .option("-o, --out <file>", "output file", "repograph.json")
  .option("--no-gitignore", "do not honour .gitignore")
  .option("--cache", "use the incremental cache for faster re-runs")
  .action(async (path: string, opts: { out: string; gitignore: boolean; cache?: boolean }) => {
    const root = resolve(process.cwd(), path);
    console.log(banner());

    const spinner = ora({ text: "Building RepoGraph…", color: "magenta" }).start();
    try {
      const { graph, durationMs } = await analyze(
        { root, respectGitignore: respectGitignore(opts.gitignore), cache: opts.cache },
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
  .option("-f, --force", "overwrite an existing README.md instead of writing README.generated.md")
  .action(
    async (
      path: string,
      opts: { out: string; gitignore: boolean; cache?: boolean; force?: boolean },
    ) => {
      const root = resolve(process.cwd(), path);
      // Prefer an explicit --out; otherwise fall back to config `output`, then ".".
      const fileConfig = await loadProjectConfig(root);
      const outRoot = resolve(process.cwd(), opts.out !== "." ? opts.out : (fileConfig.output ?? "."));
      console.log(banner());

      const spinner = ora({ text: "Analyzing repository…", color: "magenta" }).start();
      try {
        const { graph, durationMs } = await analyze(
          { root, respectGitignore: respectGitignore(opts.gitignore), cache: opts.cache },
          {
            analyzers: createDefaultAnalyzers(),
            onProgress: (done, total) => {
              spinner.text = `Analyzing ${done}/${total} files…`;
            },
          },
        );

        spinner.text = "Generating documentation…";
        const result = generateDocs(graph);

        // Never silently clobber a hand-written README. Redirect the generated
        // README to README.generated.md when one already exists (unless --force).
        let redirected = false;
        if (!opts.force) {
          const readme = result.files.find((f) => f.path === "README.md");
          if (readme && existsSync(resolve(outRoot, "README.md"))) {
            readme.path = "README.generated.md";
            redirected = true;
          }
        }

        const written = await writeDocs(result, outRoot);
        spinner.succeed(
          `Generated ${chalk.bold(written.length)} files in ${chalk.bold(`${durationMs}ms`)}`,
        );

        console.log(ui.heading("Output"));
        for (const file of written) {
          console.log(`  ${ui.accent("✎")} ${file}`);
        }
        if (redirected) {
          console.log(
            `\n  ${chalk.yellow("•")} An existing ${chalk.bold("README.md")} was kept; the generated one was written to ${chalk.bold("README.generated.md")}. Use ${chalk.bold("--force")} to overwrite.`,
          );
        }
        console.log();
      } catch (err) {
        spinner.fail("Build failed");
        console.error(chalk.red(err instanceof Error ? err.message : String(err)));
        process.exitCode = 1;
      }
    },
  );

program
  .command("security")
  .description("Run the deterministic security & code-health report")
  .argument("[path]", "path to the repository", ".")
  .option("--min <severity>", "minimum severity to show (critical|high|medium|low)", "low")
  .option("--json", "output machine-readable JSON (for CI/tooling)")
  .action(async (path: string, opts: { min: string; json?: boolean }) => {
    const root = resolve(process.cwd(), path);
    if (!opts.json) console.log(banner());

    const spinner = opts.json ? undefined : ora({ text: "Auditing repository…", color: "magenta" }).start();
    try {
      const { graph, durationMs } = await analyze({ root }, { analyzers: createDefaultAnalyzers() });
      const summary = summarizeFindings(graph);

      const order = ["critical", "high", "medium", "low", "info"];
      const cutoff = order.indexOf(opts.min);
      const shown = summary.ranked.filter((f) => order.indexOf(f.severity) <= (cutoff < 0 ? 4 : cutoff));

      if (opts.json) {
        console.log(JSON.stringify({ total: summary.total, bySeverity: summary.bySeverity, findings: shown }, null, 2));
      } else {
        spinner!.succeed(`Audited ${chalk.bold(graph.meta.counts.files)} files in ${durationMs}ms`);
        console.log(renderFindingsOverview(summary));
        console.log(renderFindingsReport(shown));
        console.log();
      }

      // Non-zero exit when critical/high issues exist — useful in CI.
      if (summary.bySeverity.critical > 0 || summary.bySeverity.high > 0) {
        process.exitCode = 2;
      }
    } catch (err) {
      spinner?.fail("Audit failed");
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

    const fileConfig = await loadProjectConfig(root);
    const spinner = ora({ text: "Reading the repository…", color: "magenta" }).start();
    try {
      const { graph } = await analyze({ root }, { analyzers: createDefaultAnalyzers() });
      spinner.text = "Indexing…";
      const index = await SearchIndex.build(graph);

      const provider = resolveProvider({
        provider: (opts.provider ?? fileConfig.ai?.provider) as never,
        model: opts.model ?? fileConfig.ai?.model,
        baseUrl: fileConfig.ai?.baseUrl,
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

program
  .command("init")
  .description("Create a repolens.config.json with sensible defaults")
  .argument("[path]", "where to create the config", ".")
  .action(async (path: string) => {
    const target = resolve(process.cwd(), path, "repolens.config.json");
    console.log(banner());
    const template = {
      $schema: "https://repolens.dev/schema.json",
      ignore: ["**/*.min.js", "**/__generated__/**"],
      cache: true,
      output: ".",
      ai: { provider: "ollama", model: "llama3.1" },
    };
    try {
      await writeFile(target, `${JSON.stringify(template, null, 2)}\n`, { flag: "wx" });
      console.log(`  ${ui.accent("✎")} Created ${chalk.bold("repolens.config.json")}\n`);
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code;
      if (code === "EEXIST") {
        console.log(`  ${chalk.yellow("•")} repolens.config.json already exists — leaving it untouched.\n`);
      } else {
        console.error(chalk.red(err instanceof Error ? err.message : String(err)));
        process.exitCode = 1;
      }
    }
  });

program.parseAsync(process.argv).catch((err) => {
  console.error(chalk.red(err instanceof Error ? err.message : String(err)));
  process.exitCode = 1;
});
