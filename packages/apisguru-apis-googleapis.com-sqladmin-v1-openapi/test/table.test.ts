import { describe, expect, test } from "bun:test";
import {
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  pathParamProblem,
  type FetchLike,
  type JsonObject,
} from "../src/client";
import { MCP_SERVER, MCP_TOOLS, createMcpServer, createMcpTools, toolNames } from "../src/mcp";
import { SQLADMIN_OPS, SQLADMIN_ROWS } from "@factory/core/kits/apisguru-apis-googleapis.com-sqladmin-v1-openapi/endpoints";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function recorder(): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: new URL(input instanceof Request ? input.url : String(input)),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return Response.json({ ok: true });
  };
  return { fetch: fetchImpl, calls };
}

/** Build a benign value for every `{placeholder}` of a path template. */
function pathValues(path: string): Record<string, string> {
  const values: Record<string, string> = {};
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) {
      values[name] = `v-${name}`;
    }
  }
  return values;
}

/** Innermost Zod type name of a field, unwrapping wrappers and refinements. */
function innerTypeName(field: unknown): string {
  let current = field as
    | { _def?: { typeName?: string; innerType?: unknown; in?: unknown; schema?: unknown } }
    | undefined;
  for (let depth = 0; depth < 12; depth += 1) {
    const name = current?._def?.typeName;
    if (name === undefined) {
      return "";
    }
    if (name === "ZodOptional" || name === "ZodNullable") {
      current = current?._def?.innerType as typeof current;
      continue;
    }
    if (name === "ZodPipeline") {
      current = current?._def?.in as typeof current;
      continue;
    }
    if (name === "ZodEffects") {
      current = current?._def?.schema as typeof current;
      continue;
    }
    return name;
  }
  return "";
}

/** A benign value for every field a tool schema declares. */
function schemaValues(schema: unknown): Record<string, unknown> {
  const shape = (schema as { shape?: Record<string, unknown> }).shape ?? {};
  const values: Record<string, unknown> = {};
  for (const [name, field] of Object.entries(shape)) {
    switch (innerTypeName(field)) {
      case "ZodNumber":
        values[name] = 7;
        break;
      case "ZodBoolean":
        values[name] = true;
        break;
      case "ZodRecord":
        values[name] = { name: "db-1" };
        break;
      case "ZodString":
        values[name] = name === "body" ? "text" : `p-${name}`;
        break;
      default:
        values[name] = { name: "db-1" };
        break;
    }
  }
  return values;
}

