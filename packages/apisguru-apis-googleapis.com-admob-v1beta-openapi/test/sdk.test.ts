import { describe, expect, test } from "bun:test";
import {
  AdmobClient,
  ApiError,
  SDK_ENDPOINTS,
  buildUrl,
  createClient,
  type FetchLike,
} from "../src/client.js";
import { MCP_TOOLS, callTool, createToolContext, listTools } from "../src/mcp.js";

interface CapturedRequest {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

interface MockResponse {
  readonly status?: number;
  readonly body?: string;
  readonly headers?: Record<string, string>;
}

function mockFetch(responses: MockResponse[]): { fetch: FetchLike; calls: CapturedRequest[] } {
  const calls: CapturedRequest[] = [];
  let index = 0;
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: input,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const next = responses[Math.min(index, responses.length - 1)] ?? {};
    index += 1;
    return new Response(next.body ?? "", {
      status: next.status ?? 200,
      headers: next.headers ?? { "content-type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

const BASE = "https://admob.sandbox.test";

describe("SDK endpoint manifest", () => {
  test("declares a unique entry for every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.length).toBe(19);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(19);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("AdmobClient", () => {
  test("lists publisher accounts with paging parameters", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ account: [{ name: "accounts/pub-1" }], nextPageToken: "next" }) },
    ]);
    const client = createClient({ baseUrl: BASE, fetch });
    const result = await client.listPublisherAccounts({ pageSize: 5, pageToken: "cursor" });
    expect(result.account?.[0]?.name).toBe("accounts/pub-1");
    expect(result.nextPageToken).toBe("next");
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe("/v1beta/accounts");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("cursor");
  });

  test("gets a publisher account and forwards common query parameters", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ name: "accounts/pub-9876543210987654", publisherId: "pub-9876543210987654" }) },
    ]);
    const client = new AdmobClient({ baseUrl: BASE, fetch });
    const account = await client.getPublisherAccount("accounts/pub-9876543210987654", {
      prettyPrint: true,
      fields: "name,publisherId",
    });
    expect(account.publisherId).toBe("pub-9876543210987654");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta/accounts/pub-9876543210987654");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("fields")).toBe("name,publisherId");
  });

  test("patches a mediation group with a JSON body and update mask", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ name: "accounts/pub-1/mediationGroups/7", displayName: "Updated" }) },
    ]);
    const client = createClient({ baseUrl: BASE, fetch });
    const updated = await client.patchMediationGroup(
      "accounts/pub-1/mediationGroups/7",
      { displayName: "Updated" },
      { updateMask: "display_name" }
    );
    expect(updated.displayName).toBe("Updated");
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ displayName: "Updated" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("updateMask")).toBe("display_name");
  });

  test("creates an ad unit mapping and a batch of mappings", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ name: "accounts/pub-1/adUnits/2/adUnitMappings/9" }) },
      { body: JSON.stringify({ adUnitMappings: [{ name: "accounts/pub-1/adUnits/2/adUnitMappings/9" }] }) },
    ]);
    const client = createClient({ baseUrl: BASE, fetch });
    await client.createAdUnitMapping("accounts/pub-1/adUnits/2", {
      displayName: "Mapping",
      adapterId: "5450213213286189855",
    });
    const batch = await client.batchCreateAdUnitMappings("accounts/pub-1", {
      requests: [{ parent: "accounts/pub-1/adUnits/2", adUnitMapping: { displayName: "Mapping" } }],
    });
    expect(batch.adUnitMappings?.length).toBe(1);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/v1beta/accounts/pub-1/adUnitMappings:batchCreate");
    expect(JSON.parse(calls[1]?.body ?? "{}").requests.length).toBe(1);
  });

  test("generates network, mediation and campaign reports", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ header: { reportingTimeZone: "America/Los_Angeles" } }) },
      { body: JSON.stringify({ footer: { matchingRowCount: "3" } }) },
      { body: JSON.stringify({ rows: [{ metricValues: { IMPRESSIONS: { integerValue: "10" } } }] }) },
    ]);
    const client = createClient({ baseUrl: BASE, fetch });
    const network = await client.generateNetworkReport("accounts/pub-1", {
      reportSpec: { dimensions: ["DATE"], metrics: ["IMPRESSIONS"], maxReportRows: 100 },
    });
    const mediation = await client.generateMediationReport("accounts/pub-1", {
      reportSpec: { dimensions: ["AD_SOURCE"], metrics: ["OBSERVED_ECPM"] },
    });
    const campaign = await client.generateCampaignReport("accounts/pub-1", {
      reportSpec: { dimensions: ["CAMPAIGN_ID"], metrics: ["CLICKS"] },
    });
    expect(network.header?.reportingTimeZone).toBe("America/Los_Angeles");
    expect(mediation.footer?.matchingRowCount).toBe("3");
    expect(campaign.rows?.[0]?.metricValues?.IMPRESSIONS?.integerValue).toBe("10");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1beta/accounts/pub-1/networkReport:generate");
    expect(new URL(calls[2]?.url ?? "").pathname).toBe("/v1beta/accounts/pub-1/campaignReport:generate");
  });

  test("encodes resource names and rejects traversal attempts", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ name: "accounts/pub-1" }) }]);
    const client = createClient({ baseUrl: BASE, fetch });
    await client.getPublisherAccount("accounts/pub 1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1beta/accounts/pub%201");
    expect(() => buildUrl(BASE, "/v1beta/{name}", { name: "accounts/../admin" })).toThrow();
    expect(() => buildUrl(BASE, "/v1beta/{name}", { name: "" })).toThrow();
    expect(() => buildUrl("ftp://admob.test", "/v1beta/accounts")).toThrow();
  });

  test("retries 503 responses and then succeeds", async () => {
    const { fetch, calls } = mockFetch([{ status: 503, body: "unavailable" }, { body: JSON.stringify({ apps: [] }) }]);
    const client = createClient({ baseUrl: BASE, fetch, baseDelayMs: 1 });
    const apps = await client.listApps("accounts/pub-1");
    expect(apps.apps).toEqual([]);
    expect(calls.length).toBe(2);
  });

  test("throws ApiError for a non-retryable failure", async () => {
    const { fetch } = mockFetch([{ status: 404, body: JSON.stringify({ error: { code: 404 } }) }]);
    const client = createClient({ baseUrl: BASE, fetch, baseDelayMs: 1 });
    const failure = client.getPublisherAccount("accounts/missing");
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    try {
      await failure;
    } catch (error) {
      expect((error as ApiError).status).toBe(404);
    }
  });

  test("sends a bearer token header and the api key query parameter", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ adapters: [] }) }]);
    const client = createClient({ baseUrl: BASE, fetch, token: "ya29.token", apiKey: "api-key-1" });
    await client.listAdapters("accounts/pub-1/adSources/5");
    expect(calls[0]?.headers.get("authorization")).toBe("Bearer ya29.token");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("key")).toBe("api-key-1");
  });

  test("rejects CRLF header injection", () => {
    expect(() => createClient({ token: "abc\r\nX-Evil: 1" })).toThrow();
    expect(() => createClient({ headers: { "X-Test": "a\nb" } })).toThrow();
  });

  test("aborts the request when the timeout elapses", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = createClient({ baseUrl: BASE, fetch: hanging, timeoutMs: 5, maxRetries: 0 });
    await expect(client.listPublisherAccounts()).rejects.toThrow();
  });
});

