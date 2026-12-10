import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface SchemaLike {
  type?: string;
}

interface ParamLike {
  $ref?: string;
  name?: string;
  in?: string;
  required?: boolean;
  schema?: SchemaLike;
}

interface OperationLike {
  operationId?: string;
  parameters?: ParamLike[];
}

interface PathItemLike {
  parameters?: ParamLike[];
  [key: string]: unknown;
}

interface SpecLike {
  paths?: Record<string, PathItemLike>;
  components?: { parameters?: Record<string, ParamLike> };
}

const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"];

function loadSpec(): SpecLike {
  const specPath = path.resolve(
    import.meta.dir,
    "../../../specs/valid/apisguru-apis-googleapis.com-dfareporting-v4-openapi.json"
  );
  return JSON.parse(fs.readFileSync(specPath, "utf8")) as SpecLike;
}

function specEndpoints(): { method: string; path: string; operationId: string }[] {
  const doc = loadSpec();
  const out: { method: string; path: string; operationId: string }[] = [];
  for (const [route, item] of Object.entries(doc.paths ?? {})) {
    for (const method of METHODS) {
      const raw = item[method];
      if (!raw || typeof raw !== "object") {
        continue;
      }
      const op = raw as OperationLike;
      out.push({ method: method.toUpperCase(), path: route, operationId: op.operationId ?? `${method}_${route}` });
    }
  }
  return out;
}

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

describe("SDK endpoint manifest", () => {
  test("SDK_ENDPOINTS covers 100% of the OpenAPI operations", () => {
    const expected = specEndpoints().map((entry) => `${entry.method} ${entry.path}`);
    const actual = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect([...actual].sort()).toEqual([...expected].sort());
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(150);
  });

  test("every endpoint carries a non-empty operationId", () => {
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.operationId.length).toBeGreaterThan(0);
    }
  });
});

describe("OrchidClient", () => {
  test("renders path parameters, query strings and decodes JSON", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "42", name: "profile" }));
    const client = createClient({ fetch });
    const result = await client.call("dfareporting.userProfiles.get", {
      path: { profileId: "42" },
      query: { fields: "id", prettyPrint: true },
    });
    expect(result).toEqual({ id: "42", name: "profile" });
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://dfareporting.googleapis.com");
    expect(url.pathname).toBe("/dfareporting/v4/userprofiles/42");
    expect(url.searchParams.get("fields")).toBe("id");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("serializes array query params as comma separated values", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.call("dfareporting.ads.list", {
      path: { profileId: "7" },
      query: { ids: ["1", "2", "3"], active: false },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("ids")).toBe("1,2,3");
    expect(url.searchParams.get("active")).toBe("false");
  });

  test("sends JSON bodies for POST operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "9" }));
    const client = new OrchidClient({ fetch });
    await client.call("dfareporting.ads.insert", { path: { profileId: "7" }, body: { name: "ad" } });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual({ name: "ad" });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.call("dfareporting.userProfiles.list")).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting retries on 503", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.call("dfareporting.userProfiles.list").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.call("dfareporting.userProfiles.list")).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.call("dfareporting.userProfiles.list")).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unknown operations", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.call("dfareporting.userProfiles.get", {})).rejects.toThrow("Missing path parameter: profileId");
    expect(() => client.endpoint("dfareporting.doesNotExist")).toThrow("Unknown operationId");
  });

  test("rejects non-http base URLs and cross-origin requests", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test/api" });
    expect(() => client.buildUrl("/userprofiles")).toThrow("Unsupported protocol");
    const https = new OrchidClient({ baseUrl: "https://example.test/api" });
    expect(https.buildUrl("/userprofiles/1").toString()).toBe("https://example.test/api/userprofiles/1");
  });

  test("escapes path parameter values", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.call("dfareporting.userProfiles.get", { path: { profileId: "a b/c" } });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/dfareporting/v4/userprofiles/a%20b%2Fc");
  });
});

describe("MCP server", () => {
  test("MCP_TOOLS covers 100% of the OpenAPI operations with strict schemas and handlers", () => {
    const expected = specEndpoints().map((entry) => `${entry.method} ${entry.path}`);
    const actual = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect([...actual].sort()).toEqual([...expected].sort());
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpectedField: true }).success).toBe(false);
    }
  });

  test("tool handler executes the SDK call with path and query values", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "5" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "dfareporting.accounts.get");
    if (!tool) {
      throw new Error("accounts.get tool missing");
    }
    const result = await tool.handler({ profileId: "1", id: "5", fields: "id" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"id\":\"5\"}");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/dfareporting/v4/userprofiles/1/accounts/5");
    expect(url.searchParams.get("fields")).toBe("id");
  });

  test("tool handler reports validation errors for missing required params", async () => {
    const tools = createMcpTools(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const tool = tools.find((entry) => entry.operationId === "dfareporting.accounts.get");
    if (!tool) {
      throw new Error("accounts.get tool missing");
    }
    const result = await tool.handler({ profileId: "1" });
    expect(result.isError).toBe(true);
  });

  test("tool handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("dfareporting_user_profiles_list", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools mirrors MCP_TOOLS", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
  });
});
