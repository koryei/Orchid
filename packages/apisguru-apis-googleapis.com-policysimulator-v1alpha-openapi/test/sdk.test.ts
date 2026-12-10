import { describe, expect, test } from "bun:test";
import {
  ApiError,
  PolicySimulatorClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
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

const BASE = "https://policysimulator.googleapis.com";

describe("endpoint manifest", () => {
  test("declares every OpenAPI operation with method, path and operation id", () => {
    expect(SDK_ENDPOINTS).toHaveLength(8);
    const byId = new Map(SDK_ENDPOINTS.map((entry) => [entry.operationId, entry]));
    expect(byId.get("policysimulator.projects.locations.replays.list")).toEqual({
      method: "GET",
      path: "/v1alpha/{parent}/replays",
      operationId: "policysimulator.projects.locations.replays.list",
    });
    expect(byId.get("policysimulator.projects.locations.replays.create")?.method).toBe("POST");
    expect(byId.get("policysimulator.organizations.locations.orgPolicyViolationsPreviews.generate")?.path).toBe(
      "/v1alpha/{parent}/orgPolicyViolationsPreviews:generate"
    );
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("PolicySimulatorClient", () => {
  test("listReplays calls the typed endpoint with the default base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ replays: [] }));
    const client = new PolicySimulatorClient({ fetch });
    const result = await client.listReplays("projects/demo/locations/global");
    expect(result).toEqual({ replays: [] });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${BASE}/v1alpha/projects/demo/locations/global/replays`);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("call() forwards query parameters and encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ operations: [] }));
    const client = createClient({ fetch });
    await client.call("policysimulator.projects.locations.replays.operations.list", {
      path: { name: "projects/demo/locations/global/operations" },
      query: { pageSize: 25, filter: "done = true", pageToken: undefined },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1alpha/projects/demo/locations/global/operations");
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("filter")).toBe("done = true");
    expect(url.searchParams.has("pageToken")).toBe(false);
  });

  test("call() serialises JSON bodies and sends bearer auth plus API key", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/1" }));
    const client = new PolicySimulatorClient({ fetch, accessToken: "test-token", apiKey: "demo-key" });
    await client.call("policysimulator.projects.locations.replays.create", {
      path: { parent: "projects/demo/locations/global" },
      body: { config: { logSource: "RECENT_ACCESSES" } },
    });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ config: { logSource: "RECENT_ACCESSES" } });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("key")).toBe("demo-key");
  });

  test("rejects path traversal and unknown operations", async () => {
    const client = new PolicySimulatorClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.listReplays("../secret")).rejects.toThrow("Unsafe path parameter");
    await expect(client.listReplays("projects/a//b")).rejects.toThrow("Unsafe path parameter");
    await expect(client.listReplays("projects/a\\b")).rejects.toThrow("Unsafe path parameter");
    expect(() => client.endpoint("policysimulator.nope.nope")).toThrow("Unknown operation");
    expect(() => client.buildUrl("/v1alpha/{parent}/replays", {})).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects unsupported protocols and foreign origins", () => {
    expect(() => new PolicySimulatorClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1alpha")).toThrow(
      "Unsupported protocol"
    );
    expect(
      new PolicySimulatorClient({ baseUrl: "https://example.test/api" }).buildUrl("/v1alpha").toString()
    ).toBe("https://example.test/api/v1alpha");
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new PolicySimulatorClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listReplays("projects/demo/locations/global")).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new PolicySimulatorClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listReplays("projects/demo/locations/global").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "missing" }, 404));
    const client = new PolicySimulatorClient({ fetch, maxRetries: 3 });
    await expect(client.listReplays("projects/demo/locations/global")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new PolicySimulatorClient({ fetch, maxRetries: 0 });
    await expect(client.listReplays("projects/demo/locations/global")).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects CRLF header injection in custom headers and tokens", async () => {
    const { fetch } = mockFetch(() => json({}));
    await expect(
      new PolicySimulatorClient({ fetch, headers: { "X-Bad": "a\r\nInjected: 1" }, maxRetries: 0 }).listReplays(
        "projects/demo/locations/global"
      )
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    await expect(
      new PolicySimulatorClient({ fetch, accessToken: "abc\ndef", maxRetries: 0 }).listReplays(
        "projects/demo/locations/global"
      )
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new PolicySimulatorClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listReplays("projects/demo/locations/global", { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("builds one tool per endpoint with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ path: { parent: "projects/demo/locations/global" } }).success).toBe(
        true
      );
      expect(tool.inputSchema.safeParse({ path: { parent: "../secret" } }).success).toBe(false);
    }
    expect(toolNameFor("policysimulator.projects.locations.replays.results.list")).toBe(
      "projects_locations_replays_results_list"
    );
  });

  test("handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json({ kind: "policysimulator#replay", id: "1" }));
    const tools = createMcpTools(new PolicySimulatorClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "policysimulator.projects.locations.replays.list");
    if (!tool) {
      throw new Error("replays list tool missing");
    }
    const result = await tool.handler({ path: { parent: "projects/demo/locations/global" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"kind\":\"policysimulator#replay\",\"id\":\"1\"}");
    expect(calls[0]?.url).toBe(`${BASE}/v1alpha/projects/demo/locations/global/replays`);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const server = createMcpServer(new PolicySimulatorClient({ fetch, maxRetries: 0 }));
    const name = toolNameFor("policysimulator.projects.locations.replays.list");
    const invalid = await server.callTool(name, { path: { parent: "../secret" } });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const missing = await server.callTool(name, { extra: true });
    expect(missing.isError).toBe(true);
    const failure = await server.callTool(name, { path: { parent: "projects/demo/locations/global" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new PolicySimulatorClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-policysimulator-v1alpha-openapi");
    expect(server.version).toBe("v1alpha");
  });
});
