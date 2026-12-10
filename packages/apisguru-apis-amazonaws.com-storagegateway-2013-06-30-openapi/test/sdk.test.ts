import { describe, expect, test } from "bun:test";
import {
  SDK_ENDPOINTS,
  StorageGatewayApiError,
  StorageGatewayClient,
  appendQuery,
  createClient,
  operationPath,
  resolveSameOrigin,
} from "../src/client.js";
import { MCP_TOOLS, callTool, createToolContext, findTool, listTools } from "../src/mcp.js";

interface CapturedRequest {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

interface MockResponse {
  readonly status?: number;
  readonly body?: string;
  readonly headers?: Record<string, string>;
}

function mockFetch(responses: MockResponse[]): { fetch: typeof globalThis.fetch; calls: CapturedRequest[] } {
  const calls: CapturedRequest[] = [];
  let index = 0;
  const fetchImpl = (async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const next = responses[Math.min(index, responses.length - 1)] ?? {};
    index += 1;
    return new Response(next.body ?? "", {
      status: next.status ?? 200,
      headers: next.headers ?? { "content-type": "application/json" },
    });
  }) as typeof globalThis.fetch;
  return { fetch: fetchImpl, calls };
}

const BASE = "https://storagegateway.us-east-1.amazonaws.com";

describe("SDK endpoint manifest", () => {
  test("declares every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.length).toBe(90);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.method === "POST")).toBe(true);
    expect(SDK_ENDPOINTS[0]?.path).toBe(operationPath("ActivateGateway"));
  });

  test("exposes a typed operation method for every operation id", () => {
    const client = createClient({ fetch: mockFetch([{ body: "{}" }]).fetch });
    for (const endpoint of SDK_ENDPOINTS) {
      expect(typeof client.operations[endpoint.operationId as "ActivateGateway"]).toBe("function");
    }
  });
});

describe("StorageGatewayClient", () => {
  test("activates a gateway with target header and JSON body", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ GatewayARN: "arn:aws:storagegateway:us-east-1:111122223333:gateway/sgw-11A2222B" }) },
    ]);
    const client = new StorageGatewayClient({ baseUrl: BASE, fetch });
    const result = await client.operations.ActivateGateway({
      ActivationKey: "key-1",
      GatewayName: "edge",
      GatewayTimezone: "GMT-8:00",
      GatewayRegion: "us-east-1",
    });
    expect(result.GatewayARN).toBe("arn:aws:storagegateway:us-east-1:111122223333:gateway/sgw-11A2222B");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("x-amz-target")).toBe("StorageGateway_20130630.ActivateGateway");
    expect(calls[0]?.headers.get("content-type")).toBe("application/x-amz-json-1.1");
    expect(JSON.parse(calls[0]?.body ?? "{}").GatewayName).toBe("edge");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/");
  });

  test("sends pagination parameters on the query string before the fragment", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ Tapes: [] }) }]);
    const client = createClient({ baseUrl: BASE, fetch });
    await client.invoke("ListTapes", { Limit: 1 }, { query: { Limit: 5, Marker: "m1" } });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("Limit")).toBe("5");
    expect(url.searchParams.get("Marker")).toBe("m1");
    expect(calls[0]?.url.endsWith("#X-Amz-Target=StorageGateway_20130630.ListTapes")).toBe(true);
  });

  test("retries 503 responses and then succeeds", async () => {
    const { fetch, calls } = mockFetch([{ status: 503, body: "unavailable" }, { body: JSON.stringify({ ok: true }) }]);
    const client = createClient({ baseUrl: BASE, fetch, maxRetries: 2 });
    const result = await client.operations.ListLocalDisks({ GatewayARN: "g" });
    expect(result).toEqual({ ok: true });
    expect(calls.length).toBe(2);
  });

  test("throws StorageGatewayApiError for a non-retryable failure", async () => {
    const { fetch } = mockFetch([
      { status: 400, body: JSON.stringify({ __type: "InvalidGatewayRequestException", message: "bad gateway" }) },
    ]);
    const client = createClient({ baseUrl: BASE, fetch, maxRetries: 0 });
    const failure = client.operations.DeleteGateway({ GatewayARN: "g" });
    await expect(failure).rejects.toBeInstanceOf(StorageGatewayApiError);
    try {
      await failure;
    } catch (error) {
      expect((error as StorageGatewayApiError).status).toBe(400);
      expect((error as StorageGatewayApiError).code).toBe("InvalidGatewayRequestException");
    }
  });

  test("aborts the request when the timeout elapses", async () => {
    const hanging = ((_input: string | URL | Request, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      })) as typeof globalThis.fetch;
    const client = createClient({ baseUrl: BASE, fetch: hanging, timeoutMs: 5, maxRetries: 0 });
    await expect(client.operations.DescribeCache({ GatewayARN: "g" })).rejects.toThrow();
  });
});

describe("URL helpers", () => {
  test("locks requests to the configured origin", () => {
    expect(resolveSameOrigin(BASE, "/#X-Amz-Target=StorageGateway_20130630.ListTapes")).toBe(
      `${BASE}/#X-Amz-Target=StorageGateway_20130630.ListTapes`
    );
    expect(() => resolveSameOrigin(BASE, "//evil.example.com/steal")).toThrow();
    expect(() => resolveSameOrigin(BASE, "/\\evil.example.com")).toThrow();
  });

  test("drops empty query values and keeps the fragment last", () => {
    expect(appendQuery("/#X-Amz-Target=A", { Limit: undefined, Marker: "" })).toBe("/#X-Amz-Target=A");
    expect(appendQuery("/#X-Amz-Target=A", { Limit: 2 })).toBe("/?Limit=2#X-Amz-Target=A");
  });
});

describe("MCP server tools", () => {
  test("exposes one strict-schema tool per endpoint with a handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.method).toBe("POST");
    }
    const covered = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(covered.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
    expect(listTools().length).toBe(MCP_TOOLS.length);
  });

  test("invokes the SDK client through a tool handler", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ GatewayARN: "arn:gw" }) }]);
    const context = createToolContext(createClient({ baseUrl: BASE, fetch }));
    const result = await callTool(
      "storagegateway_DescribeGatewayInformation",
      { body: { GatewayARN: "arn:gw" } },
      context
    );
    expect(result.GatewayARN).toBe("arn:gw");
    expect(calls[0]?.headers.get("x-amz-target")).toBe("StorageGateway_20130630.DescribeGatewayInformation");
  });

  test("forwards pagination query parameters for pageable tools", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ Marker: "next" }) }]);
    const context = createToolContext(createClient({ baseUrl: BASE, fetch }));
    const result = await callTool(
      "storagegateway_ListVolumes",
      { body: { GatewayARN: "g" }, query: { Limit: 10, Marker: "m0" } },
      context
    );
    expect(result.Marker).toBe("next");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("Marker")).toBe("m0");
  });

  test("rejects unknown tools and invalid input", async () => {
    const context = createToolContext(createClient({ baseUrl: BASE, fetch: mockFetch([{ body: "{}" }]).fetch }));
    await expect(callTool("storagegateway_Missing", {}, context)).rejects.toThrow("Unknown MCP tool");
    await expect(callTool("storagegateway_AddCache", { body: "not-an-object" }, context)).rejects.toThrow();
    await expect(callTool("storagegateway_AddCache", { body: {}, unexpected: true }, context)).rejects.toThrow();
    expect(findTool("storagegateway_ResetCache")?.operationId).toBe("ResetCache");
    expect(findTool("nope")).toBeUndefined();
  });
});
