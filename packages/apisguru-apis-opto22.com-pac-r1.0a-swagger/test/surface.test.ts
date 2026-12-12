import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
}

function mockFetch(status = 200, body: unknown = { ok: true }): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: new URL(input instanceof Request ? input.url : String(input)).toString(),
      method: init?.method ?? "GET",
    });
    return new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

/** Example value of one path parameter. */
function paramValue(name: string): string | number {
  return name === "index" ? 2 : `${name}1`;
}

/** Path parameters of a template filled with example values. */
function templateParams(path: string): Record<string, string | number> {
  const out: Record<string, string | number> = {};
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) {
      out[name] = paramValue(name);
    }
  }
  return out;
}

const BODY_CANDIDATES: readonly Record<string, unknown>[] = [
  { value: 1 },
  { value: 1.5 },
  { value: true },
  { value: "1" },
  { values: [1] },
  { values: ["1"] },
];

type Parse = (input: unknown) => boolean;

/** Smallest input a tool schema accepts: path parameters plus one body field. */
function minimalInput(parse: Parse, base: Record<string, unknown>): Record<string, unknown> {
  if (parse(base)) {
    return base;
  }
  for (const candidate of BODY_CANDIDATES) {
    const attempt = { ...base, ...candidate };
    if (parse(attempt)) {
      return attempt;
    }
  }
  return base;
}

function parseOf(tool: (typeof MCP_TOOLS)[number]): Parse {
  return (input: unknown): boolean => tool.inputSchema.safeParse(input).success;
}

/** URL of the most recent request. */
function lastUrl(calls: readonly Recorded[]): URL {
  return new URL(calls[calls.length - 1]?.url ?? "");
}

describe("every operation of the endpoint table is reachable", () => {
  test("each tool accepts a minimal valid input and rejects unknown keys", () => {
    for (const tool of MCP_TOOLS) {
      const parse = parseOf(tool);
      const base = templateParams(tool.path);
      expect(parse({ ...base, unexpected: true })).toBe(false);
      expect(parse(minimalInput(parse, base))).toBe(true);
    }
  });

  test("each handler calls the row's method and path through the SDK", async () => {
    const { fetch, calls } = mockFetch();
    const tools = createMcpTools(new OrchidClient({ fetch }));
    expect(tools).toHaveLength(MCP_TOOLS.length);
    for (const tool of tools) {
      const parse = parseOf(tool);
      const input = minimalInput(parse, templateParams(tool.path));
      calls.length = 0;
      const result = await tool.handler(input);
      expect(result.isError).toBeUndefined();
      expect(calls).toHaveLength(1);
      expect(calls[0]?.method).toBe(tool.method);
      const expected = tool.path.replace(/\{([^}]+)\}/g, (_m: string, name: string) =>
        encodeURIComponent(String(paramValue(name)))
      );
      expect(lastUrl(calls).pathname).toBe(`/api/v1${expected}`);
    }
  });

  test("missing path parameters are rejected by the schemas", () => {
    for (const tool of MCP_TOOLS) {
      if (!tool.path.includes("{")) {
        continue;
      }
      expect(tool.inputSchema.safeParse({}).success).toBe(false);
    }
  });

  test("table range parameters are optional and only sent when given", async () => {
    const { fetch, calls } = mockFetch(200, []);
    const tools = createMcpTools(new OrchidClient({ fetch })).filter(
      (tool) => tool.path.endsWith("{tableName}") && tool.method === "GET"
    );
    expect(tools).toHaveLength(4);
    for (const tool of tools) {
      calls.length = 0;
      await tool.handler({ tableName: "t1" });
      const bare = lastUrl(calls);
      expect(bare.searchParams.get("startIndex")).toBeNull();
      expect(bare.searchParams.get("numElements")).toBeNull();
      await tool.handler({ tableName: "t1", startIndex: 3, numElements: 2 });
      const ranged = lastUrl(calls);
      expect(ranged.searchParams.get("startIndex")).toBe("3");
      expect(ranged.searchParams.get("numElements")).toBe("2");
    }
  });

  test("error responses surface as tool errors with the status prefix", async () => {
    const { fetch } = mockFetch(500, { errorCode: -1, message: "boom" });
    const tools = createMcpTools(new OrchidClient({ fetch, maxRetries: 0 }));
    for (const tool of tools.slice(0, 8)) {
      const parse = parseOf(tool);
      const result = await tool.handler(minimalInput(parse, templateParams(tool.path)));
      expect(result.isError).toBe(true);
      expect(result.content[0]?.text.startsWith("500:")).toBe(true);
    }
  });

  test("empty and oversized identifiers are rejected before any request", async () => {
    const { fetch, calls } = mockFetch();
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const table = tools.find((tool) => tool.name === "read_float_table");
    if (!table) {
      throw new Error("read_float_table tool missing");
    }
    expect(table.inputSchema.safeParse({ tableName: "" }).success).toBe(false);
    expect(table.inputSchema.safeParse({ tableName: "x".repeat(500) }).success).toBe(false);
    expect(table.inputSchema.safeParse({ tableName: "bad\r\nname" }).success).toBe(false);
    const element = tools.find((tool) => tool.name === "write_float_table_element");
    if (!element) {
      throw new Error("write_float_table_element tool missing");
    }
    expect(element.inputSchema.safeParse({ tableName: "t", index: 1.5, value: 1 }).success).toBe(false);
    expect(element.inputSchema.safeParse({ tableName: "t", index: 1, value: 1 }).success).toBe(true);
    expect(calls).toHaveLength(0);
  });
});
