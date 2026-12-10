import { describe, expect, test } from "bun:test";
import {
  ApiError,
  IotDpsClient,
  SDK_ENDPOINTS,
  createClient,
  type CertificateResponse,
  type FetchLike,
  type NameAvailabilityInfo,
  type ProvisioningServiceDescription,
  type SharedAccessSignatureAuthorizationRule,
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

const SERVICE: ProvisioningServiceDescription = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Devices/provisioningServices/dps1",
  name: "dps1",
  location: "eastus",
  etag: "AAAAAAAADGk=",
  properties: {
    allocationPolicy: "Hashed",
    deviceProvisioningHostName: "global.azure-devices-provisioning.net",
    idScope: "0ne00000012",
    serviceOperationsHostName: "dps1.azure-devices-provisioning.net",
    state: "Active",
  },
  sku: { capacity: 1, name: "S1", tier: "Standard" },
  tags: {},
  type: "Microsoft.Devices/ProvisioningServices",
};

const CERTIFICATE: CertificateResponse = {
  etag: "AAAAAAExpNs=",
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Devices/provisioningServices/dps1/certificates/cert",
  name: "cert",
  properties: {
    created: "Thu, 12 Oct 2017 19:23:50 GMT",
    expiry: "Sat, 31 Dec 2039 23:59:59 GMT",
    isVerified: false,
    subject: "CN=testdevice1",
    thumbprint: "97388663832D0393C9246CAB4FBA2C8677185A25",
    updated: "Thu, 12 Oct 2017 19:23:50 GMT",
  },
  type: "Microsoft.Devices/ProvisioningServices/Certificates",
};

const KEY_RULE: SharedAccessSignatureAuthorizationRule = {
  keyName: "testKey",
  primaryKey: "primary",
  rights: "RegistrationStatusWrite",
  secondaryKey: "secondary",
};

