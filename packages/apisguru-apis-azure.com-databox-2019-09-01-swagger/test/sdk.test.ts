import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike, type JobResource } from "../src/client";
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
    });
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

const SUB = "fa68082f-8ff7-4a25-95c7-ce9da541242f";
const RG = "SdkRg4981";
const JOB = "SdkJob3971";
const JOB_BASE = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.DataBox/jobs/${JOB}`;
const JOB_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBox/jobs/{jobName}";

const createBody: JobResource = {
  location: "westus",
  properties: {
    details: {
      contactDetails: { contactName: "SDK", emailList: ["sdk@example.test"], phone: "1234567890" },
      destinationAccountDetails: [{ dataDestinationType: "StorageAccount", accountId: "/subscriptions/x/sa" }],
      jobDetailsType: "DataBox",
      shippingAddress: { country: "US", postalCode: "94107", streetAddress1: "16 TOWNSEND ST" },
    },
  },
  sku: { name: "DataBox" },
};

describe("SDK endpoint manifest", () => {
  test("covers all 16 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(16);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(["GET", "PUT", "POST", "PATCH", "DELETE"]).toContain(endpoint.method);
    }
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toContain("GET /providers/Microsoft.DataBox/operations");
    expect(keys).toContain(`PUT ${JOB_TEMPLATE}`);
    expect(keys).toContain(`DELETE ${JOB_TEMPLATE}`);
    expect(keys).toContain(`GET ${JOB_TEMPLATE}`);
    expect(keys).toContain(`PATCH ${JOB_TEMPLATE}`);
    expect(keys).toContain(`POST ${JOB_TEMPLATE}/cancel`);
    expect(keys).toContain(`POST ${JOB_TEMPLATE}/listCredentials`);
    expect(keys).toContain(`POST ${JOB_TEMPLATE}/bookShipmentPickUp`);
    expect(new Set(keys).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("listOperations sends api-version and decodes the payload", async () => {
    const payload = { value: [{ name: "Microsoft.DataBox/jobs/read", origin: "user" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    await expect(client.listOperations()).resolves.toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.DataBox/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-09-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listJobs forwards $skipToken and uses the subscription path", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, subscriptionId: SUB });
    await client.listJobs({ skipToken: "page-2" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.DataBox/jobs`);
    expect(url.searchParams.get("$skipToken")).toBe("page-2");
  });

  test("listJobsByResourceGroup scopes to the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: JOB }] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const page = await client.listJobsByResourceGroup({ resourceGroupName: RG, skipToken: "next" });
    expect(page.value?.[0]?.name).toBe(JOB);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.DataBox/jobs`);
    expect(url.searchParams.get("$skipToken")).toBe("next");
  });

  test("getJob honours $expand and encodes the job name", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: JOB, properties: {} }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const job = await client.getJob({ resourceGroupName: RG, jobName: JOB, expand: "details" });
    expect(job.name).toBe(JOB);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(JOB_BASE);
    expect(url.searchParams.get("$expand")).toBe("details");
  });

  test("createJob PUTs the JSON body and updateJob sends If-Match", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: JOB }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await client.createJob({ resourceGroupName: RG, jobName: JOB, body: createBody });
    await client.updateJob({ resourceGroupName: RG, jobName: JOB, body: { tags: { a: "b" } }, ifMatch: "W/\"etag\"" });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(createBody);
    expect(calls[1]?.method).toBe("PATCH");
    expect(calls[1]?.headers.get("If-Match")).toBe("W/\"etag\"");
  });

  test("job actions target their suffix paths", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/listCredentials")) return json({ value: [{ jobName: JOB }] });
      if (url.pathname.endsWith("/bookShipmentPickUp")) return json({ confirmationNumber: "2929602E9CP" });
      return new Response(null, { status: 204 });
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const pickup = await client.bookShipmentPickUp({
      resourceGroupName: RG,
      jobName: JOB,
      body: { endTime: "2019-09-20T18:30:00Z", shipmentLocation: "front desk", startTime: "2019-09-20T18:30:00Z" },
    });
    expect(pickup.confirmationNumber).toBe("2929602E9CP");
    await expect(
      client.cancelJob({ resourceGroupName: RG, jobName: JOB, body: { reason: "test" } })
    ).resolves.toBeUndefined();
    const creds = await client.listCredentials({ resourceGroupName: RG, jobName: JOB });
    expect(creds.value?.[0]?.jobName).toBe(JOB);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${JOB_BASE}/bookShipmentPickUp`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${JOB_BASE}/cancel`);
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(`${JOB_BASE}/listCredentials`);
  });

  test("deleteJob accepts 202 and 204 responses", async () => {
    const { fetch } = mockFetch((_url, _init, call) =>
      call === 1 ? new Response(null, { status: 202 }) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await expect(client.deleteJob({ resourceGroupName: RG, jobName: JOB })).resolves.toBeUndefined();
    await expect(client.deleteJob({ resourceGroupName: RG, jobName: JOB })).resolves.toBeUndefined();
  });

  test("service operations post bodies to location scoped paths", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/availableSkus")) return json({ value: [] });
      if (url.pathname.endsWith("/regionConfiguration")) return json({ scheduleAvailabilityResponse: {} });
      if (url.pathname.endsWith("/validateAddress")) return json({ properties: { validationStatus: "Valid" } });
      return json({ properties: { status: "AllValidToProceed" } });
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const skuBody = { country: "US", location: "westus", transferType: "ImportToAzure" as const };
    await client.listAvailableSkus({ location: "westus", body: skuBody });
    await client.regionConfiguration({ location: "westus", body: {} });
    await client.validateAddress({
      location: "westus",
      body: {
        deviceType: "DataBox",
        validationType: "ValidateAddress",
        shippingAddress: { country: "US", postalCode: "94107", streetAddress1: "16 TOWNSEND ST" },
      },
    });
    await client.validateInputs({
      location: "westus",
      body: {
        individualRequestDetails: [{ validationType: "ValidateAddress" }],
        validationCategory: "JobCreationValidation",
      },
    });
    await client.listAvailableSkusByResourceGroup({ resourceGroupName: RG, location: "westus", body: skuBody });
    await client.validateInputsByResourceGroup({
      resourceGroupName: RG,
      location: "westus",
      body: {
        individualRequestDetails: [{ validationType: "ValidateAddress" }],
        validationCategory: "JobCreationValidation",
      },
    });
    const prefix = `/subscriptions/${SUB}/providers/Microsoft.DataBox/locations/westus`;
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${prefix}/availableSkus`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${prefix}/regionConfiguration`);
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(`${prefix}/validateAddress`);
    expect(new URL(calls[3]?.url ?? "").pathname).toBe(`${prefix}/validateInputs`);
    expect(new URL(calls[4]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.DataBox/locations/westus/availableSkus`
    );
    expect(new URL(calls[5]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.DataBox/locations/westus/validateInputs`
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch: unauthorized.fetch, maxRetries: 3 });
    await expect(client.listOperations()).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const broken = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(broken.listOperations()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe base urls, path traversal and missing subscription ids", async () => {
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers/Microsoft.DataBox/operations")
    ).toThrow("Unsupported protocol");
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.listJobs()).rejects.toThrow("subscriptionId");
    await expect(client.getJob({ resourceGroupName: RG, jobName: "../evil", subscriptionId: SUB })).rejects.toThrow(
      "Unsafe path parameter"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys).toContain(`${endpoint.method} ${endpoint.path}`);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("jobs_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: JOB, properties: { status: "DeviceOrdered" } }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB }));
    const tool = tools.find((entry) => entry.name === "jobs_get");
    if (!tool) {
      throw new Error("jobs_get tool missing");
    }
    const result = await tool.handler({ resourceGroupName: RG, jobName: JOB });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ name: JOB, properties: { status: "DeviceOrdered" } }));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(JOB_BASE);
  });

  test("jobs_cancel handler validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const invalid = await server.callTool("jobs_cancel", { resourceGroupName: RG, jobName: JOB });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("jobs_cancel", { resourceGroupName: RG, jobName: JOB, body: { reason: "x" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-azure.com-databox-2019-09-01-swagger");
  });
});
