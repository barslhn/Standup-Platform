import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

const source = readFileSync(new URL("../src/modules/manager/notifications/activity.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const { isNewActivity, mergeActivity, summarizeActivity, toActivity } = await import("data:text/javascript;base64," + Buffer.from(compiled).toString("base64"));

const event = (updateId, revision, action = "create") => ({ updateId, revision, action, date: "2026-12-21", user: { name: "Example employee" }, hasBlocker: false });

test("a submission and its blocker alert merge into one activity", () => {
  const created = toActivity(event("one", 0));
  const blocker = toActivity({ updateId: "one", revision: 0, date: "2026-12-21", blockers: "API unavailable" });
  const merged = mergeActivity(created, blocker);
  assert.equal(merged.key, created.key);
  assert.equal(merged.action, "create");
  assert.equal(merged.blocker, true);
  assert.equal(isNewActivity(merged, blocker), false);
  assert.equal(summarizeActivity([merged]).critical, true);
});

test("a blocker that arrives first is merged with its update event", () => {
  const blocker = toActivity({ updateId: "one", revision: 0, date: "2026-12-21", blockers: "API unavailable" });
  const update = toActivity(event("one", 0));
  assert.equal(isNewActivity(blocker, update), true);
  const merged = mergeActivity(blocker, update);
  assert.equal(merged.action, "create");
  assert.equal(merged.name, "Example employee");
  assert.equal(merged.blocker, true);
});

test("ten reports yield one summary; later revisions remain distinct", () => {
  const items = Array.from({ length: 10 }, (_, i) => {
    const activity = toActivity(event(String(i), 0, i < 8 ? "create" : "patch"));
    return i === 0 ? mergeActivity(activity, toActivity({ updateId: "0", revision: 0, date: "2026-12-21" })) : activity;
  });
  assert.deepEqual(summarizeActivity(items), {
    title: "10 stand-up updates",
    description: "8 new submissions · 2 edits · 1 critical blocker",
    critical: true,
  });
  assert.notEqual(toActivity(event("0", 1, "patch")).key, items[0].key);
});
