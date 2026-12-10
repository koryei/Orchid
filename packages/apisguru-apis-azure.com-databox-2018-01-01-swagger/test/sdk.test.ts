import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DataBoxClient,
  SDK_ENDPOINTS,
  createClient,
  type AvailableSkuRequest,
  type FetchLike,
  type JobResource,
  type JobResourceList,
  type ShippingAddress,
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "SdkRg9836";
const JOB_NAME = "SdkJob8367";
const JOB_BASE = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.DataBox/jobs/${JOB_NAME}`;

const ADDRESS: ShippingAddress = {
  addressType: "Commercial",
  city: "San Francisco",
  companyName: "Microsoft",
  country: "US",
  postalCode: "94107",
  stateOrProvince: "CA",
  streetAddress1: "16 TOWNSEND ST",
  streetAddress2: "Unit 1",
};

const JOB: JobResource = {
  location: "westus",
  properties: {
    isCancellable: true,
    details: {
      contactDetails: { contactName: "Public SDK Test", emailList: ["testing@microsoft.com"], phone: "1234567890" },
      destinationAccountDetails: [
        { dataDestinationType: "StorageAccount", accountId: "/subscriptions/storage" },
      ],
      jobDetailsType: "DataBox",
      shippingAddress: ADDRESS,
    },
  },
  sku: { name: "DataBox" },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /providers/Microsoft.DataBox/operations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.DataBox/jobs",
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.DataBox/locations/{location}/availableSkus",
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.DataBox/locations/{location}/validateAddress",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBox/jobs",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBox/jobs/{jobName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBox/jobs/{jobName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBox/jobs/{jobName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBox/jobs/{jobName}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBox/jobs/{jobName}/bookShipmentPickUp",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBox/jobs/{jobName}/cancel",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBox/jobs/{jobName}/listCredentials",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("DataBoxClient", () => {
  test("listJobs targets the management host with api-version and decodes JSON", async () => {
    const payload: JobResourceList = { value: [JOB], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new DataBoxClient({ fetch, token: "secret-token" });
    const result = await client.listJobs(SUBSCRIPTION, { skipToken: "abc" });
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.DataBox/jobs`);
    expect(url.searchParams.get("api-version")).toBe("2018-01-01");
    expect(url.searchParams.get("$skipToken")).toBe("abc");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("createJob sends a JSON body to the job path and returns the created job", async () => {
    const { fetch, calls } = mockFetch(() => json(JOB, 201));
    const client = createClient({ fetch });
    const result = await client.createJob(SUBSCRIPTION, RESOURCE_GROUP, JOB_NAME, JOB);
    expect(result).toEqual(JOB);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(JOB);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(JOB_BASE);
  });

  test("updateJob forwards If-Match and getJob forwards $expand", async () => {
    const { fetch, calls } = mockFetch(() => json(JOB));
    const client = createClient({ fetch });
    await client.updateJob(
      SUBSCRIPTION,
      RESOURCE_GROUP,
      JOB_NAME,
      { tags: { env: "test" } },
      { ifMatch: "etag-1" }
    );
    await client.getJob(SUBSCRIPTION, RESOURCE_GROUP, JOB_NAME, { expand: "details" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { env: "test" } });
    expect(calls[1]?.method).toBe("GET");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("$expand")).toBe("details");
  });

  test("listAvailableSkus posts the filter body and returns sku information", async () => {
    const body: AvailableSkuRequest = {
      country: "US",
      location: "westus",
      skuNames: ["DataBoxDisk"],
      transferType: "ImportToAzure",
    };
    const payload = {
      value: [{ enabled: true, sku: { name: "DataBoxDisk" }, properties: { apiVersions: ["2018-01-01"] } }],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.listAvailableSkus(SUBSCRIPTION, "westus", body);
    expect(result).toEqual(payload);
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.DataBox/locations/westus/availableSkus`
    );
  });

  test("validateAddress posts the shipping address to the location endpoint", async () => {
    const payload = { properties: { validationStatus: "Valid", alternateAddresses: [ADDRESS] } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.validateAddress(SUBSCRIPTION, "westus", {
      deviceType: "DataBox",
      shippingAddress: ADDRESS,
    });
    expect(result).toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.DataBox/locations/westus/validateAddress`
    );
  });

  test("deleteJob, cancelJob and bookShipmentPickUp resolve their action paths", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 3
        ? json({ confirmationNumber: "2929602E9CP", readyByTime: "2018-09-10T18:30:00Z" })
        : new Response("", { status: 204 })
    );
    const client = createClient({ fetch });
    await expect(client.deleteJob(SUBSCRIPTION, RESOURCE_GROUP, JOB_NAME)).resolves.toBeUndefined();
    await expect(
      client.cancelJob(SUBSCRIPTION, RESOURCE_GROUP, JOB_NAME, { reason: "CancelTest" })
    ).resolves.toBeUndefined();
    const booked = await client.bookShipmentPickUp(SUBSCRIPTION, RESOURCE_GROUP, JOB_NAME, {
      endTime: "2018-09-10T18:30:00Z",
      shipmentLocation: "front desk",
      startTime: "2018-09-10T10:30:00Z",
    });
    expect(booked.confirmationNumber).toBe("2929602E9CP");
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[1]?.method).toBe("POST");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${JOB_BASE}/cancel`);
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(`${JOB_BASE}/bookShipmentPickUp`);
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({
      endTime: "2018-09-10T18:30:00Z",
      shipmentLocation: "front desk",
      startTime: "2018-09-10T10:30:00Z",
    });
  });

  test("listCredentials posts to the listCredentials action", async () => {
    const payload = { value: [{ jobName: JOB_NAME, jobSecrets: { jobSecretsType: "DataBox" } }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    await expect(client.listCredentials(SUBSCRIPTION, RESOURCE_GROUP, JOB_NAME)).resolves.toEqual(payload);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${JOB_BASE}/listCredentials`);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const operations = { value: [{ name: "Microsoft.DataBox/jobs/read" }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(operations)
    );
    const client = new DataBoxClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations()).resolves.toEqual(operations);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new DataBoxClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing
      .listJobsByResourceGroup(SUBSCRIPTION, RESOURCE_GROUP)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new DataBoxClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getJob(SUBSCRIPTION, "..", JOB_NAME)).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new DataBoxClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listOperations()).rejects.toThrow("Malformed JSON response");

    expect(() => new DataBoxClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "Microsoft.DataBox/jobs/read" }] }));
    const tools = createMcpTools(new DataBoxClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"Microsoft.DataBox/jobs/read\"}]}");
  });

  test("jobs_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new DataBoxClient({ fetch }));
    const invalid = await server.callTool("jobs_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      jobName: "x",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("jobs_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      jobName: JOB_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("jobs_create tool forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(JOB, 201));
    const server = createMcpServer(new DataBoxClient({ fetch }));
    const result = await server.callTool("jobs_create", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      jobName: JOB_NAME,
      body: JOB,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(JOB);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(12);
  });
});
