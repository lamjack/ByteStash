import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import Database from "better-sqlite3";
import snippetService, { SnippetService, validateCategories } from "./snippetService.js";
import { SnippetRepository } from "../repositories/snippetRepository.js";
import { createMcpServer } from "../mcp/snippetMcpServer.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const INIT_SQL = fs.readFileSync(
  path.join(__dirname, "../config/schema/init.sql"),
  "utf8"
);

function createServiceWithRealDb() {
  const db = new Database(":memory:");
  db.pragma("foreign_keys = ON");
  db.exec(INIT_SQL);
  db.prepare(
    "INSERT INTO users (id, username, username_normalized, password_hash) VALUES (1, 'jack', 'jack', 'hash')"
  ).run();
  const repo = new SnippetRepository(() => db);
  const service = new SnippetService(repo);
  return { db, repo, service };
}

test("validateCategories rejects commas and non-string entries with 400 status", () => {
  assert.throws(
    () => validateCategories(["folder:clients/a,b", "redis"]),
    (error) => error?.status === 400 && /comma/i.test(error.message)
  );
  assert.throws(
    () => validateCategories("not-an-array"),
    (error) => error?.status === 400
  );
  assert.throws(
    () => validateCategories([123]),
    (error) => error?.status === 400
  );
});

test("validateCategories trims, drops empty entries, and deduplicates case-insensitively", () => {
  assert.deepEqual(
    validateCategories(["  Folder:Clients/A ", "", "   ", "Redis", "redis"]),
    ["folder:clients/a", "redis"]
  );
});

test("createSnippet and updateSnippet reject commas and persist normalized deduplicated categories", async () => {
  const { db, repo, service } = createServiceWithRealDb();
  try {
    await assert.rejects(
      () =>
        service.createSnippet(
          {
            title: "Comma test",
            categories: ["bad,tag"],
            fragments: [{ file_name: "a.md", code: "hello", language: "markdown" }],
          },
          1
        ),
      (error) => error?.status === 400 && /comma/i.test(error.message)
    );

    const created = await service.createSnippet(
      {
        title: "Valid note",
        categories: [" Folder:Projects/Iris ", "docker", "DOCKER"],
        fragments: [{ file_name: "a.md", code: "hello", language: "markdown" }],
      },
      1
    );
    assert.deepEqual([...created.categories].sort(), ["docker", "folder:projects/iris"]);

    await assert.rejects(
      () =>
        service.updateSnippet(
          created.id,
          {
            title: "Valid note",
            categories: ["folder:projects/iris", "bad,tag"],
            fragments: [{ file_name: "a.md", code: "hello", language: "markdown" }],
          },
          1
        ),
      (error) => error?.status === 400 && /comma/i.test(error.message)
    );

    const untouched = await service.findById(created.id, 1);
    assert.deepEqual([...untouched.categories].sort(), ["docker", "folder:projects/iris"]);

    const nullCategories = await service.createSnippet(
      {
        title: "Null categories",
        categories: null,
        fragments: [{ file_name: "b.md", code: "ok", language: "markdown" }],
      },
      1
    );
    assert.deepEqual(nullCategories.categories, []);
  } finally {
    db.close();
  }
});

test("singleton createSnippet rejects commas before touching repository", async () => {
  await assert.rejects(
    () =>
      snippetService.createSnippet(
        {
          title: "Comma test",
          categories: ["bad,tag"],
          fragments: [{ file_name: "a.md", code: "hello", language: "markdown" }],
        },
        1
      ),
    (error) => error?.status === 400 && /comma/i.test(error.message)
  );
});

test("MCP server instructions document generic folder: prefix and list_metadata reuse without personal namespaces", () => {
  const mcpServer = createMcpServer(1);
  const instructions = mcpServer.server?._instructions ?? "";

  assert.match(instructions, /folder:/);
  assert.match(instructions, /list_metadata/);
  assert.match(instructions, /comma/i);
  assert.doesNotMatch(instructions, /clients\/|projects\/|shared\/|type:howto/);
});
