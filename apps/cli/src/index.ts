import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { analyze, summarize } from "@repolens/core";
import chalk from "chalk";
import { Command } from "commander";
import ora from "ora";
import { banner, renderSummary, ui } from "./ui.js";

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
  .option("-c, --concurrency <n>", "max files parsed at once", (v) => Number.parseInt(v, 10))
  .action(async (path: string, opts: { gitignore: boolean; concurrency?: number }) => {
    const root = resolve(process.cwd(), path);
    console.log(banner());

    const spinner = ora({ text: "Scanning repository…", color: "magenta" }).start();
    try {
      const { graph, diagnostics, durationMs } = await analyze(
        { root, respectGitignore: opts.gitignore, concurrency: opts.concurrency },
        {
          onProgress: (done, total) => {
            spinner.text = `Analyzing ${done}/${total} files…`;
          },
        },
      );
      spinner.succeed(
        `Analyzed ${chalk.bold(graph.meta.counts.files)} files in ${chalk.bold(`${durationMs}ms`)}`,
      );

      console.log(renderSummary(summarize(graph)));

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
      const { graph, durationMs } = await analyze({ root, respectGitignore: opts.gitignore });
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

program.parseAsync(process.argv).catch((err) => {
  console.error(chalk.red(err instanceof Error ? err.message : String(err)));
  process.exitCode = 1;
});
