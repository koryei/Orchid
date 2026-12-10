import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OPERATIONS_PATH,
  OrchidClient,
  SDK_ENDPOINTS,
  SUBSCRIBER_USAGE_AGGREGATES_PATH,
  UPDATE_ENCRYPTION_PATH,
  createClient,
  type FetchLike,
  type OperationList,
  type UsageAggregatePage,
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
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const OPERATIONS: OperationList = {
  value: [
    {
      name: "Microsoft.Commerce.Admin/updateEncryption/action",
      display: {
        provider: "Microsoft Commerce Service",
        resource: "UpdateEncryption",
        operation: "Update Encryption",
        description: "Updates the encryption used to protect data in storage.",
      },
    },
  ],
};

const USAGE_PAGE: UsageAggregatePage = {
  value: [
    {
      id: "/subscriptions/subid/providers/Microsoft.Commerce.Admin/usageAggregates/1",
      name: "1",
      type: "Microsoft.Commerce.Admin/usageAggregates",
      properties: {
        instanceData: '{"meter":"compute"}',
        meterId: "meter-1",
        quantity: "1.5",
        subscriptionId: "subid",
        usageStartTime: "2017-08-01T00:00:00.00Z",
        usageEndTime: "2017-08-02T00:00:00.00Z",
      },
    },
  ],
  nextLink: "https://adminmanagement.local.azurestack.external/next",
};

const SUBSCRIPTION_ID = "20ff7fc3-e762-44dd-bd96-b71116dcdc23";

const USAGE_PARAMS = {
  subscriptionId: SUBSCRIPTION_ID,
  reportedStartTime: "2017-08-01T00:00:00.00Z",
  reportedEndTime: "2017-08-02T00:00:00.00Z",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      `GET ${OPERATIONS_PATH}`,
      `GET ${SUBSCRIBER_USAGE_AGGREGATES_PATH}`,
      `POST ${UPDATE_ENCRYPTION_PATH}`,
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList sends the api-version query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(OPERATIONS);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://adminmanagement.local.azurestack.external");
    expect(url.pathname).toBe("/providers/Microsoft.Commerce.Admin/operations");
    expect(url.searchParams.get("api-version")).toBe("2015-06-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("subscriberUsageAggregatesList forwards every query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(USAGE_PAGE));
    const client = createClient({ fetch, apiVersion: "2020-01-01" });
    const result = await client.subscriberUsageAggregatesList({
      ...USAGE_PARAMS,
      aggregationGranularity: "daily",
      subscriberId: "tenant-sub",
      continuationToken: "token-1",
    });
    expect(result).toEqual(USAGE_PAGE);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION_ID}/providers/Microsoft.Commerce.Admin/subscriberUsageAggregates`
    );
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
    expect(url.searchParams.get("reportedStartTime")).toBe(USAGE_PARAMS.reportedStartTime);
    expect(url.searchParams.get("reportedEndTime")).toBe(USAGE_PARAMS.reportedEndTime);
    expect(url.searchParams.get("aggregationGranularity")).toBe("daily");
    expect(url.searchParams.get("subscriberId")).toBe("tenant-sub");
    expect(url.searchParams.get("continuationToken")).toBe("token-1");
  });

  test("updateEncryption posts to the action path and returns void", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.updateEncryption({ subscriptionId: SUBSCRIPTION_ID })).resolves.toBeUndefined();
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION_ID}/providers/Microsoft.Commerce.Admin/updateEncryption`
    );
    expect(url.searchParams.get("api-version")).toBe("2015-06-01-preview");
  });

  test("sends the bearer token as an Authorization header", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    await client.operationsList();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "1" }) : json(OPERATIONS)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.operationsList()).resolves.toEqual(OPERATIONS);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "BadRequest" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/operations")).toThrow("Unsupported protocol");
    const httpsClient = new OrchidClient();
    expect(() =>
      httpsClient.subscriberUsageAggregatesList({ ...USAGE_PARAMS, subscriptionId: "../secrets" })
    ).toThrow("Unsafe path parameter");
    expect(() =>
      httpsClient.subscriberUsageAggregatesList({ ...USAGE_PARAMS, subscriptionId: "" })
    ).toThrow("Missing required path parameter");
    expect(() => httpsClient.buildPath("/operations/{location}", {})).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF injection in header values before any request", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch });
    await expect(client.operationsList({}, { signal: undefined })).resolves.toEqual(OPERATIONS);
    expect(calls).toHaveLength(1);
    const injected = new OrchidClient({ fetch, headers: { "X-Trace": "bad\r\nInjected: 1" } });
    await expect(injected.operationsList()).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(1);
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      `GET ${OPERATIONS_PATH}`,
      `GET ${SUBSCRIBER_USAGE_AGGREGATES_PATH}`,
      `POST ${UPDATE_ENCRYPTION_PATH}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("subscriber_usage_aggregates_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(USAGE_PAGE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "subscriber_usage_aggregates_list");
    if (!tool) {
      throw new Error("subscriber_usage_aggregates_list tool missing");
    }
    const result = await tool.handler(USAGE_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(USAGE_PAGE));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION_ID}/providers/Microsoft.Commerce.Admin/subscriberUsageAggregates`
    );
  });

  test("update_encryption handler posts through the SDK", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "update_encryption");
    if (!tool) {
      throw new Error("update_encryption tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("updated");
    expect(calls[0]?.method).toBe("POST");
  });

  test("callTool validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized", message: "nope" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("subscriber_usage_aggregates_list", {
      subscriptionId: SUBSCRIPTION_ID,
    });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("operations_list", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("listTools mirrors the catalogue and unknown tools error", async () => {
    const { fetch } = mockFetch(() => json(OPERATIONS));
    const server = createMcpServer(new OrchidClient({ fetch }));
    expect(server.listTools()).toHaveLength(3);
    expect(server.tools).toHaveLength(3);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
    const ok = await server.callTool("operations_list", {});
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(OPERATIONS));
  });

  test("rejects extra properties on the tool input schema", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools[0];
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({ extra: true });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });
});
