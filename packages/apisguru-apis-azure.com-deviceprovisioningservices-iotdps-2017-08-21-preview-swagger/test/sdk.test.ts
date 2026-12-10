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
  CreateOrUpdateProvisioningServiceInput,
  DeleteCertificateInput,
  MCP_TOOLS,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
  headers: Headers;
}

const SERVICE = {
  etag: "AAAAAAAADGk=",
  id: "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Devices/ProvisioningServices/dps-1",
  location: "eastus",
  name: "dps-1",
  properties: {
    allocationPolicy: "Hashed",
    deviceProvisioningHostName: "global.azure-devices-provisioning.net",
    idScope: "0ne00000012",
    serviceOperationsHostName: "dps-1.azure-devices-provisioning.net",
    state: "Active",
  },
  sku: { capacity: 1, name: "S1", tier: "Standard" },
  tags: {},
  type: "Microsoft.Devices/ProvisioningServices",
};

const CERTIFICATE = {
  etag: "AAAAAAExpNs=",
  id: "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Devices/ProvisioningServices/dps-1/certificates/cert",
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
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
      headers: new Headers(init?.headers),
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

const SCOPE = { subscriptionId: "sub-1", resourceGroupName: "rg", provisioningServiceName: "dps-1" };

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 17 device provisioning operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(17);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has("GET /providers/Microsoft.Devices/operations")).toBe(true);
    expect(
      keys.has(
        "POST /subscriptions/{subscriptionId}/providers/Microsoft.Devices/checkProvisioningServiceNameAvailability"
      )
    ).toBe(true);
    expect(keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.Devices/provisioningServices")).toBe(
      true
    );
    expect(
      keys.has(
        "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}/certificates/{certificateName}/verify"
      )
    ).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}/operationresults/{operationId}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}/skus"
      )
    ).toBe(true);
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
    expect(findTool("iotdps_list_keys")?.method).toBe("POST");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(
      buildPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}", {
        subscriptionId: "sub-1",
        resourceGroupName: "rg",
      })
    ).toBe("/subscriptions/sub-1/resourceGroups/rg");
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/subscriptions/{subscriptionId}", {})).toThrow("Missing required path parameter");
  });

  test("sanitizePathParam blocks traversal, encoded dots, CRLF and empty values", () => {
    expect(sanitizePathParam("/subscriptions/abc/resourceGroups/rg")).toBe("/subscriptions/abc/resourceGroups/rg");
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("IotDpsClient", () => {
  test("listOperations calls the operations endpoint with api-version", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ name: "Microsoft.Devices/provisioningServices/Read" }] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listOperations();

    expect(result?.value?.[0]?.name).toBe("Microsoft.Devices/provisioningServices/Read");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(mock.calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Devices/operations");
    expect(url.searchParams.get("api-version")).toBe("2017-08-21-preview");
  });

  test("checkNameAvailability posts the OperationInputs body", async () => {
    const mock = makeFetch([jsonResponse({ message: "name is valid", nameAvailable: true, reason: "Invalid" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.checkNameAvailability({ subscriptionId: "sub-1", body: { name: "dps-1" } });

    expect(result?.nameAvailable).toBe(true);
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.body).toBe(JSON.stringify({ name: "dps-1" }));
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(new URL(call?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.Devices/checkProvisioningServiceNameAvailability"
    );
  });

  test("listBySubscription returns the provisioning service list", async () => {
    const mock = makeFetch([jsonResponse({ value: [SERVICE] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listBySubscription({ subscriptionId: "sub-1" });

    expect(result?.value?.[0]?.properties?.idScope).toBe("0ne00000012");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.Devices/provisioningServices"
    );
  });

  test("listByResourceGroup scopes the request to the resource group", async () => {
    const mock = makeFetch([jsonResponse({ value: [SERVICE] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listByResourceGroup({ subscriptionId: "sub-1", resourceGroupName: "rg" });

    expect(result?.value?.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Devices/provisioningServices"
    );
  });

  test("getProvisioningService returns the service description", async () => {
    const mock = makeFetch([jsonResponse(SERVICE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getProvisioningService(SCOPE);

    expect(result?.name).toBe("dps-1");
    expect(result?.sku?.name).toBe("S1");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Devices/provisioningServices/dps-1"
    );
  });

  test("createOrUpdateProvisioningService PUTs the body", async () => {
    const mock = makeFetch([jsonResponse(SERVICE)]);
    const client = createClient({ fetch: mock.fetch });
    const body = { location: "eastus", properties: {}, sku: { name: "S1" as const, capacity: 1 } };
    const result = await client.createOrUpdateProvisioningService({ ...SCOPE, body });

    expect(result?.name).toBe("dps-1");
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toBe(JSON.stringify(body));
  });

  test("deleteProvisioningService accepts a 202 long running response", async () => {
    const mock = makeFetch([emptyResponse(202)]);
    const client = createClient({ fetch: mock.fetch });
    await client.deleteProvisioningService(SCOPE);

    expect(mock.calls[0]?.method).toBe("DELETE");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Devices/provisioningServices/dps-1"
    );
  });

  test("listCertificates returns the certificate list", async () => {
    const mock = makeFetch([jsonResponse({ value: [CERTIFICATE] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listCertificates(SCOPE);

    expect(result?.value?.[0]?.name).toBe("cert");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Devices/provisioningServices/dps-1/certificates"
    );
  });

  test("getCertificate sends the optional If-Match header", async () => {
    const mock = makeFetch([jsonResponse(CERTIFICATE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getCertificate({ ...SCOPE, certificateName: "cert", ifMatch: "AAAAAAExpNs=" });

    expect(result?.etag).toBe("AAAAAAExpNs=");
    expect(mock.calls[0]?.headers.get("If-Match")).toBe("AAAAAAExpNs=");
  });

  test("createOrUpdateCertificate PUTs the certificate body", async () => {
    const mock = makeFetch([jsonResponse(CERTIFICATE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.createOrUpdateCertificate({
      ...SCOPE,
      certificateName: "cert",
      body: { certificate: "base64-cert" },
    });

    expect(result?.name).toBe("cert");
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toBe(JSON.stringify({ certificate: "base64-cert" }));
    expect(mock.calls[0]?.headers.get("If-Match")).toBeNull();
  });

  test("deleteCertificate forwards query parameters and If-Match", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    await client.deleteCertificate({
      ...SCOPE,
      certificateName: "cert",
      ifMatch: "AAAAAAAADGk=",
      certificatePurpose: "clientAuthentication",
      certificateIsVerified: true,
    });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(mock.calls[0]?.method).toBe("DELETE");
    expect(mock.calls[0]?.headers.get("If-Match")).toBe("AAAAAAAADGk=");
    expect(url.searchParams.get("certificate.purpose")).toBe("clientAuthentication");
    expect(url.searchParams.get("certificate.isVerified")).toBe("true");
  });

  test("generateVerificationCode posts and returns the verification code", async () => {
    const mock = makeFetch([jsonResponse({ name: "cert", verificationCode: "ABCDEF" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.generateVerificationCode({
      ...SCOPE,
      certificateName: "cert",
      ifMatch: "AAAAAAAADGk=",
    });

    expect(result?.verificationCode).toBe("ABCDEF");
    expect(mock.calls[0]?.method).toBe("POST");
    expect(new URL(mock.calls[0]?.url ?? "").pathname.endsWith("/certificates/cert/generateVerificationCode")).toBe(
      true
    );
  });

  test("verifyCertificate posts the VerificationCodeRequest body", async () => {
    const mock = makeFetch([jsonResponse(CERTIFICATE)]);
    const client = createClient({ fetch: mock.fetch });
    await client.verifyCertificate({
      ...SCOPE,
      certificateName: "cert",
      ifMatch: "AAAAAAAADGk=",
      body: { certificate: "-----BEGIN CERTIFICATE-----" },
      certificateNonce: "nonce-1",
    });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/certificates/cert/verify")).toBe(true);
    expect(url.searchParams.get("certificate.nonce")).toBe("nonce-1");
    expect(mock.calls[0]?.body).toBe(JSON.stringify({ certificate: "-----BEGIN CERTIFICATE-----" }));
  });

  test("getKeysForKeyName returns a shared access policy", async () => {
    const mock = makeFetch([
      jsonResponse({ keyName: "testKey", primaryKey: "p", rights: "RegistrationStatusWrite", secondaryKey: "s" }),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getKeysForKeyName({ ...SCOPE, keyName: "testKey" });

    expect(result?.keyName).toBe("testKey");
    expect(new URL(mock.calls[0]?.url ?? "").pathname.endsWith("/keys/testKey/listkeys")).toBe(true);
  });

  test("listKeys posts to the listkeys endpoint", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ keyName: "key1", rights: "ServiceConfig" }] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listKeys(SCOPE);

    expect(result?.value?.[0]?.keyName).toBe("key1");
    expect(mock.calls[0]?.method).toBe("POST");
    expect(new URL(mock.calls[0]?.url ?? "").pathname.endsWith("/listkeys")).toBe(true);
  });

  test("getOperationResult forwards asyncinfo and returns the status", async () => {
    const mock = makeFetch([jsonResponse({ status: "Succeeded" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getOperationResult({ ...SCOPE, operationId: "op-1", asyncinfo: "1508265712453" });

    expect(result?.status).toBe("Succeeded");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("asyncinfo")).toBe("1508265712453");
    expect(url.pathname.endsWith("/operationresults/op-1")).toBe(true);
  });

  test("listValidSkus returns the SKU definitions", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ name: "S1" }] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listValidSkus(SCOPE);

    expect(result?.value?.[0]?.name).toBe("S1");
    expect(new URL(mock.calls[0]?.url ?? "").pathname.endsWith("/skus")).toBe(true);
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ value: [SERVICE] }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listBySubscription({ subscriptionId: "sub-1" });

    expect(result?.value?.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 twice before giving up and throws ApiError", async () => {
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

    await expect(client.listOperations()).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listOperations()).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty subscription id before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listBySubscription({ subscriptionId: "" })).rejects.toThrow("subscriptionId is required");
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

  test("honours a custom base URL", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const client = new IotDpsClient({ fetch: mock.fetch, baseUrl: "https://example.test/prefix" });
    await client.listBySubscription({ subscriptionId: "sub-1" });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/prefix/subscriptions/sub-1/providers/Microsoft.Devices/provisioningServices");
  });
});

describe("MCP tool handlers", () => {
  test("iotdps_list_by_resource_group handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse({ value: [SERVICE] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "iotdps_list_by_resource_group");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({ subscriptionId: "sub-1", resourceGroupName: "rg" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toBeDefined();
    expect(mock.calls.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Devices/provisioningServices"
    );
  });

  test("iotdps_create_or_update_provisioning_service handler sends the body", async () => {
    const mock = makeFetch([jsonResponse(SERVICE)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "iotdps_create_or_update_provisioning_service");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      ...SCOPE,
      body: { location: "eastus", properties: { allocationPolicy: "Hashed" }, sku: { name: "S1", capacity: 1 } },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await entry.handler(parsed.data);
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toContain("Hashed");
  });

  test("iotdps_certificate_delete handler resolves a 204", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "iotdps_certificate_delete");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      ...SCOPE,
      certificateName: "cert",
      ifMatch: "AAAAAAAADGk=",
    });
    expect(result).toEqual({ deleted: true });
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("iotdps_certificate_verify handler maps query aliases onto the SDK", async () => {
    const mock = makeFetch([jsonResponse(CERTIFICATE)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "iotdps_certificate_verify");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      ...SCOPE,
      certificateName: "cert",
      ifMatch: "AAAAAAAADGk=",
      certificatePurpose: "serverAuthentication",
      body: { certificate: "base64-cert" },
    });
    expect(result).toEqual(CERTIFICATE);
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("certificate.purpose")).toBe(
      "serverAuthentication"
    );
  });

  test("iotdps_get_keys_for_key_name handler returns the access policy", async () => {
    const mock = makeFetch([jsonResponse({ keyName: "testKey", rights: "ServiceConfig" })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "iotdps_get_keys_for_key_name");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ ...SCOPE, keyName: "testKey" });
    expect(result).toEqual({ keyName: "testKey", rights: "ServiceConfig" });
  });

  test("iotdps_get_operation_result handler forwards asyncinfo", async () => {
    const mock = makeFetch([jsonResponse({ status: "Succeeded" })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "iotdps_get_operation_result");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ ...SCOPE, operationId: "op-1", asyncinfo: "1508265712453" });
    expect(result).toEqual({ status: "Succeeded" });
  });

  test("iotdps_check_name_availability handler returns availability info", async () => {
    const mock = makeFetch([jsonResponse({ nameAvailable: false, reason: "AlreadyExists" })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "iotdps_check_name_availability");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ subscriptionId: "sub-1", body: { name: "dps-1" } });
    expect(result).toEqual({ nameAvailable: false, reason: "AlreadyExists" });
  });

  test("iotdps_operations_list handler returns the operation list", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ name: "op" }] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "iotdps_operations_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({});
    expect(result).toEqual({ value: [{ name: "op" }] });
  });
});

describe("Zod schemas", () => {
  test("DeleteCertificateInput rejects unknown properties", () => {
    expect(
      DeleteCertificateInput.safeParse({ ...SCOPE, certificateName: "cert", ifMatch: "e", unexpected: true }).success
    ).toBe(false);
  });

  test("DeleteCertificateInput requires If-Match", () => {
    expect(DeleteCertificateInput.safeParse({ ...SCOPE, certificateName: "cert" }).success).toBe(false);
  });

  test("CreateOrUpdateProvisioningServiceInput requires sku and properties in the body", () => {
    expect(
      CreateOrUpdateProvisioningServiceInput.safeParse({ ...SCOPE, body: { location: "eastus" } }).success
    ).toBe(false);
    expect(
      CreateOrUpdateProvisioningServiceInput.safeParse({
        ...SCOPE,
        body: { location: "eastus", properties: {}, sku: { name: "S1" } },
      }).success
    ).toBe(true);
  });
});
