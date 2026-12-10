import { describe, expect, test } from "bun:test";
import { NumbersApiError, NumbersClient, SDK_ENDPOINTS, buildUrl, encodeForm } from "../src/client";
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
 * sequence of responses so retry/backoff behaviour can be asserted.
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
  extra: { maxRetries?: number; baseDelayMs?: number } = {}
): NumbersClient {
  return new NumbersClient({
    baseUrl: "https://numbers.twilio.com",
    authorization: "Basic dGVzdDp0ZXN0",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const BUNDLE_SID = "BU00000000000000000000000000000001";

describe("NumbersClient", () => {
  test("listBundles issues an authenticated GET with query parameters", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { meta: { page: 0, page_size: 50 }, results: [{ sid: BUNDLE_SID }] })
    );
    const client = makeClient(fetch);
    const page = await client.listBundles({ Status: "draft", PageSize: 50 });
    expect(page.results).toEqual([{ sid: BUNDLE_SID }]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://numbers.twilio.com/v2/RegulatoryCompliance/Bundles?Status=draft&PageSize=50");
    expect(calls[0]?.headers.get("Authorization")).toBe("Basic dGVzdDp0ZXN0");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createBundle submits a url-encoded form body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, { sid: BUNDLE_SID, friendly_name: "EU" }));
    const client = makeClient(fetch);
    const bundle = await client.createBundle({ FriendlyName: "EU", Email: "ops@example.com", EndUserType: "business" });
    expect(bundle.sid).toBe(BUNDLE_SID);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    expect(calls[0]?.body).toBe("FriendlyName=EU&Email=ops%40example.com&EndUserType=business");
  });

  test("createAuthorizationDocument repeats array form keys", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, { sid: "PX00000000000000000000000000000001" }));
    const client = makeClient(fetch);
    await client.createAuthorizationDocument({
      AddressSid: "AD00000000000000000000000000000001",
      Email: "sign@example.com",
      ContactPhoneNumber: "+15551234567",
      HostedNumberOrderSids: ["HR1", "HR2"],
      CcEmails: ["a@example.com", "b@example.com"],
    });
    const body = String(calls[0]?.body);
    expect(body).toContain("HostedNumberOrderSids=HR1&HostedNumberOrderSids=HR2");
    expect(body).toContain("CcEmails=a%40example.com&CcEmails=b%40example.com");
    expect(body).toContain("ContactPhoneNumber=%2B15551234567");
  });

  test("fetchEvaluation interpolates both path parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { sid: "EL00000000000000000000000000000001" }));
    const client = makeClient(fetch);
    const evaluation = await client.fetchEvaluation(BUNDLE_SID, "EL00000000000000000000000000000001");
    expect(evaluation.sid).toBe("EL00000000000000000000000000000001");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      `https://numbers.twilio.com/v2/RegulatoryCompliance/Bundles/${BUNDLE_SID}/Evaluations/EL00000000000000000000000000000001`
    );
  });

  test("deleteBundle accepts a 204 No Content response", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await expect(client.deleteBundle(BUNDLE_SID)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe(`https://numbers.twilio.com/v2/RegulatoryCompliance/Bundles/${BUNDLE_SID}`);
  });

  test("fetchBulkHostedNumberOrder forwards the order status filter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { bulk_hosting_sid: "BH1", total_count: 2 }));
    const client = makeClient(fetch);
    const order = await client.fetchBulkHostedNumberOrder("BH1", { OrderStatus: "PROCESSED" });
    expect(order.total_count).toBe(2);
    expect(calls[0]?.url).toBe("https://numbers.twilio.com/v2/HostedNumber/Orders/Bulk/BH1?OrderStatus=PROCESSED");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { message: "unavailable" }) : jsonResponse(200, { results: [{ sid: BUNDLE_SID }] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const page = await client.listBundles();
    expect(page.results).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(429, { message: "rate limited" }, { "Retry-After": "0" }) : jsonResponse(200, {})
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    await client.fetchEndUser("IT1");
    expect(calls).toHaveLength(2);
  });

  test("surfaces a NumbersApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { code: 20404, message: "The requested resource was not found", status: 404 })
    );
    const client = makeClient(fetch);
    const err = await client.fetchBundle(BUNDLE_SID).catch((err: unknown) => err);
    expect(err instanceof NumbersApiError).toBe(true);
    const apiError = err as NumbersApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { message: string }).message).toBe("The requested resource was not found");
  });

  test("refreshes the Authorization header through getAuthorization per request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new NumbersClient({
      fetch,
      maxRetries: 0,
      getAuthorization: () => {
        counter += 1;
        return `Basic token-${counter}`;
      },
    });
    await client.fetchRegulation("RN1");
    await client.fetchRegulation("RN1");
    expect(calls[0]?.headers.get("Authorization")).toBe("Basic token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Basic token-2");
  });

  test("aborts a request that exceeds the configured timeout", async () => {
    const hangingFetch = ((_input: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      })) as typeof globalThis.fetch;
    const client = new NumbersClient({ fetch: hangingFetch, maxRetries: 0, timeoutMs: 5 });
    await expect(client.fetchBundle(BUNDLE_SID)).rejects.toThrow("aborted");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl(
      "https://numbers.twilio.com",
      "/v2/RegulatoryCompliance/Bundles/{Sid}",
      { Sid: "BU 1" },
      { PageSize: 10, Page: undefined }
    );
    expect(url).toBe("https://numbers.twilio.com/v2/RegulatoryCompliance/Bundles/BU%201?PageSize=10");
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://numbers.twilio.com", "/v2/HostedNumber/Orders/{Sid}", { Sid: "../admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v2/HostedNumber/Orders")).toThrow();
  });

  test("rejects CRLF injection in path parameters", () => {
    expect(() => buildUrl("https://numbers.twilio.com", "/v2/HostedNumber/Orders/{Sid}", { Sid: "HR1\r\nX: 1" })).toThrow();
  });
});

describe("encodeForm", () => {
  test("skips undefined values and repeats array entries", () => {
    expect(encodeForm({ A: "1", B: undefined, C: ["x", "y"], D: true })).toBe("A=1&C=x&C=y&D=true");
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

  test("list_bundles handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { results: [{ sid: BUNDLE_SID }] }));
    const client = makeClient(fetch);
    const result = (await callMcpTool("list_bundles", { Status: "draft" }, client)) as { results: unknown[] };
    expect(result.results).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://numbers.twilio.com/v2/RegulatoryCompliance/Bundles?Status=draft");
  });

  test("create_end_user handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, { sid: "IT1", type: "individual" }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "create_end_user",
      { FriendlyName: "Jane", Type: "individual", Attributes: { email: "jane@example.com" } },
      client
    );
    expect(result).toEqual({ sid: "IT1", type: "individual" });
    expect(calls[0]?.method).toBe("POST");
    expect(String(calls[0]?.body)).toContain("FriendlyName=Jane");
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("fetch_bundle");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ Sid: BUNDLE_SID, extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ Sid: BUNDLE_SID }).success).toBe(true);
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
      expect(ep.path.startsWith("/v2/")).toBe(true);
      expect(["GET", "POST", "DELETE"]).toContain(ep.method);
    }
  });
});
