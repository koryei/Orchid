import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import {
  DfaReportingClient,
  OrchidApiError,
  SDK_ENDPOINTS,
  SDK_ENDPOINT_BY_OPERATION_ID,
} from "../src/client";
import { MCP_TOOLS, callMcpTool, mcpClientConfig } from "../src/mcp";

interface Captured {
  url: URL;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(payload: unknown, status = 200): { fetch: typeof fetch; calls: Captured[] } {
  const calls: Captured[] = [];
  const impl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const headers = new Headers(init?.headers);
    calls.push({
      url: new URL(String(input)),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : null,
    });
    return new Response(payload === undefined ? null : JSON.stringify(payload), {
      status,
      headers: { "content-type": "application/json" },
    });
  }) as typeof fetch;
  return { fetch: impl, calls };
}

describe("SDK_ENDPOINTS", () => {
  test("covers the spec with 205 unique method/path pairs", () => {
    expect(SDK_ENDPOINTS.length).toBe(205);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(205);
  });

  test("indexes every endpoint by operationId", () => {
    expect(SDK_ENDPOINT_BY_OPERATION_ID.size).toBe(SDK_ENDPOINTS.length);
    const entry = SDK_ENDPOINT_BY_OPERATION_ID.get("dfareporting.accounts.list");
    expect(entry).toEqual({ method: "GET", path: "/userprofiles/{profileId}/accounts", operationId: "dfareporting.accounts.list" });
  });
});

