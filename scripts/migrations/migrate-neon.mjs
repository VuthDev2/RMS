import fs from "node:fs";
import path from "node:path";
import { neon } from "@neondatabase/serverless";

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const separator = trimmed.indexOf("=");
    if (separator < 0) continue;
    const key = trimmed.slice(0, separator).trim();
    let value = trimmed.slice(separator + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = value;
  }
}

loadEnvLocal();

const databaseUrl = process.env.DATABASE_URL || process.env.DATABASE_URL_UNPOOLED;
if (!databaseUrl) throw new Error("DATABASE_URL is not set");

const sql = neon(databaseUrl);
const migrationArg = process.argv[2];
if (!migrationArg) {
  throw new Error("Migration file argument is required");
}
const migrationPath = path.resolve(process.cwd(), migrationArg);
if (!fs.existsSync(migrationPath)) {
  throw new Error(`Migration file not found: ${migrationArg}`);
}

/**
 * Split a SQL file into statements.
 *
 * The Neon HTTP driver executes one statement per request, so a multi-statement
 * file cannot be sent in a single `unsafe()` call: only the first statement
 * would ever run. Semicolons inside string literals, line/block comments and
 * dollar-quoted bodies (`$$ ... $$`, `$fn$ ... $fn$`) must not split.
 */
function splitStatements(source) {
  const statements = [];
  let current = "";
  let index = 0;

  while (index < source.length) {
    const char = source[index];
    const next = source[index + 1];

    // Line comment
    if (char === "-" && next === "-") {
      const end = source.indexOf("\n", index);
      const stop = end === -1 ? source.length : end;
      current += source.slice(index, stop);
      index = stop;
      continue;
    }

    // Block comment
    if (char === "/" && next === "*") {
      const end = source.indexOf("*/", index + 2);
      const stop = end === -1 ? source.length : end + 2;
      current += source.slice(index, stop);
      index = stop;
      continue;
    }

    // Dollar-quoted string
    if (char === "$") {
      const rest = source.slice(index);
      const tag = rest.match(/^\$[A-Za-z_]*\$/);
      if (tag) {
        const closing = source.indexOf(tag[0], index + tag[0].length);
        const stop = closing === -1 ? source.length : closing + tag[0].length;
        current += source.slice(index, stop);
        index = stop;
        continue;
      }
    }

    // Single-quoted string (with '' escapes)
    if (char === "'") {
      let stop = index + 1;
      while (stop < source.length) {
        if (source[stop] === "'" && source[stop + 1] === "'") {
          stop += 2;
          continue;
        }
        if (source[stop] === "'") {
          stop += 1;
          break;
        }
        stop += 1;
      }
      current += source.slice(index, stop);
      index = stop;
      continue;
    }

    if (char === ";") {
      statements.push(current);
      current = "";
      index += 1;
      continue;
    }

    current += char;
    index += 1;
  }

  statements.push(current);

  return statements
    .map((statement) => statement.trim())
    .filter((statement) => statement.replace(/--[^\n]*/g, "").trim().length > 0);
}

const statements = splitStatements(fs.readFileSync(migrationPath, "utf8"));
if (statements.length === 0) {
  throw new Error(`Migration ${migrationArg} contains no statements`);
}

// Run in order. Statements in a migration are written to be idempotent, and the
// HTTP driver accepts exactly one statement per request.
//
// `sql.query()` is used rather than `sql.unsafe()`: in @neondatabase/serverless
// 1.2 `unsafe()` only builds a descriptor and never executes it, which made
// every migration silently no-op.
for (const [index, statement] of statements.entries()) {
  try {
    await sql.query(statement);
  } catch (error) {
    console.error(`\nFailed on statement ${index + 1} of ${statements.length}:`);
    console.error(`${statement.slice(0, 400)}\n`);
    throw error;
  }
}
console.log(`Applied migration ${migrationArg} (${statements.length} statement${statements.length === 1 ? "" : "s"})`);