describe("operation table", () => {
  test("holds one row per SDK endpoint with a unique method name", () => {
    expect(SQLADMIN_ROWS).toHaveLength(58);
    expect(new Set(SQLADMIN_ROWS.map((row) => row.sdk)).size).toBe(58);
    expect(SQLADMIN_OPS.size).toBe(58);
    expect(SQLADMIN_ROWS.map((row) => `${row.method} ${row.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
  });

  test("every row exposes a callable generated SDK method", async () => {
    const { fetch, calls } = recorder();
    const client = new OrchidClient({ fetch });
    for (const row of SQLADMIN_ROWS) {
      const method = client[row.sdk];
      expect(typeof method).toBe("function");
      await method.call(client, pathValues(row.path));
    }
    expect(calls).toHaveLength(58);
    for (const [index, row] of SQLADMIN_ROWS.entries()) {
      const call = calls[index];
      expect(call?.method).toBe(row.method);
      expect(call?.url.pathname).toBe(
        row.path.replace(/\{([^}]+)\}/g, (_match, name: string) => encodeURIComponent(`v-${name}`))
      );
    }
  });

  test("body rows serialise JSON and body-less rows send no payload", async () => {
    const { fetch, calls } = recorder();
    const client = createClient({ fetch });
    for (const row of SQLADMIN_ROWS) {
      await client[row.sdk].call(client, { ...pathValues(row.path), body: { name: "db-1" } });
    }
    for (const [index, row] of SQLADMIN_ROWS.entries()) {
      const call = calls[index];
      if (row.body) {
        expect(call?.body).toBe('{"name":"db-1"}');
        expect(call?.headers.get("Content-Type")).toBe("application/json");
      } else {
        expect(call?.body).toBeUndefined();
        expect(call?.headers.get("Content-Type")).toBeNull();
      }
    }
  });

  test("query parameters are forwarded only for rows that declare them", async () => {
    const { fetch, calls } = recorder();
    const client = new OrchidClient({ fetch });
    for (const row of SQLADMIN_ROWS) {
      const params: Record<string, unknown> = pathValues(row.path);
      for (const spec of row.query) {
        params[spec[0]] = spec[1] === "integer" ? 7 : spec[1] === "boolean" ? true : "q-value";
      }
      params.undeclared = "must-not-leak";
      await client[row.sdk].call(client, params);
    }
    for (const [index, row] of SQLADMIN_ROWS.entries()) {
      const search = calls[index]?.url.searchParams;
      expect(search?.get("undeclared")).toBeNull();
      for (const spec of row.query) {
        expect(search?.get(spec[0])).not.toBeNull();
      }
    }
  });

  test("the api key and per-call token options reach the query string", async () => {
    const { fetch, calls } = recorder();
    const client = new OrchidClient({ fetch, apiKey: "api-key" });
    await client.listFlags({ databaseVersion: "MYSQL_8_0", quotaUser: "qu", prettyPrint: true, alt: "json" });
    const search = calls[0]?.url.searchParams;
    expect(search?.get("key")).toBe("api-key");
    expect(search?.get("databaseVersion")).toBe("MYSQL_8_0");
    expect(search?.get("quotaUser")).toBe("qu");
    expect(search?.get("prettyPrint")).toBe("true");
    expect(search?.get("alt")).toBe("json");
  });

  test("unknown operation indexes are rejected", () => {
    const client = new OrchidClient();
    expect(() => client.run(9999)).toThrow("Unknown operation index: 9999");
  });
});

describe("MCP catalogue", () => {
  test("exposes one uniquely named tool per operation with a working handler", async () => {
    expect(MCP_TOOLS).toHaveLength(58);
    expect(toolNames()).toHaveLength(58);
    expect(new Set(toolNames()).size).toBe(58);
    const { fetch, calls } = recorder();
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const failures: string[] = [];
    for (const tool of tools) {
      const result = await tool.handler(schemaValues(tool.inputSchema));
      if (result.isError === true) {
        failures.push(`${tool.name}: ${result.content[0]?.text ?? ""}`);
      }
    }
    expect(failures).toEqual([]);
    expect(calls).toHaveLength(58);
    for (const [index, tool] of tools.entries()) {
      expect(calls[index]?.method).toBe(tool.method);
      const expectedPath = tool.path.replace(/\{([^}]+)\}/g, (_match, name: string) => encodeURIComponent(`p-${name}`));
      expect(calls[index]?.url.pathname ?? "").toBe(expectedPath);
    }
  });

  test("every tool rejects unknown fields and empty path parameters", () => {
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({}).success).toBe(tool.path.includes("{") ? false : true);
      expect(tool.inputSchema.safeParse({ unexpected: 1 }).success).toBe(false);
      for (const match of tool.path.matchAll(/\{([^}]+)\}/g)) {
        const name = match[1] ?? "";
        expect(tool.inputSchema.safeParse({ [name]: "" }).success).toBe(false);
      }
    }
  });

  test("default server instances are wired to the same catalogue", async () => {
    expect(MCP_SERVER.tools).toHaveLength(MCP_TOOLS.length);
    expect(MCP_SERVER.name).toBe("apisguru-apis-googleapis.com-sqladmin-v1-openapi");
    expect(MCP_SERVER.version).toBe("0.0.1");
    expect(MCP_SERVER.listTools()).toHaveLength(58);
    const missing = await MCP_SERVER.callTool("no_such_tool", {});
    expect(missing.isError).toBe(true);
    const invalidName = await MCP_SERVER.callTool("x".repeat(201), {});
    expect(invalidName.isError).toBe(true);
    expect(invalidName.content[0]?.text).toContain("invalid tool name");
    const notString = await MCP_SERVER.callTool(undefined as unknown as string, {});
    expect(notString.isError).toBe(true);
  });

  test("tool handlers surface HTTP errors with their status", async () => {
    const fetchImpl: FetchLike = async () => Response.json({ message: "denied" }, { status: 403 });
    const server = createMcpServer(new OrchidClient({ fetch: fetchImpl, maxRetries: 0 }));
    const result = await server.callTool("sql_tiers_list", { project: "p" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("tool handlers reject a hostile body before the request", async () => {
    const { fetch, calls } = recorder();
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("sql_instances_insert", {
      project: "p",
      body: JSON.parse('{"__proto__":{"polluted":true}}') as JsonObject,
    });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("tool handlers reject unsafe path parameters before the request", async () => {
    const { fetch, calls } = recorder();
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("sql_instances_get", { project: "p", instance: "../etc" });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
    expect(pathParamProblem("instance", "../etc")).not.toBeNull();
  });
});
