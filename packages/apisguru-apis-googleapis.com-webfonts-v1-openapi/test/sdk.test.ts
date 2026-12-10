import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  WebfontsClient,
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

const sampleList = {
  kind: "webfonts#webfontList",
  items: [
    {
      kind: "webfonts#webfont",
      family: "Roboto",
      category: "sans-serif",
      variants: ["regular", "700"],
      subsets: ["latin", "greek"],
      version: "v30",
      lastModified: "2023-01-01",
      files: { regular: "https://fonts.gstatic.com/s/roboto/v30/KFOmCnqEu92Fr1Mu4mxK.ttf" },
      menu: "https://fonts.gstatic.com/s/roboto/v30/menu.ttf",
      axes: [{ tag: "wght", start: 100, end: 900 }],
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual(["GET /v1/webfonts"]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("webfonts.webfonts.list");
  });
});

describe("WebfontsClient", () => {
  test("listWebfonts hits /v1/webfonts and decodes the font list", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleList));
    const client = new WebfontsClient({ fetch });
    const result = await client.listWebfonts();
    expect(result.kind).toBe("webfonts#webfontList");
    expect(result.items?.[0]?.family).toBe("Roboto");
    expect(result.items?.[0]?.axes?.[0]?.tag).toBe("wght");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://webfonts.googleapis.com/v1/webfonts");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("serializes repeated and scalar query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ items: [] }));
    const client = createClient({ fetch });
    await client.listWebfonts({
      capability: ["WOFF2", "VF"],
      family: ["Roboto", "Lato"],
      sort: "POPULARITY",
      subset: "latin",
      key: "test-key",
      prettyPrint: true,
      alt: "json",
      quotaUser: "worker-1",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.getAll("capability")).toEqual(["WOFF2", "VF"]);
    expect(url.searchParams.getAll("family")).toEqual(["Roboto", "Lato"]);
    expect(url.searchParams.get("sort")).toBe("POPULARITY");
    expect(url.searchParams.get("subset")).toBe("latin");
    expect(url.searchParams.get("key")).toBe("test-key");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("quotaUser")).toBe("worker-1");
  });

  test("maps snake_case wire parameters from the camelCase options", async () => {
    const { fetch, calls } = mockFetch(() => json({ items: [] }));
    const client = new WebfontsClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.listWebfonts({
      xgafv: "2",
      accessToken: "a-token",
      oauthToken: "o-token",
      uploadProtocol: "raw",
      uploadType: "media",
      callback: "cb",
      fields: "items(family)",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/v1/webfonts");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
    expect(url.searchParams.get("access_token")).toBe("a-token");
    expect(url.searchParams.get("oauth_token")).toBe("o-token");
    expect(url.searchParams.get("upload_protocol")).toBe("raw");
    expect(url.searchParams.get("uploadType")).toBe("media");
    expect(url.searchParams.get("callback")).toBe("cb");
    expect(url.searchParams.get("fields")).toBe("items(family)");
  });

  test("omits empty query values from the request URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ items: [] }));
    const client = new WebfontsClient({ fetch });
    await client.listWebfonts({ subset: "", family: [] });
    expect(new URL(calls[0]?.url ?? "").search).toBe("");
  });

  test("rejects unsupported protocols and resolves relative base paths", () => {
    expect(() => new WebfontsClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/webfonts")).toThrow(
      "Unsupported protocol"
    );
    const client = new WebfontsClient({ baseUrl: "https://example.test" });
    expect(client.buildUrl("/v1/webfonts").toString()).toBe("https://example.test/v1/webfonts");
    expect(() => client.buildUrl("/v1/{resource}", {})).toThrow("Missing required path parameter");
  });

  test("rejects path traversal in path parameters", () => {
    const client = new WebfontsClient();
    expect(() => client.buildUrl("/v1/{resource}", { resource: "../secret" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/v1/{resource}", { resource: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/v1/{resource}", { resource: "" })).toThrow("Empty path parameter");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ items: [] })
    );
    const client = new WebfontsClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listWebfonts()).resolves.toEqual({ items: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new WebfontsClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listWebfonts().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 403));
    const client = new WebfontsClient({ fetch, maxRetries: 3 });
    await expect(client.listWebfonts()).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new WebfontsClient({ fetch, maxRetries: 0 });
    await expect(client.listWebfonts()).rejects.toThrow("Malformed JSON response");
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
    const client = new WebfontsClient({ fetch: fetchImpl, headers: { "X-Trace": "abc" }, maxRetries: 0 });
    await expect(client.listWebfonts({}, { signal: controller.signal })).rejects.toThrow("aborted");
    expect(seen[0]?.get("X-Trace")).toBe("abc");
  });

  test("rejects CRLF header injection", async () => {
    const client = new WebfontsClient({
      fetch: mockFetch(() => json({ items: [] })).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.listWebfonts()).rejects.toThrow("Invalid CRLF sequence in header value");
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

  test("webfonts_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleList));
    const tools = createMcpTools(new WebfontsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "webfonts_list");
    if (!tool) {
      throw new Error("webfonts_list tool missing");
    }
    const result = await tool.handler({ sort: "ALPHA", family: ["Roboto"] });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").items[0].family).toBe("Roboto");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/webfonts");
    expect(url.searchParams.get("sort")).toBe("ALPHA");
    expect(url.searchParams.get("family")).toBe("Roboto");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "nope" }, 401));
    const server = createMcpServer(new WebfontsClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("webfonts_list", { sort: "NOT_A_SORT" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("webfonts_list", { subset: "latin" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new WebfontsClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-webfonts-v1-openapi");
    expect(server.version).toBe("v1");
  });
});
