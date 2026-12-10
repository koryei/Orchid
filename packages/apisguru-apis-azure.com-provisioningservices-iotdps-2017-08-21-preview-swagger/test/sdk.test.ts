import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import {
  ApiError,
  IotDpsClient,
  MCP_TOOLS,
  SDK_ENDPOINTS,
  createMcpServer,
  encodePathParam,
  endpointByOperationId,
  sanitizeHeaderValue,
} from "../src/index";

interface RecordedRequest {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | null;
}

function mockFetch(
  respond: (request: RecordedRequest, attempt: number) => Response | Promise<Response>
): { fetch: (input: string | URL | Request, init?: RequestInit) => Promise<Response>; calls: RecordedRequest[] } {
  const calls: RecordedRequest[] = [];
  const fetchFn = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const request: RecordedRequest = {
      url,
      method: (init?.method ?? "GET").toUpperCase(),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    };
    calls.push(request);
    return respond(request, calls.length);
  };
  return { fetch: fetchFn, calls };
}

function jsonResponse(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) {
    return error;
  }
  throw new Error(`expected ApiError, received: ${String(error)}`);
}

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}";
const CERTIFICATE_PATH = `${SERVICE_PATH}/certificates/{certificateName}`;

function specEndpointKeys(): string[] {
  const specUrl = new URL(
    "../../../specs/valid/apisguru-apis-azure.com-provisioningservices-iotdps-2017-08-21-preview-swagger.json",
    import.meta.url
  );
  const doc = JSON.parse(readFileSync(specUrl, "utf8")) as {
    paths?: Record<string, Record<string, unknown>>;
  };
  const methods = ["get", "post", "put", "patch", "delete", "head", "options"];
  const keys: string[] = [];
  for (const [path, operations] of Object.entries(doc.paths ?? {})) {
    for (const method of methods) {
      if (operations[method] !== undefined) {
        keys.push(`${method.toUpperCase()} ${path}`);
      }
    }
  }
  return keys.sort();
}

describe("SDK endpoint manifest", () => {
  test("matches every (METHOD, path) of the OpenAPI document, once each", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys.slice().sort()).toEqual(specEndpointKeys());
    expect(keys).toContain("GET /providers/Microsoft.Devices/operations");
    expect(keys).toContain(`PUT ${CERTIFICATE_PATH}`);
    const ids = SDK_ENDPOINTS.map((endpoint) => endpoint.operationId);
    expect(new Set(ids).size).toBe(ids.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(endpoint.method).toBe(endpoint.method.toUpperCase());
    }
    expect(endpointByOperationId("DpsCertificate_VerifyCertificate")?.method).toBe("POST");
    expect(endpointByOperationId("nope")).toBeUndefined();
  });
});

