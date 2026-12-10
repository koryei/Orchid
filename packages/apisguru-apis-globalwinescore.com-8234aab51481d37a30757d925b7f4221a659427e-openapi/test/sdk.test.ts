import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import {
  GlobalWineScoreApiError,
  GlobalWineScoreClient,
  SDK_ENDPOINTS,
  buildUrl,
} from "../src/client";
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
): GlobalWineScoreClient {
  return new GlobalWineScoreClient({
    baseUrl: "https://api.globalwinescore.com",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const samplePage = {
  count: 1,
  next: null,
  previous: null,
  results: [
    {
      wine: "Petrus, Pomerol",
      wine_id: 114959,
      wine_slug: "petrus-pomerol",
      appellation: "Pomerol",
      appellation_slug: "pomerol",
      color: "Red",
      wine_type: "",
      regions: ["Bordeaux"],
      country: "France",
      classification: null,
      vintage: "2000",
      date: "2016-05-12",
      is_primeurs: false,
      score: 99.02,
      confidence_index: "A+",
      journalist_count: 6,
      lwin: 1014033,
      lwin_11: 10140332000,
    },
  ],
};

describe("GlobalWineScoreClient", () => {
  test("listHistoricalGws issues a token-authenticated GET on the historical path", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, samplePage));
    const client = makeClient(fetch);
    const page = await client.listHistoricalGws();
    expect(page.count).toBe(1);
    expect(page.results[0]?.wine_slug).toBe("petrus-pomerol");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://api.globalwinescore.com/globalwinescores/");
    expect(calls[0]?.headers.get("Authorization")).toBe("Token test-token");
  });

  test("listLatestGws hits the latest path", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, samplePage));
    const client = makeClient(fetch);
    const page = await client.listLatestGws();
    expect(page.results).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.globalwinescore.com/globalwinescores/latest/");
  });

  test("serialises every filter, repeating wine_id and dropping undefined values", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, samplePage));
    const client = makeClient(fetch);
    await client.listHistoricalGws({
      wine_id: [114959, 114952],
      vintage: "2000",
      color: "red",
      is_primeurs: false,
      lwin: "1014033",
      lwin_11: "10140332000",
      limit: 10,
      offset: 0,
      ordering: "-score",
      format: "json",
    });
    const url = new URL(String(calls[0]?.url));
    expect(url.searchParams.getAll("wine_id")).toEqual(["114959", "114952"]);
    expect(url.searchParams.get("vintage")).toBe("2000");
    expect(url.searchParams.get("color")).toBe("red");
    expect(url.searchParams.get("is_primeurs")).toBe("false");
    expect(url.searchParams.get("lwin")).toBe("1014033");
    expect(url.searchParams.get("lwin_11")).toBe("10140332000");
    expect(url.searchParams.get("limit")).toBe("10");
    expect(url.searchParams.get("offset")).toBe("0");
    expect(url.searchParams.get("ordering")).toBe("-score");
    expect(url.searchParams.get("format")).toBe("json");
  });

  test("requests XML through the Accept header override", async () => {
    const { fetch, calls } = mockTransport(() => new Response("<root><count>1</count></root>", { status: 200 }));
    const client = makeClient(fetch);
    const body = await client.request<string>("GET", "/globalwinescores/", {
      headers: { Accept: "application/xml" },
    });
    expect(body).toContain("<count>1</count>");
    expect(calls[0]?.headers.get("Accept")).toBe("application/xml");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { detail: "unavailable" }) : jsonResponse(200, samplePage)
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const page = await client.listLatestGws();
    expect(page.count).toBe(1);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { detail: "rate limited" }, { "Retry-After": "0" })
        : jsonResponse(200, samplePage)
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const page = await client.listHistoricalGws({ limit: 1 });
    expect(page.results).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("surfaces a GlobalWineScoreApiError carrying status, body and detail", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(403, { detail: "Authentication credentials were not provided." })
    );
    const client = makeClient(fetch);
    const caught = await client.listHistoricalGws().catch((err: unknown) => err);
    expect(caught instanceof GlobalWineScoreApiError).toBe(true);
    const apiError = caught as GlobalWineScoreApiError;
    expect(apiError.status).toBe(403);
    expect(apiError.detail).toBe("Authentication credentials were not provided.");
  });

  test("refreshes the API token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, samplePage));
    let counter = 0;
    const client = new GlobalWineScoreClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.listLatestGws();
    await client.listHistoricalGws();
    expect(calls[0]?.headers.get("Authorization")).toBe("Token token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Token token-2");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl("https://api.globalwinescore.com", "/wines/{wine_id}/", { wine_id: "a b" }, { limit: 10 });
    expect(url).toBe("https://api.globalwinescore.com/wines/a%20b/?limit=10");
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://api.globalwinescore.com", "/wines/{wine_id}", { wine_id: "../admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/globalwinescores/")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://api.globalwinescore.com", "/wines/{wine_id}/")).toThrow(
      "Missing required path parameter: wine_id"
    );
  });

  test("does not let CR/LF leak into the resolved URL", () => {
    const url = buildUrl("https://api.globalwinescore.com", "/globalwinescores/", undefined, {
      vintage: "2000\r\nX-Injected: 1",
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

  test("list_historical_gws handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, samplePage));
    const client = makeClient(fetch);
    const result = await callMcpTool("list_historical_gws", { vintage: "2000", limit: 5 }, client);
    expect(result).toEqual(samplePage);
    expect(calls[0]?.url).toBe("https://api.globalwinescore.com/globalwinescores/?vintage=2000&limit=5");
  });

  test("list_latest_gws handler forwards colour and ordering filters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, samplePage));
    const client = makeClient(fetch);
    await callMcpTool("list_latest_gws", { color: "white", ordering: "-date", wine_id: [114959] }, client);
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe("/globalwinescores/latest/");
    expect(url.searchParams.get("color")).toBe("white");
    expect(url.searchParams.get("ordering")).toBe("-date");
    expect(url.searchParams.getAll("wine_id")).toEqual(["114959"]);
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("list_historical_gws");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({ extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ color: "purple" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ wine_id: [] }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ wine_id: [114959], ordering: "score" }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, samplePage));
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
      here.endsWith(
        path.join(
          "packages",
          "apisguru-apis-globalwinescore.com-8234aab51481d37a30757d925b7f4221a659427e-openapi",
          "test"
        )
      )
    ).toBe(true);
  });
});
