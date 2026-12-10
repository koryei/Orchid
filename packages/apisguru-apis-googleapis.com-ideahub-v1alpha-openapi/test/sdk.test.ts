import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { IdeaHubApiError, IdeaHubClient, SDK_ENDPOINTS, buildUrl } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/** Stateful mock HTTP transport: records calls and replays scripted responses. */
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
): IdeaHubClient {
  return new IdeaHubClient({
    baseUrl: "https://ideahub.googleapis.com",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const PROPERTY_PARENT = "platforms/contentOwner/properties/property1";

describe("IdeaHubClient", () => {
  test("listIdeas issues a bearer-authenticated GET with query parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { ideas: [{ name: "ideas/1", text: "hi" }] }));
    const client = makeClient(fetch);
    const result = await client.listIdeas({ pageSize: 25, filter: "saved(true)", orderBy: "name" });
    expect(result.ideas).toHaveLength(1);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(String(calls[0]?.url));
    expect(url.origin).toBe("https://ideahub.googleapis.com");
    expect(url.pathname).toBe("/v1alpha/ideas");
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("filter")).toBe("saved(true)");
    expect(url.searchParams.get("orderBy")).toBe("name");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("listIdeasForParent preserves slashes in the parent resource name", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { ideas: [], nextPageToken: "next" }));
    const client = makeClient(fetch);
    const result = await client.listIdeasForParent(PROPERTY_PARENT, { pageToken: "abc" });
    expect(result.nextPageToken).toBe("next");
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe(`/v1alpha/${PROPERTY_PARENT}/ideas`);
    expect(url.searchParams.get("pageToken")).toBe("abc");
  });

  test("listAvailableLocales returns the locale page", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { availableLocales: [{ locale: "en-US", name: `${PROPERTY_PARENT}/locales/en-US` }] })
    );
    const client = makeClient(fetch);
    const result = await client.listAvailableLocales(PROPERTY_PARENT, { pageSize: 100 });
    expect(result.availableLocales?.[0]?.locale).toBe("en-US");
    expect(new URL(String(calls[0]?.url)).pathname).toBe(`/v1alpha/${PROPERTY_PARENT}/locales`);
  });

  test("createIdeaActivity posts a JSON body and returns the created entry", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { name: `${PROPERTY_PARENT}/ideaActivities/1`, type: "POST_PUBLISHED" })
    );
    const client = makeClient(fetch);
    const created = await client.createIdeaActivity(PROPERTY_PARENT, {
      ideas: ["ideas/1"],
      type: "POST_PUBLISHED",
      uri: "https://example.test/post/1",
    });
    expect(created.type).toBe("POST_PUBLISHED");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      ideas: ["ideas/1"],
      type: "POST_PUBLISHED",
      uri: "https://example.test/post/1",
    });
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe(`/v1alpha/${PROPERTY_PARENT}/ideaActivities`);
  });

  test("patchTopicState sends PATCH with updateMask and body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { saved: true }));
    const client = makeClient(fetch);
    const name = `${PROPERTY_PARENT}/topicStates/ts1`;
    const result = await client.patchTopicState(name, { saved: true }, "saved");
    expect(result.saved).toBe(true);
    const url = new URL(String(calls[0]?.url));
    expect(calls[0]?.method).toBe("PATCH");
    expect(url.pathname).toBe(`/v1alpha/${name}`);
    expect(url.searchParams.get("updateMask")).toBe("saved");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ saved: true });
  });

  test("retries a 429 with Retry-After and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { error: { message: "rate limited" } }, { "Retry-After": "0" })
        : jsonResponse(200, { ideas: [{ name: "ideas/1" }] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const result = await client.listIdeas();
    expect(result.ideas).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("surfaces an IdeaHubApiError carrying status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(403, {
        error: { code: 403, message: "The caller does not have permission", status: "PERMISSION_DENIED" },
      })
    );
    const client = makeClient(fetch);
    const err = await client.listIdeas().catch((e: unknown) => e);
    expect(err instanceof IdeaHubApiError).toBe(true);
    const apiError = err as IdeaHubApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as { error: { status: string } }).error.status).toBe("PERMISSION_DENIED");
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new IdeaHubClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.listIdeas();
    await client.listIdeas();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("aborts a slow request once the per-attempt timeout elapses", async () => {
    const slowFetch = ((_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
      new Promise<Response>((resolve, reject) => {
        const timer = setTimeout(() => resolve(jsonResponse(200, {})), 200);
        const signal = init?.signal;
        if (signal) {
          signal.addEventListener("abort", () => {
            clearTimeout(timer);
            reject(new DOMException("The operation was aborted.", "AbortError"));
          });
        }
      })) as typeof globalThis.fetch;
    const client = new IdeaHubClient({ fetch: slowFetch, token: "t", maxRetries: 0, timeoutMs: 5 });
    const err = await client.listIdeas().catch((e: unknown) => e);
    expect(err instanceof Error).toBe(true);
    expect((err as Error).name).toBe("AbortError");
  });
});

