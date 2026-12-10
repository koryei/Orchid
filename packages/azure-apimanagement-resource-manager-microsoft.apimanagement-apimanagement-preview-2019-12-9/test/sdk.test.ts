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

const POLICY_PATH =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/policyDescriptions";

const collection = {
  value: [{ name: "rate-limit", description: "Rate limit policy", scope: "Api" }],
  count: 1,
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policyDescriptions`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listPolicyDescriptions expands path params, api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(collection));
    const client = new OrchidClient({ fetch, token: "client-token" });
    const result = await client.listPolicyDescriptions({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      serviceName: "apim-1",
      scope: "Api",
    });
    expect(result).toEqual(collection);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer client-token");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(POLICY_PATH);
    expect(url.searchParams.get("api-version")).toBe("2019-12-01-preview");
    expect(url.searchParams.get("scope")).toBe("Api");
  });

  test("supports apiVersion and per-call token overrides", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, baseUrl: "https://example.test/" });
    await client.listPolicyDescriptions(
      {
        subscriptionId: "s",
        resourceGroupName: "r",
        serviceName: "n",
        apiVersion: "2020-01-01",
      },
      { token: "call-token" }
    );
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
    expect(url.searchParams.get("scope")).toBeNull();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer call-token");
  });

  test("rejects missing path parameters before issuing a request", async () => {
    const { fetch, calls } = mockFetch(() => json(collection));
    const client = new OrchidClient({ fetch });
    await expect(
      client.listPolicyDescriptions({ subscriptionId: "", resourceGroupName: "r", serviceName: "n" })
    ).rejects.toThrow("Missing path parameter: subscriptionId");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(collection)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.listPolicyDescriptions({ subscriptionId: "s", resourceGroupName: "r", serviceName: "n" })
    ).resolves.toEqual(collection);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .listPolicyDescriptions({ subscriptionId: "s", resourceGroupName: "r", serviceName: "n" })
      .catch((err: unknown) => err);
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
    await expect(
      client.listPolicyDescriptions({ subscriptionId: "s", resourceGroupName: "r", serviceName: "n" })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.listPolicyDescriptions({ subscriptionId: "s", resourceGroupName: "r", serviceName: "n" })
    ).rejects.toThrow("Malformed JSON response");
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
      client.listPolicyDescriptions(
        { subscriptionId: "s", resourceGroupName: "r", serviceName: "n" },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/policyDescriptions")).toThrow("Unsupported protocol");
    const injecting = new OrchidClient({
      fetch: mockFetch(() => json(collection)).fetch,
      headers: { "X-Test": "value\r\nInjected: 1" },
    });
    return expect(
      injecting.listPolicyDescriptions({ subscriptionId: "s", resourceGroupName: "r", serviceName: "n" })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policyDescriptions`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ subscriptionId: "s" }).success).toBe(false);
    }
  });

  test("policy description handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(collection));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "policy_description_list_by_service");
    if (!tool) {
      throw new Error("policy_description_list_by_service tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      serviceName: "apim-1",
      scope: "Tenant",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(collection));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("scope")).toBe("Tenant");
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("policy_description_list_by_service", { scope: "Nope" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("policy_description_list_by_service", {
      subscriptionId: "s",
      resourceGroupName: "r",
      serviceName: "n",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(collection)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
    expect(server.name).toContain("azure-apimanagement");
    expect(server.version).toBe("2019-12-01-preview");
  });
});
