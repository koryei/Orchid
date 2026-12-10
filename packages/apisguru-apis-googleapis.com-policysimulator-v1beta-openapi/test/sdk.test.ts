import { describe, expect, test } from "bun:test";
import { ApiError, PolicySimulatorClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /v1beta/{name}",
      "GET /v1beta/{parent}/orgPolicyViolations",
      "GET /v1beta/{parent}/orgPolicyViolationsPreviews",
      "POST /v1beta/{parent}/orgPolicyViolationsPreviews",
      "POST /v1beta/{parent}/orgPolicyViolationsPreviews:generate",
      "GET /v1beta/{parent}/replays",
      "POST /v1beta/{parent}/replays",
      "GET /v1beta/{parent}/results",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("PolicySimulatorClient", () => {
  test("listOperations expands the name path and forwards filter and paging", async () => {
    const payload = { operations: [{ name: "operations/abc" }], nextPageToken: "t2" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new PolicySimulatorClient({ fetch });
    const result = await client.listOperations({
      name: "projects/my-project/locations/global/replays/r1/operations",
      filter: "done=true",
      pageSize: 10,
      pageToken: "t1",
      key: "api-key",
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://policysimulator.googleapis.com");
    expect(url.pathname).toBe("/v1beta/projects/my-project/locations/global/replays/r1/operations");
    expect(url.searchParams.get("filter")).toBe("done=true");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("pageToken")).toBe("t1");
    expect(url.searchParams.get("key")).toBe("api-key");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listOrgPolicyViolations keeps resource-name slashes in the parent path", async () => {
    const payload = { orgPolicyViolations: [{ name: "v1" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.listOrgPolicyViolations({
      parent: "organizations/123/locations/global/orgPolicyViolationsPreviews/p1",
      pageSize: 50,
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/v1beta/organizations/123/locations/global/orgPolicyViolationsPreviews/p1/orgPolicyViolations"
    );
    expect(url.searchParams.get("pageSize")).toBe("50");
  });

  test("listOrgPolicyViolationsPreviews maps common Google parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ orgPolicyViolationsPreviews: [] }));
    const client = new PolicySimulatorClient({ fetch });
    await client.listOrgPolicyViolationsPreviews({
      parent: "organizations/123/locations/global",
      xgafv: "2",
      alt: "json",
      prettyPrint: true,
      quotaUser: "tenant-a",
      accessToken: "token",
      oauthToken: "oauth",
      callback: "cb",
      fields: "nextPageToken",
      uploadProtocol: "raw",
      uploadType: "media",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("quotaUser")).toBe("tenant-a");
    expect(url.searchParams.get("access_token")).toBe("token");
    expect(url.searchParams.get("oauth_token")).toBe("oauth");
    expect(url.searchParams.get("callback")).toBe("cb");
    expect(url.searchParams.get("fields")).toBe("nextPageToken");
    expect(url.searchParams.get("upload_protocol")).toBe("raw");
    expect(url.searchParams.get("uploadType")).toBe("media");
  });

  test("createOrgPolicyViolationsPreview posts a JSON body with the preview id", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/1", done: false }));
    const client = new PolicySimulatorClient({ fetch });
    const body = { overlay: { policies: [] } };
    await client.createOrgPolicyViolationsPreview({
      parent: "organizations/123/locations/global",
      orgPolicyViolationsPreviewId: "preview-1",
      body,
    });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify(body));
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta/organizations/123/locations/global/orgPolicyViolationsPreviews");
    expect(url.searchParams.get("orgPolicyViolationsPreviewId")).toBe("preview-1");
  });

  test("generateOrgPolicyViolationsPreview targets the colon action", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/2" }));
    const client = new PolicySimulatorClient({ fetch });
    await client.generateOrgPolicyViolationsPreview({
      parent: "organizations/123/locations/global",
      body: { overlay: null },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta/organizations/123/locations/global/orgPolicyViolationsPreviews:generate");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBe(JSON.stringify({ overlay: null }));
  });

  test("listReplays honours a custom baseUrl and omits empty query values", async () => {
    const { fetch, calls } = mockFetch(() => json({ replays: [] }));
    const client = new PolicySimulatorClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.listReplays({ parent: "projects/p/locations/global", pageToken: "" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/v1beta/projects/p/locations/global/replays");
    expect([...url.searchParams.keys()]).toEqual([]);
  });

  test("createReplay posts the Replay body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/3" }));
    const client = new PolicySimulatorClient({ fetch });
    const body = { config: { logSource: "RECENT_ACCESSES" } };
    await client.createReplay({ parent: "projects/p/locations/global", body });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta/projects/p/locations/global/replays");
    expect(calls[0]?.body).toBe(JSON.stringify(body));
  });

  test("listReplayResults forwards the page size", async () => {
    const { fetch, calls } = mockFetch(() => json({ replayResults: [] }));
    const client = new PolicySimulatorClient({ fetch });
    await client.listReplayResults({ parent: "projects/p/locations/global/replays/r1", pageSize: 5000 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta/projects/p/locations/global/replays/r1/results");
    expect(url.searchParams.get("pageSize")).toBe("5000");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ replays: [] })
    );
    const client = new PolicySimulatorClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listReplays({ parent: "projects/p/locations/global" })).resolves.toEqual({ replays: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new PolicySimulatorClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listReplays({ parent: "projects/p/locations/global" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad request" }, 400));
    const client = new PolicySimulatorClient({ fetch, maxRetries: 3 });
    await expect(client.listReplays({ parent: "projects/p/locations/global" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new PolicySimulatorClient({ fetch, maxRetries: 0 });
    await expect(client.listReplays({ parent: "projects/p/locations/global" })).rejects.toThrow(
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
    const client = new PolicySimulatorClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listReplays({ parent: "projects/p/locations/global" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new PolicySimulatorClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1beta/x/replays")).toThrow("Unsupported protocol");
  });

  test("rejects path traversal and CRLF in path parameters", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new PolicySimulatorClient({ fetch });
    await expect(client.listReplays({ parent: "projects/../../etc" })).rejects.toThrow("Invalid path segment");
    await expect(client.listReplays({ parent: "projects/a\r\nb" })).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new PolicySimulatorClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.listReplays({ parent: "projects/p/locations/global" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("percent-encodes special characters inside a path segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ replays: [] }));
    const client = new PolicySimulatorClient({ fetch });
    await client.listReplays({ parent: "projects/a b/locations/global" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1beta/projects/a%20b/locations/global/replays");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /v1beta/{name}",
      "GET /v1beta/{parent}/orgPolicyViolations",
      "GET /v1beta/{parent}/orgPolicyViolationsPreviews",
      "POST /v1beta/{parent}/orgPolicyViolationsPreviews",
      "POST /v1beta/{parent}/orgPolicyViolationsPreviews:generate",
      "GET /v1beta/{parent}/replays",
      "POST /v1beta/{parent}/replays",
      "GET /v1beta/{parent}/results",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_replays handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ replays: [{ name: "r1" }] }));
    const tools = createMcpTools(new PolicySimulatorClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_replays");
    if (!tool) {
      throw new Error("list_replays tool missing");
    }
    const result = await tool.handler({ parent: "projects/p/locations/global" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ replays: [{ name: "r1" }] }));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1beta/projects/p/locations/global/replays");
  });

  test("create_replay handler validates input and sends the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/1" }));
    const server = createMcpServer(new PolicySimulatorClient({ fetch }));
    const invalid = await server.callTool("create_replay", { parent: 5 });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("create_replay", {
      parent: "projects/p/locations/global",
      body: { config: { logSource: "RECENT_ACCESSES" } },
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.body).toBe(JSON.stringify({ config: { logSource: "RECENT_ACCESSES" } }));
  });

  test("generate_org_policy_violations_preview handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: 500, message: "boom" }, 500));
    const server = createMcpServer(new PolicySimulatorClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("generate_org_policy_violations_preview", {
      parent: "organizations/123/locations/global",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new PolicySimulatorClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(8);
  });
});
