import { describe, expect, test } from "bun:test";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { AccessApprovalClient, AccessApprovalError, SDK_ENDPOINTS, buildUrl } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/**
 * Stateful mock HTTP transport: records every call and replays a scripted
 * sequence of responses so retry and backoff behaviour can be asserted.
 */
function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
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
  extra: { maxRetries?: number; baseDelayMs?: number; apiKey?: string } = {}
): AccessApprovalClient {
  return new AccessApprovalClient({
    baseUrl: "https://accessapproval.googleapis.com",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
    apiKey: extra.apiKey,
  });
}

const PROJECT_SETTINGS = "projects/p1/accessApprovalSettings";
const REQUEST_NAME = "projects/p1/approvalRequests/r1";

describe("AccessApprovalClient", () => {
  test("deleteAccessApprovalSettings issues a bearer-authenticated DELETE", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    const result = await client.deleteAccessApprovalSettings(PROJECT_SETTINGS);
    expect(result).toEqual({});
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe("https://accessapproval.googleapis.com/v1/projects/p1/accessApprovalSettings");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("getApprovalRequest returns the parsed approval request", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { name: REQUEST_NAME, requestedResourceName: "//storage.googleapis.com/bucket" })
    );
    const client = makeClient(fetch);
    const request = await client.getApprovalRequest(REQUEST_NAME);
    expect(request.name).toBe(REQUEST_NAME);
    expect(request.requestedResourceName).toBe("//storage.googleapis.com/bucket");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://accessapproval.googleapis.com/v1/projects/p1/approvalRequests/r1");
  });

  test("updateAccessApprovalSettings sends a JSON body and the update mask", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: PROJECT_SETTINGS, notificationEmails: ["a@b.co"] }));
    const client = makeClient(fetch);
    const settings = await client.updateAccessApprovalSettings(
      PROJECT_SETTINGS,
      { notificationEmails: ["a@b.co"] },
      { updateMask: "notificationEmails", prettyPrint: true }
    );
    expect(settings.notificationEmails).toEqual(["a@b.co"]);
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.url).toBe(
      "https://accessapproval.googleapis.com/v1/projects/p1/accessApprovalSettings?updateMask=notificationEmails&prettyPrint=true"
    );
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ notificationEmails: ["a@b.co"] });
  });

  test("approveApprovalRequest posts the expiration body to the custom verb", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: REQUEST_NAME, approve: { autoApproved: true } }));
    const client = makeClient(fetch);
    const approved = await client.approveApprovalRequest(REQUEST_NAME, { expireTime: "2030-01-01T00:00:00Z" });
    expect(approved.approve?.autoApproved).toBe(true);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://accessapproval.googleapis.com/v1/projects/p1/approvalRequests/r1:approve");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ expireTime: "2030-01-01T00:00:00Z" });
  });

  test("dismissApprovalRequest sends no body when none is supplied", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: REQUEST_NAME, dismiss: { implicit: false } }));
    const client = makeClient(fetch);
    const dismissed = await client.dismissApprovalRequest(REQUEST_NAME);
    expect(dismissed.dismiss?.implicit).toBe(false);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://accessapproval.googleapis.com/v1/projects/p1/approvalRequests/r1:dismiss");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("invalidateApprovalRequest targets the invalidate verb", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: REQUEST_NAME }));
    const client = makeClient(fetch);
    const invalidated = await client.invalidateApprovalRequest(REQUEST_NAME, {});
    expect(invalidated.name).toBe(REQUEST_NAME);
    expect(calls[0]?.url).toBe("https://accessapproval.googleapis.com/v1/projects/p1/approvalRequests/r1:invalidate");
  });

  test("listApprovalRequests passes filters and paging parameters", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { approvalRequests: [{ name: REQUEST_NAME }], nextPageToken: "next" })
    );
    const client = makeClient(fetch);
    const page = await client.listApprovalRequests("projects/p1", { filter: "PENDING", pageSize: 5, pageToken: "tok" });
    expect(page.nextPageToken).toBe("next");
    expect(page.approvalRequests).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      "https://accessapproval.googleapis.com/v1/projects/p1/approvalRequests?filter=PENDING&pageSize=5&pageToken=tok"
    );
  });

  test("appends the configured API key to every request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch, { apiKey: "api-key-1" });
    await client.getApprovalRequest(REQUEST_NAME, { alt: "json" });
    expect(calls[0]?.url).toBe(
      "https://accessapproval.googleapis.com/v1/projects/p1/approvalRequests/r1?alt=json&key=api-key-1"
    );
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { error: { message: "unavailable" } }) : jsonResponse(200, { name: REQUEST_NAME })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const request = await client.getApprovalRequest(REQUEST_NAME);
    expect(request.name).toBe(REQUEST_NAME);
    expect(calls).toHaveLength(2);
  });

  test("surfaces an AccessApprovalError carrying status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { error: { code: 404, message: "Request not found", status: "NOT_FOUND" } })
    );
    const client = makeClient(fetch);
    const err = await client.getApprovalRequest(REQUEST_NAME).catch((failure: unknown) => failure);
    expect(err instanceof AccessApprovalError).toBe(true);
    const apiError = err as AccessApprovalError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("Request not found");
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new AccessApprovalClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.getApprovalRequest(REQUEST_NAME);
    await client.getApprovalRequest(REQUEST_NAME);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });
});

