import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const PARENT = "projects/demo/locations/global";

describe("SDK endpoint manifest", () => {
  test("covers all 30 OpenAPI operations exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(30);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(30);
    expect(keys).toContain("POST /v1/{group}:addAssets");
    expect(keys).toContain("DELETE /v1/{name}");
    expect(keys).toContain("GET /v1/{name}/operations");
    expect(keys).toContain("POST /v1/{parent}/assets:reportAssetFrames");
    expect(keys).toContain("GET /v1/{parent}/reportConfigs");
    expect(keys).toContain("POST /v1/{parent}/sources");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.includes("migrationcenter."))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("sourcesList issues GET with query params and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json({ sources: [], nextPageToken: "n1" }));
    const client = new OrchidClient({ fetch, accessToken: "tok" });
    const page = await client.sourcesList(PARENT, { pageSize: 5, filter: "name:x", orderBy: "name" });
    expect(page.nextPageToken).toBe("n1");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://migrationcenter.googleapis.com");
    expect(url.pathname).toBe("/v1/projects/demo/locations/global/sources");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("filter")).toBe("name:x");
    expect(url.searchParams.get("orderBy")).toBe("name");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("groupsCreate sends a JSON body and encoded parent path", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/1", done: false }));
    const client = createClient({ fetch });
    const op = await client.groupsCreate(PARENT, { displayName: "g" }, { groupId: "grp-1" });
    expect(op.name).toBe("operations/1");
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname).toBe("/v1/projects/demo/locations/global/groups");
    expect(url.searchParams.get("groupId")).toBe("grp-1");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ displayName: "g" });
  });

  test("sourcesDelete uses DELETE without a body and forwards requestId", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/2", done: true }));
    const client = new OrchidClient({ fetch });
    await client.deleteSource("projects/demo/locations/global/sources/s1", { requestId: "rid" });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("DELETE");
    expect(url.pathname).toBe("/v1/projects/demo/locations/global/sources/s1");
    expect(url.searchParams.get("requestId")).toBe("rid");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("updateSource uses PATCH with body and updateMask", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/3" }));
    const client = new OrchidClient({ fetch });
    await client.updateSource("projects/demo/locations/global/sources/s1", { priority: 2 }, { updateMask: "priority" });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PATCH");
    expect(url.searchParams.get("updateMask")).toBe("priority");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ priority: 2 });
  });

  test("action-style paths keep the colon suffix", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch });
    await client.runImportJob("projects/demo/locations/global/importJobs/j1", { requestId: "r" });
    await client.assetsReportAssetFrames(PARENT, { framesData: [] }, { source: "s" });
    const first = new URL(calls[0]?.url ?? "");
    const second = new URL(calls[1]?.url ?? "");
    expect(first.pathname).toBe("/v1/projects/demo/locations/global/importJobs/j1:run");
    expect(second.pathname).toBe("/v1/projects/demo/locations/global/assets:reportAssetFrames");
    expect(second.searchParams.get("source")).toBe("s");
  });

  test("retries 429 honouring Retry-After then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ locations: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.locationsList("projects/demo");
    expect(result.locations).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList("projects/demo").catch((err: unknown) => err);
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
    await expect(client.assetsList(PARENT)).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.groupsList(PARENT)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.sourcesList(PARENT, {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and missing path params", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/x")).toThrow("Unsupported protocol");
    const ok = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => ok.getErrorFrame("")).toThrow("Missing required path parameter");
  });

  test("apiKey is appended as the key query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, apiKey: "k-123" });
    await client.operationsCancel("operations/1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("key")).toBe("k-123");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(30);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(30);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("sources_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ sources: [{ name: "s1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "sources_list");
    if (!tool) {
      throw new Error("sources_list tool missing");
    }
    const result = await tool.handler({ parent: PARENT, pageSize: 1 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ sources: [{ name: "s1" }] });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("pageSize")).toBe("1");
  });

  test("groups_create handler forwards the body and validates input", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/9" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("groups_create", { parent: PARENT, body: { displayName: "g" }, groupId: "g1" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ displayName: "g" });
    const invalid = await server.callTool("groups_create", { parent: PARENT });
    expect(invalid.isError).toBe(true);
  });

  test("HTTP failures surface as tool errors with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ message: "denied" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("import_jobs_run", { name: "projects/demo/locations/global/importJobs/j" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools matches tool count", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(30);
  });
});
