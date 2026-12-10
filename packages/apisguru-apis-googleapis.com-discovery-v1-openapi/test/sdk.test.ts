import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DiscoveryClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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

const sampleDirectory = {
  kind: "discovery#directoryList",
  discoveryVersion: "v1",
  items: [
    {
      kind: "discovery#directoryItem",
      id: "discovery:v1",
      name: "discovery",
      version: "v1",
      title: "API Discovery Service",
      description: "Provides information about other Google APIs.",
      discoveryRestUrl: "https://www.googleapis.com/discovery/v1/apis/discovery/v1/rest",
      preferred: true,
    },
  ],
};

const sampleRest = {
  kind: "discovery#restDescription",
  discoveryVersion: "v1",
  id: "discovery:v1",
  name: "discovery",
  version: "v1",
  title: "API Discovery Service",
  rootUrl: "https://www.googleapis.com/",
  servicePath: "discovery/v1/",
  parameters: { alt: { type: "string", location: "query" } },
  methods: {
    list: {
      id: "discovery.apis.list",
      path: "apis",
      httpMethod: "GET",
      description: "Retrieve the list of APIs supported at this endpoint.",
    },
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /apis",
      "GET /apis/{api}/{version}/rest",
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "discovery.apis.list",
      "discovery.apis.getRest",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.method === "GET")).toBe(true);
  });
});

describe("DiscoveryClient", () => {
  test("listApis hits /apis and decodes the directory envelope", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleDirectory));
    const client = new DiscoveryClient({ fetch });
    const directory = await client.listApis();
    expect(directory.kind).toBe("discovery#directoryList");
    expect(directory.items?.[0]?.name).toBe("discovery");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://www.googleapis.com/discovery/v1/apis");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listApis forwards name and preferred query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleDirectory));
    const client = createClient({ fetch });
    await client.listApis({ name: "discovery", preferred: true, prettyPrint: false });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/discovery/v1/apis");
    expect(url.searchParams.get("name")).toBe("discovery");
    expect(url.searchParams.get("preferred")).toBe("true");
    expect(url.searchParams.get("prettyPrint")).toBe("false");
  });

  test("getRest encodes api and version into the rest path", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleRest));
    const client = new DiscoveryClient({ fetch });
    const rest = await client.getRest({ api: "discovery", version: "v1" });
    expect(rest.id).toBe("discovery:v1");
    expect(rest.methods?.list?.httpMethod).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/discovery/v1/apis/discovery/v1/rest");
  });

  test("getRest forwards common query parameters and the configured API key", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleRest));
    const client = new DiscoveryClient({ fetch, apiKey: "SECRET_KEY" });
    await client.getRest({ api: "drive", version: "v3", alt: "json", quotaUser: "tester" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/discovery/v1/apis/drive/v3/rest");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("quotaUser")).toBe("tester");
    expect(url.searchParams.get("key")).toBe("SECRET_KEY");
  });

  test("rejects path traversal in path parameters", async () => {
    const client = new DiscoveryClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getRest({ api: "../secret", version: "v1" })).rejects.toThrow(
      "Unsafe path parameter"
    );
    await expect(client.getRest({ api: "a/b", version: "v1" })).rejects.toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/apis/{api}/{version}/rest", { api: "drive" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects unsupported protocols and keeps the base path", () => {
    expect(() => new DiscoveryClient({ baseUrl: "ftp://example.test" }).buildUrl("/apis")).toThrow(
      "Unsupported protocol"
    );
    const client = new DiscoveryClient({ baseUrl: "https://example.test/discovery/v1" });
    expect(client.buildUrl("/apis").toString()).toBe("https://example.test/discovery/v1/apis");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(sampleDirectory)
    );
    const client = new DiscoveryClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listApis()).resolves.toMatchObject({ kind: "discovery#directoryList" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new DiscoveryClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listApis().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "missing" }, 404));
    const client = new DiscoveryClient({ fetch, maxRetries: 3 });
    await expect(client.getRest({ api: "nope", version: "v0" })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new DiscoveryClient({ fetch, maxRetries: 0 });
    await expect(client.listApis()).rejects.toThrow("Malformed JSON response");
  });

  test("forwards custom headers and aborts via the caller signal", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new DiscoveryClient({
      fetch: fetchImpl,
      headers: { "X-Trace": "abc" },
      maxRetries: 0,
    });
    await expect(client.listApis({}, { signal: controller.signal })).rejects.toThrow("aborted");
    expect(seen[0]?.get("X-Trace")).toBe("abc");
  });

  test("rejects CRLF header injection", async () => {
    const client = new DiscoveryClient({
      fetch: mockFetch(() => json(sampleDirectory)).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.listApis()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_apis handler executes the SDK call and serialises the result", async () => {
    const { fetch } = mockFetch(() => json(sampleDirectory));
    const tools = createMcpTools(new DiscoveryClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_apis");
    if (!tool) {
      throw new Error("list_apis tool missing");
    }
    const result = await tool.handler({ preferred: true });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toMatchObject({
      kind: "discovery#directoryList",
    });
  });

  test("get_rest_description validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "nope" }, 401));
    const server = createMcpServer(new DiscoveryClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_rest_description", { api: "discovery" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const injected = await server.callTool("get_rest_description", {
      api: "discovery",
      version: "../secret",
    });
    expect(injected.isError).toBe(true);
    const failure = await server.callTool("get_rest_description", {
      api: "discovery",
      version: "v1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("get_rest_description returns the rest description on success", async () => {
    const { fetch } = mockFetch(() => json(sampleRest));
    const server = createMcpServer(new DiscoveryClient({ fetch }));
    const ok = await server.callTool("get_rest_description", {
      api: "discovery",
      version: "v1",
      alt: "json",
    });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(ok.content[0]?.text ?? "{}")).toMatchObject({ id: "discovery:v1" });
    const rejected = await server.callTool("get_rest_description", {
      api: "discovery",
      version: "v1",
      alt: "xml",
    });
    expect(rejected.isError).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new DiscoveryClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-discovery-v1-openapi");
    expect(server.version).toBe("v1");
  });
});
