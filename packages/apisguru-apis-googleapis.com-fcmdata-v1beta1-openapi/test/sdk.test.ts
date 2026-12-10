import { describe, expect, test } from "bun:test";
import {
  ApiError,
  FcmDataClient,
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

const PARENT = "projects/demo-project/androidApps/com.example.app";

const samplePage = {
  androidDeliveryData: [
    {
      analyticsLabel: "campaign_a",
      appId: "com.example.app",
      date: { year: 2024, month: 3, day: 14 },
      data: {
        countMessagesAccepted: "1500",
        deliveryPerformancePercents: { deliveredNoDelay: 82.5, delayedDeviceOffline: 12.5 },
        messageInsightPercents: { priorityLowered: 4.25 },
        messageOutcomePercents: { delivered: 90.5, droppedDeviceInactive: 1.25, pending: 8.25 },
      },
    },
  ],
  nextPageToken: "token-2",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /v1beta1/{parent}/deliveryData",
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("fcmdata.projects.androidApps.deliveryData.list");
  });
});

describe("FcmDataClient", () => {
  test("listDeliveryData hits the deliveryData path and decodes the response", async () => {
    const { fetch, calls } = mockFetch(() => json(samplePage));
    const client = new FcmDataClient({ fetch });
    const page = await client.listDeliveryData(PARENT, { pageSize: 50, pageToken: "token-1" });
    expect(page.nextPageToken).toBe("token-2");
    expect(page.androidDeliveryData?.[0]?.data?.countMessagesAccepted).toBe("1500");
    expect(page.androidDeliveryData?.[0]?.date?.month).toBe(3);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://fcmdata.googleapis.com");
    expect(url.pathname).toBe("/v1beta1/projects/demo-project/androidApps/com.example.app/deliveryData");
    expect(url.searchParams.get("pageSize")).toBe("50");
    expect(url.searchParams.get("pageToken")).toBe("token-1");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("sends the bearer token and forwards Google query options", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch, accessToken: "test-token", baseUrl: "https://example.test/api/" });
    await client.listDeliveryData(PARENT, {
      alt: "json",
      fields: "nextPageToken",
      prettyPrint: false,
      quotaUser: "quota-user",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/v1beta1/projects/demo-project/androidApps/com.example.app/deliveryData");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("fields")).toBe("nextPageToken");
    expect(url.searchParams.get("prettyPrint")).toBe("false");
    expect(url.searchParams.get("quotaUser")).toBe("quota-user");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("rejects path traversal and missing path parameters", () => {
    const client = new FcmDataClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.buildUrl("/v1beta1/{parent}/deliveryData", {})).toThrow(
      "Missing required path parameter"
    );
    expect(() =>
      client.buildUrl("/v1beta1/{parent}/deliveryData", { parent: "projects/../../secret" })
    ).toThrow("Unsafe path parameter");
    expect(() =>
      client.buildUrl("/v1beta1/{parent}/deliveryData", { parent: "projects/%2e%2e/x" })
    ).toThrow("Unsafe path parameter");
    expect(() => new FcmDataClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1beta1/x")).toThrow(
      "Unsupported protocol"
    );
  });

  test("retries 429 honouring Retry-After, then 503 before surfacing ApiError", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) => {
      if (call === 1) return json({ error: { message: "rate" } }, 429, { "Retry-After": "0" });
      if (call === 2) return json({ error: { message: "unavailable" } }, 503);
      return json({ androidDeliveryData: [] });
    });
    const client = new FcmDataClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const page = await client.listDeliveryData(PARENT);
    expect(page.androidDeliveryData).toEqual([]);
    expect(calls).toHaveLength(3);
  });

  test("does not retry 4xx errors and exposes status plus body", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "denied" } }, 403));
    const client = new FcmDataClient({ fetch, maxRetries: 3 });
    const error = await client.listDeliveryData(PARENT).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(403);
      expect(error.body).toEqual({ error: { message: "denied" } });
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON and CRLF header injection", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    await expect(new FcmDataClient({ fetch, maxRetries: 0 }).listDeliveryData(PARENT)).rejects.toThrow(
      "Malformed JSON response"
    );
    const injected = new FcmDataClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(injected.listDeliveryData(PARENT)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("aborts an in-flight request through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new FcmDataClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listDeliveryData(PARENT, {}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with a strict Zod schema", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ parent: PARENT }).success).toBe(true);
    }
  });

  test("handler executes the SDK call and serialises the payload", async () => {
    const { fetch, calls } = mockFetch(() => json(samplePage));
    const tools = createMcpTools(new FcmDataClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_android_delivery_data");
    if (!tool) {
      throw new Error("list_android_delivery_data tool missing");
    }
    const result = await tool.handler({ parent: PARENT, pageSize: 10 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").nextPageToken).toBe("token-2");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("pageSize")).toBe("10");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "unauthorized" } }, 401));
    const server = createMcpServer(new FcmDataClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("list_android_delivery_data", {
      parent: "projects/demo-project",
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const injected = await server.callTool("list_android_delivery_data", {
      parent: "projects/../androidApps/com.example.app",
    });
    expect(injected.isError).toBe(true);
    const failure = await server.callTool("list_android_delivery_data", { parent: PARENT });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new FcmDataClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-fcmdata-v1beta1-openapi");
  });
});
