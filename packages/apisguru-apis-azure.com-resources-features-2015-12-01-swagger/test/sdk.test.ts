import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const featureList = {
  value: [
    { id: "feature_id1", name: "Feature1", properties: { state: "registered" }, type: "type1" },
    { id: "feature_id2", name: "Feature2", properties: { state: "unregistered" }, type: "type2" },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /providers/Microsoft.Features/operations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Features/features",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Features/providers/{resourceProviderNamespace}/features",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Features/providers/{resourceProviderNamespace}/features/{featureName}",
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.Features/providers/{resourceProviderNamespace}/features/{featureName}/register",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("listOperations hits the operations path with api-version", async () => {
    const operations = { value: [{ name: "FeaturesOpeartion1", display: { operation: "Read" } }] };
    const { fetch, calls } = mockFetch(() => json(operations));
    const client = new OrchidClient({ fetch });
    const result = await client.listOperations();
    expect(result).toEqual(operations);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Features/operations");
    expect(url.searchParams.get("api-version")).toBe("2015-12-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("featuresListAll scopes to the subscription", async () => {
    const { fetch, calls } = mockFetch(() => json(featureList));
    const client = createClient({ fetch, apiVersion: "2015-12-01" });
    const result = await client.featuresListAll({ subscriptionId: "subid" });
    expect(result.value).toHaveLength(2);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Features/features");
    expect(url.searchParams.get("api-version")).toBe("2015-12-01");
  });

  test("featuresList and featuresGet encode provider segments", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/Feature1") ? json(featureList.value[0]) : json(featureList)
    );
    const client = new OrchidClient({ fetch });
    const list = await client.featuresList({
      subscriptionId: "sub id",
      resourceProviderNamespace: "Microsoft.Compute",
      apiVersion: "2015-12-01",
    });
    expect(list.value).toHaveLength(2);
    const single = await client.featuresGet({
      subscriptionId: "sub id",
      resourceProviderNamespace: "Microsoft.Compute",
      featureName: "Feature1",
    });
    expect(single.name).toBe("Feature1");
    const listUrl = new URL(calls[0]?.url ?? "");
    expect(listUrl.pathname).toBe(
      "/subscriptions/sub%20id/providers/Microsoft.Features/providers/Microsoft.Compute/features"
    );
    const getUrl = new URL(calls[1]?.url ?? "");
    expect(getUrl.pathname).toBe(
      "/subscriptions/sub%20id/providers/Microsoft.Features/providers/Microsoft.Compute/features/Feature1"
    );
    expect(getUrl.searchParams.get("api-version")).toBe("2015-12-01");
  });

  test("featuresRegister posts to the register path with the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(featureList.value[0]));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.featuresRegister({
      subscriptionId: "subid",
      resourceProviderNamespace: "Microsoft.Features",
      featureName: "Feature1",
    });
    expect(result.properties?.state).toBe("registered");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/subid/providers/Microsoft.Features/providers/Microsoft.Features/features/Feature1/register"
    );
  });

  test("rejects path segments containing traversal characters", async () => {
    const { fetch, calls } = mockFetch(() => json(featureList));
    const client = new OrchidClient({ fetch });
    await expect(
      client.featuresGet({
        subscriptionId: "subid",
        resourceProviderNamespace: "../secrets",
        featureName: "Feature1",
      })
    ).rejects.toThrow("Invalid resourceProviderNamespace");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(featureList)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.featuresListAll({ subscriptionId: "subid" })).resolves.toEqual(featureList);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listOperations().catch((err: unknown) => err);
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
    await expect(client.featuresListAll({ subscriptionId: "subid" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(featureList));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nB: c" }, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listOperations({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Features/operations")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_operations handler executes the SDK call", async () => {
    const operations = { value: [{ name: "FeaturesOpeartion1" }] };
    const { fetch } = mockFetch(() => json(operations));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_operations");
    if (!tool) {
      throw new Error("list_operations tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(operations));
  });

  test("features_get handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("features_get", { subscriptionId: "subid" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("features_get", {
      subscriptionId: "subid",
      resourceProviderNamespace: "Microsoft.Features",
      featureName: "Feature1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("features_register handler returns the registered feature", async () => {
    const { fetch, calls } = mockFetch(() => json(featureList.value[0]));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("features_register", {
      subscriptionId: "subid",
      resourceProviderNamespace: "Microsoft.Features",
      featureName: "Feature1",
      apiVersion: "2015-12-01",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(featureList.value[0]));
    expect(calls[0]?.method).toBe("POST");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