describe("MCP server tools", () => {
  test("exposes one tool per endpoint with strict schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    const covered = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(covered.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
    expect(listTools().length).toBe(MCP_TOOLS.length);
  });

  test("invokes the SDK client through a tool handler", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ name: "accounts/pub-1", platform: "ANDROID" }) }]);
    const context = createToolContext({ baseUrl: BASE, fetch });
    const result = await callTool("admob_accounts_apps_create", { parent: "accounts/pub-1", app: { platform: "ANDROID" } }, context);
    expect(result).toEqual({ name: "accounts/pub-1", platform: "ANDROID" });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1beta/accounts/pub-1/apps");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ platform: "ANDROID" });
  });

  test("routes report generation through the tool registry", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ rows: [] }) }]);
    const context = createToolContext({ baseUrl: BASE, fetch });
    const result = await callTool(
      "admob_accounts_mediationReport_generate",
      { parent: "accounts/pub-1", request: { reportSpec: { metrics: ["IMPRESSIONS"] } } },
      context
    );
    expect(result).toEqual({ rows: [] });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1beta/accounts/pub-1/mediationReport:generate");
  });

  test("rejects unknown tools and invalid input", async () => {
    const context = createToolContext({ baseUrl: BASE, fetch: mockFetch([{ body: "{}" }]).fetch });
    await expect(callTool("admob_missing", {}, context)).rejects.toThrow("Unknown MCP tool");
    await expect(callTool("admob_accounts_get", { name: "" }, context)).rejects.toThrow();
    await expect(callTool("admob_accounts_list", { extra: 1 }, context)).rejects.toThrow();
    await expect(callTool("admob_accounts_list", { alt: "xml" }, context)).rejects.toThrow();
  });
});
