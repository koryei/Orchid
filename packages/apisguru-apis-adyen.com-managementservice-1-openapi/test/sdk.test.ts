import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  ManagementApiError,
  ManagementServiceClient,
  SDK_ENDPOINTS,
  callOperation,
  createClient,
  findEndpoint,
  findEndpointByOperationId,
  type JsonObject,
} from "../src/client";
import { MCP_TOOLS, callTool, configureSharedClient, findTool, listTools } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

interface MockServer {
  baseUrl: string;
  calls: RecordedCall[];
  stop: () => void;
}

/** Starts a real HTTP server on an ephemeral port and records every request. */
function startMockServer(
  respond: (call: RecordedCall) => { status?: number; body: unknown; headers?: Record<string, string> }
): MockServer {
  const calls: RecordedCall[] = [];
  const server = Bun.serve({
    port: 0,
    async fetch(request: Request): Promise<Response> {
      const text = await request.text();
      const call: RecordedCall = {
        url: request.url,
        method: request.method,
        headers: request.headers,
        body: text.length === 0 ? undefined : text,
      };
      calls.push(call);
      const result = respond(call);
      return new Response(JSON.stringify(result.body), {
        status: result.status ?? 200,
        headers: { "Content-Type": "application/json", ...(result.headers ?? {}) },
      });
    },
  });
  return {
    baseUrl: `http://127.0.0.1:${server.port}/v1`,
    calls,
    stop: () => {
      server.stop(true);
    },
  };
}

