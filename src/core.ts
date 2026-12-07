export interface PackageFacts {
  exists: boolean;
  name: string;
  createdAt?: string;
  latestVersion?: string;
  maintainers?: number;
  hasRepository?: boolean;
  deprecated?: string;
  weeklyDownloads?: number;
}

export interface Issue {
  level: "error" | "warn";
  code: string;
  message: string;
}

export interface Report {
  name: string;
  verdict: "ok" | "caution" | "do-not-install";
  facts: PackageFacts;
  issues: Issue[];
}

/** A short list of very popular packages: the names slopsquats imitate. */
export const POPULAR = [
  "react", "react-dom", "lodash", "express", "chalk", "commander", "axios", "zod",
  "typescript", "prettier", "eslint", "webpack", "vite", "jest", "mocha", "debug",
  "semver", "uuid", "moment", "request", "underscore", "glob", "rimraf", "mkdirp",
  "yargs", "inquirer", "dotenv", "mongoose", "redis", "next", "vue", "svelte",
  "tailwindcss", "prisma", "three", "ws", "node-fetch", "cross-env", "nodemon",
  "jsonwebtoken", "bcrypt", "cors", "morgan", "multer", "passport", "puppeteer",
  "playwright", "socket.io", "fastify", "hono", "valibot", "drizzle-orm",
];

export function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  let prev = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      cur.push(Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)));
    }
    prev = cur;
  }
  return prev[n];
}

/** Closest popular package within edit distance 2, or null. */
export function typosquatTarget(name: string): { target: string; distance: number } | null {
  const bare = name.replace(/^@[^/]+\//, "");
  let best: { target: string; distance: number } | null = null;
  for (const pop of POPULAR) {
    if (bare === pop) return null;
    const d = levenshtein(bare, pop);
    if (d <= 2 && (best === null || d < best.distance)) best = { target: pop, distance: d };
  }
  return best;
}

export function ageInDays(createdAt: string | undefined, now: Date): number | null {
  if (!createdAt) return null;
  const t = Date.parse(createdAt);
  if (Number.isNaN(t)) return null;
  return Math.floor((now.getTime() - t) / 86400000);
}

export function score(facts: PackageFacts, now: Date = new Date()): Report {
  const issues: Issue[] = [];
  if (!facts.exists) {
    issues.push({
      level: "error",
      code: "does-not-exist",
      message: `${facts.name} is not on npm. If an AI assistant suggested it, this is the classic hallucinated-package pattern (about 1 in 5 model-suggested names do not exist). Do not install it, and do not let a tool create it silently.`,
    });
    return { name: facts.name, verdict: "do-not-install", facts, issues };
  }
  const age = ageInDays(facts.createdAt, now);
  if (age !== null && age < 30) {
    issues.push({ level: "warn", code: "very-new", message: `First published ${age} day(s) ago. New is not bad, but new plus an AI suggestion is exactly the slopsquat profile; read the source before installing.` });
  }
  if (facts.deprecated) {
    issues.push({ level: "error", code: "deprecated", message: `The latest version is deprecated: "${facts.deprecated}". Pick the maintained replacement it names, or another package.` });
  }
  const squat = typosquatTarget(facts.name);
  if (squat) {
    issues.push({
      level: squat.distance === 1 ? "error" : "warn",
      code: "typosquat-distance",
      message: `The name is edit distance ${squat.distance} from the popular package "${squat.target}". If you meant ${squat.target}, install that instead. If this package is intentional, verify its publisher and source repository twice.`,
    });
  }
  if (facts.weeklyDownloads !== undefined && facts.weeklyDownloads < 100) {
    issues.push({ level: "warn", code: "low-adoption", message: `Only ${facts.weeklyDownloads} downloads last week. Low adoption means few eyes on the code; that is fine for a tool you read first, risky for one an agent installs unattended.` });
  }
  if (facts.maintainers !== undefined && facts.maintainers <= 1 && age !== null && age < 365) {
    issues.push({ level: "warn", code: "single-maintainer-new", message: "Single maintainer and under a year old. Not a verdict, just the profile most abandoned and most imitated packages share." });
  }
  if (facts.hasRepository === false) {
    issues.push({ level: "warn", code: "no-repository", message: "No repository link in the package metadata. You cannot read the source it was built from; treat that as a reason to look closer." });
  }
  const hasError = issues.some((i) => i.level === "error");
  const verdict = hasError ? "do-not-install" : issues.length > 0 ? "caution" : "ok";
  return { name: facts.name, verdict, facts, issues };
}

export function factsFromRegistryDoc(name: string, doc: Record<string, unknown> | null, weeklyDownloads?: number): PackageFacts {
  if (!doc) return { exists: false, name };
  const time = (doc.time ?? {}) as Record<string, string>;
  const distTags = (doc["dist-tags"] ?? {}) as Record<string, string>;
  const latest = distTags.latest;
  const versions = (doc.versions ?? {}) as Record<string, Record<string, unknown>>;
  const latestDoc = latest ? versions[latest] : undefined;
  const maintainers = Array.isArray(doc.maintainers) ? doc.maintainers.length : undefined;
  return {
    exists: true,
    name,
    createdAt: time.created,
    latestVersion: latest,
    maintainers,
    hasRepository: !!(latestDoc?.repository ?? doc.repository),
    deprecated: typeof latestDoc?.deprecated === "string" && latestDoc.deprecated ? latestDoc.deprecated : undefined,
    weeklyDownloads,
  };
}

export function formatReport(r: Report): string {
  const lines: string[] = [];
  const icon = r.verdict === "ok" ? "OK" : r.verdict === "caution" ? "CAUTION" : "DO NOT INSTALL";
  lines.push(`slopcheck: ${r.name} -> ${icon}`);
  if (r.facts.exists) {
    const bits: string[] = [];
    if (r.facts.latestVersion) bits.push(`latest ${r.facts.latestVersion}`);
    if (r.facts.createdAt) bits.push(`first published ${r.facts.createdAt.slice(0, 10)}`);
    if (r.facts.maintainers !== undefined) bits.push(`${r.facts.maintainers} maintainer(s)`);
    if (r.facts.weeklyDownloads !== undefined) bits.push(`${r.facts.weeklyDownloads} downloads last week`);
    if (bits.length) lines.push(`  ${bits.join(", ")}`);
  }
  for (const issue of r.issues) {
    lines.push(`  ${issue.level === "error" ? "ERROR" : "warn "} [${issue.code}] ${issue.message}`);
  }
  if (r.issues.length === 0) lines.push("  No risk signals found in the registry metadata.");
  return lines.join("\n");
}
