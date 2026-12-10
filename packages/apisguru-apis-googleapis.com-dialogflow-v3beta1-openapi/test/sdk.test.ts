import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, toolName } from "../src/mcp";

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
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with unique operation ids", () => {
    expect(SDK_ENDPOINTS.length).toBe(63);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(63);
    const ids = SDK_ENDPOINTS.map((entry) => entry.operationId);
    expect(new Set(ids).size).toBe(63);
    expect(keys).toContain("POST /v3beta1/{session}:detectIntent");
    expect(keys).toContain("DELETE /v3beta1/{name}");
    expect(keys).toContain("PATCH /v3beta1/{name}");
    expect(keys).toContain("GET /v3beta1/{parent}/testCases");
  });
});

describe("OrchidClient", () => {
  test("detectIntent posts the JSON body and returns the decoded response", async () => {
    const { fetch, calls } = mockFetch(() => json({ responseId: "r1", responseType: "FINAL" }));
    const client = new OrchidClient({ fetch, accessToken: "tok" });
    const result = await client.detectIntent("projects/p/locations/l/agents/a/sessions/s", {
      queryInput: { text: { text: "hi" }, languageCode: "en" },
    });
    expect(result.responseId).toBe("r1");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(
      "https://dialogflow.googleapis.com/v3beta1/projects/p/locations/l/agents/a/sessions/s:detectIntent"
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      queryInput: { text: { text: "hi" }, languageCode: "en" },
    });
  });

  test("listAgents sends pagination query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ agents: [] }));
    const client = createClient({ fetch });
    await client.listAgents("projects/p/locations/global", { pageSize: 5, pageToken: "next" });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.body).toBeNull();
    expect(url.pathname).toBe("/v3beta1/projects/p/locations/global/agents");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("next");
  });

  test("apiKey is forwarded as the key query parameter and can be overridden", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, apiKey: "client-key" });
    await client.listWebhooks("projects/p/locations/global/agents/a");
    await client.call("dialogflow.projects.locations.agents.webhooks.list", {
      pathParams: { parent: "projects/p/locations/global/agents/a" },
      query: { key: "call-key" },
    });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("key")).toBe("client-key");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("key")).toBe("call-key");
  });

  test("delete sends DELETE with force query and no body", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.call("dialogflow.projects.locations.securitySettings.delete", {
      pathParams: { name: "projects/p/locations/global/securitySettings/s" },
      query: { force: true },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.body).toBeNull();
    expect(url.searchParams.get("force")).toBe("true");
  });

  test("retries 429 honouring Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow" }, 429, { "Retry-After": "0" }) : json({ agents: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAgents("projects/p/locations/global")).resolves.toEqual({ agents: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listAgents("projects/p/locations/global").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "denied" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getOperation("operations/1")).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listAgents("projects/p/locations/global")).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listAgents("projects/p/locations/global", {}, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("blocks SSRF, bad protocols, CRLF headers and path traversal", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v3beta1/{name}", { name: "x" })).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ baseUrl: "https://dialogflow.googleapis.com" });
    expect(() => client.buildUrl("/v3beta1/{name}", { name: "projects/../secrets" })).toThrow(
      "Path traversal blocked"
    );
    expect(() => client.buildUrl("/v3beta1/{name}", {})).toThrow("Missing path parameter");
    const hostile = new OrchidClient({
      headers: { "X-Inject": "a\r\nHost: evil.test" },
      fetch: mockFetch(() => json({})).fetch,
    });
    return expect(hostile.listAgents("projects/p/locations/global")).rejects.toThrow(
      "Invalid CRLF sequence"
    );
  });

  test("unknown operation ids are rejected", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.call("dialogflow.nope.nothing")).rejects.toThrow("Unknown operation");
    expect(client.endpoint(SDK_ENDPOINTS[0]?.operationId ?? "")).toBeDefined();
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(63);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const detect = MCP_TOOLS.find((tool) => tool.path === "/v3beta1/{session}:detectIntent");
    expect(detect?.name).toBe("projects_locations_agents_sessions_detect_intent");
    expect(detect?.method).toBe("POST");
  });

  test("toolName converts operation ids to snake_case", () => {
    expect(toolName("dialogflow.projects.locations.agents.flows.versions.compareVersions")).toBe(
      "projects_locations_agents_flows_versions_compare_versions"
    );
    expect(toolName("dialogflow.projects.operations.cancel")).toBe("projects_operations_cancel");
  });

  test("a tool handler executes the SDK call for the bound endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json({ agents: [{ name: "a1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "projects_locations_agents_list");
    if (!tool) {
      throw new Error("projects_locations_agents_list tool missing");
    }
    const result = await tool.handler({ parent: "projects/p/locations/global" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"agents\":[{\"name\":\"a1\"}]}");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v3beta1/projects/p/locations/global/agents");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "denied" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("projects_locations_agents_list", { parent: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("projects_locations_agents_list", {
      parent: "projects/p/locations/global",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result while listTools stays complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(63);
    expect(server.name).toBe("apisguru-apis-googleapis.com-dialogflow-v3beta1-openapi");
  });
});
