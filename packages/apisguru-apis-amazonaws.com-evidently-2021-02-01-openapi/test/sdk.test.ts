import { describe, expect, test } from "bun:test";
import { ApiError, EvidentlyClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const EXPECTED_ENDPOINTS = 38;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(EXPECTED_ENDPOINTS);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(EXPECTED_ENDPOINTS);
    expect(keys).toContain("GET /projects/{project}/experiments");
    expect(keys).toContain("DELETE /tags/{resourceArn}#tagKeys");
    expect(keys).toContain("GET /segments/{segment}/references#type");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("EvidentlyClient", () => {
  test("builds the regional endpoint from the region option", () => {
    const client = new EvidentlyClient({ region: "eu-west-1" });
    expect(client.baseUrl).toBe("https://evidently.eu-west-1.amazonaws.com");
    expect(new EvidentlyClient().baseUrl).toBe("https://evidently.us-east-1.amazonaws.com");
  });

  test("listProjects sends query params and decodes JSON", async () => {
    const { fetch, calls } = mockFetch(() => json({ projects: [], nextToken: "abc" }));
    const client = new EvidentlyClient({ fetch });
    const result = await client.listProjects({ maxResults: 10, nextToken: "prev" });
    expect(result).toEqual({ projects: [], nextToken: "abc" });
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe("/projects");
    expect(url.searchParams.get("maxResults")).toBe("10");
    expect(url.searchParams.get("nextToken")).toBe("prev");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createProject posts a JSON body with content type", async () => {
    const { fetch, calls } = mockFetch(() => json({ project: { name: "demo" } }));
    const client = createClient({ fetch });
    const result = await client.createProject({ name: "demo" });
    expect(result).toEqual({ project: { name: "demo" } });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "demo" });
  });

  test("path parameters are encoded and filled", async () => {
    const { fetch, calls } = mockFetch(() => json({ feature: { name: "checkout" } }));
    const client = new EvidentlyClient({ fetch });
    await client.getFeature("my project", "check out");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/projects/my%20project/features/check%20out");
  });

  test("missing path parameters are rejected before any request", () => {
    const client = new EvidentlyClient({ fetch: mockFetch(() => json({})).fetch });
    const params: Record<string, string> = {};
    expect(() => client.buildUrl("/projects/{project}", params)).toThrow("Missing path parameter: project");
  });

  test("untagResource appends repeated tagKeys query values", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new EvidentlyClient({ fetch });
    const arn = "arn:aws:evidently:us-east-1:1:project/demo";
    await client.untagResource(arn, ["env", "team"]);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("DELETE");
    expect(decodeURIComponent(url.pathname)).toBe(`/tags/${arn}`);
    expect(url.searchParams.getAll("tagKeys")).toEqual(["env", "team"]);
    expect(url.hash).toBe("");
  });

  test("listSegmentReferences forwards the required type query", async () => {
    const { fetch, calls } = mockFetch(() => json({ referencedBy: [] }));
    const client = new EvidentlyClient({ fetch });
    await client.listSegmentReferences("seg-1", "LAUNCH", { maxResults: 5 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/segments/seg-1/references");
    expect(url.searchParams.get("type")).toBe("LAUNCH");
    expect(url.searchParams.get("maxResults")).toBe("5");
  });

  test("retries 429 responses honouring Retry-After", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ projects: [] })
    );
    const client = new EvidentlyClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listProjects()).resolves.toEqual({ projects: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unavailable" }, 503));
    const client = new EvidentlyClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getProject("demo").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "denied" }, 403));
    const client = new EvidentlyClient({ fetch, maxRetries: 3 });
    await expect(client.getSegment("seg")).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new EvidentlyClient({ fetch, maxRetries: 0 });
    await expect(client.listSegments()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new EvidentlyClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listProjects({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols", () => {
    const client = new EvidentlyClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/projects")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const injected = new EvidentlyClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Test": "value\r\nInjected: 1" },
    });
    expect(() => injected.buildUrl("/projects")).not.toThrow();
    await expect(injected.listProjects()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(EXPECTED_ENDPOINTS);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(EXPECTED_ENDPOINTS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_project handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ project: { name: "demo" } }));
    const tools = createMcpTools(new EvidentlyClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_project");
    if (!tool) {
      throw new Error("get_project tool missing");
    }
    const result = await tool.handler({ project: "demo" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"project":{"name":"demo"}}');
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/projects/demo");
  });

  test("create_project handler forwards the validated body", async () => {
    const { fetch, calls } = mockFetch(() => json({ project: { arn: "arn:1" } }));
    const server = createMcpServer(new EvidentlyClient({ fetch }));
    const result = await server.callTool("create_project", { name: "demo", description: "test project" });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "demo", description: "test project" });
  });

  test("invalid input and HTTP failures are reported as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad request" }, 400));
    const server = createMcpServer(new EvidentlyClient({ fetch }));
    const invalid = await server.callTool("evaluate_feature", { project: "demo", feature: "f" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("evaluate_feature", {
      project: "demo",
      feature: "f",
      entityId: "user-1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new EvidentlyClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(EXPECTED_ENDPOINTS);
  });
});
