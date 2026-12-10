import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { VimeoClient, VimeoApiError, SDK_ENDPOINTS, buildUrl } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool, pathTemplateParams } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/**
 * Stateful mock HTTP transport: records every call and replays a scripted
 * sequence of responses so retry/backoff behaviour can be asserted.
 */
function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: { maxRetries?: number; baseDelayMs?: number } = {}
): VimeoClient {
  return new VimeoClient({
    baseUrl: "https://api.vimeo.com",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

describe("VimeoClient", () => {
  test("issues a bearer-authenticated GET on a templated path", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { uri: "/videos/258684937", name: "Demo" }));
    const client = makeClient(fetch);
    const video = await client.request<{ name: string }>("GET", "/videos/{video_id}", {
      pathParams: { video_id: 258684937 },
    });
    expect(video.name).toBe("Demo");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://api.vimeo.com/videos/258684937");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("serializes query parameters and skips undefined values", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, []));
    const client = makeClient(fetch);
    await client.request("GET", "/videos/{video_id}/comments", {
      pathParams: { video_id: 1 },
      query: { page: 2, per_page: 10, direction: undefined, sort: "date" },
    });
    expect(calls[0]?.url).toBe("https://api.vimeo.com/videos/1/comments?page=2&per_page=10&sort=date");
  });

  test("sends a JSON body for write operations", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { uri: "/projects/12345" }));
    const client = makeClient(fetch);
    const project = await client.request<{ uri: string }>("POST", "/me/projects", { body: { name: "Rough cuts" } });
    expect(project.uri).toBe("/projects/12345");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ name: "Rough cuts" });
  });

  test("tolerates an empty 204 No Content response", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await expect(client.request("DELETE", "/videos/{video_id}", { pathParams: { video_id: 5 } })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { error: "unavailable" }) : jsonResponse(200, [{ uri: "/tags/awesome" }])
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const tags = await client.request<unknown[]>("GET", "/videos/{video_id}/tags", { pathParams: { video_id: 1 } });
    expect(tags).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 response", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { error: "slow down" }, { "Retry-After": "1" })
        : jsonResponse(200, { ok: true })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const result = await client.request<{ ok: boolean }>("GET", "/me");
    expect(result.ok).toBe(true);
    expect(calls).toHaveLength(2);
  });

  test("surfaces a VimeoApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { error: "No such video exists.", developer_message: "missing", error_code: 5000 })
    );
    const client = makeClient(fetch);
    const err = await client.request("GET", "/videos/{video_id}", { pathParams: { video_id: 9 } }).catch((e: unknown) => e);
    expect(err instanceof VimeoApiError).toBe(true);
    const apiError = err as VimeoApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error_code: number }).error_code).toBe(5000);
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new VimeoClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.request("GET", "/me");
    await client.request("GET", "/me");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("aborts a request that exceeds the timeout", async () => {
    const hangingFetch = ((_input: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      })) as typeof globalThis.fetch;
    const client = new VimeoClient({ fetch: hangingFetch, maxRetries: 0, timeoutMs: 5 });
    await expect(client.request("GET", "/me")).rejects.toThrow("aborted");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl("https://api.vimeo.com", "/users/{user_id}/videos", { user_id: "staff picks" }, { page: 1, query: undefined });
    expect(url).toBe("https://api.vimeo.com/users/staff%20picks/videos?page=1");
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://api.vimeo.com", "/users/{user_id}", { user_id: "../admin" })).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://api.vimeo.com", "/users/{user_id}")).toThrow("Missing required path parameter");
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/me")).toThrow();
  });

  test("does not allow CRLF injection through query values", () => {
    const url = buildUrl("https://api.vimeo.com", "/me", undefined, { q: "a\r\nX-Injected: 1" });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
    expect(MCP_TOOLS_BY_NAME.size).toBe(MCP_TOOLS.length);
  });

  test("get_video handler reaches the SDK client with path parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { uri: "/videos/258684937" }));
    const client = makeClient(fetch);
    const result = await callMcpTool("get_video", { video_id: 258684937 }, client);
    expect(result).toEqual({ uri: "/videos/258684937" });
    expect(calls[0]?.url).toBe("https://api.vimeo.com/videos/258684937");
  });

  test("create_project handler forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, { uri: "/projects/1", name: "Rough cuts" }));
    const client = makeClient(fetch);
    const result = await callMcpTool("create_project_alt1", { body: { name: "Rough cuts" } }, client);
    expect(result).toEqual({ uri: "/projects/1", name: "Rough cuts" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://api.vimeo.com/me/projects");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ name: "Rough cuts" });
  });

  test("query parameters reach the request URL", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, []));
    const client = makeClient(fetch);
    await callMcpTool("search_videos", { query: { query: "staff picks", page: 2 } }, client);
    expect(calls[0]?.url).toBe("https://api.vimeo.com/videos?query=staff+picks&page=2");
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_video");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ video_id: 1, extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ video_id: 1 }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });

  test("parameterless operations accept an empty argument object", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { uri: "/" }));
    const client = makeClient(fetch);
    const result = await callMcpTool("get_endpoints", {}, client);
    expect(result).toEqual({ uri: "/" });
    expect(calls[0]?.url).toBe("https://api.vimeo.com/");
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/")).toBe(true);
      expect(["GET", "POST", "PATCH", "DELETE", "PUT"]).toContain(ep.method);
    }
  });

  test("pathTemplateParams extracts unique template variables", () => {
    expect(pathTemplateParams("/users/{user_id}/albums/{album_id}/videos/{video_id}")).toEqual([
      "user_id",
      "album_id",
      "video_id",
    ]);
    expect(pathTemplateParams("/me/videos")).toEqual([]);
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(here.endsWith(path.join("packages", "apisguru-apis-vimeo.com-3.4-openapi", "test"))).toBe(true);
  });
});
