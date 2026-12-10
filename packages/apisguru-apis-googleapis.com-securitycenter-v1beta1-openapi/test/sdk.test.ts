import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  SecurityCenterClient,
  buildUrl,
  createClient,
  encodePathValue,
  type FetchLike,
} from "../src/client.js";
import { MCP_TOOLS, callTool, createToolContext, listTools } from "../src/mcp.js";

interface CapturedRequest {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

interface MockResponse {
  readonly status?: number;
  readonly body?: string;
  readonly headers?: Record<string, string>;
}

function mockFetch(responses: MockResponse[]): { fetch: FetchLike; calls: CapturedRequest[] } {
  const calls: CapturedRequest[] = [];
  let index = 0;
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: input,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const next = responses[Math.min(index, responses.length - 1)] ?? {};
    index += 1;
    return new Response(next.body ?? "", {
      status: next.status ?? 200,
      headers: next.headers ?? { "content-type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

describe("SDK endpoint manifest", () => {
  test("declares 16 unique operations and no duplicates", () => {
    expect(SDK_ENDPOINTS.length).toBe(16);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(16);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("SecurityCenterClient", () => {
  test("lists assets with every documented query parameter", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ listAssetsResults: [], totalSize: 0 }) }]);
    const client = createClient({ baseUrl: "https://scc.test", fetch });
    const result = await client.organizationsAssetsList("organizations/123", {
      filter: 'state="ACTIVE"',
      pageSize: 25,
      pageToken: "tok",
      orderBy: "name desc",
      readTime: "2024-01-01T00:00:00Z",
      compareDuration: "3600s",
      fieldMask: "asset.name",
    });
    expect(result).toEqual({ listAssetsResults: [], totalSize: 0 });
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta1/organizations/123/assets");
    expect(url.searchParams.get("filter")).toBe('state="ACTIVE"');
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("pageToken")).toBe("tok");
    expect(url.searchParams.get("orderBy")).toBe("name desc");
    expect(url.searchParams.get("readTime")).toBe("2024-01-01T00:00:00Z");
    expect(url.searchParams.get("compareDuration")).toBe("3600s");
    expect(url.searchParams.get("fieldMask")).toBe("asset.name");
  });

  test("creates a finding with a JSON body and the findingId query", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ name: "organizations/1/sources/2/findings/3" }) }]);
    const client = new SecurityCenterClient({ baseUrl: "https://scc.test", fetch });
    const created = await client.organizationsSourcesFindingsCreate(
      "organizations/1/sources/2",
      { category: "XSS", state: "ACTIVE" },
      { findingId: "finding-1" }
    );
    expect(created).toEqual({ name: "organizations/1/sources/2/findings/3" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ category: "XSS", state: "ACTIVE" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("findingId")).toBe("finding-1");
  });

  test("keeps resource separators while encoding path segments", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ marks: {} }) }]);
    const client = createClient({ baseUrl: "https://scc.test", fetch });
    await client.organizationsSourcesFindingsUpdateSecurityMarks(
      "organizations/123/sources/a b/findings/f1/securityMarks",
      { marks: { team: "blue" } },
      { updateMask: "marks", startTime: "2024-01-01T00:00:00Z" }
    );
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta1/organizations/123/sources/a%20b/findings/f1/securityMarks");
    expect(url.searchParams.get("updateMask")).toBe("marks");
    expect(calls[0]?.method).toBe("PATCH");
  });

  test("rejects traversal and injection in path parameters", () => {
    expect(() => encodePathValue("../admin")).toThrow();
    expect(() => encodePathValue("organizations/../sources")).toThrow();
    expect(() => encodePathValue("a\r\nX-Evil: 1")).toThrow();
    expect(() => encodePathValue("")).toThrow();
    expect(() => buildUrl("https://scc.test", "/v1beta1/{name}", {})).toThrow("Missing path parameter");
    expect(() => buildUrl("file:///etc/passwd", "/v1beta1/{name}", { name: "x" })).toThrow("Unsupported protocol");
  });

  test("retries 503 and honours Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch([
      { status: 503, body: "unavailable", headers: { "retry-after": "0" } },
      { body: JSON.stringify({ sources: [] }) },
    ]);
    const client = createClient({ baseUrl: "https://scc.test", fetch, baseDelayMs: 1 });
    const result = await client.organizationsSourcesList("organizations/123");
    expect(result).toEqual({ sources: [] });
    expect(calls.length).toBe(2);
  });

  test("throws ApiError for a non-retryable failure", async () => {
    const { fetch } = mockFetch([{ status: 404, body: JSON.stringify({ error: { code: 404 } }) }]);
    const client = createClient({ baseUrl: "https://scc.test", fetch, baseDelayMs: 1, maxRetries: 0 });
    const failure = client.organizationsOperationsDelete("organizations/1/operations/missing");
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    try {
      await failure;
    } catch (error) {
      expect((error as ApiError).status).toBe(404);
    }
  });

  test("sends bearer auth, api key and custom headers", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ items: [] }) }]);
    const client = createClient({
      baseUrl: "https://scc.test",
      fetch,
      accessToken: "secret-token",
      apiKey: "k-123",
      headers: { "X-Goog-User-Project": "proj" },
    });
    await client.organizationsSourcesGet("organizations/1/sources/2");
    expect(calls[0]?.headers.get("authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("x-goog-user-project")).toBe("proj");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("key")).toBe("k-123");
  });

  test("rejects CRLF header injection from configuration", () => {
    expect(() => createClient({ accessToken: "abc\r\nX-Evil: 1" })).toThrow();
    expect(() => createClient({ headers: { "X-Test": "a\nb" } })).toThrow();
  });

  test("aborts the request when the timeout elapses", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = createClient({ baseUrl: "https://scc.test", fetch: hanging, timeoutMs: 5, maxRetries: 0 });
    await expect(client.organizationsSourcesFindingsList("organizations/1/sources/-")).rejects.toThrow();
  });
});

