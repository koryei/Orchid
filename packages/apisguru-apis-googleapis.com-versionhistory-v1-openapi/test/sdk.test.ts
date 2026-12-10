import { describe, expect, test } from "bun:test";
import path from "node:path";
import {
  ApiError,
  SDK_ENDPOINTS,
  VersionHistoryClient,
  createClient,
  toQuery,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, toolNameFor } from "../src/mcp";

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

const BASE = "https://versionhistory.googleapis.com";

describe("endpoint manifest", () => {
  test("exposes every operation with method, path and operation id", () => {
    expect(SDK_ENDPOINTS).toHaveLength(4);
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /v1/{parent}/channels",
      "GET /v1/{parent}/platforms",
      "GET /v1/{parent}/releases",
      "GET /v1/{parent}/versions",
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "versionhistory.platforms.channels.list",
      "versionhistory.platforms.list",
      "versionhistory.platforms.channels.versions.releases.list",
      "versionhistory.platforms.channels.versions.list",
    ]);
  });

  test("matches 100% of the operations in the OpenAPI specification", async () => {
    const specPath = path.resolve(
      import.meta.dir,
      "../../../specs/valid/apisguru-apis-googleapis.com-versionhistory-v1-openapi.json"
    );
    const doc = (await Bun.file(specPath).json()) as {
      paths: Record<string, Record<string, { operationId?: string } | undefined>>;
    };
    const methods = ["get", "post", "put", "patch", "delete", "head", "options"];
    const expected: string[] = [];
    for (const [endpointPath, item] of Object.entries(doc.paths)) {
      for (const method of methods) {
        if (item[method] && typeof item[method] === "object") {
          expected.push(`${method.toUpperCase()} ${endpointPath}`);
        }
      }
    }
    expect(expected.length).toBeGreaterThan(0);
    expect([...SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)].sort()).toEqual(
      [...expected].sort()
    );
  });
});