describe("ManagementServiceClient", () => {
  test("defaults to the documented v1 base URL", () => {
    expect(DEFAULT_BASE_URL).toBe("https://management-test.adyen.com/v1");
    const client = createClient();
    expect(client.buildUrl("/companies")).toBe("https://management-test.adyen.com/v1/companies");
  });

  test("substitutes path parameters and serializes query parameters", () => {
    const client = createClient();
    const path = ManagementServiceClient.fillPath(
      "/companies/{companyId}/apiCredentials/{apiCredentialId}",
      { companyId: "COM 1", apiCredentialId: "AC/2" }
    );
    expect(path).toBe("/companies/COM%201/apiCredentials/AC%2F2");
    const url = client.buildUrl(path, { pageNumber: 2, pageSize: 10, ignored: undefined });
    expect(url).toBe(
      `https://management-test.adyen.com/v1/companies/COM%201/apiCredentials/AC%2F2?pageNumber=2&pageSize=10`
    );
  });

  test("rejects a missing or unsafe path parameter", () => {
    expect(() => ManagementServiceClient.fillPath("/merchants/{merchantId}", {})).toThrow(
      /Missing required path parameter/
    );
    expect(() =>
      ManagementServiceClient.fillPath("/merchants/{merchantId}", { merchantId: "../../admin" })
    ).toThrow(/Unsafe path parameter/);
  });

  test("sends a GET request with an API key header to a local server", async () => {
    const server = startMockServer(() => ({ body: { data: [{ id: "COM1" }], itemsTotal: 1 } }));
    try {
      const client = new ManagementServiceClient({ baseUrl: server.baseUrl, apiKey: "test-key" });
      const res = await client.call<JsonObject>("GET", "/companies", { query: { pageSize: 5 } });

      expect((res["data"] as unknown[]).length).toBe(1);
      expect(server.calls).toHaveLength(1);
      const call = server.calls[0] as RecordedCall;
      expect(call.method).toBe("GET");
      expect(call.url).toBe(`${server.baseUrl}/companies?pageSize=5`);
      expect(call.headers.get("X-API-Key")).toBe("test-key");
      expect(call.headers.get("Accept")).toBe("application/json");
      expect(call.body).toBeUndefined();
    } finally {
      server.stop();
    }
  });

  test("POSTs a JSON body and parses the response", async () => {
    const server = startMockServer(() => ({ body: { id: "STORE1", reference: "Store-1" } }));
    try {
      const client = new ManagementServiceClient({ baseUrl: server.baseUrl });
      const res = await client.call<JsonObject>("POST", "/merchants/{merchantId}/stores", {
        pathParams: { merchantId: "MERCHANT1" },
        body: { reference: "Store-1", description: "My store" },
      });

      expect(res["reference"]).toBe("Store-1");
      const call = server.calls[0] as RecordedCall;
      expect(call.url).toBe(`${server.baseUrl}/merchants/MERCHANT1/stores`);
      expect(call.method).toBe("POST");
      expect(call.headers.get("Content-Type")).toBe("application/json");
      expect(JSON.parse(call.body ?? "{}")).toEqual({ reference: "Store-1", description: "My store" });
    } finally {
      server.stop();
    }
  });

  test("retries a 429 honoring Retry-After and then succeeds", async () => {
    let attempt = 0;
    const server = startMockServer(() => {
      attempt += 1;
      if (attempt === 1) {
        return { status: 429, body: { errorCode: "429" }, headers: { "Retry-After": "0" } };
      }
      return { body: { ok: true } };
    });
    try {
      const client = new ManagementServiceClient({ baseUrl: server.baseUrl, maxRetries: 2 });
      const res = await client.call<JsonObject>("GET", "/me");
      expect(res["ok"]).toBe(true);
      expect(server.calls).toHaveLength(2);
    } finally {
      server.stop();
    }
  });

  test("throws ManagementApiError with the parsed body on 400", async () => {
    const server = startMockServer(() => ({
      status: 400,
      body: { errorCode: "000", message: "Invalid merchant", status: 400 },
    }));
    try {
      const client = new ManagementServiceClient({ baseUrl: server.baseUrl });
      let caught: unknown;
      try {
        await client.call("GET", "/merchants/{merchantId}", { pathParams: { merchantId: "M1" } });
      } catch (error) {
        caught = error;
      }
      expect(caught).toBeInstanceOf(ManagementApiError);
      const apiError = caught as ManagementApiError;
      expect(apiError.status).toBe(400);
      expect((apiError.body as JsonObject)["message"]).toBe("Invalid merchant");
    } finally {
      server.stop();
    }
  });

  test("rejects a relative path that does not start with a slash", () => {
    const client = createClient();
    expect(() => client.buildUrl("companies")).toThrow(/must start with/);
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares unique operations with metadata", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(100);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    const operationIds = new Set(SDK_ENDPOINTS.map((e) => e.operationId));
    expect(operationIds.size).toBe(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });

  test("findEndpoint resolves by method and path", () => {
    expect(findEndpoint("get", "/me")?.operationId).toBe("get-me");
    expect(findEndpoint("PATCH", "/companies/{companyId}/webhooks/{webhookId}")?.hasBody).toBe(true);
    expect(findEndpoint("GET", "/does-not-exist")).toBeUndefined();
  });
});

describe("MCP_TOOLS", () => {
  test("covers exactly the SDK endpoint surface with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    const toolKeys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    expect(toolKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });

  test("listTools exposes name, description and input schema", () => {
    const listed = listTools();
    expect(listed).toHaveLength(MCP_TOOLS.length);
    for (const entry of listed) {
      expect(entry.name.length).toBeGreaterThan(0);
      expect(entry.description.length).toBeGreaterThan(0);
      expect(typeof entry.inputSchema.safeParse).toBe("function");
    }
  });

  test("input schemas reject invalid payloads", () => {
    const getCompany = findTool("get-companies-companyId");
    expect(getCompany).toBeDefined();
    expect(getCompany?.inputSchema.safeParse({}).success).toBe(false);
    expect(getCompany?.inputSchema.safeParse({ companyId: "COM1" }).success).toBe(true);
    expect(getCompany?.inputSchema.safeParse({ companyId: "COM1", extra: 1 }).success).toBe(false);
    expect(findTool("get-merchants-merchantId-paymentMethodSettings")?.inputSchema.safeParse({
      merchantId: "M1",
    }).success).toBe(true);
    expect(
      findTool("get-companies-companyId-terminalLogos")?.inputSchema.safeParse({ companyId: "COM1" })
        .success
    ).toBe(false);
    expect(findTool("missingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const server = startMockServer(() => ({ body: { id: "STORE1", reference: "Springfield" } }));
    try {
      const client = new ManagementServiceClient({ baseUrl: server.baseUrl });
      const res = await callTool(
        "get-merchants-merchantId-stores-storeId",
        { merchantId: "MERCHANT1", storeId: "STORE1" },
        client
      );

      expect((res as JsonObject)["id"]).toBe("STORE1");
      const call = server.calls[0] as RecordedCall;
      expect(call.url).toBe(`${server.baseUrl}/merchants/MERCHANT1/stores/STORE1`);
      expect(call.method).toBe("GET");
    } finally {
      server.stop();
    }
  });

  test("handler forwards the request body", async () => {
    const server = startMockServer(() => ({ body: { status: "Placed" } }));
    try {
      const client = new ManagementServiceClient({ baseUrl: server.baseUrl });
      await callTool(
        "post-merchants-merchantId-terminalOrders",
        { merchantId: "M1", body: { orderType: "hp" } },
        client
      );

      const call = server.calls[0] as RecordedCall;
      expect(call.url).toBe(`${server.baseUrl}/merchants/M1/terminalOrders`);
      expect(call.method).toBe("POST");
      expect(JSON.parse(call.body ?? "{}")).toEqual({ orderType: "hp" });
    } finally {
      server.stop();
    }
  });

  test("handler validates input before hitting the network", async () => {
    const server = startMockServer(() => ({ body: {} }));
    try {
      const client = new ManagementServiceClient({ baseUrl: server.baseUrl });
      await expect(callTool("get-companies-companyId", {}, client)).rejects.toThrow();
      expect(server.calls).toHaveLength(0);
    } finally {
      server.stop();
    }
  });

  test("configureSharedClient installs the default client", async () => {
    const server = startMockServer(() => ({ body: { id: "ME1" } }));
    try {
      configureSharedClient({ baseUrl: server.baseUrl, apiKey: "shared-key" });
      const res = await callTool("get-me", {});
      expect((res as JsonObject)["id"]).toBe("ME1");
      expect((server.calls[0] as RecordedCall).headers.get("X-API-Key")).toBe("shared-key");
    } finally {
      server.stop();
    }
  });
});

describe("operation dispatch", () => {
  test("findEndpointByOperationId resolves documented operation names", () => {
    expect(findEndpointByOperationId("get-me")?.path).toBe("/me");
    expect(findEndpointByOperationId("post-merchants-merchantId-stores")?.method).toBe("POST");
    expect(findEndpointByOperationId("no-such-operation")).toBeUndefined();
  });

  test("callOperation sends the request described by the operationId", async () => {
    const server = startMockServer(() => ({ body: { id: "ME1", active: true } }));
    try {
      const client = new ManagementServiceClient({ baseUrl: server.baseUrl, apiKey: "op-key" });
      const res = await callOperation<JsonObject>(client, "get-me");

      expect(res["id"]).toBe("ME1");
      const call = server.calls[0] as RecordedCall;
      expect(call.method).toBe("GET");
      expect(call.url).toBe(`${server.baseUrl}/me`);
      expect(call.headers.get("X-API-Key")).toBe("op-key");
    } finally {
      server.stop();
    }
  });

  test("callOperation forwards path parameters and body", async () => {
    const server = startMockServer(() => ({ body: { id: "STORE1" } }));
    try {
      const client = new ManagementServiceClient({ baseUrl: server.baseUrl });
      await callOperation(client, "post-merchants-merchantId-stores", {
        pathParams: { merchantId: "MERCHANT9" },
        body: { reference: "Store-9" },
      });

      const call = server.calls[0] as RecordedCall;
      expect(call.method).toBe("POST");
      expect(call.url).toBe(`${server.baseUrl}/merchants/MERCHANT9/stores`);
      expect(JSON.parse(call.body ?? "{}")).toEqual({ reference: "Store-9" });
    } finally {
      server.stop();
    }
  });

  test("callOperation rejects an unknown operationId without touching the network", async () => {
    const server = startMockServer(() => ({ body: {} }));
    try {
      const client = new ManagementServiceClient({ baseUrl: server.baseUrl });
      await expect(callOperation(client, "get-not-a-real-operation")).rejects.toThrow(
        /Unknown operation/
      );
      expect(server.calls).toHaveLength(0);
    } finally {
      server.stop();
    }
  });
});
