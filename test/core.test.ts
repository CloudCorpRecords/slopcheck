import { test } from "node:test";
import assert from "node:assert/strict";
import { factsFromRegistryDoc, levenshtein, score, typosquatTarget } from "../src/core.js";

const NOW = new Date("2026-12-07T00:00:00Z");

test("missing package is do-not-install", () => {
  const r = score({ exists: false, name: "totally-fake-pkg-xyz" }, NOW);
  assert.equal(r.verdict, "do-not-install");
  assert.equal(r.issues[0].code, "does-not-exist");
});

test("established package scores ok", () => {
  const r = score({
    exists: true, name: "react", createdAt: "2013-05-29T00:00:00Z", latestVersion: "19.0.0",
    maintainers: 5, hasRepository: true, weeklyDownloads: 40_000_000,
  }, NOW);
  assert.equal(r.verdict, "ok");
  assert.equal(r.issues.length, 0);
});

test("levenshtein basics", () => {
  assert.equal(levenshtein("react", "react"), 0);
  assert.equal(levenshtein("raect", "react"), 2);
  assert.equal(levenshtein("lodahs", "lodash"), 2);
  assert.equal(levenshtein("", "abc"), 3);
});

test("typosquat target detection", () => {
  assert.equal(typosquatTarget("react"), null);
  const t = typosquatTarget("expres");
  assert.equal(t?.target, "express");
  assert.equal(t?.distance, 1);
  assert.equal(typosquatTarget("@reneturcios/env-doctor"), null);
});

test("one-edit typosquat of a popular name is an error", () => {
  const r = score({
    exists: true, name: "expres", createdAt: "2026-11-01T00:00:00Z", latestVersion: "1.0.0",
    maintainers: 1, hasRepository: false, weeklyDownloads: 12,
  }, NOW);
  assert.equal(r.verdict, "do-not-install");
  assert.ok(r.issues.some((i) => i.code === "typosquat-distance" && i.level === "error"));
});

test("deprecated package is an error", () => {
  const r = score({
    exists: true, name: "request", createdAt: "2011-01-22T00:00:00Z", latestVersion: "2.88.2",
    maintainers: 3, hasRepository: true, deprecated: "request has been deprecated", weeklyDownloads: 20_000_000,
  }, NOW);
  assert.equal(r.verdict, "do-not-install");
});

test("facts parse from a registry doc", () => {
  const facts = factsFromRegistryDoc("demo", {
    time: { created: "2020-01-01T00:00:00.000Z" },
    "dist-tags": { latest: "1.2.3" },
    versions: { "1.2.3": { repository: { url: "git+https://example.com/x.git" } } },
    maintainers: [{ name: "a" }, { name: "b" }],
  }, 500);
  assert.equal(facts.exists, true);
  assert.equal(facts.latestVersion, "1.2.3");
  assert.equal(facts.maintainers, 2);
  assert.equal(facts.hasRepository, true);
  assert.equal(facts.weeklyDownloads, 500);
  assert.equal(factsFromRegistryDoc("nope", null).exists, false);
});