describe("buildUrl", () => {
  test("encodes each resource-name segment and appends query strings", () => {
    const url = buildUrl(
      "https://accessapproval.googleapis.com",
      "/v1/{parent}/approvalRequests",
      { parent: "projects/my project" },
      { pageSize: 10, pageToken: undefined }
    );
    expect(url).toBe("https://accessapproval.googleapis.com/v1/projects/my%20project/approvalRequests?pageSize=10");
  });

  test("rejects path traversal segments", () => {
    expect(() => buildUrl("https://accessapproval.googleapis.com", "/v1/{name}", { name: "projects/../admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1/{name}", { name: "projects/p1" })).toThrow();
  });

  test("rejects CRLF injection in query values", () => {
    const url = buildUrl("https://accessapproval.googleapis.com", "/v1/{name}", { name: "projects/p1" }, {
      fields: "a\r\nX-Injected: 1",
    });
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
  });

  test("get_approval_request handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: REQUEST_NAME }));
    const client = makeClient(fetch);
    const result = await callMcpTool("get_approval_request", { name: REQUEST_NAME }, client);
    expect(result).toEqual({ name: REQUEST_NAME });
    expect(calls[0]?.url).toBe("https://accessapproval.googleapis.com/v1/projects/p1/approvalRequests/r1");
  });

  test("list_approval_requests handler validates and forwards query parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { approvalRequests: [] }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "list_approval_requests",
      { parent: "projects/p1", query: { filter: "ACTIVE", pageSize: 2 } },
      client
    );
    expect(result).toEqual({ approvalRequests: [] });
    expect(calls[0]?.url).toBe(
      "https://accessapproval.googleapis.com/v1/projects/p1/approvalRequests?filter=ACTIVE&pageSize=2"
    );
  });

  test("update_access_approval_settings handler forwards the settings body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: PROJECT_SETTINGS }));
    const client = makeClient(fetch);
    await callMcpTool(
      "update_access_approval_settings",
      { name: PROJECT_SETTINGS, body: { notificationEmails: ["ops@example.com"] }, query: { updateMask: "notificationEmails" } },
      client
    );
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ notificationEmails: ["ops@example.com"] });
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_approval_request");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: REQUEST_NAME, extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: REQUEST_NAME }).success).toBe(true);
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
    expect(here.endsWith(path.join("packages", "apisguru-apis-googleapis.com-accessapproval-v1-openapi", "test"))).toBe(
      true
    );
  });
});
