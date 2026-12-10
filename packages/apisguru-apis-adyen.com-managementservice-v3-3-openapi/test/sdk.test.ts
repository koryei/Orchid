import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  ManagementApiError,
  ManagementServiceClient,
  SDK_ENDPOINTS,
  createClient,
  findEndpoint,
  type JsonObject,
} from "../src/client";
import { MCP_TOOLS, callTool, configureSharedClient, findTool, listTools } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const BASE = "https://management-test.adyen.com/v3";

describe("ManagementServiceClient", () => {
  test("defaults to the documented v3 base URL", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    const client = createClient();
    expect(client.buildUrl("/companies")).toBe(`${BASE}/companies`);
  });

  test("substitutes path parameters and serializes query parameters", () => {
    const client = createClient();
    const path = ManagementServiceClient.fillPath("/companies/{companyId}/apiCredentials/{apiCredentialId}", {
      companyId: "COM 1",
      apiCredentialId: "AC/2",
    });
    expect(path).toBe("/companies/COM%201/apiCredentials/AC%2F2");
    const url = client.buildUrl(path, { pageNumber: 2, pageSize: 10, ignored: undefined });
    expect(url).toBe(`${BASE}/companies/COM%201/apiCredentials/AC%2F2?pageNumber=2&pageSize=10`);
  });

  test("rejects a missing path parameter", () => {
    expect(() => ManagementServiceClient.fillPath("/merchants/{merchantId}", {})).toThrow(
      /Missing required path parameter/
    );
  });

  test("sends an API key header and GET request without a body", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [{ id: "COM1" }], itemsTotal: 1 }));
    const client = new ManagementServiceClient({ fetch, apiKey: "test-key" });

    const res = await client.call<JsonObject>("GET", "/companies", { query: { pageSize: 5 } });

    expect((res["data"] as unknown[]).length).toBe(1);
    expect(calls).toHaveLength(1);
    const call = calls[0] as RecordedCall;
    expect(call.url).toBe(`${BASE}/companies?pageSize=5`);
    expect(call.method).toBe("GET");
    expect(call.headers.get("X-API-Key")).toBe("test-key");
    expect(call.headers.get("Accept")).toBe("application/json");
    expect(call.body).toBeUndefined();
  });

  test("POSTs a JSON body and parses the response", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "MERCHANT1", name: "Store" }));
    const client = new ManagementServiceClient({ fetch });

    const res = await client.call<JsonObject>("POST", "/merchants/{merchantId}/stores", {
      pathParams: { merchantId: "MERCHANT1" },
      body: { reference: "Store-1", description: "My store" },
    });

    expect(res["id"]).toBe("MERCHANT1");
    const call = calls[0] as RecordedCall;
    expect(call.url).toBe(`${BASE}/merchants/MERCHANT1/stores`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ reference: "Store-1", description: "My store" });
  });

  test("retries a 429 honoring Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ ok: true });
    });
    const client = new ManagementServiceClient({ fetch, maxRetries: 2 });

    const res = await client.call<JsonObject>("GET", "/me");

    expect(res["ok"]).toBe(true);
    expect(calls).toHaveLength(2);
  });

  test("throws ManagementApiError with the parsed body on 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ errorCode: "000", message: "Invalid merchant", status: 400 }, 400)
    );
    const client = new ManagementServiceClient({ fetch });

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
    expect(calls).toHaveLength(1);
  });

  test("exhausts retries on a persistent 503", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new ManagementServiceClient({ fetch, maxRetries: 1 });

    await expect(client.call("GET", "/me")).rejects.toBeInstanceOf(ManagementApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts a request when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 10);
        })
    );
    const client = new ManagementServiceClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(
      client.call("DELETE", "/me/allowedOrigins/{originId}", { pathParams: { originId: "O1" } })
    ).rejects.toThrow();
  });

  test("refuses a relative path that does not start with a slash", () => {
    const client = createClient({ baseUrl: BASE });
    expect(() => client.buildUrl("companies")).toThrow(/must start with/);
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares the 132 unique operations of the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(132);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(132);
    const operationIds = new Set(SDK_ENDPOINTS.map((e) => e.operationId));
    expect(operationIds.size).toBe(132);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(endpoint.summary.length).toBeGreaterThan(0);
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
    const toolNames = new Set(MCP_TOOLS.map((t) => t.name));
    expect(toolNames.size).toBe(SDK_ENDPOINTS.length);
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
    expect(
      findTool("get-merchants-merchantId-paymentMethodSettings")?.inputSchema.safeParse({ merchantId: "M1" }).success
    ).toBe(true);
    expect(findTool("get-companies-companyId-terminalLogos")?.inputSchema.safeParse({ companyId: "COM1" }).success).toBe(
      false
    );
    expect(findTool("missingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "MERCHANT1", name: "Store" }));
    const client = new ManagementServiceClient({ fetch });

    const res = await callTool(
      "get-merchants-merchantId-stores-storeId",
      { merchantId: "MERCHANT1", storeId: "STORE1" },
      client
    );

    expect((res as JsonObject)["id"]).toBe("MERCHANT1");
    expect((calls[0] as RecordedCall).url).toBe(`${BASE}/merchants/MERCHANT1/stores/STORE1`);
    expect((calls[0] as RecordedCall).method).toBe("GET");
  });

  test("handler forwards the request body", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "Placed" }));
    const client = new ManagementServiceClient({ fetch });

    await callTool("post-merchants-merchantId-terminalOrders", { merchantId: "M1", body: { orderType: "hp" } }, client);

    const call = calls[0] as RecordedCall;
    expect(call.url).toBe(`${BASE}/merchants/M1/terminalOrders`);
    expect(call.method).toBe("POST");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ orderType: "hp" });
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ManagementServiceClient({ fetch });

    await expect(callTool("get-companies-companyId", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });

  test("configureSharedClient installs the default client", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "ME1" }));
    configureSharedClient({ fetch, apiKey: "shared-key" });

    const res = await callTool("get-me", {});

    expect((res as JsonObject)["id"]).toBe("ME1");
    expect((calls[0] as RecordedCall).headers.get("X-API-Key")).toBe("shared-key");
  });
});
