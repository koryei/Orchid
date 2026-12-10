import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type GetBitLockerKeysResponse,
  type JobResponse,
  type ListJobsResponse,
  type LocationsResponse,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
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
      body: typeof init?.body === "string" ? init.body : null,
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

const SUB = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
const RG = "Default-Storage-WestUS";
const JOB = "test-by1-import";

const JOB_RESPONSE: JobResponse = {
  id: `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ImportExport/jobs/${JOB}`,
  location: "West US",
  name: JOB,
  properties: {
    backupDriveManifest: true,
    jobType: "Import",
    provisioningState: "Succeeded",
    state: "Creating",
  },
  type: "Microsoft.ImportExport/jobs",
};

const LOCATIONS: LocationsResponse = {
  value: [
    {
      id: "/providers/Microsoft.ImportExport/locations/westus",
      name: "West US",
      properties: { city: "Santa Clara", supportedCarriers: ["FedEx"] },
      type: "Microsoft.ImportExport/locations",
    },
  ],
};

const JOBS: ListJobsResponse = { value: [JOB_RESPONSE] };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /providers/Microsoft.ImportExport/locations",
      "GET /providers/Microsoft.ImportExport/locations/{locationName}",
      "GET /providers/Microsoft.ImportExport/operations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.ImportExport/jobs",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ImportExport/jobs",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ImportExport/jobs/{jobName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ImportExport/jobs/{jobName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ImportExport/jobs/{jobName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ImportExport/jobs/{jobName}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ImportExport/jobs/{jobName}/listBitLockerKeys",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("locationsList hits the locations path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(LOCATIONS));
    const client = new OrchidClient({ fetch });
    const result = await client.locationsList();
    expect(result).toEqual(LOCATIONS);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.ImportExport/locations");
    expect(url.searchParams.get("api-version")).toBe("2016-11-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("locationsGet encodes the location name and forwards Accept-Language", async () => {
    const { fetch, calls } = mockFetch(() => json(LOCATIONS.value?.[0]));
    const client = createClient({ fetch });
    await client.locationsGet({ locationName: "West US", acceptLanguage: "en-US" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/providers/Microsoft.ImportExport/locations/West%20US");
    expect(calls[0]?.headers.get("Accept-Language")).toBe("en-US");
  });

  test("jobsListBySubscription sends $top and $filter", async () => {
    const { fetch, calls } = mockFetch(() => json(JOBS));
    const client = new OrchidClient({ fetch });
    const result = await client.jobsListBySubscription({ subscriptionId: SUB, top: 10, filter: "state eq 'Creating'" });
    expect(result).toEqual(JOBS);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.ImportExport/jobs`);
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$filter")).toBe("state eq 'Creating'");
  });

  test("jobsListByResourceGroup targets the resource group collection", async () => {
    const { fetch, calls } = mockFetch(() => json(JOBS));
    const client = new OrchidClient({ fetch });
    await client.jobsListByResourceGroup({ subscriptionId: SUB, resourceGroupName: RG });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ImportExport/jobs`
    );
  });

  test("jobsGet uses GET on the job path and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(JOB_RESPONSE));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.jobsGet({ subscriptionId: SUB, resourceGroupName: RG, jobName: JOB });
    expect(result).toEqual(JOB_RESPONSE);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("jobsCreate issues PUT with the JSON body and tenant header", async () => {
    const { fetch, calls } = mockFetch(() => json(JOB_RESPONSE, 201));
    const client = new OrchidClient({ fetch });
    const body = { location: "West US", properties: { jobType: "Import" } };
    const result = await client.jobsCreate({
      subscriptionId: SUB,
      resourceGroupName: RG,
      jobName: JOB,
      body,
      clientTenantId: "tenant",
    });
    expect(result.name).toBe(JOB);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.body).toBe(JSON.stringify(body));
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("x-ms-client-tenant-id")).toBe("tenant");
  });

  test("jobsUpdate issues PATCH with the update body", async () => {
    const { fetch, calls } = mockFetch(() => json(JOB_RESPONSE));
    const client = new OrchidClient({ fetch });
    await client.jobsUpdate({
      subscriptionId: SUB,
      resourceGroupName: RG,
      jobName: JOB,
      body: { properties: { cancelRequested: true } },
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.body).toBe(JSON.stringify({ properties: { cancelRequested: true } }));
  });

  test("jobsDelete tolerates an empty 200 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.jobsDelete({ subscriptionId: SUB, resourceGroupName: RG, jobName: JOB })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("bitLockerKeysList posts to the listBitLockerKeys action", async () => {
    const payload: GetBitLockerKeysResponse = {
      value: [{ bitLockerKey: "000000-111111", driveId: "9CA995BB" }],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.bitLockerKeysList({ subscriptionId: SUB, resourceGroupName: RG, jobName: JOB });
    expect(result).toEqual(payload);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ImportExport/jobs/${JOB}/listBitLockerKeys`
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(LOCATIONS)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.locationsList()).resolves.toEqual(LOCATIONS);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.locationsList()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.locationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.ImportExport/locations")).toThrow(
      "Unsupported protocol"
    );
    expect(() =>
      client.locationsGet({ locationName: "" })
    ).toThrow("Missing required path parameter");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.locationsList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(10);
    expect(keys).toContain("GET /providers/Microsoft.ImportExport/locations");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ImportExport/jobs/{jobName}/listBitLockerKeys"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("locations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(LOCATIONS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "locations_list");
    if (!tool) {
      throw new Error("locations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(LOCATIONS));
  });

  test("jobs_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("jobs_get", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("jobs_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      jobName: JOB,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("jobs_create handler forwards the body and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json(JOB_RESPONSE, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("jobs_create", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      jobName: JOB,
      body: { location: "West US" },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(JOB_RESPONSE));
    expect(calls[0]?.method).toBe("PUT");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });

  test("jobs_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "jobs_delete");
    if (!tool) {
      throw new Error("jobs_delete tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB, resourceGroupName: RG, jobName: JOB });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("bit_locker_keys_list handler returns the drive keys", async () => {
    const payload: GetBitLockerKeysResponse = { value: [{ driveId: "KV6H86XP" }] };
    const { fetch } = mockFetch(() => json(payload));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("bit_locker_keys_list", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      jobName: JOB,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });
});
