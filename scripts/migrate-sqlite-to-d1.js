"use strict";

const crypto = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { DatabaseSync, backup } = require("node:sqlite");

const ROOT = path.resolve(__dirname, "..");
const SOURCE = path.join(ROOT, "data", "payments.sqlite");
const BACKUP_DIR = path.join(ROOT, "data", "migration-backups");
const SOURCE_NAME = "pathway-local-sqlite-v1";
const WRANGLER = path.join(ROOT, "node_modules", "wrangler", "bin", "wrangler.js");
const APPLICATION_COLUMNS = ["id", "student_name", "email", "created_at"];
const PAYMENT_COLUMNS = [
  "reference", "idempotency_key", "application_id", "amount", "currency", "provider", "status",
  "authorization_url", "created_at", "verified_at", "receipt_status", "receipt_attempted_at",
];

function sqlValue(value) {
  if (value === null || value === undefined) return "NULL";
  if (typeof value === "number") {
    if (!Number.isSafeInteger(value)) throw new Error("Database contains a non-integer numeric field.");
    return String(value);
  }
  const text = String(value);
  if (text.includes("\0")) throw new Error("Database contains a value that cannot be safely exported as SQL text.");
  return `'${text.replace(/'/g, "''")}'`;
}

function snapshotDigest(applications, payments) {
  return crypto.createHash("sha256")
    .update(JSON.stringify({ applications, payments }))
    .digest("hex");
}

function snapshotSummary(applications, payments) {
  const statuses = { initializing: 0, pending: 0, success: 0, failed: 0, abandoned: 0 };
  for (const payment of payments) {
    if (!(payment.status in statuses)) throw new Error("Database contains an unsupported payment status.");
    statuses[payment.status] += 1;
  }
  return {
    applicationCount: applications.length,
    paymentCount: payments.length,
    statuses,
  };
}

function createImportSql(applications, payments, digest, importedAt) {
  const statements = [];
  for (const app of applications) {
    statements.push(`INSERT INTO applications (${APPLICATION_COLUMNS.join(",")}) VALUES (${APPLICATION_COLUMNS.map((column) => sqlValue(app[column])).join(",")}) ON CONFLICT(id) DO NOTHING;`);
  }
  for (const payment of payments) {
    statements.push(`INSERT INTO payments (${PAYMENT_COLUMNS.join(",")}) VALUES (${PAYMENT_COLUMNS.map((column) => sqlValue(payment[column])).join(",")}) ON CONFLICT(reference) DO NOTHING;`);
  }
  statements.push(
    `INSERT INTO migration_imports (source_name,source_sha256,application_count,payment_count,imported_at) VALUES (${sqlValue(SOURCE_NAME)},${sqlValue(digest)},${applications.length},${payments.length},${sqlValue(importedAt)}) ON CONFLICT(source_name) DO NOTHING;`,
  );
  return `${statements.join("\n")}\n`;
}

function parseRows(output, keys) {
  let parsed;
  try { parsed = JSON.parse(output); } catch { throw new Error("Wrangler did not return valid JSON for a verification query."); }
  let sawEmptyResults = false;
  const visit = (value) => {
    if (Array.isArray(value)) {
      if (value.length && value.every((row) => row && typeof row === "object" && keys.every((key) => key in row))) return value;
      if (value.length === 0) sawEmptyResults = true;
      for (const item of value) {
        const found = visit(item);
        if (found) return found;
      }
    } else if (value && typeof value === "object") {
      for (const nested of Object.values(value)) {
        const found = visit(nested);
        if (found) return found;
      }
    }
    return null;
  };
  const rows = visit(parsed);
  if (rows) return rows;
  if (sawEmptyResults) return [];
  throw new Error("Wrangler verification response did not contain the expected result row.");
}

function runWrangler(args) {
  try {
    return execFileSync(process.execPath, [WRANGLER, ...args], {
      cwd: ROOT,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      maxBuffer: 8 * 1024 * 1024,
    });
  } catch {
    throw new Error("Wrangler command failed. Details were suppressed to avoid printing migration data.");
  }
}

