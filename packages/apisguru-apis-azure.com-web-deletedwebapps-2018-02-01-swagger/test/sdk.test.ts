import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  fillPath,
  type DeletedWebApp,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const SUB = "34adfa4f-cedf-4dc0-ba29-b6d1a69ab345";
const SITE: DeletedWebApp = {
  name: "wussite6",
  type: "Microsoft.Web/locations/deletedSites",
  properties: {
    deletedSiteId: 9,
    deletedSiteName: "wussite6",
    deletedTimestamp: "2019-05-09T22:29:05.1337007",
    geoRegionName: "West US 2",
    kind: "app",
    resourceGroup: "rg1",
    slot: "Production",
    subscription: SUB,
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/deletedSites",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/locations/{location}/deletedSites",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/locations/{location}/deletedSites/{deletedSiteId}",
    ]);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual([
      "DeletedWebApps_List",
      "DeletedWebApps_ListByLocation",
      "DeletedWebApps_GetDeletedWebAppByLocation",
    ]);
  });
});

describe("OrchidClient", () => {
  test("listDeletedSites hits the subscription path and sends api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [SITE] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listDeletedSites({ subscriptionId: SUB });
    expect(result.value).toHaveLength(1);
    expect(result.value[0]?.name).toBe("wussite6");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Web/deletedSites`);
    expect(url.searchParams.get("api-version")).toBe("2018-02-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listDeletedSitesByLocation encodes the location and honours apiVersion override", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [], nextLink: "https://next" }));
    const client = createClient({ fetch });
    const result = await client.listDeletedSitesByLocation({
      subscriptionId: SUB,
      location: "West US 2",
      apiVersion: "2019-01-01",
    });
    expect(result.nextLink).toBe("https://next");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.Web/locations/West%20US%202/deletedSites`
    );
    expect(url.searchParams.get("api-version")).toBe("2019-01-01");
  });

  test("getDeletedWebAppByLocation decodes a single resource", async () => {
    const { fetch, calls } = mockFetch(() => json(SITE));
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com/" });
    const site = await client.getDeletedWebAppByLocation({
      subscriptionId: SUB,
      location: "West US 2",
      deletedSiteId: "9",
    });
    expect(site.properties?.deletedSiteId).toBe(9);
    expect(site.properties?.slot).toBe("Production");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.Web/locations/West%20US%202/deletedSites/9`
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listDeletedSites({ subscriptionId: SUB })).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listDeletedSites({ subscriptionId: SUB }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "InvalidAuthenticationToken" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listDeletedSites({ subscriptionId: SUB })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listDeletedSites({ subscriptionId: SUB })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listDeletedSites({ subscriptionId: SUB }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects CRLF header values before any request is sent", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Bad": "value\r\nInjected: 1" }, maxRetries: 0 });
    await expect(client.listDeletedSites({ subscriptionId: SUB })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(calls).toHaveLength(0);
  });

  test("blocks cross-origin and unsupported base URLs", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/subscriptions")).toThrow(
      "Unsupported protocol"
    );
    expect(() => fillPath("/subscriptions/{subscriptionId}", {})).toThrow("Missing path parameter");
    expect(
      fillPath("/subscriptions/{subscriptionId}", { subscriptionId: "a b/c" })
    ).toBe("/subscriptions/a%20b%2Fc");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list tool executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [SITE] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "deleted_web_apps_list");
    if (!tool) {
      throw new Error("deleted_web_apps_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("wussite6");
  });

  test("location tools validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Denied" } }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("deleted_web_apps_list_by_location", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("deleted_web_apps_get_by_location", {
      subscriptionId: SUB,
      location: "West US 2",
      deletedSiteId: "9",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
    expect(server.name).toBe("apisguru-apis-azure.com-web-deletedwebapps-2018-02-01-swagger");
  });
});
