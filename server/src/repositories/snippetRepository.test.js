import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import Database from "better-sqlite3";
import { SnippetRepository } from "./snippetRepository.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const INIT_SQL = fs.readFileSync(
  path.join(__dirname, "../config/schema/init.sql"),
  "utf8"
);

function createRepoWithRealSchema() {
  const db = new Database(":memory:");
  db.pragma("foreign_keys = ON");
  db.exec(INIT_SQL);
  db.prepare(
    "INSERT INTO users (id, username, username_normalized, password_hash) VALUES (1, 'jack', 'jack', 'hash')"
  ).run();
  const repo = new SnippetRepository(() => db);
  return { db, repo };
}

test("findAllPaginated matches multi-word queries across title, folder, and tags without truncating categories", async () => {
  const { db, repo } = createRepoWithRealSchema();
  try {
    repo.create({
      title: "體育局 - AMS／泳池／DT 安全修復 UAT 配置",
      description: "UAT config notes",
      categories: ["folder:clients/體育局-id", "type:reference", "ams", "security", "uat"],
      fragments: [{ file_name: "README.md", code: "config body", language: "markdown", position: 0 }],
      userId: 1,
    });
    repo.create({
      title: "AMS 會員系統呼叫全景",
      description: "Call map diagram",
      categories: ["folder:clients/體育局-id", "type:explain", "ams", "security"],
      fragments: [{ file_name: "ams-call-map.md", code: "mermaid diagram", language: "markdown", position: 0 }],
      userId: 1,
    });
    repo.create({
      title: "Iris - Telegram Bot Architecture",
      description: "Bot overview",
      categories: ["folder:projects/iris", "type:explain", "mcp"],
      fragments: [{ file_name: "iris.md", code: "iris body", language: "markdown", position: 0 }],
      userId: 1,
    });

    const multiWord = await repo.findAllPaginated({
      userId: 1,
      filters: { search: "體育局 AMS", searchCode: false, recycled: false },
      sort: "newest",
      limit: 50,
      offset: 0,
    });

    assert.equal(multiWord.total, 2);
    const callMap = multiWord.snippets.find((s) => s.title === "AMS 會員系統呼叫全景");
    assert.ok(callMap, "Expected folder-matched + title-matched snippet to be returned");
    assert.deepEqual(
      [...callMap.categories].sort(),
      ["ams", "folder:clients/體育局-id", "security", "type:explain"]
    );
  } finally {
    db.close();
  }
});

test("findAllPaginated excludes type: values and literal folder: prefix from free-text search", async () => {
  const { db, repo } = createRepoWithRealSchema();
  try {
    repo.create({
      title: "Redis - Keys Cleanup",
      description: "Scan and unlink",
      categories: ["folder:shared/infra", "type:reference", "redis"],
      fragments: [{ file_name: "redis.md", code: "redis-cli --scan", language: "markdown", position: 0 }],
      userId: 1,
    });

    const typeSearch = await repo.findAllPaginated({
      userId: 1,
      filters: { search: "reference", searchCode: true, recycled: false },
      sort: "newest",
      limit: 50,
      offset: 0,
    });
    assert.equal(typeSearch.total, 0);

    const folderWordSearch = await repo.findAllPaginated({
      userId: 1,
      filters: { search: "folder", searchCode: true, recycled: false },
      sort: "newest",
      limit: 50,
      offset: 0,
    });
    assert.equal(folderWordSearch.total, 0);

    const folderValueSearch = await repo.findAllPaginated({
      userId: 1,
      filters: { search: "shared/infra", searchCode: false, recycled: false },
      sort: "newest",
      limit: 50,
      offset: 0,
    });
    assert.equal(folderValueSearch.total, 1);
  } finally {
    db.close();
  }
});

test("findAllPaginated escapes LIKE wildcards and handles whitespace-only search and searchCode toggle", async () => {
  const { db, repo } = createRepoWithRealSchema();
  try {
    repo.create({
      title: "Metrics Query",
      description: "Checks internal_api latency",
      categories: ["folder:clients/氣象局-dsmg", "type:howto"],
      fragments: [{ file_name: "query.md", code: "promql_special_token", language: "markdown", position: 0 }],
      userId: 1,
    });
    repo.create({
      title: "Other Query",
      description: "Checks internalXapi latency",
      categories: ["folder:shared/infra", "type:howto"],
      fragments: [{ file_name: "other.md", code: "other", language: "markdown", position: 0 }],
      userId: 1,
    });

    const escaped = await repo.findAllPaginated({
      userId: 1,
      filters: { search: "internal_api", searchCode: false, recycled: false },
      sort: "newest",
      limit: 50,
      offset: 0,
    });
    assert.equal(escaped.total, 1);
    assert.equal(escaped.snippets[0].title, "Metrics Query");

    const codeExcluded = await repo.findAllPaginated({
      userId: 1,
      filters: { search: "氣象局 promql_special_token", searchCode: false, recycled: false },
      sort: "newest",
      limit: 50,
      offset: 0,
    });
    assert.equal(codeExcluded.total, 0);

    const codeIncluded = await repo.findAllPaginated({
      userId: 1,
      filters: { search: "氣象局 promql_special_token", searchCode: true, recycled: false },
      sort: "newest",
      limit: 50,
      offset: 0,
    });
    assert.equal(codeIncluded.total, 1);

    const blank = await repo.findAllPaginated({
      userId: 1,
      filters: { search: "   ", searchCode: false, recycled: false },
      sort: "newest",
      limit: 50,
      offset: 0,
    });
    assert.equal(blank.total, 2);
  } finally {
    db.close();
  }
});
