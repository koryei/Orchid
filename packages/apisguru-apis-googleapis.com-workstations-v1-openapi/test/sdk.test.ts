import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  WorkstationsClient,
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

const BASE = "https://workstations.googleapis.com";
const WS_NAME =
  "projects/demo/locations/us-central1/workstationClusters/c1/workstationConfigs/cfg1/workstations/ws1";

/** Minimal valid input for a tool: every required path parameter filled in. */
function sampleInput(tool: (typeof MCP_TOOLS)[number]): Record<string, unknown> {
  const endpoint = SDK_ENDPOINTS.find((entry) => entry.operationId === tool.operationId);
  const path: Record<string, string> = {};
  for (const param of endpoint?.params ?? []) {
    if (param.in === "path") {
      path[param.name] = "projects/demo";
    }
  }
  return { path };
}

describe("endpoint manifest", () => {
  test("covers every operation of the specification with unique ids", () => {
    expect(SDK_ENDPOINTS).toHaveLength(20);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(20);
    const byPath = new Map<string, string[]>();
    for (const entry of SDK_ENDPOINTS) {
      byPath.set(entry.path, [...(byPath.get(entry.path) ?? []), entry.method]);
    }
    expect(byPath.get("/v1/{name}")?.sort()).toEqual(["DELETE", "GET", "PATCH"]);
    expect(byPath.get("/v1/{parent}/workstations")?.sort()).toEqual(["GET", "POST"]);
    const locations = SDK_ENDPOINTS.find((e) => e.operationId === "workstations.projects.locations.list");
    expect(locations?.method).toBe("GET");
    expect(locations?.params.map((param) => param.name)).toContain("pageSize");
  });
});

describe("WorkstationsClient", () => {
  test("listLocations calls the typed endpoint with the default base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ locations: [{ locationId: "us-central1" }] }));
    const client = new WorkstationsClient({ fetch });
    const result = await client.listLocations("projects/demo");
    expect(result).toEqual({ locations: [{ locationId: "us-central1" }] });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${BASE}/v1/projects/demo/locations`);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("call() forwards query parameters and keeps resource-name path separators", async () => {
    const { fetch, calls } = mockFetch(() => json({ workstations: [] }));
    const client = createClient({ fetch });
    await client.call("workstations.projects.locations.workstationClusters.workstationConfigs.workstations.list", {
      path: { parent: "projects/demo/locations/us-central1/workstationClusters/c1/workstationConfigs/cfg1" },
      query: { pageSize: 10, pageToken: "next-token", filter: undefined },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/v1/projects/demo/locations/us-central1/workstationClusters/c1/workstationConfigs/cfg1/workstations"
    );
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("pageToken")).toBe("next-token");
    expect(url.searchParams.has("filter")).toBe(false);
  });

  test("call() serialises JSON bodies and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/1", done: false }));
    const client = new WorkstationsClient({ fetch, accessToken: "test-token" });
    await client.call("workstations.projects.locations.workstationClusters.workstationConfigs.workstations.start", {
      path: { name: WS_NAME },
      body: { validateOnly: true },
    });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ validateOnly: true });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v1/${WS_NAME}:start`);
  });

  test("rejects path traversal, missing parameters and unknown operations", async () => {
    const client = new WorkstationsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.call("workstations.projects.locations.list", { path: { name: "../secret" } })).rejects.toThrow(
      "Unsafe path parameter"
    );
    await expect(
      client.call("workstations.projects.locations.list", { path: { name: "projects/../secret" } })
    ).rejects.toThrow("Unsafe path parameter");
    await expect(client.call("workstations.projects.locations.list", { path: { name: "a\nb" } })).rejects.toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.endpoint("workstations.nope.nope")).toThrow("Unknown operation");
    expect(() => client.buildUrl("/v1/{name}", {})).toThrow("Missing required path parameter");
  });

  test("rejects unsupported protocols and keeps the configured base path", () => {
    expect(() => new WorkstationsClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/x")).toThrow(
      "Unsupported protocol"
    );
    expect(new WorkstationsClient({ baseUrl: "https://example.test/api" }).buildUrl("/v1/x").toString()).toBe(
      "https://example.test/api/v1/x"
    );
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new WorkstationsClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listLocations("projects/demo")).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new WorkstationsClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listLocations("projects/demo").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "missing" }, 404));
    const client = new WorkstationsClient({ fetch, maxRetries: 3 });
    await expect(client.getWorkstation(WS_NAME)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new WorkstationsClient({ fetch, maxRetries: 0 });
    await expect(client.listLocations("projects/demo")).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection in custom headers and tokens", async () => {
    const { fetch } = mockFetch(() => json({}));
    await expect(
      new WorkstationsClient({ fetch, headers: { "X-Bad": "a\r\nInjected: 1" }, maxRetries: 0 }).listLocations(
        "projects/demo"
      )
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    await expect(
      new WorkstationsClient({ fetch, accessToken: "abc\ndef", maxRetries: 0 }).listLocations("projects/demo")
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new WorkstationsClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listLocations("projects/demo", { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("builds one tool per endpoint with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse(sampleInput(tool)).success).toBe(true);
    }
    const cancel = MCP_TOOLS.find((tool) => tool.operationId.endsWith("operations.cancel"));
    expect(cancel?.inputSchema.safeParse({ path: { name: "operations/abc" } }).success).toBe(true);
    expect(cancel?.inputSchema.safeParse({ path: {} }).success).toBe(false);
    expect(toolNameFor("workstations.projects.locations.workstationClusters.workstationConfigs.list")).toBe(
      "projects_locations_workstation_clusters_workstation_configs_list"
    );
  });

  test("handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/abc", done: true }));
    const server = createMcpServer(new WorkstationsClient({ fetch }));
    const name = toolNameFor("workstations.projects.locations.operations.list");
    const result = await server.callTool(name, { path: { name: "projects/demo" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"name\":\"operations/abc\",\"done\":true}");
    expect(calls[0]?.url).toBe(`${BASE}/v1/projects/demo/operations`);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const server = createMcpServer(new WorkstationsClient({ fetch, maxRetries: 0 }));
    const name = toolNameFor("workstations.projects.locations.list");
    const invalid = await server.callTool(name, { path: { name: "../secret" } });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const missing = await server.callTool(name, { extra: true });
    expect(missing.isError).toBe(true);
    const failure = await server.callTool(name, { path: { name: "projects/demo" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new WorkstationsClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-workstations-v1-openapi");
    expect(server.version).toBe("v1");
  });
});