describe("buildUrl", () => {
  test("encodes path segments and appends defined query values only", () => {
    const url = buildUrl(
      "https://ideahub.googleapis.com",
      "/v1alpha/{parent}/ideas",
      { parent: "platforms/p 1/properties/pr" },
      { pageSize: 10, pageToken: undefined }
    );
    expect(url).toBe("https://ideahub.googleapis.com/v1alpha/platforms/p%201/properties/pr/ideas?pageSize=10");
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://ideahub.googleapis.com", "/v1alpha/{name}", { name: "../../admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1alpha/ideas")).toThrow();
  });

  test("strips CR/LF from query values", () => {
    const url = buildUrl("https://ideahub.googleapis.com", "/v1alpha/ideas", undefined, { q: "a\r\nX-Injected: 1" });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema, handler and description", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
  });

  test("ideas_list handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { ideas: [{ name: "ideas/1" }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("ideas_list", { pageSize: 5 }, client);
    expect(result).toEqual({ ideas: [{ name: "ideas/1" }] });
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe("/v1alpha/ideas");
    expect(url.searchParams.get("pageSize")).toBe("5");
  });

  test("platforms_properties_topicStates_patch validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { dismissed: true }));
    const client = makeClient(fetch);
    const name = `${PROPERTY_PARENT}/topicStates/ts1`;
    const result = await callMcpTool(
      "platforms_properties_topicStates_patch",
      { name, updateMask: "dismissed", body: { dismissed: true } },
      client
    );
    expect(result).toEqual({ dismissed: true });
    const url = new URL(String(calls[0]?.url));
    expect(calls[0]?.method).toBe("PATCH");
    expect(url.pathname).toBe(`/v1alpha/${name}`);
    expect(url.searchParams.get("updateMask")).toBe("dismissed");
    expect(url.searchParams.has("body")).toBe(false);
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ dismissed: true });
  });

  test("platforms_properties_ideaActivities_create forwards the parent and body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: `${PROPERTY_PARENT}/ideaActivities/2` }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "platforms_properties_ideaActivities_create",
      { parent: PROPERTY_PARENT, body: { ideas: ["ideas/2"], type: "POST_DRAFTED" } },
      client
    );
    expect(result).toEqual({ name: `${PROPERTY_PARENT}/ideaActivities/2` });
    expect(new URL(String(calls[0]?.url)).pathname).toBe(`/v1alpha/${PROPERTY_PARENT}/ideaActivities`);
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ ideas: ["ideas/2"], type: "POST_DRAFTED" });
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("ideas_list");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({ pageSize: "many" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ pageSize: 10 }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/v1alpha")).toBe(true);
      expect(["GET", "POST", "PATCH", "DELETE", "PUT"]).toContain(ep.method);
    }
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(here.endsWith(path.join("packages", "apisguru-apis-googleapis.com-ideahub-v1alpha-openapi", "test"))).toBe(
      true
    );
  });
});
