import { describe, expect, test } from "bun:test";
import {
  ApiError,
  IotDpsClient,
  SDK_ENDPOINTS,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import {
  CertificateDeleteInput,
  CertificateVerifyInput,
  MCP_TOOLS,
  ServiceCreateOrUpdateInput,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
  headers: Record<string, string>;
}

const SERVICE = {
  id: "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Devices/ProvisioningServices/dps1",
  name: "dps1",
  type: "Microsoft.Devices/ProvisioningServices",
  location: "eastus",
  etag: "AAAAAAAADGk=",
  tags: {},
  sku: { name: "S1", tier: "Standard", capacity: 1 },
  properties: {
    allocationPolicy: "Hashed",
    deviceProvisioningHostName: "global.azure-devices-provisioning.net",
    idScope: "0ne00000012",
    serviceOperationsHostName: "dps1.azure-devices-provisioning.net",
    state: "Active",
  },
};

const CERTIFICATE = {
  id: "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Devices/ProvisioningServices/dps1/certificates/cert",
  name: "cert",
  etag: "AAAAAAExpNs=",
  type: "Microsoft.Devices/ProvisioningServices/Certificates",
  properties: {
    created: "Thu, 12 Oct 2017 19:23:50 GMT",
    expiry: "Sat, 31 Dec 2039 23:59:59 GMT",
    isVerified: false,
    subject: "CN=testdevice1",
    thumbprint: "97388663832D0393C9246CAB4FBA2C8677185A25",
    updated: "Thu, 12 Oct 2017 19:23:50 GMT",
  },
};

const SCOPE = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg",
  provisioningServiceName: "dps1",
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function emptyResponse(status: number): Response {
  return new Response(null, { status });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers: Record<string, string> = {};
    const source = init?.headers;
    if (source instanceof Headers) {
      source.forEach((value, key) => {
        headers[key] = value;
      });
    }
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
      headers,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 18 iotDps operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(18);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has("GET /providers/Microsoft.Devices/operations")).toBe(true);
    expect(
      keys.has("POST /subscriptions/{subscriptionId}/providers/Microsoft.Devices/checkProvisioningServiceNameAvailability")
    ).toBe(true);
    expect(keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.Devices/provisioningServices")).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices"
      )
    ).toBe(true);
    const service = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}";
    for (const method of ["DELETE", "GET", "PATCH", "PUT"]) {
      expect(keys.has(`${method} ${service}`)).toBe(true);
    }
    expect(keys.has(`GET ${service}/certificates`)).toBe(true);
    expect(keys.has(`POST ${service}/keys/{keyName}/listkeys`)).toBe(true);
    expect(keys.has(`POST ${service}/listkeys`)).toBe(true);
    expect(keys.has(`GET ${service}/operationresults/{operationId}`)).toBe(true);
    expect(keys.has(`GET ${service}/skus`)).toBe(true);
    const cert = `${service}/certificates/{certificateName}`;
    expect(keys.has(`DELETE ${cert}`)).toBe(true);
    expect(keys.has(`GET ${cert}`)).toBe(true);
    expect(keys.has(`PUT ${cert}`)).toBe(true);
    expect(keys.has(`POST ${cert}/generateVerificationCode`)).toBe(true);
    expect(keys.has(`POST ${cert}/verify`)).toBe(true);
  });

  test("MCP_TOOLS matches SDK_ENDPOINTS one to one", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool("iotdps_skus_list")?.path).toBe(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}/skus"
    );
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Devices/provisioningServices", {
        subscriptionId: "sub-1",
      })
    ).toBe("/subscriptions/sub-1/providers/Microsoft.Devices/provisioningServices");
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/subscriptions/{subscriptionId}", {})).toThrow("Missing required path parameter");
  });

  test("sanitizePathParam blocks traversal and keeps slash separators", () => {
    expect(sanitizePathParam("/subscriptions/abc/resourceGroups/rg")).toBe("/subscriptions/abc/resourceGroups/rg");
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("IotDpsClient", () => {
  test("listOperations calls the operations endpoint with the default api-version", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ name: "Microsoft.Devices/provisioningServices/Read" }] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listOperations();

    expect(result?.value?.[0]?.name).toBe("Microsoft.Devices/provisioningServices/Read");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Devices/operations");
    expect(url.searchParams.get("api-version")).toBe("2017-11-15");
  });

  test("checkProvisioningServiceNameAvailability posts the OperationInputs body", async () => {
    const mock = makeFetch([jsonResponse({ nameAvailable: true, message: "name is valid", reason: "Invalid" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.checkProvisioningServiceNameAvailability({
      subscriptionId: "sub-1",
      body: { name: "dps1" },
    });

    expect(result?.nameAvailable).toBe(true);
    expect(mock.calls[0]?.method).toBe("POST");
    expect(mock.calls[0]?.body).toBe(JSON.stringify({ name: "dps1" }));
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.Devices/checkProvisioningServiceNameAvailability"
    );
  });

  test("listBySubscription and listByResourceGroup hit their own paths", async () => {
    const mock = makeFetch([jsonResponse({ value: [SERVICE] }), jsonResponse({ value: [SERVICE] })]);
    const client = createClient({ fetch: mock.fetch });
    const bySubscription = await client.listBySubscription({ subscriptionId: "sub-1" });
    const byGroup = await client.listByResourceGroup({ subscriptionId: "sub-1", resourceGroupName: "rg" });

    expect(bySubscription?.value?.length).toBe(1);
    expect(byGroup?.value?.[0]?.name).toBe("dps1");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.Devices/provisioningServices"
    );
    expect(new URL(mock.calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Devices/provisioningServices"
    );
  });

  test("get returns the provisioning service metadata", async () => {
    const mock = makeFetch([jsonResponse(SERVICE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.get(SCOPE);

    expect(result?.properties.idScope).toBe("0ne00000012");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Devices/provisioningServices/dps1"
    );
  });

  test("createOrUpdate PUTs the provisioning service body", async () => {
    const mock = makeFetch([jsonResponse(SERVICE)]);
    const client = createClient({ fetch: mock.fetch });
    const body = {
      location: "eastus",
      sku: { name: "S1" as const, capacity: 1 },
      properties: { allocationPolicy: "Hashed" as const },
    };
    const result = await client.createOrUpdate({ ...SCOPE, body });

    expect(result?.name).toBe("dps1");
    const call = mock.calls[0];
    expect(call?.method).toBe("PUT");
    expect(call?.body).toBe(JSON.stringify(body));
    expect(call?.headers["content-type"]).toBe("application/json");
  });

  test("update PATCHes the tags resource", async () => {
    const mock = makeFetch([jsonResponse(SERVICE)]);
    const client = createClient({ fetch: mock.fetch });
    await client.update({ ...SCOPE, body: { tags: { foo: "bar" } } });

    expect(mock.calls[0]?.method).toBe("PATCH");
    expect(mock.calls[0]?.body).toBe(JSON.stringify({ tags: { foo: "bar" } }));
  });

  test("deleteService accepts the 202 long-running acknowledgement", async () => {
    const mock = makeFetch([emptyResponse(202)]);
    const client = createClient({ fetch: mock.fetch });
    await client.deleteService(SCOPE);

    expect(mock.calls[0]?.method).toBe("DELETE");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Devices/provisioningServices/dps1"
    );
  });

  test("listCertificates returns the certificate collection", async () => {
    const mock = makeFetch([jsonResponse({ value: [CERTIFICATE] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listCertificates(SCOPE);

    expect(result?.value?.[0]?.name).toBe("cert");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Devices/provisioningServices/dps1/certificates"
    );
  });

  test("getCertificate forwards certificate query parameters and If-Match", async () => {
    const mock = makeFetch([jsonResponse(CERTIFICATE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getCertificate({
      ...SCOPE,
      certificateName: "cert",
      ifMatch: "AAAAAAExpNs=",
      certificate: { name: "CN=testdevice1", isVerified: false, purpose: "clientAuthentication" },
    });

    expect(result?.etag).toBe("AAAAAAExpNs=");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("certificate.name")).toBe("CN=testdevice1");
    expect(url.searchParams.get("certificate.isVerified")).toBe("false");
    expect(url.searchParams.get("certificate.purpose")).toBe("clientAuthentication");
    expect(mock.calls[0]?.headers["if-match"]).toBe("AAAAAAExpNs=");
  });

  test("createOrUpdateCertificate PUTs the certificate body", async () => {
    const mock = makeFetch([jsonResponse(CERTIFICATE)]);
    const client = createClient({ fetch: mock.fetch });
    await client.createOrUpdateCertificate({
      ...SCOPE,
      certificateName: "cert",
      body: { certificate: "base64-cert" },
    });

    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toBe(JSON.stringify({ certificate: "base64-cert" }));
  });

  test("deleteCertificate requires If-Match and accepts 204", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    await client.deleteCertificate({ ...SCOPE, certificateName: "cert", ifMatch: "AAAAAAAADGk=" });

    expect(mock.calls[0]?.method).toBe("DELETE");
    expect(mock.calls[0]?.headers["if-match"]).toBe("AAAAAAAADGk=");
  });

  test("generateVerificationCode returns the verification code", async () => {
    const mock = makeFetch([
      jsonResponse({ name: "cert", properties: { verificationCode: "verification-code" } }),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.generateVerificationCode({
      ...SCOPE,
      certificateName: "cert",
      ifMatch: "AAAAAAAADGk=",
    });

    expect(result?.properties?.verificationCode).toBe("verification-code");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Devices/provisioningServices/dps1/certificates/cert/generateVerificationCode"
    );
  });

  test("verifyCertificate posts the verification body", async () => {
    const mock = makeFetch([jsonResponse(CERTIFICATE)]);
    const client = createClient({ fetch: mock.fetch });
    await client.verifyCertificate({
      ...SCOPE,
      certificateName: "cert",
      ifMatch: "AAAAAAAADGk=",
      body: { certificate: "leaf-cert" },
    });

    expect(mock.calls[0]?.method).toBe("POST");
    expect(mock.calls[0]?.body).toBe(JSON.stringify({ certificate: "leaf-cert" }));
  });

  test("listKeysForKeyName resolves the keyName path parameter", async () => {
    const mock = makeFetch([jsonResponse({ keyName: "testKey", rights: "RegistrationStatusWrite" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listKeysForKeyName({ ...SCOPE, keyName: "testKey" });

    expect(result?.keyName).toBe("testKey");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Devices/provisioningServices/dps1/keys/testKey/listkeys"
    );
  });

  test("listKeys returns the shared access policy list", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ keyName: "key1", rights: "ServiceConfig" }] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listKeys(SCOPE);

    expect(result?.value?.[0]?.keyName).toBe("key1");
    expect(mock.calls[0]?.method).toBe("POST");
  });

  test("getOperationResult forwards operationId and asyncinfo", async () => {
    const mock = makeFetch([jsonResponse({ status: "Succeeded" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getOperationResult({
      ...SCOPE,
      operationId: "MTY5OTNmZDctODI5Yy00N2E2LTkxNDQtMDU1NGIyYzY1ZjRl",
      asyncinfo: "1508265712453",
    });

    expect(result?.status).toBe("Succeeded");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Devices/provisioningServices/dps1/operationresults/MTY5OTNmZDctODI5Yy00N2E2LTkxNDQtMDU1NGIyYzY1ZjRl"
    );
    expect(url.searchParams.get("asyncinfo")).toBe("1508265712453");
  });

  test("listValidSkus returns the SKU definitions", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ name: "S1" }] })]);
    const client = new IotDpsClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.listValidSkus(SCOPE);

    expect(result?.value?.[0]?.name).toBe("S1");
    expect(mock.calls[0]?.url).toStartWith("https://example.test/subscriptions/sub-1/");
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }), jsonResponse(SERVICE)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.get(SCOPE);

    expect(result?.name).toBe("dps1");
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 until exhausted and throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.listKeys(SCOPE)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.get(SCOPE)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response carries malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listOperations()).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty subscription id before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.get({ ...SCOPE, subscriptionId: "" })).rejects.toThrow("subscriptionId is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.listOperations()).rejects.toThrow("Unsupported protocol");
  });
});

describe("MCP tool handlers", () => {
  function toolNamed(name: string): (typeof MCP_TOOLS)[number] {
    const entry = createTools({ fetch: makeFetch([]).fetch }).find((tool) => tool.name === name);
    if (!entry) {
      throw new Error(`tool ${name} not found`);
    }
    return entry;
  }

  test("iotdps_service_get handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(SERVICE)]);
    const entry = createTools({ fetch: mock.fetch }).find((tool) => tool.name === "iotdps_service_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse(SCOPE);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toEqual(SERVICE);
    expect(mock.calls.length).toBe(1);
  });

  test("iotdps_service_create_or_update handler sends the body", async () => {
    const mock = makeFetch([jsonResponse(SERVICE)]);
    const entry = createTools({ fetch: mock.fetch }).find((tool) => tool.name === "iotdps_service_create_or_update");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      ...SCOPE,
      body: { location: "eastus", sku: { name: "S1", capacity: 1 }, properties: { allocationPolicy: "Hashed" } },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await entry.handler(parsed.data);
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toContain("eastus");
  });

  test("iotdps_service_delete handler resolves a 202 and reports deletion", async () => {
    const mock = makeFetch([emptyResponse(202)]);
    const entry = createTools({ fetch: mock.fetch }).find((tool) => tool.name === "iotdps_service_delete");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler(SCOPE);
    expect(result).toEqual({ deleted: true });
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("iotdps_certificate_verify handler posts the leaf certificate", async () => {
    const mock = makeFetch([jsonResponse(CERTIFICATE)]);
    const entry = createTools({ fetch: mock.fetch }).find((tool) => tool.name === "iotdps_certificate_verify");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      ...SCOPE,
      certificateName: "cert",
      ifMatch: "AAAAAAAADGk=",
      body: { certificate: "leaf-cert" },
    });
    expect(result).toEqual(CERTIFICATE);
    expect(mock.calls[0]?.headers["if-match"]).toBe("AAAAAAAADGk=");
  });

  test("iotdps_keys_list handler returns the access policies", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ keyName: "key1", rights: "ServiceConfig" }] })]);
    const entry = createTools({ fetch: mock.fetch }).find((tool) => tool.name === "iotdps_keys_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler(SCOPE);
    expect(result).toEqual({ value: [{ keyName: "key1", rights: "ServiceConfig" }] });
  });

  test("iotdps_skus_list handler honours an apiVersion override", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ name: "S1" }] })]);
    const entry = createTools({ fetch: mock.fetch }).find((tool) => tool.name === "iotdps_skus_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    await entry.handler({ ...SCOPE, apiVersion: "2018-01-22" });
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2018-01-22");
  });

  test("iotdps_operations_list handler returns the operation list", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ name: "op" }] })]);
    const entry = createTools({ fetch: mock.fetch }).find((tool) => tool.name === "iotdps_operations_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({});
    expect(result).toEqual({ value: [{ name: "op" }] });
  });

  test("every static tool exposes a Zod schema that rejects foreign keys", () => {
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(toolNamed("iotdps_certificate_get").name).toBe("iotdps_certificate_get");
  });
});

describe("Zod schemas", () => {
  test("ServiceCreateOrUpdateInput requires location and sku", () => {
    expect(ServiceCreateOrUpdateInput.safeParse({ ...SCOPE, body: { properties: {} } }).success).toBe(false);
    expect(
      ServiceCreateOrUpdateInput.safeParse({
        ...SCOPE,
        body: { location: "eastus", sku: { name: "S1" }, properties: {} },
      }).success
    ).toBe(true);
  });

  test("CertificateDeleteInput requires If-Match", () => {
    expect(CertificateDeleteInput.safeParse({ ...SCOPE, certificateName: "cert" }).success).toBe(false);
    expect(CertificateDeleteInput.safeParse({ ...SCOPE, certificateName: "cert", ifMatch: "etag" }).success).toBe(true);
  });

  test("CertificateVerifyInput requires the verification body", () => {
    expect(
      CertificateVerifyInput.safeParse({ ...SCOPE, certificateName: "cert", ifMatch: "etag" }).success
    ).toBe(false);
    expect(
      CertificateVerifyInput.safeParse({
        ...SCOPE,
        certificateName: "cert",
        ifMatch: "etag",
        body: { certificate: "leaf-cert" },
      }).success
    ).toBe(true);
  });
});
