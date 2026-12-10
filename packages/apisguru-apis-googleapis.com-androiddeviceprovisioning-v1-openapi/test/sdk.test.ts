import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { DeviceProvisioningApiError, DeviceProvisioningClient, SDK_ENDPOINTS, buildUrl } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/**
 * Stateful mock HTTP transport: records every call and replays a scripted
 * sequence of responses so retry/backoff behaviour can be asserted.
 */
function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: { maxRetries?: number; baseDelayMs?: number; apiKey?: string } = {}
): DeviceProvisioningClient {
  return new DeviceProvisioningClient({
    baseUrl: "https://androiddeviceprovisioning.googleapis.com",
    token: "test-token",
    apiKey: extra.apiKey,
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

describe("DeviceProvisioningClient", () => {
  test("listCustomers issues a bearer-authenticated GET on /v1/customers", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { customers: [{ companyId: "1" }], nextPageToken: "n" }));
    const client = makeClient(fetch);
    const res = await client.listCustomers({ pageSize: 10, pageToken: "p" });
    expect(res.nextPageToken).toBe("n");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://androiddeviceprovisioning.googleapis.com/v1/customers?pageSize=10&pageToken=p");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("claimDevice posts a JSON body to a colon-suffixed custom method path", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { deviceId: "9", deviceName: "partners/1/devices/9" }));
    const client = makeClient(fetch);
    const res = await client.claimDevice("42", { customerId: "7", deviceIdentifier: { imei: "123456789012345" } });
    expect(res.deviceId).toBe("9");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://androiddeviceprovisioning.googleapis.com/v1/partners/42/devices:claim");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      customerId: "7",
      deviceIdentifier: { imei: "123456789012345" },
    });
  });

  test("getDevice preserves multi-segment resource names in the path", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { deviceId: "5", name: "partners/1/devices/5" }));
    const client = makeClient(fetch);
    const device = await client.getDevice("partners/1/devices/5");
    expect(device.deviceId).toBe("5");
    expect(calls[0]?.url).toBe("https://androiddeviceprovisioning.googleapis.com/v1/partners/1/devices/5");
  });

  test("claimDevicesAsync returns an Operation envelope", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "operations/abc", done: false }));
    const client = makeClient(fetch);
    const op = await client.claimDevicesAsync("42", { claims: [{ customerId: "7" }] });
    expect(op.name).toBe("operations/abc");
    expect(op.done).toBe(false);
    expect(calls[0]?.url).toBe("https://androiddeviceprovisioning.googleapis.com/v1/partners/42/devices:claimAsync");
  });

  test("unclaimDevice tolerates an empty JSON object response", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    const res = await client.unclaimDevice("42", { deviceId: "5" });
    expect(res).toEqual({});
    expect(calls[0]?.url).toBe("https://androiddeviceprovisioning.googleapis.com/v1/partners/42/devices:unclaim");
  });

  test("updateConfiguration sends the updateMask query parameter and body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { configurationId: "3", isDefault: true }));
    const client = makeClient(fetch);
    const cfg = await client.updateConfiguration(
      "customers/1/configurations/3",
      { isDefault: true },
      { updateMask: "isDefault" }
    );
    expect(cfg.configurationId).toBe("3");
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.url).toBe(
      "https://androiddeviceprovisioning.googleapis.com/v1/customers/1/configurations/3?updateMask=isDefault"
    );
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ isDefault: true });
  });

  test("deleteConfiguration accepts a 204 No Content response", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await expect(client.deleteConfiguration("customers/1/configurations/3")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe("https://androiddeviceprovisioning.googleapis.com/v1/customers/1/configurations/3");
  });

  test("apiKey is injected into the query string of every request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { dpcs: [] }));
    const client = makeClient(fetch, { apiKey: "secret-key" });
    await client.listDpcs("customers/1");
    expect(calls[0]?.url).toBe("https://androiddeviceprovisioning.googleapis.com/v1/customers/1/dpcs?key=secret-key");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { error: { message: "unavailable" } }) : jsonResponse(200, { vendors: [] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const res = await client.listVendors("partners/1", { pageSize: 5 });
    expect(res.vendors).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("surfaces a DeviceProvisioningApiError carrying status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { error: { code: 404, message: "Requested entity was not found." } })
    );
    const client = makeClient(fetch);
    const err = await client.listConfigurations("customers/1").catch((e: unknown) => e);
    expect(err instanceof DeviceProvisioningApiError).toBe(true);
    const apiError = err as DeviceProvisioningApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("Requested entity was not found.");
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new DeviceProvisioningClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.listCustomers();
    await client.listCustomers();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl(
      "https://androiddeviceprovisioning.googleapis.com",
      "/v1/partners/{partnerId}/devices:claim",
      { partnerId: "a b" },
      { pageSize: 10, cursor: undefined }
    );
    expect(url).toBe("https://androiddeviceprovisioning.googleapis.com/v1/partners/a%20b/devices:claim?pageSize=10");
  });

  test("rejects path traversal attempts", () => {
    expect(() =>
      buildUrl("https://androiddeviceprovisioning.googleapis.com", "/v1/partners/{partnerId}", { partnerId: "../admin" })
    ).toThrow();
  });

  test("rejects dot segments inside resource names", () => {
    expect(() =>
      buildUrl("https://androiddeviceprovisioning.googleapis.com", "/v1/{name}", { name: "customers/../admin" })
    ).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1/customers")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://androiddeviceprovisioning.googleapis.com", "/v1/{parent}/devices")).toThrow();
  });

  test("rejects CRLF injection in path parameters", () => {
    expect(() =>
      buildUrl("https://androiddeviceprovisioning.googleapis.com", "/v1/{name}", { name: "customers/1\r\nX: y" })
    ).toThrow();
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
  });

  test("list_customers handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { customers: [{ companyId: "1" }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("list_customers", { pageSize: 5 }, client);
    expect(result).toEqual({ customers: [{ companyId: "1" }] });
    expect(calls[0]?.url).toBe("https://androiddeviceprovisioning.googleapis.com/v1/customers?pageSize=5");
  });

  test("claim_device handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { deviceId: "9" }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "claim_device",
      { partnerId: "42", body: { customerId: "7", sectionType: "SECTION_TYPE_ZERO_TOUCH" } },
      client
    );
    expect(result).toEqual({ deviceId: "9" });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ customerId: "7", sectionType: "SECTION_TYPE_ZERO_TOUCH" });
  });

  test("apply_configuration handler interpolates the parent resource name", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await callMcpTool(
      "apply_configuration",
      { parent: "customers/1", body: { configuration: "customers/1/configurations/3", device: { deviceId: "5" } } },
      client
    );
    expect(calls[0]?.url).toBe(
      "https://androiddeviceprovisioning.googleapis.com/v1/customers/1/devices:applyConfiguration"
    );
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("list_customers");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ pageSize: 0 }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys.length).toBe(24);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/")).toBe(true);
      expect(["GET", "POST", "PATCH", "DELETE", "PUT"]).toContain(ep.method);
    }
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(
      here.endsWith(path.join("packages", "apisguru-apis-googleapis.com-androiddeviceprovisioning-v1-openapi", "test"))
    ).toBe(true);
  });
});