const SERVICE_BASE = "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Devices/provisioningServices/dps1";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(18);
    expect(keys).toContain("GET /providers/Microsoft.Devices/operations");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.Devices/checkProvisioningServiceNameAvailability"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}/certificates/{certificateName}/verify"
    );
    expect(new Set(keys).size).toBe(18);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("IotDpsClient", () => {
  test("operationsList hits the operations path with api-version", async () => {
    const payload = { value: [{ name: "Microsoft.Devices/operations/Read" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new IotDpsClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Devices/operations");
    expect(url.searchParams.get("api-version")).toBe("2017-11-15");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getProvisioningService interpolates and encodes path params", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVICE));
    const client = createClient({ fetch });
    const result = await client.getProvisioningService({
      subscriptionId: "sub id",
      resourceGroupName: "rg",
      provisioningServiceName: "dps1",
    });
    expect(result).toEqual(SERVICE);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg/providers/Microsoft.Devices/provisioningServices/dps1"
    );
    expect(url.searchParams.get("api-version")).toBe("2017-11-15");
  });

  test("createOrUpdateProvisioningService issues PUT with a JSON body and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVICE, 201));
    const client = new IotDpsClient({ fetch, accessToken: "token-value" });
    const result = await client.createOrUpdateProvisioningService({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      provisioningServiceName: "dps1",
      body: SERVICE,
    });
    expect(result.name).toBe("dps1");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(SERVICE);
  });

  test("checkProvisioningServiceNameAvailability posts the operation inputs", async () => {
    const payload: NameAvailabilityInfo = {
      nameAvailable: true,
      reason: "Invalid",
      message: "name is valid",
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new IotDpsClient({ fetch });
    const result = await client.checkProvisioningServiceNameAvailability({
      subscriptionId: "sub",
      body: { name: "dps1" },
    });
    expect(result).toEqual(payload);
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "dps1" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/providers/Microsoft.Devices/checkProvisioningServiceNameAvailability"
    );
  });

  test("getCertificate forwards If-Match and certificate.* query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(CERTIFICATE));
    const client = new IotDpsClient({ fetch });
    const result = await client.getCertificate({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      provisioningServiceName: "dps1",
      certificateName: "cert",
      ifMatch: "AAAAAAAADGk=",
      certificate: { name: "cert", isVerified: false, purpose: "clientAuthentication" },
    });
    expect(result).toEqual(CERTIFICATE);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${SERVICE_BASE}/certificates/cert`);
    expect(calls[0]?.headers.get("If-Match")).toBe("AAAAAAAADGk=");
    expect(url.searchParams.get("certificate.name")).toBe("cert");
    expect(url.searchParams.get("certificate.isVerified")).toBe("false");
    expect(url.searchParams.get("certificate.purpose")).toBe("clientAuthentication");
  });

  test("verifyCertificate posts the leaf certificate body", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...CERTIFICATE, properties: { isVerified: true } }));
    const client = new IotDpsClient({ fetch });
    await client.verifyCertificate({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      provisioningServiceName: "dps1",
      certificateName: "cert",
      ifMatch: "etag",
      body: { certificate: "base64-leaf" },
    });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SERVICE_BASE}/certificates/cert/verify`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ certificate: "base64-leaf" });
  });

  test("deleteProvisioningService tolerates an empty 202 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new IotDpsClient({ fetch });
    const result = await client.deleteProvisioningService({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      provisioningServiceName: "dps1",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("listKeysForKeyName builds the key path and returns the policy", async () => {
    const { fetch, calls } = mockFetch(() => json(KEY_RULE));
    const client = new IotDpsClient({ fetch });
    const result = await client.listKeysForKeyName({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      provisioningServiceName: "dps1",
      keyName: "testKey",
    });
    expect(result).toEqual(KEY_RULE);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SERVICE_BASE}/keys/testKey/listkeys`);
  });

  test("getOperationResult forwards asyncinfo", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "Succeeded" }));
    const client = new IotDpsClient({ fetch });
    const result = await client.getOperationResult({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      provisioningServiceName: "dps1",
      operationId: "op-1",
      asyncinfo: "true",
    });
    expect(result.status).toBe("Succeeded");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${SERVICE_BASE}/operationresults/op-1`);
    expect(url.searchParams.get("asyncinfo")).toBe("true");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ Message: "slow down" }, 429, { "Retry-After": "0" }) : json(KEY_RULE)
    );
    const client = new IotDpsClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.listKeysForKeyName({
        subscriptionId: "sub",
        resourceGroupName: "rg",
        provisioningServiceName: "dps1",
        keyName: "testKey",
      })
    ).resolves.toEqual(KEY_RULE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ Code: "503", Message: "down" }, 503));
    const client = new IotDpsClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ Code: "503", Message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ Code: "404", Message: "missing" }, 404));
    const client = new IotDpsClient({ fetch, maxRetries: 3 });
    await expect(
      client.getProvisioningService({
        subscriptionId: "sub",
        resourceGroupName: "rg",
        provisioningServiceName: "dps1",
      })
    ).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new IotDpsClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", async () => {
    const client = new IotDpsClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Devices/operations")).toThrow("Unsupported protocol");
    await expect(new IotDpsClient().listBySubscription({ subscriptionId: "" })).rejects.toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF sequences in header values before sending", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new IotDpsClient({ fetch, headers: { "X-Test": "a\r\nb" }, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new IotDpsClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(18);
    expect(new Set(keys).size).toBe(18);
    expect(keys).toContain(
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const payload = { value: [{ name: "Microsoft.Devices/provisioningServices/Read" }] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new IotDpsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("get_provisioning_service validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ Code: "401", Message: "unauthorized" }, 401));
    const server = createMcpServer(new IotDpsClient({ fetch }));
    const invalid = await server.callTool("get_provisioning_service", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("get_provisioning_service", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      provisioningServiceName: "dps1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("list_by_resource_group returns serialized data and unknown tools error", async () => {
    const payload = { value: [SERVICE] };
    const server = createMcpServer(new IotDpsClient({ fetch: mockFetch(() => json(payload)).fetch }));
    const ok = await server.callTool("list_by_resource_group", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(payload));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(18);
  });

  test("create_or_update_certificate handler sends PUT with the certificate body", async () => {
    const { fetch, calls } = mockFetch(() => json(CERTIFICATE));
    const tools = createMcpTools(new IotDpsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "create_or_update_certificate");
    if (!tool) {
      throw new Error("create_or_update_certificate tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      provisioningServiceName: "dps1",
      certificateName: "cert",
      body: { certificate: "base64" },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(CERTIFICATE));
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ certificate: "base64" });
  });

  test("delete_certificate handler serializes an empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new IotDpsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "delete_certificate");
    if (!tool) {
      throw new Error("delete_certificate tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      provisioningServiceName: "dps1",
      certificateName: "cert",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
