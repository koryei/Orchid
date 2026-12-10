import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { RealtimeBiddingApiError, RealtimeBiddingClient, SDK_ENDPOINTS, buildUrl } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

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
): RealtimeBiddingClient {
  return new RealtimeBiddingClient({
    baseUrl: "https://realtimebidding.googleapis.com",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

describe("RealtimeBiddingClient", () => {
  test("activateBiddingFunction posts to the custom :activate verb", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { name: "bidders/1/biddingFunctions/f", state: "ACTIVE" })
    );
    const client = makeClient(fetch);
    const fn = await client.activateBiddingFunction("bidders/1/biddingFunctions/f");
    expect(fn.state).toBe("ACTIVE");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://realtimebidding.googleapis.com/v1alpha/bidders/1/biddingFunctions/f:activate");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({});
  });

  test("archiveBiddingFunction posts to the custom :archive verb", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { state: "ARCHIVED" }));
    const client = makeClient(fetch);
    const fn = await client.archiveBiddingFunction("bidders/1/biddingFunctions/f");
    expect(fn.state).toBe("ARCHIVED");
    expect(calls[0]?.url).toBe("https://realtimebidding.googleapis.com/v1alpha/bidders/1/biddingFunctions/f:archive");
  });

  test("listBiddingFunctions forwards paging and common query parameters", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { biddingFunctions: [{ name: "bidders/1/biddingFunctions/f" }], nextPageToken: "next" })
    );
    const client = makeClient(fetch);
    const res = await client.listBiddingFunctions("bidders/1", {
      pageSize: 10,
      pageToken: "cursor",
      prettyPrint: false,
      quotaUser: "worker-1",
    });
    expect(res.nextPageToken).toBe("next");
    expect(res.biddingFunctions).toHaveLength(1);
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe("/v1alpha/bidders/1/biddingFunctions");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("pageToken")).toBe("cursor");
    expect(url.searchParams.get("prettyPrint")).toBe("false");
    expect(url.searchParams.get("quotaUser")).toBe("worker-1");
  });

  test("listBiddingFunctions omits unset optional parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await client.listBiddingFunctions("bidders/1");
    expect(String(calls[0]?.url)).toBe("https://realtimebidding.googleapis.com/v1alpha/bidders/1/biddingFunctions");
  });

  test("createBiddingFunction sends the JSON body to the collection path", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "bidders/1/biddingFunctions/new" }));
    const client = makeClient(fetch);
    const body = { biddingFunction: "return 1;", type: "TURTLEDOVE_SIMULATION_BIDDING_FUNCTION" as const };
    const created = await client.createBiddingFunction("bidders/1", body);
    expect(created.name).toBe("bidders/1/biddingFunctions/new");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://realtimebidding.googleapis.com/v1alpha/bidders/1/biddingFunctions");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("maps camelCase common query fields onto Google wire names", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await client.activateBiddingFunction("bidders/1/biddingFunctions/f", {}, {
      xgafv: "2",
      accessToken: "at",
      oauthToken: "ot",
      uploadProtocol: "raw",
      uploadType: "media",
      alt: "json",
    });
    const url = new URL(String(calls[0]?.url));
    expect(url.searchParams.get("$.xgafv")).toBe("2");
    expect(url.searchParams.get("access_token")).toBe("at");
    expect(url.searchParams.get("oauth_token")).toBe("ot");
    expect(url.searchParams.get("upload_protocol")).toBe("raw");
    expect(url.searchParams.get("uploadType")).toBe("media");
    expect(url.searchParams.get("alt")).toBe("json");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(503, { error: { message: "unavailable" } })
        : jsonResponse(200, { biddingFunctions: [], nextPageToken: "after-retry" })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const result = await client.listBiddingFunctions("bidders/1");
    expect(result.nextPageToken).toBe("after-retry");
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { error: { message: "rate limited" } }, { "Retry-After": "0" })
        : jsonResponse(200, { state: "ACTIVE" })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const fn = await client.activateBiddingFunction("bidders/1/biddingFunctions/f");
    expect(fn.state).toBe("ACTIVE");
    expect(calls).toHaveLength(2);
  });

  test("gives up after maxRetries and rethrows the last error", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(503, { error: { message: "unavailable" } }));
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const err = await client.listBiddingFunctions("bidders/1").catch((caught: unknown) => caught);
    expect(err instanceof RealtimeBiddingApiError).toBe(true);
    expect((err as RealtimeBiddingApiError).status).toBe(503);
    expect(calls).toHaveLength(2);
  });

  test("surfaces a RealtimeBiddingApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(403, { error: { code: 403, message: "Permission denied", status: "PERMISSION_DENIED" } })
    );
    const client = makeClient(fetch);
    const err = await client.listBiddingFunctions("bidders/1").catch((caught: unknown) => caught);
    expect(err instanceof RealtimeBiddingApiError).toBe(true);
    const apiError = err as RealtimeBiddingApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("Permission denied");
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new RealtimeBiddingClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.listBiddingFunctions("bidders/1");
    await client.listBiddingFunctions("bidders/1");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });
});