describe("VersionHistoryClient", () => {
  test("listPlatforms hits the default base URL and returns typed JSON", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ platforms: [{ name: "chrome/platforms/win", platformType: "WIN" }] })
    );
    const client = new VersionHistoryClient({ fetch });
    const page = await client.listPlatforms("chrome");
    expect(page.platforms?.[0]?.platformType).toBe("WIN");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${BASE}/v1/chrome/platforms`);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listChannels, listVersions and listReleases encode nested parents", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch });
    await client.listChannels("chrome/platforms/win");
    await client.listVersions("chrome/platforms/win/channels/beta");
    await client.listReleases("chrome/platforms/win/channels/beta/versions/84.0.4147.38");
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/v1/chrome/platforms/win/channels",
      "/v1/chrome/platforms/win/channels/beta/versions",
      "/v1/chrome/platforms/win/channels/beta/versions/84.0.4147.38/releases",
    ]);
  });

  test("forwards pagination, filter and ordering query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ releases: [], nextPageToken: "next" }));
    const client = new VersionHistoryClient({ fetch, apiKey: "test-key" });
    await client.listReleases("chrome/platforms/win/channels/stable/versions/84", {
      pageSize: 25,
      pageToken: "abc",
      filter: "channel<=beta, version >= 80",
      orderBy: "starttime asc",
      prettyPrint: true,
      alt: "json",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("pageToken")).toBe("abc");
    expect(url.searchParams.get("filter")).toBe("channel<=beta, version >= 80");
    expect(url.searchParams.get("orderBy")).toBe("starttime asc");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("key")).toBe("test-key");
  });

  test("call() dispatches by operation id and sends bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json({ channels: [] }));
    const client = new VersionHistoryClient({ fetch, accessToken: "token-123" });
    await client.call("versionhistory.platforms.channels.list", {
      path: { parent: "chrome/platforms/linux" },
      query: { pageSize: 5, pageToken: undefined },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/chrome/platforms/linux/channels");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.has("pageToken")).toBe(false);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("toQuery maps typed system parameters to their wire names", () => {
    expect(
      toQuery({ dollarXgafv: "2", accessToken: "a", oauthToken: "b", quotaUser: "q", uploadType: "media" })
    ).toEqual({
      "$.xgafv": "2",
      access_token: "a",
      oauth_token: "b",
      quotaUser: "q",
      uploadType: "media",
    });
    expect(toQuery()).toEqual({});
  });

  test("rejects path traversal, unknown operations and missing parameters", async () => {
    const client = new VersionHistoryClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.listPlatforms("../secret")).rejects.toThrow("Unsafe path parameter");
    await expect(client.listPlatforms("chrome/../secret")).rejects.toThrow("Unsafe path parameter");
    await expect(client.listPlatforms("chrome//win")).rejects.toThrow("Unsafe path parameter");
    await expect(client.listPlatforms("chrome/%2e%2e")).rejects.toThrow("Unsafe path parameter");
    await expect(client.listChannels("")).rejects.toThrow("Empty path parameter");
    expect(() => client.endpoint("versionhistory.nope.nope")).toThrow("Unknown operation");
    expect(() => client.buildUrl("/v1/{parent}/platforms", {})).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects unsupported protocols and keeps requests same-origin", () => {
    expect(() => new VersionHistoryClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/x")).toThrow(
      "Unsupported protocol"
    );
    expect(
      new VersionHistoryClient({ baseUrl: "https://example.test/api" }).buildUrl("/v1/x").toString()
    ).toBe("https://example.test/api/v1/x");
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({ platforms: [] })
    );
    const client = new VersionHistoryClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listPlatforms("chrome")).resolves.toEqual({ platforms: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new VersionHistoryClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listPlatforms("chrome").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx responses and rejects malformed JSON", async () => {
    const notFound = mockFetch(() => json({ error: "missing" }, 404));
    const client = new VersionHistoryClient({ fetch: notFound.fetch, maxRetries: 3 });
    await expect(client.listPlatforms("chrome")).rejects.toThrow("HTTP 404");
    expect(notFound.calls).toHaveLength(1);

    const broken = mockFetch(() => new Response("{not-json", { status: 200 }));
    await expect(
      new VersionHistoryClient({ fetch: broken.fetch, maxRetries: 0 }).listPlatforms("chrome")
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection in custom headers and tokens", async () => {
    const { fetch } = mockFetch(() => json({}));
    await expect(
      new VersionHistoryClient({ fetch, headers: { "X-Bad": "a\r\nInjected: 1" }, maxRetries: 0 }).listPlatforms(
        "chrome"
      )
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    await expect(
      new VersionHistoryClient({ fetch, accessToken: "abc\ndef", maxRetries: 0 }).listPlatforms("chrome")
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new VersionHistoryClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.request("GET", "/v1/{parent}/platforms", { parent: "chrome" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("builds one tool per endpoint with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ path: { parent: "chrome/platforms/win" } }).success).toBe(true);
      expect(tool.inputSchema.safeParse({ path: { parent: "../secret" } }).success).toBe(false);
    }
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(toolNameFor("versionhistory.platforms.channels.versions.releases.list")).toBe(
      "platforms_channels_versions_releases_list"
    );
  });

  test("handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json({ platforms: [{ name: "chrome/platforms/win" }] }));
    const tools = createMcpTools(new VersionHistoryClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "versionhistory.platforms.list");
    if (!tool) {
      throw new Error("platforms list tool missing");
    }
    const result = await tool.handler({ path: { parent: "chrome" }, query: { pageSize: 10 } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"platforms\":[{\"name\":\"chrome/platforms/win\"}]}");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/chrome/platforms");
    expect(url.searchParams.get("pageSize")).toBe("10");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const server = createMcpServer(new VersionHistoryClient({ fetch, maxRetries: 0 }));
    const name = toolNameFor("versionhistory.platforms.list");
    const invalid = await server.callTool(name, { path: { parent: "../secret" } });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const missing = await server.callTool(name, { extra: true });
    expect(missing.isError).toBe(true);
    const failure = await server.callTool(name, { path: { parent: "chrome" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new VersionHistoryClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-versionhistory-v1-openapi");
    expect(server.version).toBe("v1");
  });
});
