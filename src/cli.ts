#!/usr/bin/env node
import { factsFromRegistryDoc, formatReport, score, type PackageFacts } from "./core.js";

const VERSION = "1.0.0";

function usage(): string {
  return [
    `slopcheck ${VERSION}`,
    "",
    "Pre-install slopsquat check: does this npm package exist, how old is it,",
    "who maintains it, and is the name a typosquat of a popular package?",
    "",
    "Usage:",
    "  slopcheck <package> [more packages...] [--json]",
    "",
    "Options:",
    "  --json     Print full reports as JSON (for agents and CI).",
    "  --version  Print the version.",
    "  --help     Print this help.",
    "",
    "Exit codes: 0 = all ok or caution, 1 = at least one do-not-install verdict, 2 = usage error.",
    "Requires network access to registry.npmjs.org and api.npmjs.org.",
  ].join("\n");
}

async function fetchFacts(name: string): Promise<PackageFacts> {
  const encoded = name.replace("/", "%2f");
  let doc: Record<string, unknown> | null = null;
  try {
    const res = await fetch(`https://registry.npmjs.org/${encoded}`);
    if (res.ok) doc = (await res.json()) as Record<string, unknown>;
  } catch {
    doc = null;
  }
  if (!doc) return { exists: false, name };
  let weekly: number | undefined;
  try {
    const res = await fetch(`https://api.npmjs.org/downloads/point/last-week/${encoded}`);
    if (res.ok) {
      const data = (await res.json()) as { downloads?: number };
      if (typeof data.downloads === "number") weekly = data.downloads;
    }
  } catch {
    weekly = undefined;
  }
  return factsFromRegistryDoc(name, doc, weekly);
}

async function main(argv: string[]): Promise<number> {
  const args = argv.slice(2);
  if (args.includes("--version") || args.includes("-v")) {
    console.log(VERSION);
    return 0;
  }
  if (args.includes("--help") || args.includes("-h")) {
    console.log(usage());
    return 0;
  }
  const names = args.filter((a) => !a.startsWith("-"));
  if (names.length === 0) {
    console.error(usage());
    return 2;
  }
  const reports = [];
  for (const name of names) {
    reports.push(score(await fetchFacts(name)));
  }
  if (args.includes("--json")) {
    console.log(JSON.stringify(reports, null, 2));
  } else {
    console.log(reports.map(formatReport).join("\n"));
  }
  return reports.some((r) => r.verdict === "do-not-install") ? 1 : 0;
}

main(process.argv).then((code) => process.exit(code)).catch((err) => {
  console.error((err as Error).message);
  process.exit(2);
});
