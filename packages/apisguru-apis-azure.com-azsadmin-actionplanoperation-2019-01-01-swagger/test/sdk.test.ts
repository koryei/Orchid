import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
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

const SUBSCRIPTION = "20ff7fc3-e762-44dd-bd96-b71116dcdc23";
const PLAN = "5f7d40b0-c504-4ebe-9db2-6f906d0faf6e";
const OPERATION = "DeploySubOwnerResources";

const sampleOperation = {
  id: `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Deployment.Admin/locations/global/actionplans/${PLAN}/operations/${OPERATION}`,
  name: `global/${PLAN}/${OPERATION}`,
  type: "Microsoft.Deployment.Admin/locations/actionplans/operations",
  eTag: "etag-value",
  properties: {
    description: "Script demonstrating how to deploy resources from subscription owner access.",
    provisioningState: "Succeeded",
    startTime: "2019-10-15T19:35:23.8889341Z",
    endTime: "2019-10-15T19:36:29.4432822Z",
    title: "Deploy Subscription Owner RG",
    type: "Script",
    subscriptionId: SUBSCRIPTION,
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Deployment.Admin/locations/global/actionPlans/{planId}/operations`,
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Deployment.Admin/locations/global/actionPlans/{planId}/operations/{operationId}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listOperations hits the collection URL with the default api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [sampleOperation] }));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.listOperations({ subscriptionId: SUBSCRIPTION, planId: PLAN });
    expect(result.value).toHaveLength(1);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Deployment.Admin/locations/global/actionPlans/${PLAN}/operations`
    );
    expect(url.searchParams.get("api-version")).toBe("2019-01-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("getOperation interpolates every path parameter and honours an api-version override", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleOperation));
    const client = createClient({ fetch, baseUrl: "https://example.test/arm/" });
    const result = await client.getOperation({
      subscriptionId: SUBSCRIPTION,
      planId: PLAN,
      operationId: OPERATION,
      apiVersion: "2020-05-01",
    });
    expect(result.properties?.provisioningState).toBe("Succeeded");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(
      `/arm/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Deployment.Admin/locations/global/actionPlans/${PLAN}/operations/${OPERATION}`
    );
    expect(url.searchParams.get("api-version")).toBe("2020-05-01");
  });

  test("path parameters are percent-encoded and empty values are rejected", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.listOperations({ subscriptionId: "sub/with space", planId: PLAN });
    expect(new URL(calls[0]?.url ?? "").pathname).toContain("sub%2Fwith%20space");
    await expect(client.listOperations({ subscriptionId: "", planId: PLAN })).rejects.toThrow(
      "Missing required path parameter: subscriptionId"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations({ subscriptionId: SUBSCRIPTION, planId: PLAN })).resolves.toEqual({
      value: [],
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .getOperation({ subscriptionId: SUBSCRIPTION, planId: PLAN, operationId: OPERATION })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.getOperation({ subscriptionId: SUBSCRIPTION, planId: PLAN, operationId: "nope" })
    ).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listOperations({ subscriptionId: SUBSCRIPTION, planId: PLAN })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listOperations({ subscriptionId: SUBSCRIPTION, planId: PLAN }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects header values containing CRLF", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nb" } });
    await expect(client.listOperations({ subscriptionId: SUBSCRIPTION, planId: PLAN })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("rejects unsupported protocols for the base URL", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Deployment.Admin/locations/global/actionPlans/{planId}/operations`,
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Deployment.Admin/locations/global/actionPlans/{planId}/operations/{operationId}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("action_plan_operations_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [sampleOperation], nextLink: "next" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "action_plan_operations_list");
    if (!tool) {
      throw new Error("action_plan_operations_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION, planId: PLAN });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("\"nextLink\":\"next\"");
    expect(calls).toHaveLength(1);
  });

  test("action_plan_operations_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("action_plan_operations_get", {
      subscriptionId: SUBSCRIPTION,
      planId: PLAN,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("action_plan_operations_get", {
      subscriptionId: SUBSCRIPTION,
      planId: PLAN,
      operationId: OPERATION,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
    expect(server.name).toContain("actionplanoperation");
  });
});
