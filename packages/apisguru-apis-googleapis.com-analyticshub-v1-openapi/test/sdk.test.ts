import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { AnalyticsHubClient, AnalyticsHubError, SDK_ENDPOINTS, buildUrl, encodeResourcePath } from "../src/client";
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
): AnalyticsHubClient {
  return new AnalyticsHubClient({
    baseUrl: "https://analyticshub.googleapis.com",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const SUB = "projects/123/locations/US/subscriptions/456";
const LISTING = "projects/p1/locations/US/dataExchanges/de1/listings/li1";
const PARENT = "projects/p1/locations/US";

describe("AnalyticsHubClient", () => {
  test("getSubscription issues a bearer-authenticated GET with the resource name in the path", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: SUB, state: "STATE_ACTIVE" }));
    const client = makeClient(fetch);
    const sub = await client.getSubscription(SUB);
    expect(sub.name).toBe(SUB);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(`https://analyticshub.googleapis.com/v1/${SUB}`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("deleteSubscription returns the long-running operation envelope", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "operations/op-1", done: false }));
    const client = makeClient(fetch);
    const op = await client.deleteSubscription(SUB);
    expect(op.name).toBe("operations/op-1");
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe(`https://analyticshub.googleapis.com/v1/${SUB}`);
  });

  test("patchListing sends a JSON body plus the updateMask query parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: LISTING, displayName: "renamed" }));
    const client = makeClient(fetch);
    const listing = await client.patchListing(LISTING, { displayName: "renamed" }, { updateMask: "displayName" });
    expect(listing.displayName).toBe("renamed");
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.url).toBe(`https://analyticshub.googleapis.com/v1/${LISTING}?updateMask=displayName`);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ displayName: "renamed" });
  });

  test("listDataExchanges forwards paging parameters and maps common query params", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { dataExchanges: [], nextPageToken: "t2" }));
    const client = makeClient(fetch);
    const page = await client.listDataExchanges(PARENT, { pageSize: 25, pageToken: "t1" }, { common: { prettyPrint: true } });
    expect(page.nextPageToken).toBe("t2");
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe(`/v1/${PARENT}/dataExchanges`);
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("pageToken")).toBe("t1");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
  });

  test("listOrgDataExchanges targets the organization scoped collection", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { dataExchanges: [{ name: "de1" }] }));
    const client = makeClient(fetch);
    const result = await client.listOrgDataExchanges("organizations/org1/locations/US");
    expect(result.dataExchanges).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://analyticshub.googleapis.com/v1/organizations/org1/locations/US/dataExchanges");
  });

  test("createListing passes listingId as a query parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: `${PARENT}/listings/new` }));
    const client = makeClient(fetch);
    await client.createListing(`${PARENT}/dataExchanges/de1`, { displayName: "new" }, { listingId: "new" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`https://analyticshub.googleapis.com/v1/${PARENT}/dataExchanges/de1/listings?listingId=new`);
  });

  test("testIamPermissions posts the permission list and returns the granted subset", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { permissions: ["analyticshub.subscriptions.get"] }));
    const client = makeClient(fetch);
    const result = await client.testIamPermissions(SUB, { permissions: ["analyticshub.subscriptions.get"] });
    expect(result.permissions).toEqual(["analyticshub.subscriptions.get"]);
    expect(calls[0]?.url).toBe(`https://analyticshub.googleapis.com/v1/${SUB}:testIamPermissions`);
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ permissions: ["analyticshub.subscriptions.get"] });
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { message: "unavailable" }) : jsonResponse(200, { name: SUB })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const sub = await client.getSubscription(SUB);
    expect(sub.name).toBe(SUB);
    expect(calls).toHaveLength(2);
  });

  test("surfaces an AnalyticsHubError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { error: { code: 404, message: "Subscription not found", status: "NOT_FOUND" } })
    );
    const client = makeClient(fetch);
    const err = await client.getSubscription(SUB).catch((e: unknown) => e);
    expect(err instanceof AnalyticsHubError).toBe(true);
    const apiError = err as AnalyticsHubError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("Subscription not found");
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new AnalyticsHubClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.getIamPolicy(SUB);
    await client.getIamPolicy(SUB);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("aborts the request when the caller signal is already aborted", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    const controller = new AbortController();
    controller.abort();
    await expect(client.getSubscription(SUB, { signal: controller.signal })).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });
});

describe("URL building", () => {
  test("encodes each resource name segment and appends query parameters", () => {
    const url = buildUrl(
      "https://analyticshub.googleapis.com",
      "/v1/{parent}/dataExchanges",
      { parent: "projects/p 1/locations/US" },
      { pageSize: 10, pageToken: undefined }
    );
    expect(url).toBe("https://analyticshub.googleapis.com/v1/projects/p%201/locations/US/dataExchanges?pageSize=10");
  });

  test("rejects path traversal segments", () => {
    expect(() => encodeResourcePath("projects/../admin")).toThrow();
    expect(() => buildUrl("https://analyticshub.googleapis.com", "/v1/{name}", { name: "a/../b" })).toThrow();
  });

  test("rejects backslashes and empty segments", () => {
    expect(() => encodeResourcePath("projects\\123")).toThrow();
    expect(() => encodeResourcePath("projects//123")).toThrow();
    expect(() => encodeResourcePath("")).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1/{name}", { name: "a" })).toThrow();
  });

  test("query values cannot inject CRLF into the request", () => {
    const url = buildUrl("https://analyticshub.googleapis.com", "/v1/{name}", { name: "a" }, { q: "x\r\nY: 1" });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with a strict schema and executable handler", () => {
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

  test("get_subscription handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: SUB }));
    const client = makeClient(fetch);
    const result = await callMcpTool("get_subscription", { name: SUB }, client);
    expect(result).toEqual({ name: SUB });
    expect(calls[0]?.url).toBe(`https://analyticshub.googleapis.com/v1/${SUB}`);
  });

  test("create_data_exchange handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: `${PARENT}/dataExchanges/de9` }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "create_data_exchange",
      { parent: PARENT, dataExchangeId: "de9", body: { displayName: "Exchange" } },
      client
    );
    expect(result).toEqual({ name: `${PARENT}/dataExchanges/de9` });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`https://analyticshub.googleapis.com/v1/${PARENT}/dataExchanges?dataExchangeId=de9`);
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ displayName: "Exchange" });
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_subscription");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: SUB, extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: SUB }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });

  test("set_iam_policy handler forwards the policy body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { version: 3, bindings: [] }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "set_iam_policy",
      { resource: SUB, body: { policy: { version: 3, bindings: [{ role: "roles/viewer", members: ["user:a@b.c"] }] } } },
      client
    );
    expect(result).toEqual({ version: 3, bindings: [] });
    expect(calls[0]?.url).toBe(`https://analyticshub.googleapis.com/v1/${SUB}:setIamPolicy`);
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
    expect(here.endsWith(path.join("packages", "apisguru-apis-googleapis.com-analyticshub-v1-openapi", "test"))).toBe(true);
  });
});