describe("buildUrl", () => {
  test("keeps valid resource-name slashes and encodes individual segments", () => {
    const url = buildUrl(
      "https://realtimebidding.googleapis.com",
      "/v1alpha/{name}:activate",
      { name: "bidders/1/biddingFunctions/my fn" },
      { alt: "json", fields: undefined }
    );
    expect(url).toBe(
      "https://realtimebidding.googleapis.com/v1alpha/bidders/1/biddingFunctions/my%20fn:activate?alt=json"
    );
  });

  test("rejects path traversal attempts", () => {
    expect(() =>
      buildUrl("https://realtimebidding.googleapis.com", "/v1alpha/{name}:activate", { name: "bidders/../admin" })
    ).toThrow();
    expect(() =>
      buildUrl("https://realtimebidding.googleapis.com", "/v1alpha/{name}:activate", { name: "bidders/%2e%2e" })
    ).toThrow();
    expect(() =>
      buildUrl("https://realtimebidding.googleapis.com", "/v1alpha/{name}:activate", { name: "bidders/1\\..\\admin" })
    ).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() =>
      buildUrl("file:///etc/passwd", "/v1alpha/{parent}/biddingFunctions", { parent: "bidders/1" })
    ).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://realtimebidding.googleapis.com", "/v1alpha/{parent}/biddingFunctions")).toThrow(
      "Missing required path parameter: parent"
    );
  });

  test("does not let CR/LF leak into the resolved URL", () => {
    const url = buildUrl("https://realtimebidding.googleapis.com", "/v1alpha/bidders/1/biddingFunctions", undefined, {
      q: "a\r\nX-Injected: 1",
    });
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

  test("list_bidding_functions handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { biddingFunctions: [{ name: "b/1/f" }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("list_bidding_functions", { parent: "bidders/1", pageSize: 5 }, client);
    expect(result).toEqual({ biddingFunctions: [{ name: "b/1/f" }] });
    expect(String(calls[0]?.url)).toBe(
      "https://realtimebidding.googleapis.com/v1alpha/bidders/1/biddingFunctions?pageSize=5"
    );
  });

  test("create_bidding_function handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "bidders/1/biddingFunctions/new" }));
    const client = makeClient(fetch);
    const body = { biddingFunction: "return 42;", type: "FLEDGE_BIDDING_FUNCTION" as const };
    const result = await callMcpTool("create_bidding_function", { parent: "bidders/1", body }, client);
    expect(result).toEqual({ name: "bidders/1/biddingFunctions/new" });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("activate_bidding_function handler interpolates the resource name", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { state: "ACTIVE" }));
    const client = makeClient(fetch);
    const result = await callMcpTool("activate_bidding_function", { name: "bidders/1/biddingFunctions/f" }, client);
    expect(result).toEqual({ state: "ACTIVE" });
    expect(calls[0]?.url).toBe("https://realtimebidding.googleapis.com/v1alpha/bidders/1/biddingFunctions/f:activate");
  });

  test("archive_bidding_function handler forwards common query parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { state: "ARCHIVED" }));
    const client = makeClient(fetch);
    await callMcpTool("archive_bidding_function", { name: "bidders/1/biddingFunctions/f", quotaUser: "w1" }, client);
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe("/v1alpha/bidders/1/biddingFunctions/f:archive");
    expect(url.searchParams.get("quotaUser")).toBe("w1");
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("list_bidding_functions");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ parent: "bidders/1", extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ parent: "bidders/1" }).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ parent: "bidders/../admin" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ parent: "bidders/1", alt: "xml" }).success).toBe(false);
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
      expect(ep.path.startsWith("/")).toBe(true);
      expect(["GET", "POST", "PATCH", "DELETE", "PUT"]).toContain(ep.method);
    }
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(
      here.endsWith(path.join("packages", "apisguru-apis-googleapis.com-realtimebidding-v1alpha-openapi", "test"))
    ).toBe(true);
  });
});
