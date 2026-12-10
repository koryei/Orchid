import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: unknown;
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
      body: init?.body,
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

function empty(status = 204): Response {
  return new Response(null, { status });
}

const SITE_UUID = "e77602e0-3fb8-4734-aef9-fbc6fdcb0fa8";
const TASK_UUID = "6f9e6fe5-2271-da70-962e-007183c5c9c9";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with unique operation ids", () => {
    expect(SDK_ENDPOINTS).toHaveLength(116);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(116);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS.some((entry) => entry.method === "GET" && entry.path === "/org/sites")).toBe(true);
    expect(SDK_ENDPOINTS.some((entry) => entry.method === "PUT" && entry.path === "/org/sites/{site_id}/scan")).toBe(
      true
    );
  });
});

describe("OrchidClient", () => {
  test("getSites performs a GET request with the bearer token and decodes JSON", async () => {
    const sites = [{ id: SITE_UUID, name: "Primary" }];
    const { fetch, calls } = mockFetch(() => json(sites));
    const client = new OrchidClient({ fetch, token: "secret-token" });
    const result = await client.call("getSites");
    expect(result).toEqual(sites);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://console.rumble.run/api/v1.0/org/sites");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("path parameters are encoded and query parameters forwarded", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: SITE_UUID, name: "Primary" }]));
    const client = createClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.call("getSite", { path: { site_id: SITE_UUID } });
    await client.call("getAssets", { query: { search: "alive:true", skipped: undefined } });
    expect(calls[0]?.url).toBe(`https://example.test/api/org/sites/${SITE_UUID}`);
    const queryUrl = new URL(calls[1]?.url ?? "");
    expect(queryUrl.pathname).toBe("/api/org/assets");
    expect(queryUrl.searchParams.get("search")).toBe("alive:true");
    expect(queryUrl.searchParams.has("skipped")).toBe(false);
  });

  test("JSON request bodies are serialized with the correct content type", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: SITE_UUID, name: "New Site" }));
    const client = new OrchidClient({ fetch });
    const body = { name: "New Site", scope: "192.168.10.0/24" };
    await client.call("createSite", { body });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify(body));
  });

  test("204 responses decode to undefined and raw responses stay text", async () => {
    const { fetch } = mockFetch((url) =>
      url.pathname.endsWith("/hide") ? json({ id: TASK_UUID }) : url.pathname.endsWith(".csv") ? new Response("a,b\n1,2", { status: 200, headers: { "Content-Type": "text/csv" } }) : empty()
    );
    const client = new OrchidClient({ fetch });
    await expect(client.call("removeSite", { path: { site_id: SITE_UUID } })).resolves.toBeUndefined();
    await expect(client.call("exportAssetsCSV")).resolves.toBe("a,b\n1,2");
    await expect(client.call("hideTask", { path: { task_id: TASK_UUID } })).resolves.toEqual({ id: TASK_UUID });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([{ id: SITE_UUID }])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.call("getSites")).resolves.toEqual([{ id: SITE_UUID }]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.call("getOrganization").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.call("getAccountUsers")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON and unsafe path parameters", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200, headers: { "Content-Type": "application/json" } }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.call("getSites")).rejects.toThrow("Malformed JSON response");
    await expect(client.call("getSite", { path: { site_id: "../admin" } })).rejects.toThrow("Unsafe path parameter");
    await expect(client.call("getSite", {})).rejects.toThrow("Missing path parameter");
    expect(() => client.endpoint("nope")).toThrow("Unknown operation");
  });

  test("aborts via caller signal and blocks cross-origin base URLs", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.call("getSites", { signal: controller.signal })).rejects.toThrow("aborted");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/org")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const getSite = MCP_TOOLS.find((tool) => tool.operationId === "getSite");
    expect(getSite?.name).toBe("get_site");
    expect(getSite?.inputSchema.safeParse({ site_id: SITE_UUID }).success).toBe(true);
    expect(getSite?.inputSchema.safeParse({}).success).toBe(false);
  });

  test("get_sites handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([{ id: SITE_UUID }]));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("get_sites", {});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify([{ id: SITE_UUID }]));
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad token" }, 401));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const getSite = tools.find((tool) => tool.operationId === "getSite");
    if (!getSite) {
      throw new Error("getSite tool missing");
    }
    const invalid = await getSite.handler({ site_id: "" });
    expect(invalid.isError).toBe(true);
    const failure = await getSite.handler({ site_id: SITE_UUID });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
