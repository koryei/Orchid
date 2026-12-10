import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const SPEC_OPERATIONS = [
  "GET /providers/Microsoft.Web/publishingUsers/web",
  "PUT /providers/Microsoft.Web/publishingUsers/web",
  "GET /providers/Microsoft.Web/sourcecontrols",
  "GET /providers/Microsoft.Web/sourcecontrols/{sourceControlType}",
  "PUT /providers/Microsoft.Web/sourcecontrols/{sourceControlType}",
  "GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/billingMeters",
  "POST /subscriptions/{subscriptionId}/providers/Microsoft.Web/checknameavailability",
  "GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/deploymentLocations",
  "GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/geoRegions",
  "POST /subscriptions/{subscriptionId}/providers/Microsoft.Web/listSitesAssignedToHostName",
  "GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/premieraddonoffers",
  "GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/skus",
  "POST /subscriptions/{subscriptionId}/providers/Microsoft.Web/verifyHostingEnvironmentVnet",
  "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/moveResources",
  "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/validate",
  "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/validateMoveResources",
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual(SPEC_OPERATIONS);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(SPEC_OPERATIONS.length);
  });
});

describe("OrchidClient", () => {
  test("getPublishingUser sends GET with the api-version query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "publishing", properties: { publishingUserName: "u" } }));
    const client = new OrchidClient({ fetch });
    const result = await client.getPublishingUser();
    expect(result).toEqual({ id: "publishing", properties: { publishingUserName: "u" } });
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Web/publishingUsers/web");
    expect(url.searchParams.get("api-version")).toBe("2016-03-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("updateSourceControl encodes the path parameter and serializes the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "token" }));
    const client = createClient({ fetch });
    await client.updateSourceControl("git hub", { properties: { token: "secret" } });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PUT");
    expect(url.pathname).toBe("/providers/Microsoft.Web/sourcecontrols/git%20hub");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { token: "secret" } });
  });

  test("listBillingMeters and listGeoRegions forward optional filters only when provided", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.listBillingMeters("sub-1", { billingLocation: "West US" });
    await client.listBillingMeters("sub-1");
    await client.listGeoRegions("sub-1", { sku: "Free", linuxWorkersEnabled: true });
    const first = new URL(calls[0]?.url ?? "");
    expect(first.pathname).toBe("/subscriptions/sub-1/providers/Microsoft.Web/billingMeters");
    expect(first.searchParams.get("billingLocation")).toBe("West US");
    const second = new URL(calls[1]?.url ?? "");
    expect(second.searchParams.has("billingLocation")).toBe(false);
    const third = new URL(calls[2]?.url ?? "");
    expect(third.searchParams.get("sku")).toBe("Free");
    expect(third.searchParams.get("linuxWorkersEnabled")).toBe("true");
  });

  test("moveResources and validateMove resolve to undefined on 204 No Content", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const moveResult = await client.moveResources("sub-1", "rg-1", {
      resources: ["/a"],
      targetResourceGroup: "rg-2",
    });
    const validateResult = await client.validateMove("sub-1", "rg-1", { resources: [] });
    expect(moveResult).toBeUndefined();
    expect(validateResult).toBeUndefined();
    expect(calls).toHaveLength(2);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/subscriptions/sub-1/resourceGroups/rg-1/moveResources");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/validateMoveResources"
    );
  });

  test("validate posts to the Microsoft.Web provider path and returns the payload", async () => {
    const payload = { status: "Success", error: { code: "ok", message: "fine" } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.validate("sub-1", "rg-1", {
      name: "site",
      type: "Site",
      location: "West US",
      properties: {},
    });
    expect(result).toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Web/validate"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ skus: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listSkus("sub-1")).resolves.toEqual({ skus: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listSourceControls().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listPremierAddOnOffers("sub-1")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getSourceControl("GitHub")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listSkus("sub-1", { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and builds same-origin URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/skus")).toThrow("Unsupported protocol");
    const secure = new OrchidClient({ baseUrl: "https://management.azure.com/" });
    const url = secure.buildUrl("/subscriptions/sub-1/providers/Microsoft.Web/skus", {
      "api-version": "2016-03-01",
    });
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub-1/providers/Microsoft.Web/skus");
    expect(url.searchParams.get("api-version")).toBe("2016-03-01");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "value\r\nInjected: 1" }, maxRetries: 0 });
    await expect(client.listSkus("sub-1")).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(SPEC_OPERATIONS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_skus handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ resourceType: "sites", skus: [] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_skus");
    if (!tool) {
      throw new Error("list_skus tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub-1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"resourceType":"sites","skus":[]}');
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/subscriptions/sub-1/providers/Microsoft.Web/skus");
  });

  test("validate handler rejects invalid input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad request" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("validate", { subscriptionId: "", resourceGroupName: "rg-1", body: {} });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("validate", {
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      body: { name: "site" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("move_resources handler returns a text result for 204 responses", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("move_resources", {
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      body: { resources: [], targetResourceGroup: "rg-2" },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("204 No Content");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SPEC_OPERATIONS.length);
  });
});
