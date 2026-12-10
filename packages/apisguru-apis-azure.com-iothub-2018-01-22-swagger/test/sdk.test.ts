import { describe, expect, test } from "bun:test";
import {
  ApiError,
  IotHubClient,
  SDK_ENDPOINTS,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import {
  CertificatesDeleteInput,
  IotHubCreateOrUpdateInput,
  IotHubListKeysInput,
  MCP_TOOLS,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
  headers: Record<string, string>;
}

const HUB = {
  id: "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Devices/IotHubs/hub-1",
  location: "centraluseuap",
  name: "hub-1",
  type: "Microsoft.Devices/IotHubs",
  sku: { capacity: 1, name: "S1", tier: "Standard" },
  properties: { hostName: "hub-1.azure-devices.net", provisioningState: "Succeeded" },
};

const CERTIFICATE = {
  id: "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Devices/IotHubs/hub-1/certificates/cert",
  name: "cert",
  type: "Microsoft.Devices/IotHubs/Certificates",
  etag: "AAAAAAExpNs=",
  properties: { subject: "CN=testdevice1", isVerified: false },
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
    if (init?.headers) {
      const entries = new Headers(init.headers);
      entries.forEach((value, key) => {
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
  test("SDK_ENDPOINTS covers all 27 IoT Hub operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(27);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has("GET /providers/Microsoft.Devices/operations")).toBe(true);
    expect(
      keys.has("POST /subscriptions/{subscriptionId}/providers/Microsoft.Devices/checkNameAvailability")
    ).toBe(true);
    expect(
      keys.has(
        "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/IotHubKeys/{keyName}/listkeys"
      )
    ).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/skus"
      )
    ).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(27);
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
    expect(findTool("iot_hub_get")?.path).toBe(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}"
    );
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Devices/IotHubs", {
        subscriptionId: "sub-1",
      })
    ).toBe("/subscriptions/sub-1/providers/Microsoft.Devices/IotHubs");
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/subscriptions/{subscriptionId}", {})).toThrow("Missing required path parameter");
  });

  test("sanitizePathParam blocks traversal and keeps slashes between segments", () => {
    expect(sanitizePathParam("/subscriptions/abc/resourceGroups/rg")).toBe(
      "/subscriptions/abc/resourceGroups/rg"
    );
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("IotHubClient", () => {
  test("listOperations calls the operations endpoint with api-version", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ name: "Microsoft.Devices/operations/read" }] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listOperations();

    expect(result?.value?.[0]?.name).toBe("Microsoft.Devices/operations/read");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Devices/operations");
    expect(url.searchParams.get("api-version")).toBe("2018-01-22");
  });

  test("listBySubscription returns the paged hub list", async () => {
    const mock = makeFetch([jsonResponse({ value: [HUB], nextLink: "next" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listBySubscription({ subscriptionId: "sub-1" });

    expect(result?.value?.[0]?.name).toBe("hub-1");
    expect(result?.nextLink).toBe("next");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.Devices/IotHubs"
    );
  });

  test("checkNameAvailability posts the OperationInputs body", async () => {
    const mock = makeFetch([jsonResponse({ nameAvailable: true, reason: "Invalid", message: "" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.checkNameAvailability({
      subscriptionId: "sub-1",
      body: { name: "hub-1" },
    });

    expect(result?.nameAvailable).toBe(true);
    expect(mock.calls[0]?.method).toBe("POST");
    expect(mock.calls[0]?.body).toBe(JSON.stringify({ name: "hub-1" }));
  });

  test("getHub resolves the hub resource", async () => {
    const mock = makeFetch([jsonResponse(HUB)]);
    const client = new IotHubClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.getHub({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      resourceName: "hub-1",
    });

    expect(result?.sku?.name).toBe("S1");
    expect(mock.calls[0]?.url).toStartWith("https://example.test/subscriptions/sub-1/resourceGroups/rg-1/");
  });

  test("createOrUpdateHub sends the body and the If-Match header", async () => {
    const mock = makeFetch([jsonResponse(HUB, 201)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.createOrUpdateHub({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      resourceName: "hub-1",
      ifMatch: "AAAAAAAADGk=",
      body: { location: "centraluseuap", sku: { name: "S1" } },
    });

    expect(result?.name).toBe("hub-1");
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.headers["if-match"]).toBe("AAAAAAAADGk=");
    expect(mock.calls[0]?.body).toContain("centraluseuap");
  });

  test("updateHub PATCHes only the tags resource", async () => {
    const mock = makeFetch([jsonResponse({ ...HUB, tags: { foo: "bar" } })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.updateHub({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      resourceName: "hub-1",
      body: { tags: { foo: "bar" } },
    });

    expect(result?.tags?.foo).toBe("bar");
    expect(mock.calls[0]?.method).toBe("PATCH");
    expect(mock.calls[0]?.body).toBe(JSON.stringify({ tags: { foo: "bar" } }));
  });

  test("deleteHub accepts 204 No Content", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    await client.deleteHub({ subscriptionId: "sub-1", resourceGroupName: "rg-1", resourceName: "hub-1" });

    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("getKeysForKeyName resolves the shared access policy", async () => {
    const mock = makeFetch([jsonResponse({ keyName: "iothubowner", rights: "RegistryWrite" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getKeysForKeyName({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      resourceName: "hub-1",
      keyName: "iothubowner",
    });

    expect(result?.keyName).toBe("iothubowner");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Devices/IotHubs/hub-1/IotHubKeys/iothubowner/listkeys"
    );
  });

  test("getStats returns registry statistics", async () => {
    const mock = makeFetch([jsonResponse({ disabledDeviceCount: 1, enabledDeviceCount: 2, totalDeviceCount: 3 })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getStats({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      resourceName: "hub-1",
    });

    expect(result?.totalDeviceCount).toBe(3);
  });

  test("listCertificates returns the certificate list", async () => {
    const mock = makeFetch([jsonResponse({ value: [CERTIFICATE] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listCertificates({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      resourceName: "hub-1",
    });

    expect(result?.value?.[0]?.name).toBe("cert");
  });

  test("deleteCertificate sends the required If-Match header", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    await client.deleteCertificate({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      resourceName: "hub-1",
      certificateName: "cert",
      ifMatch: "AAAAAAAADGk=",
    });

    expect(mock.calls[0]?.method).toBe("DELETE");
    expect(mock.calls[0]?.headers["if-match"]).toBe("AAAAAAAADGk=");
  });

  test("getCertificate and createOrUpdateCertificate hit the certificate path", async () => {
    const mock = makeFetch([jsonResponse(CERTIFICATE), jsonResponse(CERTIFICATE, 201)]);
    const client = createClient({ fetch: mock.fetch });
    const scope = {
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      resourceName: "hub-1",
      certificateName: "cert",
    };

    const fetched = await client.getCertificate(scope);
    const created = await client.createOrUpdateCertificate({ ...scope, body: { certificate: "cGVt" } });

    expect(fetched?.name).toBe("cert");
    expect(created?.etag).toBe("AAAAAAExpNs=");
    expect(new URL(mock.calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Devices/IotHubs/hub-1/certificates/cert"
    );
  });

  test("generateVerificationCode and verifyCertificate use the proof-of-possession flow", async () => {
    const mock = makeFetch([
      jsonResponse({ name: "cert", properties: { verificationCode: "code" } }),
      jsonResponse(CERTIFICATE),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const scope = {
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      resourceName: "hub-1",
      certificateName: "cert",
      ifMatch: "AAAAAAAADGk=",
    };

    const generated = await client.generateVerificationCode(scope);
    const verified = await client.verifyCertificate({ ...scope, body: { certificate: "cGVt" } });

    expect(generated?.properties?.verificationCode).toBe("code");
    expect(verified?.name).toBe("cert");
    expect(new URL(mock.calls[0]?.url ?? "").pathname.endsWith("/generateVerificationCode")).toBe(true);
    expect(new URL(mock.calls[1]?.url ?? "").pathname.endsWith("/verify")).toBe(true);
  });

  test("event hub consumer group CRUD uses the consumer group path", async () => {
    const mock = makeFetch([
      jsonResponse({ value: [{ name: "test" }] }),
      jsonResponse({ name: "test" }),
      jsonResponse({ name: "test" }),
      emptyResponse(200),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const scope = {
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      resourceName: "hub-1",
      eventHubEndpointName: "events",
    };

    const listed = await client.listEventHubConsumerGroups(scope);
    const created = await client.createEventHubConsumerGroup({ ...scope, name: "test" });
    const fetched = await client.getEventHubConsumerGroup({ ...scope, name: "test" });
    await client.deleteEventHubConsumerGroup({ ...scope, name: "test" });

    expect(listed?.value?.[0]?.name).toBe("test");
    expect(created?.name).toBe("test");
    expect(fetched?.name).toBe("test");
    expect(mock.calls.map((call) => call.method)).toEqual(["GET", "PUT", "GET", "DELETE"]);
    expect(new URL(mock.calls[3]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Devices/IotHubs/hub-1/eventHubEndpoints/events/ConsumerGroups/test"
    );
  });

  test("exportDevices and importDevices post their request bodies", async () => {
    const job = { jobId: "test", status: "unknown", type: "unknown" };
    const mock = makeFetch([jsonResponse(job), jsonResponse(job)]);
    const client = createClient({ fetch: mock.fetch });
    const scope = { subscriptionId: "sub-1", resourceGroupName: "rg-1", resourceName: "hub-1" };

    const exported = await client.exportDevices({
      ...scope,
      body: { exportBlobContainerUri: "https://blob/export", excludeKeys: true },
    });
    const imported = await client.importDevices({
      ...scope,
      body: { inputBlobContainerUri: "https://blob/in", outputBlobContainerUri: "https://blob/out" },
    });

    expect(exported?.jobId).toBe("test");
    expect(imported?.jobId).toBe("test");
    expect(mock.calls[0]?.body).toContain("https://blob/export");
    expect(mock.calls[1]?.body).toContain("https://blob/in");
  });

  test("listJobs and getJob resolve job responses", async () => {
    const mock = makeFetch([
      jsonResponse({ value: [{ jobId: "test" }] }),
      jsonResponse({ jobId: "test", status: "completed" }),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const scope = { subscriptionId: "sub-1", resourceGroupName: "rg-1", resourceName: "hub-1" };

    const listed = await client.listJobs(scope);
    const job = await client.getJob({ ...scope, jobId: "test" });

    expect(listed?.value?.[0]?.jobId).toBe("test");
    expect(job?.status).toBe("completed");
  });

  test("listKeys posts to the listkeys endpoint", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ keyName: "iothubowner" }] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listKeys({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      resourceName: "hub-1",
    });

    expect(result?.value?.[0]?.keyName).toBe("iothubowner");
    expect(mock.calls[0]?.method).toBe("POST");
  });

  test("getQuotaMetrics and getValidSkus return their paged results", async () => {
    const mock = makeFetch([
      jsonResponse({ value: [{ name: "TotalMessages", currentValue: 0, maxValue: 400000 }] }),
      jsonResponse({ value: [{ sku: { name: "S1", tier: "Standard" } }] }),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const scope = { subscriptionId: "sub-1", resourceGroupName: "rg-1", resourceName: "hub-1" };

    const metrics = await client.getQuotaMetrics(scope);
    const skus = await client.getValidSkus(scope);

    expect(metrics?.value?.[0]?.name).toBe("TotalMessages");
    expect(skus?.value?.[0]?.sku?.name).toBe("S1");
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }), jsonResponse(HUB)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getHub({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      resourceName: "hub-1",
    });

    expect(result?.name).toBe("hub-1");
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 twice before giving up and throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(
      client.listKeys({ subscriptionId: "sub-1", resourceGroupName: "rg-1", resourceName: "hub-1" })
    ).rejects.toBeInstanceOf(ApiError);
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

    await expect(client.listKeys({ subscriptionId: "", resourceGroupName: "rg", resourceName: "hub" })).rejects.toThrow(
      "subscriptionId is required"
    );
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
  test("iot_hub_get handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(HUB)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "iot_hub_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      resourceName: "hub-1",
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toEqual(HUB);
    expect(mock.calls.length).toBe(1);
  });

  test("iot_hub_create_or_update handler sends the hub body", async () => {
    const mock = makeFetch([jsonResponse(HUB, 201)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "iot_hub_create_or_update");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      resourceName: "hub-1",
      body: { location: "centraluseuap", sku: { name: "S1" } },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await entry.handler(parsed.data);
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toContain("centraluseuap");
  });

  test("certificates_delete handler resolves a 204", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "certificates_delete");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      resourceName: "hub-1",
      certificateName: "cert",
      ifMatch: "AAAAAAAADGk=",
    });
    expect(result).toEqual({ deleted: true });
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("iot_hub_list_keys handler returns the shared access policies", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ keyName: "device" }] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "iot_hub_list_keys");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ subscriptionId: "sub-1", resourceGroupName: "rg-1", resourceName: "hub-1" });
    expect(result).toEqual({ value: [{ keyName: "device" }] });
  });

  test("iot_hub_operations_list handler returns the operation list", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ name: "op" }] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "iot_hub_operations_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({});
    expect(result).toEqual({ value: [{ name: "op" }] });
  });
});

describe("Zod schemas", () => {
  test("IotHubListKeysInput rejects unknown properties", () => {
    expect(
      IotHubListKeysInput.safeParse({ subscriptionId: "s", resourceGroupName: "rg", resourceName: "h", extra: 1 })
        .success
    ).toBe(false);
  });

  test("IotHubListKeysInput rejects an empty subscription id", () => {
    expect(IotHubListKeysInput.safeParse({ subscriptionId: "", resourceGroupName: "rg", resourceName: "h" }).success).toBe(
      false
    );
  });

  test("CertificatesDeleteInput requires an If-Match ETag", () => {
    expect(
      CertificatesDeleteInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        resourceName: "h",
        certificateName: "cert",
      }).success
    ).toBe(false);
    expect(
      CertificatesDeleteInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        resourceName: "h",
        certificateName: "cert",
        ifMatch: "etag",
      }).success
    ).toBe(true);
  });

  test("IotHubCreateOrUpdateInput requires a sku on the hub body", () => {
    expect(
      IotHubCreateOrUpdateInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        resourceName: "h",
        body: { location: "westus" },
      }).success
    ).toBe(false);
    expect(
      IotHubCreateOrUpdateInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        resourceName: "h",
        body: { location: "westus", sku: { name: "S1" } },
      }).success
    ).toBe(true);
  });
});
