import { describe, expect, test } from "bun:test";
import {
  AdsenseHostClient,
  ApiError,
  SDK_ENDPOINTS,
  buildUrl,
  createClient,
  type FetchLike,
} from "../src/client.js";
import { MCP_TOOLS, callTool, createToolContext } from "../src/mcp.js";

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

const BASE = "https://sandbox.adsensehost.test";

describe("SDK endpoint manifest", () => {
  test("declares 26 unique operations with no duplicates", () => {
    expect(SDK_ENDPOINTS.length).toBe(26);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(26);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("AdsenseHostClient", () => {
  test("lists accounts with repeated array query parameters", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ items: [{ id: "a1" }, { id: "a2" }] }) }]);
    const client = createClient({ baseUrl: BASE, fetch });
    const accounts = await client.accountsList({ filterAdClientId: ["c1", "c2"], alt: "json" });
    expect(accounts.items?.length).toBe(2);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/accounts");
    expect(url.searchParams.getAll("filterAdClientId")).toEqual(["c1", "c2"]);
    expect(url.searchParams.get("alt")).toBe("json");
  });

  test("inserts an ad unit with a JSON body and returns the created unit", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ id: "u1", name: "unit" }) }]);
    const client = new AdsenseHostClient({ baseUrl: BASE, fetch });
    const unit = await client.accountsAdunitsInsert(
      { accountId: "acc", adClientId: "cli" },
      { name: "unit", status: "ACTIVE" }
    );
    expect(unit.id).toBe("u1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "unit", status: "ACTIVE" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/accounts/acc/adclients/cli/adunits");
  });

  test("encodes path parameters and rejects traversal attempts", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ id: "acc" }) }]);
    const client = createClient({ baseUrl: BASE, fetch });
    await client.accountsGet({ accountId: "a b" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/accounts/a%20b");
    expect(() => buildUrl(BASE, "/accounts/{accountId}", { accountId: "../admin" })).toThrow();
    expect(() => buildUrl(BASE, "/accounts/{accountId}", {})).toThrow();
  });

  test("retries 503 responses and then succeeds", async () => {
    const { fetch, calls } = mockFetch([{ status: 503, body: "unavailable" }, { body: JSON.stringify({ id: "c1" }) }]);
    const client = createClient({ baseUrl: BASE, fetch, baseDelayMs: 1 });
    const adClient = await client.adclientsGet({ adClientId: "c1" });
    expect(adClient.id).toBe("c1");
    expect(calls.length).toBe(2);
  });

  test("honours the Retry-After header on 429 responses", async () => {
    const { fetch, calls } = mockFetch([
      { status: 429, headers: { "retry-after": "0" }, body: "slow down" },
      { body: JSON.stringify({ adCode: "<script/>" }) },
    ]);
    const client = createClient({ baseUrl: BASE, fetch, baseDelayMs: 1 });
    const code = await client.accountsAdunitsGetAdCode({
      accountId: "acc",
      adClientId: "cli",
      adUnitId: "unit",
      hostCustomChannelId: ["ch1"],
    });
    expect(code.adCode).toBe("<script/>");
    expect(calls.length).toBe(2);
  });

  test("throws ApiError for a non-retryable failure", async () => {
    const { fetch } = mockFetch([{ status: 404, body: JSON.stringify({ error: { code: 404 } }) }]);
    const client = createClient({ baseUrl: BASE, fetch, baseDelayMs: 1 });
    const failure = client.accountsGet({ accountId: "missing" });
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    try {
      await failure;
    } catch (error) {
      expect((error as ApiError).status).toBe(404);
    }
  });

  test("sends the API key and bearer token headers", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ kind: "adsensehost#adClient" }) }]);
    const client = createClient({ baseUrl: BASE, fetch, apiKey: "k-1", token: "t-1" });
    await client.adclientsList();
    expect(calls[0]?.headers.get("x-goog-api-key")).toBe("k-1");
    expect(calls[0]?.headers.get("authorization")).toBe("Bearer t-1");
  });

  test("rejects CRLF header injection", () => {
    expect(() => createClient({ token: "abc\r\nX-Evil: 1" })).toThrow();
    expect(() => createClient({ headers: { "X-Test": "a\nb" } })).toThrow();
  });

  test("deletes a custom channel through the nested resource path", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ id: "cc1" }) }]);
    const client = createClient({ baseUrl: BASE, fetch });
    const channel = await client.customchannelsDelete({ adClientId: "cli", customChannelId: "cc1" });
    expect(channel.id).toBe("cc1");
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url.endsWith("/adclients/cli/customchannels/cc1")).toBe(true);
  });

  test("generates a report with the full query surface", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ rows: [["2024-01-01", "10"]], totals: ["10"] }) }]);
    const client = createClient({ baseUrl: BASE, fetch });
    const report = await client.reportsGenerate({
      startDate: "2024-01-01",
      endDate: "2024-01-31",
      dimension: ["DATE", "AD_UNIT_NAME"],
      metric: ["PAGE_VIEWS"],
      sort: ["-PAGE_VIEWS"],
      maxResults: 10,
      startIndex: 0,
    });
    expect(report.totals).toEqual(["10"]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.getAll("dimension")).toEqual(["DATE", "AD_UNIT_NAME"]);
    expect(url.searchParams.getAll("metric")).toEqual(["PAGE_VIEWS"]);
    expect(url.searchParams.get("startDate")).toBe("2024-01-01");
  });

  test("aborts the request when the timeout elapses", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = createClient({ baseUrl: BASE, fetch: hanging, timeoutMs: 5, maxRetries: 0 });
    await expect(client.adclientsList()).rejects.toThrow();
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
  });

  test("invokes the SDK client through a tool handler", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ id: "acc", name: "Host" }) }]);
    const context = createToolContext({ baseUrl: BASE, fetch });
    const result = await callTool("adsensehost_accounts_get", { accountId: "acc" }, context);
    expect(result).toEqual({ id: "acc", name: "Host" });
    expect(calls[0]?.url.endsWith("/accounts/acc")).toBe(true);
  });

  test("rejects unknown tools and invalid input", async () => {
    const context = createToolContext({ baseUrl: BASE, fetch: mockFetch([{ body: "{}" }]).fetch });
    await expect(callTool("adsensehost_missing", {}, context)).rejects.toThrow("Unknown MCP tool");
    await expect(callTool("adsensehost_accounts_get", { accountId: "" }, context)).rejects.toThrow();
    await expect(callTool("adsensehost_adclients_list", { extra: 1 }, context)).rejects.toThrow();
  });

  test("starts an association session through the tool registry", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ id: "s1", status: "PENDING" }) }]);
    const context = createToolContext({ baseUrl: BASE, fetch });
    await callTool(
      "adsensehost_associationsessions_start",
      { productCode: ["AFC", "AFS"], websiteUrl: "https://example.test" },
      context
    );
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/associationsessions/start");
    expect(url.searchParams.getAll("productCode")).toEqual(["AFC", "AFS"]);
    expect(url.searchParams.get("websiteUrl")).toBe("https://example.test");
  });

  test("patches a custom channel with the body and required query id", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ id: "cc1", name: "renamed" }) }]);
    const context = createToolContext({ baseUrl: BASE, fetch });
    const channel = await callTool(
      "adsensehost_customchannels_patch",
      { adClientId: "cli", customChannelId: "cc1", customChannel: { name: "renamed" } },
      context
    );
    expect(channel).toEqual({ id: "cc1", name: "renamed" } as never);
    expect(calls[0]?.method).toBe("PATCH");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("customChannelId")).toBe("cc1");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "renamed" });
  });
});
