import { describe, expect, test } from "bun:test";
import { ApiError, NetworkConnectivityClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, toolNameFor } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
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
      body: typeof init?.body === "string" ? init.body : null,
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

const BASE = "https://networkconnectivity.googleapis.com";
const SPOKE = "projects/demo/locations/global/spokes/spoke-1";

describe("endpoint manifest", () => {
  test("covers all 30 OpenAPI operations with unique keys", () => {
    expect(SDK_ENDPOINTS).toHaveLength(30);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(30);
    expect(keys.has("GET /v1/{name}")).toBe(true);
    expect(keys.has("PATCH /v1/{name}")).toBe(true);
    expect(keys.has("POST /v1/{name}:acceptSpoke")).toBe(true);
    expect(keys.has("POST /v1/{resource}:testIamPermissions")).toBe(true);
  });

  test("keeps operation ids from the OpenAPI document", () => {
    const byId = new Map(SDK_ENDPOINTS.map((entry) => [entry.operationId, entry]));
    expect(byId.get("networkconnectivity.projects.locations.spokes.get")).toEqual({
      method: "GET",
      path: "/v1/{name}",
      operationId: "networkconnectivity.projects.locations.spokes.get",
    });
    expect(byId.get("networkconnectivity.projects.locations.global.hubs.create")?.method).toBe("POST");
    expect(byId.get("networkconnectivity.projects.locations.global.policyBasedRoutes.list")?.path).toBe(
      "/v1/{parent}/policyBasedRoutes"
    );
  });
});

describe("NetworkConnectivityClient", () => {
  test("getSpoke calls the typed endpoint with the default base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: SPOKE, state: "ACTIVE" }));
    const client = new NetworkConnectivityClient({ fetch });
    const spoke = await client.getSpoke(SPOKE);
    expect(spoke).toEqual({ name: SPOKE, state: "ACTIVE" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${BASE}/v1/${SPOKE}`);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("call() forwards query parameters and encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ hubs: [] }));
    const client = createClient({ fetch });
    await client.call("networkconnectivity.projects.locations.global.hubs.list", {
      path: { parent: "projects/demo/locations/global" },
      query: { pageSize: 10, filter: "state = ACTIVE", orderBy: "name", pageToken: undefined },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/projects/demo/locations/global/hubs");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("filter")).toBe("state = ACTIVE");
    expect(url.searchParams.get("orderBy")).toBe("name");
    expect(url.searchParams.has("pageToken")).toBe(false);
  });

  test("repeated query values are appended, not overwritten", async () => {
    const { fetch, calls } = mockFetch(() => json({ spokes: [] }));
    const client = new NetworkConnectivityClient({ fetch });
    await client.listHubSpokes("projects/demo/locations/global/hubs/hub-1", {
      spokeLocations: ["global", "us-central1"],
      view: "BASIC",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.getAll("spokeLocations")).toEqual(["global", "us-central1"]);
    expect(url.searchParams.get("view")).toBe("BASIC");
  });

  test("call() serialises JSON bodies for POST operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/1" }));
    const client = new NetworkConnectivityClient({ fetch, accessToken: "test-token" });
    await client.createHub(
      "projects/demo/locations/global",
      { description: "hub" },
      { hubId: "hub-1", requestId: "abc" }
    );
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ description: "hub" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("hubId")).toBe("hub-1");
  });

  test("rejects path traversal, unknown operations and missing parameters", async () => {
    const client = new NetworkConnectivityClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getSpoke("../secret")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getSpoke("projects/../secret")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getSpoke("projects//spokes")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getSpoke("projects\\spokes")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getSpoke("projects/spokes\nInjected: 1")).rejects.toThrow("Unsafe path parameter");
    expect(() => client.endpoint("networkconnectivity.nope.nope")).toThrow("Unknown operation");
    expect(() => client.buildUrl("/v1/{name}", {})).toThrow("Missing required path parameter");
    expect(() => client.buildUrl("/v1/{name}", { name: "" })).toThrow("Empty path parameter");
  });

  test("rejects unsupported protocols and foreign origins", () => {
    expect(() => new NetworkConnectivityClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/x")).toThrow(
      "Unsupported protocol"
    );
    expect(
      new NetworkConnectivityClient({ baseUrl: "https://example.test/api/" }).buildUrl("/v1/x").toString()
    ).toBe("https://example.test/api/v1/x");
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new NetworkConnectivityClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getSpoke(SPOKE)).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new NetworkConnectivityClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getSpoke(SPOKE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "missing" }, 404));
    const client = new NetworkConnectivityClient({ fetch, maxRetries: 3 });
    await expect(client.getSpoke(SPOKE)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new NetworkConnectivityClient({ fetch, maxRetries: 0 });
    await expect(client.getSpoke(SPOKE)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection in custom headers and tokens", async () => {
    const { fetch } = mockFetch(() => json({}));
    await expect(
      new NetworkConnectivityClient({ fetch, headers: { "X-Bad": "a\r\nInjected: 1" }, maxRetries: 0 }).getSpoke(
        SPOKE
      )
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    await expect(
      new NetworkConnectivityClient({ fetch, accessToken: "abc\ndef", maxRetries: 0 }).getSpoke(SPOKE)
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new NetworkConnectivityClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getSpoke(SPOKE, {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("builds one tool per endpoint with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ path: { name: SPOKE } }).success).toBe(true);
      expect(tool.inputSchema.safeParse({ path: { name: "projects/../secret" } }).success).toBe(false);
    }
    expect(toolNameFor("networkconnectivity.projects.locations.global.hubs.acceptSpoke")).toBe(
      "projects_locations_global_hubs_accept_spoke"
    );
  });

  test("handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: SPOKE, uid: "1" }));
    const tools = createMcpTools(new NetworkConnectivityClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "networkconnectivity.projects.locations.spokes.get");
    if (!tool) {
      throw new Error("spokes get tool missing");
    }
    const result = await tool.handler({ path: { name: SPOKE } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(
      "{\"name\":\"projects/demo/locations/global/spokes/spoke-1\",\"uid\":\"1\"}"
    );
    expect(calls[0]?.url).toBe(`${BASE}/v1/${SPOKE}`);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const server = createMcpServer(new NetworkConnectivityClient({ fetch, maxRetries: 0 }));
    const name = toolNameFor("networkconnectivity.projects.locations.spokes.get");
    const invalid = await server.callTool(name, { path: { name: "../secret" } });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const missing = await server.callTool(name, { extra: true });
    expect(missing.isError).toBe(true);
    const failure = await server.callTool(name, { path: { name: SPOKE } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new NetworkConnectivityClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-networkconnectivity-v1-openapi");
    expect(server.version).toBe("v1");
  });
});