describe("MCP server tools", () => {
  test("exposes one tool per endpoint with strict schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    const covered = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(covered.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
    expect(listTools().length).toBe(MCP_TOOLS.length);
  });

  test("invokes the SDK client through a tool handler", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ name: "organizations/1/sources/2" }) }]);
    const context = createToolContext({ baseUrl: "https://scc.test", fetch });
    const result = await callTool("securitycenter_organizationsSourcesGet", { name: "organizations/1/sources/2" }, context);
    expect(result).toEqual({ name: "organizations/1/sources/2" });
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1beta1/organizations/1/sources/2");
  });

  test("forwards IAM policy bodies through the tool registry", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ permissions: ["securitycenter.sources.get"] }) }]);
    const context = createToolContext({ baseUrl: "https://scc.test", fetch });
    const result = await callTool(
      "securitycenter_organizationsSourcesTestIamPermissions",
      { resource: "organizations/1/sources/2", body: { permissions: ["securitycenter.sources.get"] } },
      context
    );
    expect(result).toEqual({ permissions: ["securitycenter.sources.get"] });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.endsWith("/v1beta1/organizations/1/sources/2:testIamPermissions")).toBe(true);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ permissions: ["securitycenter.sources.get"] });
  });

  test("rejects unknown tools and invalid input", async () => {
    const context = createToolContext({ baseUrl: "https://scc.test", fetch: mockFetch([{ body: "{}" }]).fetch });
    await expect(callTool("securitycenter_missing", {}, context)).rejects.toThrow("Unknown MCP tool");
    await expect(
      callTool("securitycenter_organizationsSourcesGet", { name: "" }, context)
    ).rejects.toThrow();
    await expect(
      callTool("securitycenter_organizationsSourcesList", { parent: "organizations/1", extra: 1 }, context)
    ).rejects.toThrow();
  });
});