describe("IotDpsClient", () => {
  test("performs a GET with the required api-version and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ value: [{ name: "Microsoft.Devices/operations/Read" }] }));
    const client = new IotDpsClient({ token: "token-123", fetch });
    const result = await client.operationsList();
    expect(result.value?.[0]?.name).toBe("Microsoft.Devices/operations/Read");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]!.url);
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Devices/operations");
    expect(url.searchParams.get("api-version")).toBe("2017-08-21-preview");
    expect(calls[0]!.method).toBe("GET");
    expect(calls[0]!.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]!.headers.get("Accept")).toBe("application/json");
  });

  test("fills path parameters and sends a JSON body on PUT", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ name: "myDps" }, 201));
    const client = new IotDpsClient({ fetch });
    const created = await client.createOrUpdate(
      { subscriptionId: "sub-1", resourceGroupName: "rg-1", provisioningServiceName: "myDps" },
      { location: "eastus", sku: { name: "S1", capacity: 1 }, properties: { allocationPolicy: "Hashed" } }
    );
    expect(created.name).toBe("myDps");
    expect(calls).toHaveLength(1);
    expect(calls[0]!.method).toBe("PUT");
    expect(new URL(calls[0]!.url).pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Devices/provisioningServices/myDps"
    );
    expect(calls[0]!.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]!.body ?? "{}")).toEqual({
      location: "eastus",
      sku: { name: "S1", capacity: 1 },
      properties: { allocationPolicy: "Hashed" },
    });
  });

  test("posts a name-availability probe with the subscription in the path", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ nameAvailable: true, reason: "Invalid", message: "ok" }));
    const client = new IotDpsClient({ fetch });
    const result = await client.checkNameAvailability("sub-9", { name: "myDps" });
    expect(result.nameAvailable).toBe(true);
    expect(calls[0]!.method).toBe("POST");
    expect(new URL(calls[0]!.url).pathname).toBe(
      "/subscriptions/sub-9/providers/Microsoft.Devices/checkProvisioningServiceNameAvailability"
    );
    expect(JSON.parse(calls[0]!.body ?? "{}")).toEqual({ name: "myDps" });
  });

  test("sends If-Match and certificate query parameters on certificate operations", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ verificationCode: "code-1" }));
    const client = new IotDpsClient({ fetch });
    const result = await client.generateVerificationCode(
      {
        subscriptionId: "s",
        resourceGroupName: "rg",
        provisioningServiceName: "dps",
        certificateName: "cert",
      },
      "etag-1",
      { "certificate.name": "cert", "certificate.isVerified": false }
    );
    expect(result.verificationCode).toBe("code-1");
    expect(calls[0]!.headers.get("If-Match")).toBe("etag-1");
    const url = new URL(calls[0]!.url);
    expect(url.pathname).toBe(
      "/subscriptions/s/resourceGroups/rg/providers/Microsoft.Devices/provisioningServices/dps/certificates/cert/generateVerificationCode"
    );
    expect(url.searchParams.get("certificate.name")).toBe("cert");
    expect(url.searchParams.get("certificate.isVerified")).toBe("false");
    expect(url.searchParams.get("api-version")).toBe("2017-08-21-preview");
  });

  test("posts listkeys and forwards the asyncinfo poll parameter", async () => {
    const { fetch, calls } = mockFetch((request) => {
      if (request.url.includes("/keys/key1/listkeys")) {
        return jsonResponse({ keyName: "key1", rights: "ServiceConfig" });
      }
      if (request.url.includes("/listkeys")) {
        return jsonResponse({ value: [{ keyName: "key1", rights: "ServiceConfig" }] });
      }
      return jsonResponse({ status: "Succeeded" });
    });
    const client = new IotDpsClient({ fetch });
    const service = { subscriptionId: "s", resourceGroupName: "rg", provisioningServiceName: "dps" };
    const keys = await client.listKeys(service);
    expect(keys.value?.[0]?.keyName).toBe("key1");
    const single = await client.getKey(service, "key1");
    expect(single.keyName).toBe("key1");
    const operation = await client.getOperationResult(service, "op-1", "1508265712453");
    expect(operation.status).toBe("Succeeded");
    expect(calls[1]!.method).toBe("POST");
    expect(new URL(calls[1]!.url).pathname).toBe(
      "/subscriptions/s/resourceGroups/rg/providers/Microsoft.Devices/provisioningServices/dps/keys/key1/listkeys"
    );
    expect(new URL(calls[2]!.url).searchParams.get("asyncinfo")).toBe("1508265712453");
  });

  test("retries on 429 honouring Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_request, attempt) =>
      attempt === 1
        ? jsonResponse({ message: "slow down" }, 429, { "Retry-After": "0" })
        : jsonResponse({ value: [] })
    );
    const client = new IotDpsClient({ fetch, baseDelayMs: 1 });
    const result = await client.listValidSkus({
      subscriptionId: "s",
      resourceGroupName: "rg",
      provisioningServiceName: "dps",
    });
    expect(result.value).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws ApiError with status and body on 404 without retrying", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ code: "NotFound", message: "unknown" }, 404));
    const client = new IotDpsClient({ fetch, baseDelayMs: 1 });
    const error = toApiError(
      await client
        .get({ subscriptionId: "s", resourceGroupName: "rg", provisioningServiceName: "missing" })
        .catch((e: unknown) => e)
    );
    expect(error.status).toBe(404);
    expect(error.body).toEqual({ code: "NotFound", message: "unknown" });
    expect(calls).toHaveLength(1);
  });

  test("rejects traversal path parameters and CRLF headers", async () => {
    const { fetch } = mockFetch(() => jsonResponse({}));
    const client = new IotDpsClient({ fetch });
    await expect(
      client.get({ subscriptionId: "s", resourceGroupName: "../admin", provisioningServiceName: "dps" })
    ).rejects.toThrow(/Unsafe path parameter/);
    await expect(client.operationsList({ headers: { "X-Test": "a\r\nB: 1" } })).rejects.toThrow(/CRLF/);
    expect(() => sanitizeHeaderValue("ok")).not.toThrow();
    expect(encodePathParam("a b")).toBe("a%20b");
  });

  test("delegates to a sub-path base URL when configured", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ value: [] }));
    const client = new IotDpsClient({ baseUrl: "https://api.example.test/v2", apiVersion: "2099-01-01", fetch });
    await client.listByResourceGroup("s", "rg");
    const url = new URL(calls[0]!.url);
    expect(url.pathname).toBe("/v2/subscriptions/s/resourceGroups/rg/providers/Microsoft.Devices/provisioningServices");
    expect(url.searchParams.get("api-version")).toBe("2099-01-01");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(mcpKeys.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unknownField: 1 }).success).toBe(false);
      expect(tool.inputSchema.safeParse({}).success).toBe(true);
    }
  });

  test("handler calls the SDK and returns MCP text content", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ value: [{ name: "S1" }] }));
    const server = createMcpServer(new IotDpsClient({ fetch }));
    const tool = server.tools.find((entry) => entry.name === "IotDpsResource_listValidSkus");
    expect(tool).toBeDefined();
    const result = await tool!.handler({
      path: { subscriptionId: "sub-9", resourceGroupName: "rg-9", provisioningServiceName: "dps-9" },
      query: { $top: 10 },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]!.type).toBe("text");
    expect(JSON.parse(result.content[0]!.text)).toEqual({ value: [{ name: "S1" }] });
    const url = new URL(calls[0]!.url);
    expect(url.pathname).toBe(
      "/subscriptions/sub-9/resourceGroups/rg-9/providers/Microsoft.Devices/provisioningServices/dps-9/skus"
    );
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("api-version")).toBe("2017-08-21-preview");
  });

  test("handler reports missing path parameters and HTTP failures as isError", async () => {
    const { fetch } = mockFetch(() => jsonResponse({ code: "InternalError" }, 500));
    const server = createMcpServer(new IotDpsClient({ fetch, baseDelayMs: 1, maxRetries: 0 }));
    const missing = await server.callTool("DpsCertificate_Get", {});
    expect(missing.isError).toBe(true);
    expect(missing.content[0]!.text).toContain("Missing required path parameter");
    const failing = await server.callTool("DpsCertificate_Get", {
      path: { subscriptionId: "s", resourceGroupName: "rg", provisioningServiceName: "dps", certificateName: "cert" },
    });
    expect(failing.isError).toBe(true);
    expect(failing.content[0]!.text).toContain("500");
    const invalid = await server.callTool("Operations_List", { unexpected: true });
    expect(invalid.isError).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
  });
});
