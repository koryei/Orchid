import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import type { ClientConfig, EndpointRow, FetchLike, MagentoClient } from "../src/client.js";
import { SPEC_PATH, extractRows, generate } from "./gen-tables.js";

// The endpoint table is generated from the validated OpenAPI spec before the
// SDK modules are imported, so these tests always exercise the real table.
const generated = generate(SPEC_PATH);
const specRows = extractRows(SPEC_PATH);

const clientMod = await import("../src/client.js");
const mcpMod = await import("../src/mcp.js");

const { ApiError, ENDPOINTS, SDK_ENDPOINTS, buildUrl, createClient } = clientMod;
const { MCP_TOOLS, callTool, createToolContext } = mcpMod;

interface Captured {
  readonly method: string;
  readonly url: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

const captured: Captured[] = [];
let server: ReturnType<typeof Bun.serve>;
let origin = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch(request) {
      const url = new URL(request.url);
      const pathname = url.pathname;
      if (pathname.startsWith("/echo")) {
        return Response.json({ path: pathname, query: Object.fromEntries(url.searchParams) });
      }
      if (pathname.startsWith("/flaky")) {
        const hits = Number(url.searchParams.get("hits") ?? "0");
        const seen = captured.filter((entry) => entry.url.includes("/flaky")).length;
        if (seen <= hits) return new Response("unavailable", { status: 503 });
        return Response.json({ attempts: seen });
      }
      if (pathname.startsWith("/missing")) {
        return Response.json({ message: "not found" }, { status: 404 });
      }
      if (pathname.startsWith("/text")) return new Response("plain text", { status: 200 });
      if (pathname.startsWith("/empty")) return new Response(null, { status: 204 });
      return Response.json({ ok: true, method: request.method });
    },
  });
  origin = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function recordingFetch(): FetchLike {
  return async (input: string, init?: RequestInit) => {
    captured.push({
      method: init?.method ?? "GET",
      url: input,
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return fetch(input, init);
  };
}

function client(extra: Partial<ClientConfig> = {}): MagentoClient {
  captured.length = 0;
  return createClient({ baseUrl: origin, fetch: recordingFetch(), baseDelayMs: 1, ...extra });
}

function pathParams(row: EndpointRow): Record<string, string | number> {
  const entries = row[3]
    .filter((param) => param[1] === "path")
    .map((param) => [param[0], param[2] === "string" ? "sample" : 1]);
  return Object.fromEntries(entries);
}

const PROBES: readonly unknown[] = [1, "sample", true];

describe("endpoint table", () => {
  test("matches the validated OpenAPI spec operation for operation", () => {
    expect(specRows.length).toBeGreaterThan(0);
    expect(generated.rows).toBe(specRows.length);
    expect(ENDPOINTS.length).toBe(specRows.length);
    expect(SDK_ENDPOINTS.length).toBe(specRows.length);
    const table = new Set(ENDPOINTS.map((row) => `${row[0]} ${row[1]}`));
    for (const row of specRows) {
      expect(table.has(`${row[0]} ${row[1]}`)).toBe(true);
    }
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
    expect(generated.parts).toBeGreaterThan(0);
  });
});

describe("MagentoClient", () => {
  test("sends path and query parameters to the mock server", async () => {
    const sdk = client();
    const result = (await sdk.request("GET", "/echo/{id}", {
      path: { id: "42" },
      query: { storeId: 1, empty: undefined, flag: true },
    })) as { path: string; query: Record<string, string> };
    expect(result.path).toBe("/echo/42");
    expect(result.query).toEqual({ storeId: "1", flag: "true" });
    expect(captured[0]?.method).toBe("GET");
  });

  test("posts a JSON body with the right content type", async () => {
    const sdk = client();
    const payload = { cartItem: { sku: "24-MB01", qty: 2 } };
    await sdk.request("POST", "/echo/items", { body: payload });
    expect(captured[0]?.method).toBe("POST");
    expect(captured[0]?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(captured[0]?.body ?? "{}")).toEqual(payload);
  });

  test("executes an endpoint row through call()", async () => {
    const sdk = client();
    const row = ENDPOINTS[0];
    expect(row).toBeDefined();
    if (!row) return;
    const result = await sdk.call(row, { path: pathParams(row) });
    expect(result).toBeDefined();
    expect(captured[0]?.method).toBe(row[0]);
  });

  test("retries 503 responses and then succeeds", async () => {
    const sdk = client();
    const result = (await sdk.request("GET", "/flaky", { query: { hits: 2 } })) as { attempts: number };
    expect(result.attempts).toBe(3);
    expect(captured.length).toBe(3);
  });

  test("throws ApiError for a non-retryable failure", async () => {
    const sdk = client();
    const failure = sdk.request("GET", "/missing/1");
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    try {
      await failure;
    } catch (error) {
      expect((error as InstanceType<typeof ApiError>).status).toBe(404);
      expect((error as InstanceType<typeof ApiError>).body).toEqual({ message: "not found" });
    }
  });

  test("returns raw text and undefined for empty responses", async () => {
    const sdk = client();
    expect(await sdk.request("GET", "/text")).toBe("plain text");
    expect(await sdk.request("DELETE", "/empty")).toBeUndefined();
  });

  test("sends the bearer token and custom headers", async () => {
    const sdk = client({ token: "abc", headers: { "X-Store": "default" } });
    await sdk.request("GET", "/echo/auth");
    expect(captured[0]?.headers.get("authorization")).toBe("Bearer abc");
    expect(captured[0]?.headers.get("x-store")).toBe("default");
  });

  test("aborts a request when the timeout elapses", async () => {
    const hanging: FetchLike = (_input: string, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const sdk = createClient({ baseUrl: origin, fetch: hanging, timeoutMs: 5, maxRetries: 0 });
    await expect(sdk.request("GET", "/echo/slow")).rejects.toThrow();
  });
});

describe("request hardening", () => {
  test("encodes path segments and rejects traversal", () => {
    expect(buildUrl(origin, "/V1/products/{sku}", { sku: "a b" }).pathname).toBe("/V1/products/a%20b");
    expect(() => buildUrl(origin, "/V1/products/{sku}", { sku: "../admin" })).toThrow();
    expect(() => buildUrl(origin, "/V1/products/{sku}", {})).toThrow("Missing path parameter");
  });

  test("rejects CRLF header injection", async () => {
    expect(() => createClient({ token: "abc\r\nX-Evil: 1" })).toThrow();
    const sdk = client();
    await expect(sdk.request("GET", "/echo/x", { headers: { "X-Test": "a\nb" } })).rejects.toThrow();
  });

  test("rejects non-http base urls", () => {
    expect(() => buildUrl("ftp://example.com", "/V1/products")).toThrow();
  });
});

describe("MCP server tools", () => {
  test("exposes one tool per endpoint with strict schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const covered = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(covered.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
    const names = new Set(MCP_TOOLS.map((tool) => tool.name));
    expect(names.size).toBe(MCP_TOOLS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
  });

  test("invokes the SDK client through a tool handler", async () => {
    const context = createToolContext({ baseUrl: origin, fetch: recordingFetch(), baseDelayMs: 1 });
    const tool = MCP_TOOLS.find((candidate) => candidate.method === "GET" && candidate.path.includes("{"));
    expect(tool).toBeDefined();
    if (!tool) return;
    expect(tool.inputSchema.safeParse({}).success).toBe(false);
    const shape = (
      tool.inputSchema as unknown as {
        shape: Record<string, { safeParse: (value: unknown) => { success: boolean } }>;
      }
    ).shape;
    const input: Record<string, unknown> = {};
    for (const key of Object.keys(shape)) {
      const field = shape[key];
      if (!field) continue;
      for (const probe of PROBES) {
        if (field.safeParse(probe).success) {
          input[key] = probe;
          break;
        }
      }
    }
    const result = await callTool(tool.name, input, context);
    expect(result).toBeDefined();
    expect(captured[0]?.url.startsWith(origin)).toBe(true);
  });

  test("rejects unknown tools and invalid input", async () => {
    const context = createToolContext({ baseUrl: origin, fetch: recordingFetch() });
    await expect(callTool("magento_missing", {}, context)).rejects.toThrow("Unknown MCP tool");
    const tool = MCP_TOOLS[0];
    expect(tool).toBeDefined();
    if (!tool) return;
    await expect(callTool(tool.name, { unexpected: 1 }, context)).rejects.toThrow();
  });
});
