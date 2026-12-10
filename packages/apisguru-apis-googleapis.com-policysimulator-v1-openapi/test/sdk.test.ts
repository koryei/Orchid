import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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
    const body = typeof init?.body === "string" ? init.body : null;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toEqual([
      "GET /v1/{name}",
      "GET /v1/{parent}/orgPolicyViolations",
      "GET /v1/{parent}/orgPolicyViolationsPreviews",
      "POST /v1/{parent}/orgPolicyViolationsPreviews",
      "POST /v1/{parent}/replays",
      "GET /v1/{parent}/results",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listOperations fills the {name} path parameter and forwards the filter", async () => {
    const payload = { operations: [{ name: "operations/1", done: true }], nextPageToken: "n1" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listOperations({
      name: "projects/1/locations/global/replays/r1/operations",
      filter: "done=true",
      pageSize: 25,
      pageToken: "tok",
    });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe("/v1/projects/1/locations/global/replays/r1/operations");
    expect(url.searchParams.get("filter")).toBe("done=true");
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("pageToken")).toBe("tok");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listOrgPolicyViolations hits the violations collection", async () => {
    const payload = { orgPolicyViolations: [{ name: "organizations/1/violations/v1" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.listOrgPolicyViolations({
      parent: "organizations/123/locations/global/orgPolicyViolationsPreviews/p1",
      pageSize: 10,
    });
    expect(result.orgPolicyViolations?.[0]?.name).toBe("organizations/1/violations/v1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/v1/organizations/123/locations/global/orgPolicyViolationsPreviews/p1/orgPolicyViolations"
    );
    expect(url.searchParams.get("pageSize")).toBe("10");
  });

  test("listOrgPolicyViolationsPreviews returns the preview page", async () => {
    const payload = {
      orgPolicyViolationsPreviews: [{ name: "organizations/1/locations/global/orgPolicyViolationsPreviews/a" }],
      nextPageToken: "next",
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listOrgPolicyViolationsPreviews({
      parent: "organizations/123/locations/global",
    });
    expect(result.nextPageToken).toBe("next");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/organizations/123/locations/global/orgPolicyViolationsPreviews");
  });

  test("createOrgPolicyViolationsPreview posts JSON and forwards the request id", async () => {
    const operation = { name: "operations/op1", done: false };
    const { fetch, calls } = mockFetch(() => json(operation));
    const client = new OrchidClient({ fetch });
    const body = { overlay: { policies: [] } };
    const result = await client.createOrgPolicyViolationsPreview({
      parent: "organizations/123/locations/global",
      orgPolicyViolationsPreviewId: "preview-1",
      body,
    });
    expect(result).toEqual(operation);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/organizations/123/locations/global/orgPolicyViolationsPreviews");
    expect(url.searchParams.get("orgPolicyViolationsPreviewId")).toBe("preview-1");
  });

  test("createReplay posts the replay config and returns an operation", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/op2", done: true }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    const result = await client.createReplay({
      parent: "projects/my-project/locations/global",
      body: { config: { logSource: "RECENT_ACCESSES" } },
    });
    expect(result.done).toBe(true);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/v1/projects/my-project/locations/global/replays");
    expect(calls[0]?.method).toBe("POST");
  });

  test("listReplayResults surfaces the replay result page", async () => {
    const payload = { replayResults: [{ name: "projects/1/locations/global/replays/r1/results/1" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listReplayResults({
      parent: "projects/1/locations/global/replays/r1",
      pageSize: 5000,
    });
    expect(result.replayResults).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/projects/1/locations/global/replays/r1/results");
    expect(url.searchParams.get("pageSize")).toBe("5000");
  });

  test("sends the API key query parameter and bearer token header", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, apiKey: "k-123", accessToken: "t-456" });
    await client.listOperations({ name: "operations" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("key")).toBe("k-123");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer t-456");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ operations: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations({ name: "operations" })).resolves.toEqual({ operations: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listOperations({ name: "operations" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listReplayResults({ parent: "projects/1/replays/1" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listOperations({ name: "operations" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listOperations({ name: "operations" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and path traversal segments", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/{name}", { name: "operations" })).toThrow("Unsupported protocol");
    const traversal = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => traversal.buildUrl("/v1/{name}", { name: "projects/../secrets" })).toThrow(
      "Path traversal segment rejected"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_operations handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ operations: [{ name: "operations/1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_operations");
    if (!tool) {
      throw new Error("list_operations tool missing");
    }
    const result = await tool.handler({ name: "operations", pageSize: 5 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ operations: [{ name: "operations/1" }] });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("pageSize")).toBe("5");
  });

  test("create_replay handler validates input and posts the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/op1" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_replay", { parent: "projects/1/locations/global" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("create_replay", {
      parent: "projects/1/locations/global",
      body: { config: { logSource: "RECENT_ACCESSES" } },
    });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ config: { logSource: "RECENT_ACCESSES" } });
  });

  test("create_org_policy_violations_preview reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("create_org_policy_violations_preview", {
      parent: "organizations/1/locations/global",
      body: {},
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("list_org_policy_violations_previews and list_replay_results handlers run", async () => {
    const { fetch } = mockFetch((url) =>
      url.pathname.endsWith("/results") ? json({ replayResults: [] }) : json({ orgPolicyViolationsPreviews: [] })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const previews = await server.callTool("list_org_policy_violations_previews", {
      parent: "organizations/1/locations/global",
    });
    expect(previews.content[0]?.text).toBe("{\"orgPolicyViolationsPreviews\":[]}");
    const results = await server.callTool("list_replay_results", {
      parent: "projects/1/locations/global/replays/r1",
    });
    expect(results.content[0]?.text).toBe("{\"replayResults\":[]}");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
