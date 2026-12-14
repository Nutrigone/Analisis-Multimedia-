const { test } = require("node:test");
const assert = require("node:assert/strict");
const { Database } = require("../electron/core/database/db.cjs");
const { Orchestrator } = require("../electron/core/scanner/orchestrator.cjs");

test("SQLite rolls back a failed transaction", () => {
  const db = new Database(":memory:");
  try {
    assert.throws(
      () =>
        db.transaction(() => {
          db.run("INSERT INTO logs (event) VALUES (?)", "test");
          throw new Error("injected failure");
        }),
      /injected failure/,
    );
    assert.equal(db.get("SELECT COUNT(*) AS n FROM logs").n, 0);
  } finally {
    db.close();
  }
});

for (const [buffer, method] of [
  ["_buffer", "insertFilesBatch"],
  ["_adsBuffer", "insertAdsBatch"],
  ["_errBuffer", "insertErrorsBatch"],
]) {
  test(`${buffer} retains records until successful insertion`, () => {
    const db = {
      [method]() {
        throw new Error("injected failure");
      },
    };
    const orch = new Orchestrator(db);
    const row = { path: "test" };
    orch[buffer].push(row);
    assert.throws(() => orch._flush(true), /injected failure/);
    assert.deepEqual(orch[buffer], [row]);
    db[method] = (rows) => assert.deepEqual(rows, [row]);
    orch._flush(true);
    assert.equal(orch[buffer].length, 0);
  });
}

test("fatal run persists ERROR and clears old digest", () => {
  const db = new Database(":memory:");
  try {
    db.run(
      "INSERT INTO analyses (id,state,integrity_hash) VALUES (?,?,?)",
      "test",
      "EJECUTANDO",
      "old",
    );
    const orch = new Orchestrator(db);
    orch.analysisId = "test";
    orch._failRun(new Error("injected failure"));
    const row = db.get("SELECT state,integrity_hash FROM analyses WHERE id=?", "test");
    assert.equal(row.state, "ERROR");
    assert.equal(row.integrity_hash, null);
    assert.equal(db.get("SELECT COUNT(*) AS n FROM errors").n, 1);
  } finally {
    db.close();
  }
});