async function prepareBackup(sourcePath = SOURCE, backupDirectory = BACKUP_DIR) {
  if (!fs.existsSync(sourcePath)) throw new Error("The local SQLite database was not found.");
  fs.mkdirSync(backupDirectory, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const backupPath = path.join(backupDirectory, `payments-${stamp}.sqlite`);
  const source = new DatabaseSync(sourcePath, { readOnly: true });
  try {
    const result = source.prepare("PRAGMA quick_check").get();
    if (!result || Object.values(result)[0] !== "ok") throw new Error("The source SQLite database did not pass quick_check.");
    await backup(source, backupPath);
  } finally {
    source.close();
  }

  const verifiedBackup = new DatabaseSync(backupPath, { readOnly: true });
  try {
    const result = verifiedBackup.prepare("PRAGMA quick_check").get();
    if (!result || Object.values(result)[0] !== "ok") throw new Error("The SQLite backup did not pass quick_check.");
    const applications = verifiedBackup.prepare("SELECT id,student_name,email,created_at FROM applications ORDER BY id").all();
    const payments = verifiedBackup.prepare(`SELECT ${PAYMENT_COLUMNS.join(",")} FROM payments ORDER BY reference`).all();
    const orphan = verifiedBackup.prepare("SELECT COUNT(*) AS count FROM payments p LEFT JOIN applications a ON a.id=p.application_id WHERE a.id IS NULL").get();
    if (orphan.count !== 0) throw new Error("The source database has an invalid payment association.");
    return { backupPath, applications, payments };
  } finally {
    verifiedBackup.close();
  }
}

async function migrate(databaseName) {
  const { backupPath, applications, payments } = await prepareBackup();
  const digest = snapshotDigest(applications, payments);
  const summary = snapshotSummary(applications, payments);
  const markerSql = `SELECT source_sha256, application_count, payment_count FROM migration_imports WHERE source_name=${sqlValue(SOURCE_NAME)};`;
  const markerRows = parseRows(runWrangler(["d1", "execute", databaseName, "--remote", "--json", "--command", markerSql]), ["source_sha256", "application_count", "payment_count"]);
  if (markerRows.length) {
    const marker = markerRows[0];
    if (marker.source_sha256 !== digest || Number(marker.application_count) !== summary.applicationCount || Number(marker.payment_count) !== summary.paymentCount) {
      throw new Error("A different local SQLite snapshot is already recorded in D1. No import was attempted.");
    }
    return { backupPath, summary, alreadyImported: true };
  }

  const countsSql = "SELECT (SELECT COUNT(*) FROM applications) AS application_count, (SELECT COUNT(*) FROM payments) AS payment_count;";
  const countRows = parseRows(runWrangler(["d1", "execute", databaseName, "--remote", "--json", "--command", countsSql]), ["application_count", "payment_count"]);
  if (Number(countRows[0].application_count) !== 0 || Number(countRows[0].payment_count) !== 0) {
    throw new Error("The target D1 database is not empty and has no matching migration marker. No import was attempted.");
  }

  const tempDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "pathway-d1-migration-"));
  const tempSql = path.join(tempDirectory, "private-import.sql");
  try {
    fs.chmodSync(tempDirectory, 0o700);
    fs.writeFileSync(tempSql, createImportSql(applications, payments, digest, new Date().toISOString()), { mode: 0o600 });
    runWrangler(["d1", "execute", databaseName, "--remote", "--file", tempSql, "--json"]);
  } finally {
    fs.rmSync(tempDirectory, { recursive: true, force: true });
  }

  const verifySql = `SELECT
    (SELECT COUNT(*) FROM applications) AS application_count,
    (SELECT COUNT(*) FROM payments) AS payment_count,
    (SELECT COUNT(*) FROM payments WHERE status='initializing') AS initializing_count,
    (SELECT COUNT(*) FROM payments WHERE status='pending') AS pending_count,
    (SELECT COUNT(*) FROM payments WHERE status='success') AS success_count,
    (SELECT COUNT(*) FROM payments WHERE status='failed') AS failed_count,
    (SELECT COUNT(*) FROM payments WHERE status='abandoned') AS abandoned_count,
    (SELECT COUNT(*) FROM payments p LEFT JOIN applications a ON a.id=p.application_id WHERE a.id IS NULL) AS orphan_count,
    (SELECT COUNT(*) FROM migration_imports WHERE source_name=${sqlValue(SOURCE_NAME)} AND source_sha256=${sqlValue(digest)}) AS marker_count;`;
  const verificationRows = parseRows(runWrangler(["d1", "execute", databaseName, "--remote", "--json", "--command", verifySql]), [
    "application_count", "payment_count", "initializing_count", "pending_count", "success_count", "failed_count", "abandoned_count", "orphan_count", "marker_count",
  ]);
  const verified = verificationRows[0];
  const expected = summary;
  if (
    Number(verified.application_count) !== expected.applicationCount ||
    Number(verified.payment_count) !== expected.paymentCount ||
    Number(verified.initializing_count) !== expected.statuses.initializing ||
    Number(verified.pending_count) !== expected.statuses.pending ||
    Number(verified.success_count) !== expected.statuses.success ||
    Number(verified.failed_count) !== expected.statuses.failed ||
    Number(verified.abandoned_count) !== expected.statuses.abandoned ||
    Number(verified.orphan_count) !== 0 ||
    Number(verified.marker_count) !== 1
  ) throw new Error("D1 verification failed. The source database and its backup remain unchanged; review D1 before retrying.");

  return { backupPath, summary, alreadyImported: false };
}

async function main(argv) {
  const flagSet = new Set(argv);
  const nameIndex = argv.indexOf("--database");
  const databaseName = nameIndex >= 0 ? argv[nameIndex + 1] : "";
  if (!flagSet.has("--apply") || !flagSet.has("--confirm-production-migration")) {
    console.log("No database action taken. To authorize an import after creating D1 and applying its schema, rerun with --apply --confirm-production-migration --database <name>.");
    return;
  }
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(databaseName || "")) {
    throw new Error("A valid D1 database name is required.");
  }
  const result = await migrate(databaseName);
  console.log(JSON.stringify({
    result: result.alreadyImported ? "already-imported" : "imported-and-verified",
    applicationCount: result.summary.applicationCount,
    paymentCount: result.summary.paymentCount,
    paymentStatuses: result.summary.statuses,
    backupCreated: true,
  }));
}

if (require.main === module) {
  main(process.argv.slice(2)).catch(() => {
    console.error("D1 migration stopped. No personal record details were printed. Inspect the destination privately before retrying.");
    process.exitCode = 1;
  });
}

module.exports = { createImportSql, parseRows, prepareBackup, snapshotDigest, snapshotSummary };
