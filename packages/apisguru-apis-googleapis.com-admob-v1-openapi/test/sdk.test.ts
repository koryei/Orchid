import { describe, expect, test } from "bun:test";
import { AdmobApiError, AdmobClient, SDK_ENDPOINTS, buildQuery, buildUrl, fillPath } from "../src/client";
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

const BASE = "https://admob.googleapis.com";
const ACCOUNT = "accounts/pub-9876543210987654";

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: { maxRetries?: number; baseDelayMs?: number } = {}
): AdmobClient {
  return new AdmobClient({
    fetch: fetchImpl,
    accessToken: "test-token",
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const accountPayload = {
  name: ACCOUNT,
  publisherId: "pub-9876543210987654",
  currencyCode: "USD",
  reportingTimeZone: "America/Los_Angeles",
};

describe("AdmobClient", () => {
  test("listPublisherAccounts issues a GET on /v1/accounts with pagination query", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { account: [accountPayload], nextPageToken: "next-1" })
    );
    const client = makeClient(fetch);
    const result = await client.listPublisherAccounts({ pageSize: 10, pageToken: "tok", prettyPrint: true });

    expect(result.account).toHaveLength(1);
    expect(result.nextPageToken).toBe("next-1");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(`${BASE}/v1/accounts?pageSize=10&pageToken=tok&prettyPrint=true`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getPublisherAccount keeps the resource name hierarchy in the path", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, accountPayload));
    const client = makeClient(fetch);
    const account = await client.getPublisherAccount(ACCOUNT, { alt: "json" });

    expect(account.publisherId).toBe("pub-9876543210987654");
    expect(calls[0]?.url).toBe(`${BASE}/v1/${ACCOUNT}?alt=json`);
    expect(calls[0]?.method).toBe("GET");
  });

  test("listAdUnits and listApps target the parent sub-resources", async () => {
    const { fetch, calls } = mockTransport((call) =>
      call.url.includes("/adUnits")
        ? jsonResponse(200, { adUnits: [{ name: `${ACCOUNT}/adUnits/0123456789`, adFormat: "BANNER" }] })
        : jsonResponse(200, { apps: [{ name: `${ACCOUNT}/apps/0123456789`, platform: "ANDROID" }] })
    );
    const client = makeClient(fetch);
    const adUnits = await client.listAdUnits(ACCOUNT, { pageSize: 5 });
    const apps = await client.listApps(ACCOUNT);

    expect(adUnits.adUnits?.[0]?.adFormat).toBe("BANNER");
    expect(apps.apps?.[0]?.platform).toBe("ANDROID");
    expect(calls[0]?.url).toBe(`${BASE}/v1/${ACCOUNT}/adUnits?pageSize=5`);
    expect(calls[1]?.url).toBe(`${BASE}/v1/${ACCOUNT}/apps`);
  });

  test("generateMediationReport posts the report spec as JSON", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { header: { reportingTimeZone: "America/Los_Angeles" } })
    );
    const client = makeClient(fetch);
    const body = {
      reportSpec: {
        dateRange: { startDate: { year: 2024, month: 1, day: 1 }, endDate: { year: 2024, month: 1, day: 31 } },
        dimensions: ["AD_SOURCE" as const, "APP" as const],
        metrics: ["OBSERVED_ECPM" as const],
      },
    };
    const response = await client.generateMediationReport(ACCOUNT, body);

    expect(response.header?.reportingTimeZone).toBe("America/Los_Angeles");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`${BASE}/v1/${ACCOUNT}/mediationReport:generate`);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("generateNetworkReport targets the network report endpoint", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { footer: { matchingRowCount: "3" } }));
    const client = makeClient(fetch);
    const response = await client.generateNetworkReport(
      ACCOUNT,
      { reportSpec: { dimensions: ["DATE"], metrics: ["CLICKS", "ESTIMATED_EARNINGS"] } },
      { quotaUser: "worker-1" }
    );

    expect(response.footer?.matchingRowCount).toBe("3");
    expect(calls[0]?.url).toBe(`${BASE}/v1/${ACCOUNT}/networkReport:generate?quotaUser=worker-1`);
  });

  test("surfaces a non-2xx response as a typed AdmobApiError", async () => {
    const { fetch } = mockTransport(() => jsonResponse(403, { error: { message: "permission denied" } }));
    const client = makeClient(fetch);
    const err = await client.listPublisherAccounts().catch((e: unknown) => e);

    expect(err instanceof AdmobApiError).toBe(true);
    expect((err as AdmobApiError).status).toBe(403);
    expect((err as AdmobApiError).body).toEqual({ error: { message: "permission denied" } });
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { error: "unavailable" }) : jsonResponse(200, accountPayload)
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const account = await client.getPublisherAccount(ACCOUNT);

    expect(account.name).toBe(ACCOUNT);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on 429 and gives up after maxRetries", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(429, { error: "slow down" }, { "Retry-After": "0.001" }));
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const err = await client.listApps(ACCOUNT).catch((e: unknown) => e);

    expect(err instanceof AdmobApiError).toBe(true);
    expect((err as AdmobApiError).status).toBe(429);
    expect(calls).toHaveLength(2);
  });

  test("returns undefined for a 204 No Content response", async () => {
    const { fetch } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    const result = await client.request<undefined>("DELETE", "/v1/accounts/x");
    expect(result).toBeUndefined();
  });

  test("aborts an in-flight request when the caller signal fires", async () => {
    const hangingFetch = ((_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
      new Promise<Response>((_resolve, reject) => {
        const signal = init?.signal;
        const fail = (): void => reject(new DOMException("The operation was aborted.", "AbortError"));
        if (signal?.aborted) {
          fail();
          return;
        }
        signal?.addEventListener("abort", fail, { once: true });
      })) as typeof globalThis.fetch;

    const controller = new AbortController();
    const client = makeClient(hangingFetch);
    const pending = client.listPublisherAccounts({}, { signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toThrow("aborted");
  });
});

describe("path and query helpers", () => {
  test("fillPath substitutes every placeholder", () => {
    expect(fillPath("/v1/{parent}/apps", { parent: ACCOUNT })).toBe(`/v1/${ACCOUNT}/apps`);
  });

  test("fillPath keeps resource-name slashes but encodes each segment", () => {
    expect(fillPath("/v1/{name}", { name: "accounts/a b/c:d" })).toBe("/v1/accounts/a%20b/c%3Ad");
  });

  test("fillPath rejects traversal segments", () => {
    expect(() => fillPath("/v1/{name}", { name: "accounts/../../admin" })).toThrow("Unsafe path parameter");
  });

  test("fillPath rejects missing parameters", () => {
    expect(() => fillPath("/v1/{name}", {})).toThrow("Missing path parameter");
  });

  test("fillPath rejects CRLF injection", () => {
    expect(() => fillPath("/v1/{name}", { name: "accounts/a\r\nX-Injected: 1" })).toThrow();
  });

  test("buildQuery renames xgafv and skips undefined values", () => {
    expect(buildQuery({ xgafv: "1", alt: "json", key: undefined })).toBe("?%24.xgafv=1&alt=json");
    expect(buildQuery({})).toBe("");
  });

  test("buildUrl joins the base with the operation path", () => {
    expect(buildUrl(BASE, "/v1/accounts")).toBe(`${BASE}/v1/accounts`);
    expect(buildUrl(`${BASE}/`, "v1/accounts")).toBe(`${BASE}/v1/accounts`);
  });

  test("buildUrl rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1/accounts")).toThrow();
  });

  test("buildUrl rejects CRLF injection in the path", () => {
    expect(() => buildUrl(BASE, "/v1/accounts\r\nX-Injected: 1")).toThrow();
  });

  test("buildUrl rejects path traversal", () => {
    expect(() => buildUrl(BASE, "/../../etc/passwd")).toThrow();
  });

  test("buildUrl rejects cross-origin paths", () => {
    expect(() => buildUrl(BASE, "//evil.example.com/steal")).toThrow();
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

  test("list_publisher_accounts handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { account: [accountPayload] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("list_publisher_accounts", { pageSize: 3 }, client);

    expect(result).toEqual({ account: [accountPayload] });
    expect(calls[0]?.url).toBe(`${BASE}/v1/accounts?pageSize=3`);
  });

  test("generate_network_report handler validates the report spec and posts it", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { footer: { matchingRowCount: "1" } }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "generate_network_report",
      { parent: ACCOUNT, body: { reportSpec: { dimensions: ["APP"], metrics: ["IMPRESSIONS"] } } },
      client
    );

    expect(result).toEqual({ footer: { matchingRowCount: "1" } });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`${BASE}/v1/${ACCOUNT}/networkReport:generate`);
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      reportSpec: { dimensions: ["APP"], metrics: ["IMPRESSIONS"] },
    });
  });

  test("get_publisher_account handler forwards the name and query parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, accountPayload));
    const client = makeClient(fetch);
    const result = await callMcpTool("get_publisher_account", { name: ACCOUNT, fields: "name,currencyCode" }, client);

    expect(result).toEqual(accountPayload);
    expect(calls[0]?.url).toBe(`${BASE}/v1/${ACCOUNT}?fields=name%2CcurrencyCode`);
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("list_ad_units");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ parent: ACCOUNT, unexpected: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ parent: ACCOUNT, pageSize: -1 }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ parent: ACCOUNT, pageSize: 10 }).success).toBe(true);
  });

  test("rejects an unknown report dimension", () => {
    const tool = MCP_TOOLS_BY_NAME.get("generate_mediation_report");
    const parsed = tool?.inputSchema.safeParse({
      parent: ACCOUNT,
      body: { reportSpec: { dimensions: ["NOT_A_DIMENSION"], metrics: ["CLICKS"] } },
    });
    expect(parsed?.success).toBe(false);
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
});
