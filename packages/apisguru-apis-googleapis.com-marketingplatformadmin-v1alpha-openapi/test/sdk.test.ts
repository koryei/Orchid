import { describe, expect, test } from "bun:test";
import {
  ApiError,
  MarketingPlatformAdminClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
    });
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

const link = {
  analyticsAccount: "analyticsadmin.googleapis.com/accounts/1234",
  displayName: "Example Analytics",
  linkVerificationState: "LINK_VERIFICATION_STATE_VERIFIED",
  name: "organizations/42/analyticsAccountLinks/1234",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "POST /v1alpha/{analyticsAccountLink}:setPropertyServiceLevel",
      "DELETE /v1alpha/{name}",
      "GET /v1alpha/{parent}/analyticsAccountLinks",
      "POST /v1alpha/{parent}/analyticsAccountLinks",
    ]);
    expect(
      SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("marketingplatformadmin."))
    ).toBe(true);
  });
});

describe("MarketingPlatformAdminClient", () => {
  test("listAnalyticsAccountLinks builds the parent path and query parameters", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ analyticsAccountLinks: [link], nextPageToken: "next" })
    );
    const client = new MarketingPlatformAdminClient({ fetch });
    const result = await client.listAnalyticsAccountLinks("organizations/42", {
      pageSize: 10,
      pageToken: "cursor",
      prettyPrint: true,
      alt: "json",
    });
    expect(result.analyticsAccountLinks?.[0]?.displayName).toBe("Example Analytics");
    expect(result.nextPageToken).toBe("next");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://marketingplatformadmin.googleapis.com");
    expect(url.pathname).toBe("/v1alpha/organizations/42/analyticsAccountLinks");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("pageToken")).toBe("cursor");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createAnalyticsAccountLink posts the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(link));
    const client = createClient({ fetch });
    const created = await client.createAnalyticsAccountLink("organizations/42", {
      analyticsAccount: "analyticsadmin.googleapis.com/accounts/1234",
    });
    expect(created.name).toBe("organizations/42/analyticsAccountLinks/1234");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      analyticsAccount: "analyticsadmin.googleapis.com/accounts/1234",
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/v1alpha/organizations/42/analyticsAccountLinks"
    );
  });

  test("deleteAnalyticsAccountLink issues DELETE on the resource name", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new MarketingPlatformAdminClient({ fetch });
    const empty = await client.deleteAnalyticsAccountLink(
      "organizations/42/analyticsAccountLinks/1234",
      { quotaUser: "tester" }
    );
    expect(empty).toEqual({});
    expect(calls[0]?.method).toBe("DELETE");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1alpha/organizations/42/analyticsAccountLinks/1234");
    expect(url.searchParams.get("quotaUser")).toBe("tester");
  });

  test("setPropertyServiceLevel uses the custom verb path", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new MarketingPlatformAdminClient({ fetch });
    await client.setPropertyServiceLevel("organizations/42/analyticsAccountLinks/1234", {
      analyticsProperty: "analyticsadmin.googleapis.com/properties/999",
      serviceLevel: "ANALYTICS_SERVICE_LEVEL_360",
    });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/v1alpha/organizations/42/analyticsAccountLinks/1234:setPropertyServiceLevel"
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      analyticsProperty: "analyticsadmin.googleapis.com/properties/999",
      serviceLevel: "ANALYTICS_SERVICE_LEVEL_360",
    });
  });

  test("rejects path traversal, missing params, foreign origins and bad protocols", () => {
    const client = new MarketingPlatformAdminClient({ baseUrl: "https://example.test/" });
    expect(() =>
      client.buildUrl("/v1alpha/{name}", { name: "organizations/../../secret" })
    ).toThrow("Unsafe path parameter");
    expect(() =>
      client.buildUrl("/v1alpha/{name}", { name: "organizations/%2e%2e/secret" })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/v1alpha/{name}", { name: "organizations//42" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/v1alpha/{name}", {})).toThrow("Missing required path parameter");
    expect(() =>
      new MarketingPlatformAdminClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")
    ).toThrow("Unsupported protocol");
    expect(
      client
        .buildUrl("/v1alpha/{parent}/analyticsAccountLinks", { parent: "organizations/42" })
        .toString()
    ).toBe("https://example.test/v1alpha/organizations/42/analyticsAccountLinks");
  });

  test("retries 429 with Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: "rate limited" }, 429, { "Retry-After": "0" })
        : json({ analyticsAccountLinks: [] })
    );
    const client = new MarketingPlatformAdminClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAnalyticsAccountLinks("organizations/42")).resolves.toEqual({
      analyticsAccountLinks: [],
    });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting retries on 503", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new MarketingPlatformAdminClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .listAnalyticsAccountLinks("organizations/42")
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx and rejects malformed JSON", async () => {
    const notFound = mockFetch(() => json({ error: { code: 404 } }, 404));
    const client = new MarketingPlatformAdminClient({ fetch: notFound.fetch, maxRetries: 3 });
    await expect(
      client.deleteAnalyticsAccountLink("organizations/42/analyticsAccountLinks/1")
    ).rejects.toThrow("HTTP 404");
    expect(notFound.calls).toHaveLength(1);

    const broken = mockFetch(() => new Response("{not-json", { status: 200 }));
    const brokenClient = new MarketingPlatformAdminClient({ fetch: broken.fetch, maxRetries: 0 });
    await expect(brokenClient.listAnalyticsAccountLinks("organizations/42")).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("forwards custom headers, aborts via caller signal and blocks CRLF injection", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new MarketingPlatformAdminClient({
      fetch: fetchImpl,
      headers: { "X-Trace": "abc" },
      maxRetries: 0,
    });
    await expect(
      client.listAnalyticsAccountLinks("organizations/42", {}, { signal: controller.signal })
    ).rejects.toThrow("aborted");
    expect(seen[0]?.get("X-Trace")).toBe("abc");

    const injected = new MarketingPlatformAdminClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(injected.listAnalyticsAccountLinks("organizations/42")).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const key = (entry: { method: string; path: string }): string =>
      `${entry.method.toUpperCase()} ${entry.path}`;
    expect(MCP_TOOLS.map(key).sort()).toEqual(SDK_ENDPOINTS.map(key).sort());
    expect(MCP_TOOLS.map((tool) => tool.operationId).sort()).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId).sort()
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list tool handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ analyticsAccountLinks: [link] }));
    const tools = createMcpTools(new MarketingPlatformAdminClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_analytics_account_links");
    if (!tool) {
      throw new Error("list_analytics_account_links tool missing");
    }
    const result = await tool.handler({ parent: "organizations/42", pageSize: 5 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ analyticsAccountLinks: [link] });
  });

  test("set_property_service_level validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "nope" } }, 401));
    const server = createMcpServer(new MarketingPlatformAdminClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("set_property_service_level", {
      analyticsAccountLink: "organizations/42/analyticsAccountLinks/1234",
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);

    const traversal = await server.callTool("set_property_service_level", {
      analyticsAccountLink: "organizations/../secret",
      body: { analyticsProperty: "analyticsadmin.googleapis.com/properties/999" },
    });
    expect(traversal.isError).toBe(true);

    const failure = await server.callTool("set_property_service_level", {
      analyticsAccountLink: "organizations/42/analyticsAccountLinks/1234",
      body: {
        analyticsProperty: "analyticsadmin.googleapis.com/properties/999",
        serviceLevel: "ANALYTICS_SERVICE_LEVEL_STANDARD",
      },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("create and delete tools round-trip through the mock server", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/analyticsAccountLinks") ? json(link) : json({})
    );
    const server = createMcpServer(new MarketingPlatformAdminClient({ fetch }));
    const created = await server.callTool("create_analytics_account_link", {
      parent: "organizations/42",
      body: { analyticsAccount: "analyticsadmin.googleapis.com/accounts/1234" },
    });
    expect(created.isError).toBeUndefined();
    const deleted = await server.callTool("delete_analytics_account_link", {
      name: "organizations/42/analyticsAccountLinks/1234",
    });
    expect(deleted.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["POST", "DELETE"]);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(
      new MarketingPlatformAdminClient({ fetch: mockFetch(() => json({})).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-marketingplatformadmin-v1alpha-openapi");
    expect(server.version).toBe("v1alpha");
  });
});
