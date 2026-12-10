import { describe, expect, test } from "bun:test";
import {
  ResilienceHubApiError,
  ResilienceHubClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type FetchLike = typeof globalThis.fetch;

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, init, calls.length);
  }) as FetchLike;
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const APP_ARN = "arn:aws:resiliencehub:us-east-1:123456789012:app/abc";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toHaveLength(54);
    expect(keys).toContain("POST /create-app");
    expect(keys).toContain("GET /list-apps");
    expect(keys).toContain("GET /tags/{resourceArn}");
    expect(keys).toContain("POST /tags/{resourceArn}");
    expect(keys).toContain("DELETE /tags/{resourceArn}#tagKeys");
    expect(keys).toContain("GET /list-recommendation-templates#assessmentArn");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("ResilienceHubClient", () => {
  test("createApp posts the JSON body to /create-app", async () => {
    const { fetch, calls } = mockFetch(() => json({ app: { appArn: APP_ARN } }));
    const client = new ResilienceHubClient({ fetch });
    const result = await client.createApp({ name: "payments-app" });
    expect(result).toEqual({ app: { appArn: APP_ARN } });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://resiliencehub.us-east-1.amazonaws.com/create-app");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBe(JSON.stringify({ name: "payments-app" }));
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
  });

  test("listApps sends query parameters on GET /list-apps", async () => {
    const { fetch, calls } = mockFetch(() => json({ appSummaries: [] }));
    const client = createClient({ fetch, region: "eu-west-1" });
    const result = await client.listApps({ maxResults: 5, name: "payments-app" });
    expect(result).toEqual({ appSummaries: [] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://resiliencehub.eu-west-1.amazonaws.com");
    expect(url.pathname).toBe("/list-apps");
    expect(url.searchParams.get("maxResults")).toBe("5");
    expect(url.searchParams.get("name")).toBe("payments-app");
    expect(calls[0]?.method).toBe("GET");
  });

  test("describeApp encodes the ARN path and returns the app", async () => {
    const { fetch, calls } = mockFetch(() => json({ app: { appArn: APP_ARN } }));
    const client = new ResilienceHubClient({ fetch });
    const result = await client.describeApp({ appArn: APP_ARN });
    expect(result).toEqual({ app: { appArn: APP_ARN } });
    expect(calls[0]?.url).toBe("https://resiliencehub.us-east-1.amazonaws.com/describe-app");
    expect(calls[0]?.body).toBe(JSON.stringify({ appArn: APP_ARN }));
  });

  test("listTagsForResource encodes the resource ARN in the path", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: { env: "prod" } }));
    const client = new ResilienceHubClient({ fetch });
    const result = await client.listTagsForResource(APP_ARN);
    expect(result).toEqual({ tags: { env: "prod" } });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/tags/${encodeURIComponent(APP_ARN)}`);
    expect(calls[0]?.method).toBe("GET");
  });

  test("tagResource posts a tag map and untagResource deletes tag keys", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ResilienceHubClient({ fetch });
    await client.tagResource(APP_ARN, { tags: { env: "prod" } });
    await client.untagResource(APP_ARN, ["env", "team"]);
    expect(calls).toHaveLength(2);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBe(JSON.stringify({ tags: { env: "prod" } }));
    expect(calls[1]?.method).toBe("DELETE");
    const url = new URL(calls[1]?.url ?? "");
    expect(url.pathname).toBe(`/tags/${encodeURIComponent(APP_ARN)}`);
    expect(url.searchParams.getAll("tagKeys")).toEqual(["env", "team"]);
  });

  test("retries throttling responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ __type: "ThrottlingException" }, 429, { "Retry-After": "0" })
        : json({ appSummaries: [] })
    );
    const client = new ResilienceHubClient({ fetch, maxRetries: 2, baseDelayMs: 1 });
    await expect(client.listApps()).resolves.toEqual({ appSummaries: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ResilienceHubApiError once exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ __type: "InternalServerException" }, 503));
    const client = new ResilienceHubClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    const error = await client.describeApp({ appArn: APP_ARN }).catch((err: unknown) => err);
    expect(error instanceof ResilienceHubApiError).toBe(true);
    if (error instanceof ResilienceHubApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ __type: "InternalServerException" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ __type: "ResourceNotFoundException" }, 404));
    const client = new ResilienceHubClient({ fetch, maxRetries: 3 });
    await expect(client.describeApp({ appArn: APP_ARN })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects cross-origin base URLs", () => {
    const client = new ResilienceHubClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/list-apps")).toThrow();
  });

  test("aborts through a caller-provided signal", async () => {
    const controller = new AbortController();
    const fetchImpl = ((_input: string | URL | Request, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      })) as FetchLike;
    const client = new ResilienceHubClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listApps({}, { signal: controller.signal })).rejects.toThrow("aborted");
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

  test("create_app handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ app: { appArn: APP_ARN } }));
    const tools = createMcpTools(new ResilienceHubClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "create_app");
    if (!tool) {
      throw new Error("create_app tool missing");
    }
    const result = await tool.handler({ body: { name: "payments-app" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ app: { appArn: APP_ARN } }));
    expect(calls[0]?.url.endsWith("/create-app")).toBe(true);
  });

  test("list_apps handler forwards query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ appSummaries: [] }));
    const server = createMcpServer(new ResilienceHubClient({ fetch }));
    const result = await server.callTool("list_apps", { query: { maxResults: 2 } });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("maxResults")).toBe("2");
  });

  test("tag_resource handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ __type: "AccessDeniedException" }, 403));
    const server = createMcpServer(new ResilienceHubClient({ fetch }));
    const invalid = await server.callTool("tag_resource", { resourceArn: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("tag_resource", {
      resourceArn: APP_ARN,
      body: { tags: { env: "prod" } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new ResilienceHubClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
