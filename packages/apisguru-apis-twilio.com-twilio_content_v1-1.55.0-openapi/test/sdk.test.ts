import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { ContentClient, ContentApiError, SDK_ENDPOINTS, buildUrl } from "../src/client";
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
): ContentClient {
  return new ContentClient({
    baseUrl: "https://content.twilio.com",
    accountSid: "AC00000000000000000000000000000000",
    authToken: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const SID = "HX00000000000000000000000000000000";

describe("ContentClient", () => {
  test("listContent issues a basic-authenticated GET and forwards paging query params", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { contents: [{ sid: SID }], meta: { page: 0 } }));
    const client = makeClient(fetch);
    const page = await client.listContent({ PageSize: 5, Page: 2 });
    expect(page.contents).toEqual([{ sid: SID }]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://content.twilio.com/v1/Content?PageSize=5&Page=2");
    expect(calls[0]?.headers.get("Authorization")).toBe(
      `Basic ${btoa("AC00000000000000000000000000000000:test-token")}`
    );
  });

  test("fetchContent interpolates the Sid path parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { sid: SID, language: "en" }));
    const client = makeClient(fetch);
    const content = await client.fetchContent(SID);
    expect(content.language).toBe("en");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(`https://content.twilio.com/v1/Content/${SID}`);
  });

  test("fetchApprovalFetch reaches the nested approval requests path", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { sid: SID, whatsapp: { status: "approved" } }));
    const client = makeClient(fetch);
    const approval = await client.fetchApprovalFetch(SID);
    expect(approval.whatsapp).toEqual({ status: "approved" });
    expect(calls[0]?.url).toBe(`https://content.twilio.com/v1/Content/${SID}/ApprovalRequests`);
  });

  test("deleteContent accepts a 204 No Content response", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await expect(client.deleteContent(SID)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe(`https://content.twilio.com/v1/Content/${SID}`);
  });

  test("listContentAndApprovals returns the approvals page", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { contents: [{ sid: SID, approval_requests: {} }] }));
    const client = makeClient(fetch);
    const page = await client.listContentAndApprovals();
    expect(page.contents?.[0]?.sid).toBe(SID);
    expect(calls[0]?.url).toBe("https://content.twilio.com/v1/ContentAndApprovals");
  });

  test("listLegacyContent returns legacy templates", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { contents: [{ sid: SID, legacy_template_name: "welcome" }] })
    );
    const client = makeClient(fetch);
    const page = await client.listLegacyContent({ PageToken: "abc" });
    expect(page.contents?.[0]?.legacy_template_name).toBe("welcome");
    expect(calls[0]?.url).toBe("https://content.twilio.com/v1/LegacyContent?PageToken=abc");
  });

  test("retries a 429 response honouring Retry-After and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { message: "rate limited" }, { "Retry-After": "0" })
        : jsonResponse(200, { contents: [] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const page = await client.listContent();
    expect(page.contents).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("surfaces a ContentApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() => jsonResponse(404, { code: 20404, message: "not found", status: 404 }));
    const client = makeClient(fetch);
    const err = await client.fetchContent(SID).catch((e: unknown) => e);
    expect(err instanceof ContentApiError).toBe(true);
    const apiError = err as ContentApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { message: string }).message).toBe("not found");
  });

  test("resolves credentials through getCredentials for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new ContentClient({
      fetch,
      maxRetries: 0,
      getCredentials: () => {
        counter += 1;
        return { accountSid: "AC11111111111111111111111111111111", authToken: `token-${counter}` };
      },
    });
    await client.listContent();
    await client.listContent();
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa("AC11111111111111111111111111111111:token-1")}`);
    expect(calls[1]?.headers.get("Authorization")).toBe(`Basic ${btoa("AC11111111111111111111111111111111:token-2")}`);
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl("https://content.twilio.com", "/v1/Content/{Sid}", { Sid: "HX 1" }, { PageSize: 10, Page: undefined });
    expect(url).toBe("https://content.twilio.com/v1/Content/HX%201?PageSize=10");
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://content.twilio.com", "/v1/Content/{Sid}", { Sid: "../admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1/Content")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://content.twilio.com", "/v1/Content/{Sid}", {})).toThrow(
      "Missing required path parameter: Sid"
    );
  });

  test("never emits CRLF into the query string", () => {
    const url = buildUrl("https://content.twilio.com", "/v1/Content", undefined, { PageToken: "a\r\nX-Injected: 1" });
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

  test("fetch_content handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { sid: SID }));
    const client = makeClient(fetch);
    const result = await callMcpTool("fetch_content", { Sid: SID }, client);
    expect(result).toEqual({ sid: SID });
    expect(calls[0]?.url).toBe(`https://content.twilio.com/v1/Content/${SID}`);
  });

  test("list_legacy_content handler forwards query params", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { contents: [] }));
    const client = makeClient(fetch);
    await callMcpTool("list_legacy_content", { PageSize: 20 }, client);
    expect(calls[0]?.url).toBe("https://content.twilio.com/v1/LegacyContent?PageSize=20");
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("fetch_content");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ Sid: "not-a-sid" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ Sid: SID, extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ Sid: SID }).success).toBe(true);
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
      here.endsWith(path.join("packages", "apisguru-apis-twilio.com-twilio_content_v1-1.55.0-openapi", "test"))
    ).toBe(true);
  });
});
