import { describe, expect, test } from "bun:test";
import {
  ApiError,
  FishEyeClient,
  SDK_ENDPOINTS,
  createClient,
  fillPath,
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(16);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(16);
    expect(keys).toContain("GET /rest-service-fe/repositories-v1");
    expect(keys).toContain("POST /rest-service-fe/commit-graph-v1/details/{repository}");
    expect(keys).toContain(
      "GET /rest-service-fe/revisionData-v1/changeset/{repository}/{csid}"
    );
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });

  test("fillPath substitutes placeholders keeping slash separators", () => {
    expect(
      fillPath("/rest-service-fe/repositories-v1/{repository}", { repository: "DEMO" })
    ).toBe("/rest-service-fe/repositories-v1/DEMO");
    expect(
      fillPath("/rest-service-fe/revisionData-v1/changeset/{repository}/{csid}", {
        repository: "DEMO",
        csid: "42",
      })
    ).toBe("/rest-service-fe/revisionData-v1/changeset/DEMO/42");
    expect(
      fillPath("/rest-service-fe/revisionData-v1/pathList/{repository}", {
        repository: "a b/c",
      })
    ).toBe("/rest-service-fe/revisionData-v1/pathList/a%20b/c");
    expect(() => fillPath("/{repository}", {})).toThrow("Missing path parameter: repository");
  });
});

describe("FishEyeClient", () => {
  test("getAllRepositories calls the repositories endpoint with a GET", async () => {
    const payload = [{ key: "DEMO", name: "Demo repository" }];
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new FishEyeClient({ fetch });
    await expect(client.getAllRepositories()).resolves.toEqual(payload);
    expect(calls[0]?.url).toBe("http://fisheye.local/context/rest-service-fe/repositories-v1");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("findSliceData forwards branch, id, direction and size query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ slice: [] }));
    const client = createClient({ fetch });
    await client.findSliceData("DEMO", { branch: "main", id: "100", direction: "after", size: 25 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/context/rest-service-fe/commit-graph-v1/slice/DEMO"
    );
    expect(url.searchParams.get("branch")).toBe("main");
    expect(url.searchParams.get("id")).toBe("100");
    expect(url.searchParams.get("direction")).toBe("after");
    expect(url.searchParams.get("size")).toBe("25");
  });

  test("getChangeset builds both path segments", async () => {
    const { fetch, calls } = mockFetch(() => json({ csid: "42" }));
    const client = new FishEyeClient({ fetch });
    await expect(client.getChangeset("DEMO", "42")).resolves.toEqual({ csid: "42" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/context/rest-service-fe/revisionData-v1/changeset/DEMO/42"
    );
  });

  test("getReviewsForChangeset sends a JSON POST body with content type", async () => {
    const { fetch, calls } = mockFetch(() => json({ reviews: [] }));
    const client = new FishEyeClient({ fetch });
    await client.getReviewsForChangeset("DEMO", { csids: ["42"] });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify({ csids: ["42"] }));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/context/rest-service-fe/search-v1/reviewsForChangeset/DEMO"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new FishEyeClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getQuery("DEMO", { query: "select *" })).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError for non-retryable failures without retrying", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "not found" }, 404));
    const client = new FishEyeClient({ fetch, maxRetries: 3 });
    const error = await client.getRepositoryInfo("MISSING").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ message: "not found" });
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON and unsafe base URLs", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new FishEyeClient({ fetch, maxRetries: 0 });
    await expect(client.getAllRepositories()).rejects.toThrow("Malformed JSON response");
    expect(() => new FishEyeClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new FishEyeClient({ fetch, headers: { "X-Bad": "a\r\nb" }, maxRetries: 0 });
    await expect(client.getAllRepositories()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(16);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(16);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected_field: true }).success).toBe(false);
    }
  });

  test("tool names are unique and every operationId is represented", () => {
    expect(new Set(MCP_TOOLS.map((t) => t.name)).size).toBe(16);
    const operationIds = MCP_TOOLS.map((t) => t.operationId);
    expect(operationIds).toContain("getChangesetsForText");
    expect(operationIds).toContain("getReviewsForChangesets");
  });

  test("get_all_repositories handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json([{ key: "DEMO" }]));
    const tools = createMcpTools(new FishEyeClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_all_repositories");
    if (!tool) {
      throw new Error("get_all_repositories tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('[{"key":"DEMO"}]');
    expect(calls[0]?.url).toBe("http://fisheye.local/context/rest-service-fe/repositories-v1");
  });

  test("get_changeset validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "boom" }, 500));
    const server = createMcpServer(new FishEyeClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_changeset", { repository: "DEMO" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_changeset", { repository: "DEMO", csid: "42" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new FishEyeClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(16);
    expect(server.name).toBe("apisguru-apis-fisheye.local-1.0.0-swagger");
  });
});