describe("DfaReportingClient", () => {
  test("builds URLs with encoded path params, sorted query and API key", () => {
    const client = new DfaReportingClient({ apiKey: "k1" });
    const url = new URL(
      client.buildUrl("/userprofiles/{profileId}/ads/{id}", {
        pathParams: { profileId: "42", id: "a/b" },
        query: { zeta: "z", ids: ["1", "2"], active: true, alpha: 5, skipped: undefined },
      })
    );
    expect(url.pathname).toBe("/dfareporting/v3.4/userprofiles/42/ads/a%2Fb");
    expect(url.searchParams.get("key")).toBe("k1");
    expect(url.searchParams.getAll("ids")).toEqual(["1", "2"]);
    expect(url.searchParams.get("active")).toBe("true");
    expect(url.searchParams.get("alpha")).toBe("5");
    expect(url.searchParams.has("skipped")).toBe(false);
    const raw = url.search.slice(1).split("&").map((p) => p.split("=")[0]).sort();
    expect(raw).toEqual(["active", "alpha", "ids", "ids", "key", "zeta"]);
  });

  test("throws when a path parameter is missing", () => {
    const client = new DfaReportingClient();
    expect(() => client.buildUrl("/userprofiles/{profileId}", {})).toThrow("Missing path parameter: profileId");
  });

  test("sends bearer token, JSON body and parses the response", async () => {
    const mock = mockFetch({ kind: "dfareporting#account", id: "7" });
    const client = new DfaReportingClient({ accessToken: "tok", fetch: mock.fetch });
    const res = await client.request("PATCH", "/userprofiles/{profileId}/accounts", {
      pathParams: { profileId: "3" },
      query: { id: "7" },
      body: { name: "acme" },
    });
    expect(res.status).toBe(200);
    expect(res.ok).toBe(true);
    expect(res.data).toEqual({ kind: "dfareporting#account", id: "7" });
    const call = mock.calls[0] as Captured;
    expect(call.method).toBe("PATCH");
    expect(call.url.pathname).toBe("/dfareporting/v3.4/userprofiles/3/accounts");
    expect(call.url.searchParams.get("id")).toBe("7");
    expect(call.headers.get("authorization")).toBe("Bearer tok");
    expect(call.headers.get("content-type")).toBe("application/json");
    expect(call.body).toBe(JSON.stringify({ name: "acme" }));
  });

  test("handles empty response bodies", async () => {
    const mock = mockFetch(undefined, 204);
    const client = new DfaReportingClient({ fetch: mock.fetch });
    const res = await client.request("DELETE", "/userprofiles/{profileId}/eventTags/{id}", {
      pathParams: { profileId: "1", id: "9" },
    });
    expect(res.status).toBe(204);
    expect(res.data).toBeUndefined();
  });

  test("raises OrchidApiError with parsed body on failure", async () => {
    const mock = mockFetch({ error: { code: 429, message: "rate limited" } }, 429);
    const client = new DfaReportingClient({ fetch: mock.fetch });
    const attempt = client.request("GET", "/userprofiles");
    await expect(attempt).rejects.toBeInstanceOf(OrchidApiError);
    try {
      await attempt;
    } catch (err) {
      const apiError = err as OrchidApiError;
      expect(apiError.status).toBe(429);
      expect(apiError.body).toEqual({ error: { code: 429, message: "rate limited" } });
    }
  });

  test("call() dispatches an operation by operationId and rejects unknown ones", async () => {
    const mock = mockFetch({ items: [] });
    const client = new DfaReportingClient({ fetch: mock.fetch });
    await client.call("dfareporting.userProfiles.list");
    expect((mock.calls[0] as Captured).url.pathname).toBe("/dfareporting/v3.4/userprofiles");
    await expect(client.call("dfareporting.nope")).rejects.toThrow("Unknown operationId: dfareporting.nope");
  });

  test("call() honours an AbortSignal", async () => {
    const controller = new AbortController();
    const abortingFetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
      controller.abort();
      if (init?.signal?.aborted) throw new Error("aborted");
      return new Response("{}", { status: 200 });
    }) as typeof fetch;
    const client = new DfaReportingClient({ fetch: abortingFetch });
    await expect(client.call("dfareporting.userProfiles.list", { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP_TOOLS", () => {
  beforeEach(() => {
    mcpClientConfig.baseUrl = "https://mock.example/dfareporting/v3.4";
    mcpClientConfig.accessToken = "mcp-token";
  });

  afterEach(() => {
    delete mcpClientConfig.baseUrl;
    delete mcpClientConfig.accessToken;
    delete mcpClientConfig.fetch;
  });

  test("exposes one tool per endpoint with strict schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.name.startsWith("dfareporting_")).toBe(true);
      expect(tool.method).toBe(tool.method.toUpperCase());
    }
  });

  test("schema requires every path parameter and rejects unknown keys", () => {
    const tool = MCP_TOOLS.find((t) => t.operationId === "dfareporting.ads.get");
    expect(tool).toBeDefined();
    if (!tool) return;
    expect(tool.inputSchema.safeParse({}).success).toBe(false);
    expect(tool.inputSchema.safeParse({ profileId: "1" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ profileId: "1", id: "2" }).success).toBe(true);
    expect(tool.inputSchema.safeParse({ profileId: "1", id: "2", extra: true }).success).toBe(false);
  });

  test("handler performs the real HTTP call through the SDK", async () => {
    const mock = mockFetch({ kind: "dfareporting#userProfileList", items: [{ profileId: "1" }] });
    mcpClientConfig.fetch = mock.fetch;
    const result = await callMcpTool("dfareporting_userProfiles_list", {});
    expect(result.data).toEqual({ kind: "dfareporting#userProfileList", items: [{ profileId: "1" }] });
    const call = mock.calls[0] as Captured;
    expect(call.method).toBe("GET");
    expect(call.url.origin).toBe("https://mock.example");
    expect(call.url.pathname).toBe("/dfareporting/v3.4/userprofiles");
    expect(call.headers.get("authorization")).toBe("Bearer mcp-token");
  });

  test("handler forwards path params, query and body", async () => {
    const mock = mockFetch({ id: "5" });
    mcpClientConfig.fetch = mock.fetch;
    await callMcpTool("dfareporting_campaigns_update", {
      profileId: "99",
      body: { name: "spring", advertiserId: "1" },
    });
    const call = mock.calls[0] as Captured;
    expect(call.method).toBe("PUT");
    expect(call.url.pathname).toBe("/dfareporting/v3.4/userprofiles/99/campaigns");
    expect(call.body).toBe(JSON.stringify({ name: "spring", advertiserId: "1" }));

    const mock2 = mockFetch({});
    mcpClientConfig.fetch = mock2.fetch;
    await callMcpTool("dfareporting_reports_files_list", {
      profileId: "1",
      reportId: "2",
      query: { maxResults: 10, sortField: "ID" },
    });
    const call2 = mock2.calls[0] as Captured;
    expect(call2.url.pathname).toBe("/dfareporting/v3.4/userprofiles/1/reports/2/files");
    expect(call2.url.searchParams.get("maxResults")).toBe("10");
    expect(call2.url.searchParams.get("sortField")).toBe("ID");
  });

  test("handler surfaces API errors", async () => {
    const mock = mockFetch({ error: { code: 403 } }, 403);
    mcpClientConfig.fetch = mock.fetch;
    await expect(callMcpTool("dfareporting_accounts_list", { profileId: "1" })).rejects.toBeInstanceOf(OrchidApiError);
  });
});
