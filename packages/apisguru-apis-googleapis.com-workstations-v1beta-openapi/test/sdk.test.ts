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
const WORKSTATION = "projects/demo/locations/europe-west1/workstationClusters/cluster/workstationConfigs/config/workstations/ws";
const LIST_ID = "workstations.projects.locations.workstationClusters.workstationConfigs.workstations.list";
const GET_ID = "workstations.projects.locations.workstationClusters.workstationConfigs.workstations.get";
const START_ID = "workstations.projects.locations.workstationClusters.workstationConfigs.workstations.start";

describe("endpoint manifest", () => {
  test("contains every operation with its method and path template", () => {
    expect(SDK_ENDPOINTS).toHaveLength(19);
    const byId = new Map(SDK_ENDPOINTS.map((entry) => [entry.operationId, entry]));
    expect(byId.get(GET_ID)).toEqual({ method: "GET", path: "/v1beta/{name}", operationId: GET_ID });
    expect(byId.get(START_ID)?.method).toBe("POST");
    expect(byId.get(START_ID)?.path).toBe("/v1beta/{name}:start");
    expect(byId.get("workstations.projects.locations.operations.list")?.path).toBe("/v1beta/{name}/operations");
  });
});

describe("WorkstationsClient", () => {
  test("call() builds the URL from path parameters and the default base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: WORKSTATION }));
    const client = new WorkstationsClient({ fetch });
    const result = await client.call(GET_ID, { path: { name: WORKSTATION } });
    expect(result).toEqual({ name: WORKSTATION });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${BASE}/v1beta/${WORKSTATION}`);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("call() forwards query parameters and skips empty values", async () => {
    const { fetch, calls } = mockFetch(() => json({ workstations: [] }));
    const client = createClient({ fetch });
    await client.call(LIST_ID, {
      path: { parent: "projects/demo/locations/europe-west1/workstationClusters/cluster/workstationConfigs/config" },
      query: { pageSize: 25, pageToken: "next", filter: "state = RUNNING", validateOnly: false, skip: undefined },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/v1beta/projects/demo/locations/europe-west1/workstationClusters/cluster/workstationConfigs/config/workstations"
    );
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("pageToken")).toBe("next");
    expect(url.searchParams.get("filter")).toBe("state = RUNNING");
    expect(url.searchParams.get("validateOnly")).toBe("false");
    expect(url.searchParams.has("skip")).toBe(false);
  });

  test("call() serialises JSON bodies and bearer auth for POST operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/1", done: false }));
    const client = new WorkstationsClient({ fetch, accessToken: "test-token" });
    await client.call(START_ID, {
      path: { name: WORKSTATION },
      query: { validateOnly: true },
      body: { etag: "abc" },
    });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`${BASE}/v1beta/${WORKSTATION}:start?validateOnly=true`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ etag: "abc" });
  });

  test("rejects traversal, control characters, missing parameters and unknown operations", async () => {
    const client = new WorkstationsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.call(GET_ID, { path: { name: "projects/../../secret" } })).rejects.toThrow(
      "Unsafe path parameter"
    );
    await expect(client.call(GET_ID, { path: { name: "projects/a%2e%2e/b" } })).rejects.toThrow(
      "Unsafe path parameter"
    );
    await expect(client.call(GET_ID, { path: { name: "projects/a\\b" } })).rejects.toThrow(
      "Unsafe path parameter"
    );
    await expect(client.call(GET_ID, { path: { name: "projects/a\r\nb" } })).rejects.toThrow(
      "Unsafe path parameter"
    );
    await expect(client.call(GET_ID, {})).rejects.toThrow("Missing required path parameter");
    expect(() => client.endpoint("workstations.nope.nope")).toThrow("Unknown operation");
  });

  test("rejects unsupported protocols and keeps the configured base path", () => {
    expect(() => new WorkstationsClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1beta/x")).toThrow(
      "Unsupported protocol"
    );
    expect(new WorkstationsClient({ baseUrl: "https://example.test/api" }).buildUrl("/v1beta/x").toString()).toBe(
      "https://example.test/api/v1beta/x"
    );
  });

  test("retries 429 honouring Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new WorkstationsClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.call(GET_ID, { path: { name: WORKSTATION } })).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new WorkstationsClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.call(GET_ID, { path: { name: WORKSTATION } }).catch((err: unknown) => err);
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
    await expect(client.call(GET_ID, { path: { name: WORKSTATION } })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new WorkstationsClient({ fetch, maxRetries: 0 });
    await expect(client.call(GET_ID, { path: { name: WORKSTATION } })).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection in custom headers and tokens", async () => {
    const { fetch } = mockFetch(() => json({}));
    await expect(
      new WorkstationsClient({ fetch, headers: { "X-Bad": "a\r\nInjected: 1" }, maxRetries: 0 }).call(GET_ID, {
        path: { name: WORKSTATION },
      })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    await expect(
      new WorkstationsClient({ fetch, accessToken: "abc\ndef", maxRetries: 0 }).call(GET_ID, {
        path: { name: WORKSTATION },
      })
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
    await expect(client.call(GET_ID, { path: { name: WORKSTATION }, signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("builds one tool per endpoint with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ path: { name: WORKSTATION } }).success).toBe(true);
    }
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
    expect(toolNameFor("workstations.projects.locations.operations.cancel")).toBe(
      "projects_locations_operations_cancel"
    );
  });

  test("handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: WORKSTATION, state: "STATE_RUNNING" }));
    const tools = createMcpTools(new WorkstationsClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === GET_ID);
    if (!tool) {
      throw new Error("workstations get tool missing");
    }
    const result = await tool.handler({ path: { name: WORKSTATION } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(`{"name":"${WORKSTATION}","state":"STATE_RUNNING"}`);
    expect(calls[0]?.url).toBe(`${BASE}/v1beta/${WORKSTATION}`);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const server = createMcpServer(new WorkstationsClient({ fetch, maxRetries: 0 }));
    const name = toolNameFor(GET_ID);
    const invalid = await server.callTool(name, { path: { name: "../secret" } });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const missing = await server.callTool(name, { extra: true });
    expect(missing.isError).toBe(true);
    const failure = await server.callTool(name, { path: { name: WORKSTATION } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new WorkstationsClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-workstations-v1beta-openapi");
    expect(server.version).toBe("v1beta");
  });
});
