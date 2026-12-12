import { describe, expect, test } from "bun:test";
import { OrchidClient, ROWS, pathKeysOf, type FetchLike } from "../src/client";
import { createMcpTools } from "../src/mcp";

function recorder(): FetchLike {
  return async () =>
    new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
}

/** A valid sample value for every query parameter used by the table. */
const QUERY_VALUES: Record<string, unknown> = {
  embedMetadata: ["color"],
  withPairing: true,
  devices: "mint",
  functionalities: "mint",
  flows: ["elec_local"],
  when: "2014-02-17T12:31:00Z",
  span: "H",
  names: ["Counter"],
  from: "2014-02-17T12:31:00Z",
  to: "2014-02-18T12:31:00Z",
  surround: true,
};

/** A valid body for one operation id. */
function bodyFor(operationId: string): unknown {
  if (operationId === "AuthAccountLogin") {
    return { login: "admin", password: "secret", appId: "app" };
  }
  if (operationId === "AuthRefreshToken") {
    return { refreshToken: "refresh", appId: "app" };
  }
  if (operationId.endsWith("patchMetadata") || operationId.endsWith("patchTags")) {
    return {};
  }
  if (operationId.endsWith(".run")) {
    return [true];
  }
  return { value: 1 };
}

const TAIL_BY_ID = new Map(ROWS.map((row) => [row[0] ?? "", row.slice(4)]));

/** One valid tool input built from the table row of the operation. */
function validInput(path: string, operationId: string): Record<string, unknown> {
  const keys = pathKeysOf(path);
  const tail = TAIL_BY_ID.get(operationId) ?? [];
  const input: Record<string, unknown> = {};
  if (keys.length > 0) {
    input.path = Object.fromEntries(keys.map((key) => [key, `${key}-1`]));
  }
  const query: Record<string, unknown> = {};
  for (const name of tail) {
    if (name !== "body") {
      query[name] = QUERY_VALUES[name];
    }
  }
  if (Object.keys(query).length > 0) {
    input.query = query;
  }
  if (tail.includes("body")) {
    input.body = bodyFor(operationId);
  }
  return input;
}

describe("MCP tools", () => {
  test("the catalogue covers every table row once", () => {
    const tools = createMcpTools(new OrchidClient());
    expect(tools).toHaveLength(ROWS.length);
    const names = tools.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    const keys = tools.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  for (const tool of createMcpTools(new OrchidClient({ fetch: recorder() }))) {
    test(`${tool.name} accepts a valid input and rejects unknown keys`, async () => {
      const input = validInput(tool.path, tool.operationId);
      expect(tool.inputSchema.safeParse({ unknownKey: 1 }).success).toBe(false);
      const parsed = tool.inputSchema.safeParse(input);
      expect(parsed.error?.issues ?? []).toEqual([]);
      const result = await tool.handler(input);
      expect(result.isError).toBeUndefined();
      expect(result.content[0]?.text).toBe('{"ok":true}');
    });
  }
});
