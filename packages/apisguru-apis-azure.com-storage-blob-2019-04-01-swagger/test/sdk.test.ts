import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type BlobContainer,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const SUB_ID = "c80fb759-c965-4c6a-9110-9b2b2d038882";
const RESOURCE_GROUP = "res4410";
const ACCOUNT = "sto8607";
const CONTAINER = "container1634";
const ACCOUNT_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Storage/storageAccounts/${ACCOUNT}`;
const CONTAINER_PATH = `${ACCOUNT_PATH}/blobServices/default/containers/${CONTAINER}`;
const ETAG = "\"8d592d74cc20eba\"";

const CONTAINER_BODY: BlobContainer = {
  etag: ETAG,
  id: CONTAINER_PATH,
  name: CONTAINER,
  properties: { hasImmutabilityPolicy: false, hasLegalHold: false, publicAccess: "None" },
  type: "Microsoft.Storage/storageAccounts/blobServices/containers",
};
const CONTAINER_LIST = { nextLink: "https://example.test/next", value: [CONTAINER_BODY] };
const BLOB_SERVICES = {
  value: [{ name: "default", properties: { changeFeed: { enabled: true }, defaultServiceVersion: "2017-07-29" } }],
};
const LEGAL_HOLD = { hasLegalHold: true, tags: ["tag1", "tag2", "tag3"] };
const POLICY = {
  etag: ETAG,
  id: `${CONTAINER_PATH}/immutabilityPolicies/default`,
  name: "default",
  properties: { immutabilityPeriodSinceCreationInDays: 5, state: "Unlocked" },
  type: "Microsoft.Storage/storageAccounts/blobServices/containers/immutabilityPolicies",
};
const LEASE = { leaseId: "8698f513-fa75-44a1-b8eb-30ba336af27d" };
const SERVICE_PROPERTIES = {
  name: "default",
  properties: { deleteRetentionPolicy: { days: 300, enabled: true }, defaultServiceVersion: "2017-07-29" },
};

interface Recorded {
  url: URL;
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
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const ACCOUNT_PARAMS = { resourceGroupName: RESOURCE_GROUP, accountName: ACCOUNT } as const;
const CONTAINER_PARAMS = { ...ACCOUNT_PARAMS, containerName: CONTAINER } as const;
const POLICY_PARAMS = { ...CONTAINER_PARAMS, immutabilityPolicyName: "default" } as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(16);
    expect(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).size).toBe(16);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(16);
    const operations = SDK_ENDPOINTS.map((entry) => entry.operationId);
    expect(operations).toContain("BlobContainers_Lease");
    expect(operations).toContain("BlobServices_SetServiceProperties");
  });
});

describe("OrchidClient", () => {
  test("listBlobServices hits the blobServices path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(BLOB_SERVICES));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listBlobServices(ACCOUNT_PARAMS);
    expect(result.value?.[0]?.name).toBe("default");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(`${ACCOUNT_PATH}/blobServices`);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2019-04-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.method).toBe("GET");
  });

  test("listContainers forwards skipToken, maxpagesize and filter", async () => {
    const { fetch, calls } = mockFetch(() => json(CONTAINER_LIST));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const listed = await client.listContainers(ACCOUNT_PARAMS, {
      skipToken: "/sto8607/container5103",
      maxPageSize: "2",
      filter: "container",
    });
    expect(listed.value?.[0]?.name).toBe(CONTAINER);
    expect(calls[0]?.url.pathname).toBe(`${ACCOUNT_PATH}/blobServices/default/containers`);
    expect(calls[0]?.url.searchParams.get("$skipToken")).toBe("/sto8607/container5103");
    expect(calls[0]?.url.searchParams.get("$maxpagesize")).toBe("2");
    expect(calls[0]?.url.searchParams.get("$filter")).toBe("container");
  });

  test("getContainer interpolates path params and createContainer sends the PUT body", async () => {
    const { fetch, calls } = mockFetch((_url, init) => json(CONTAINER_BODY, init?.method === "PUT" ? 201 : 200));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const fetched = await client.getContainer(CONTAINER_PARAMS);
    expect(fetched.name).toBe(CONTAINER);
    const created = await client.createContainer(CONTAINER_PARAMS, {
      properties: { metadata: { metadata: "true" }, publicAccess: "Container" },
    });
    expect(created.properties?.publicAccess).toBe("None");
    expect(calls[0]?.url.pathname).toBe(CONTAINER_PATH);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[1]?.method).toBe("PUT");
    expect(calls[1]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({
      properties: { metadata: { metadata: "true" }, publicAccess: "Container" },
    });
  });

  test("updateContainer uses PATCH and deleteContainer tolerates 204 No Content", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(CONTAINER_BODY)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const updated = await client.updateContainer(CONTAINER_PARAMS, { properties: { publicAccess: "Blob" } });
    expect(updated.etag).toBe(ETAG);
    const deleted = await client.deleteContainer(CONTAINER_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
  });

  test("legal hold and lease helpers post their bodies to the right sub-paths", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/lease")) return json(LEASE);
      if (url.pathname.endsWith("/clearLegalHold")) return json({ hasLegalHold: false, tags: [] });
      return json(LEGAL_HOLD);
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const set = await client.setLegalHold(CONTAINER_PARAMS, { tags: ["tag1"] });
    expect(set.hasLegalHold).toBe(true);
    const cleared = await client.clearLegalHold(CONTAINER_PARAMS, { tags: ["tag1"] });
    expect(cleared.tags).toEqual([]);
    const leased = await client.leaseContainer(CONTAINER_PARAMS, { action: "Acquire", leaseDuration: -1 });
    expect(leased.leaseId).toBe("8698f513-fa75-44a1-b8eb-30ba336af27d");
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${CONTAINER_PATH}/setLegalHold`,
      `${CONTAINER_PATH}/clearLegalHold`,
      `${CONTAINER_PATH}/lease`,
    ]);
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({ action: "Acquire", leaseDuration: -1 });
  });

  test("immutability policy helpers send If-Match and use the policy path", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await client.getImmutabilityPolicy(POLICY_PARAMS, ETAG);
    await client.createOrUpdateImmutabilityPolicy(
      POLICY_PARAMS,
      { properties: { immutabilityPeriodSinceCreationInDays: 3 } },
      ETAG
    );
    await client.lockImmutabilityPolicy(CONTAINER_PARAMS, ETAG);
    await client.extendImmutabilityPolicy(CONTAINER_PARAMS, ETAG, {
      properties: { immutabilityPeriodSinceCreationInDays: 100 },
    });
    await client.deleteImmutabilityPolicy(POLICY_PARAMS, ETAG);
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "POST", "POST", "DELETE"]);
    expect(calls[0]?.url.pathname).toBe(`${CONTAINER_PATH}/immutabilityPolicies/default`);
    expect(calls[2]?.url.pathname).toBe(`${CONTAINER_PATH}/immutabilityPolicies/default/lock`);
    expect(calls[3]?.url.pathname).toBe(`${CONTAINER_PATH}/immutabilityPolicies/default/extend`);
    for (const call of calls) {
      expect(call.headers.get("If-Match")).toBe(ETAG);
    }
  });

  test("blob service properties round-trip through blobServices/{BlobServicesName}", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVICE_PROPERTIES));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const got = await client.getServiceProperties(ACCOUNT_PARAMS);
    expect(got.properties?.defaultServiceVersion).toBe("2017-07-29");
    const put = await client.setServiceProperties(ACCOUNT_PARAMS, {
      properties: { deleteRetentionPolicy: { days: 300, enabled: true } },
    });
    expect(put.name).toBe("default");
    expect(calls[0]?.url.pathname).toBe(`${ACCOUNT_PATH}/blobServices/default`);
    expect(calls[1]?.url.pathname).toBe(`${ACCOUNT_PATH}/blobServices/default`);
    expect(calls[1]?.method).toBe("PUT");
  });

  test("retries 429 honouring Retry-After, retries 503, and surfaces ApiError when exhausted", async () => {
    const rateLimited = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(CONTAINER_BODY)
    );
    const client = new OrchidClient({
      fetch: rateLimited.fetch,
      subscriptionId: SUB_ID,
      baseDelayMs: 1,
      maxRetries: 2,
    });
    await expect(client.getContainer(CONTAINER_PARAMS)).resolves.toEqual(CONTAINER_BODY);
    expect(rateLimited.calls).toHaveLength(2);

    const unavailable = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const failing = new OrchidClient({
      fetch: unavailable.fetch,
      subscriptionId: SUB_ID,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const error = await failing.listBlobServices(ACCOUNT_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(unavailable.calls).toHaveLength(2);
  });

  test("does not retry 404 and rejects malformed JSON on success", async () => {
    const notFound = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch: notFound.fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(client.getContainer(CONTAINER_PARAMS)).rejects.toThrow("HTTP 404");
    expect(notFound.calls).toHaveLength(1);

    const broken = mockFetch(() => new Response("{not-json", { status: 200 }));
    const brokenClient = new OrchidClient({ fetch: broken.fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(brokenClient.listBlobServices(ACCOUNT_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: SUB_ID });
    expect(() => ftpClient.buildUrl("/blobServices")).toThrow("Unsupported protocol");
  });

  test("resolves a lazily refreshed token once per request and rejects CRLF headers", async () => {
    const { fetch, calls } = mockFetch(() => json(CONTAINER_BODY));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.getContainer(CONTAINER_PARAMS);
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");

    const injected = new OrchidClient({
      fetch,
      subscriptionId: SUB_ID,
      headers: { "X-Test": "value\r\nX-Injected: 1" },
    });
    await expect(injected.getContainer(CONTAINER_PARAMS)).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(SDK_ENDPOINTS.length);
  });

  test("blob_containers_get handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(CONTAINER_BODY));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "blob_containers_get");
    if (!tool) {
      throw new Error("blob_containers_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      accountName: ACCOUNT,
      containerName: CONTAINER,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(CONTAINER_BODY));
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("blob_containers_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      accountName: ACCOUNT,
      containerName: "ab",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("blob_containers_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      accountName: ACCOUNT,
      containerName: CONTAINER,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create, update and delete round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(CONTAINER_BODY)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      accountName: ACCOUNT,
      containerName: CONTAINER,
    };
    const created = await server.callTool("blob_containers_create", { ...base, container: {} });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(CONTAINER);
    const updated = await server.callTool("blob_containers_update", {
      ...base,
      container: { properties: { metadata: { a: "b" } } },
    });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("blob_containers_delete", base);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
  });

  test("policy, lease, legal hold and listing tools dispatch to the right endpoints", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/lease")) return json(LEASE);
      if (url.pathname.endsWith("/setLegalHold")) return json(LEGAL_HOLD);
      if (url.pathname.includes("/immutabilityPolicies/")) return json(POLICY);
      if (url.pathname.endsWith("/containers")) return json(CONTAINER_LIST);
      return json(BLOB_SERVICES);
    });
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      accountName: ACCOUNT,
      containerName: CONTAINER,
    };
    await server.callTool("blob_containers_list", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      accountName: ACCOUNT,
      maxPageSize: "2",
    });
    await server.callTool("blob_services_list", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      accountName: ACCOUNT,
    });
    await server.callTool("blob_containers_lease", { ...base, lease: { action: "Break", breakPeriod: 0 } });
    await server.callTool("blob_containers_set_legal_hold", { ...base, legalHold: { tags: ["tag1"] } });
    await server.callTool("blob_containers_lock_immutability_policy", { ...base, ifMatch: ETAG });
    await server.callTool("blob_containers_extend_immutability_policy", {
      ...base,
      ifMatch: ETAG,
      policy: { properties: { immutabilityPeriodSinceCreationInDays: 100 } },
    });
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${ACCOUNT_PATH}/blobServices/default/containers`,
      `${ACCOUNT_PATH}/blobServices`,
      `${CONTAINER_PATH}/lease`,
      `${CONTAINER_PATH}/setLegalHold`,
      `${CONTAINER_PATH}/immutabilityPolicies/default/lock`,
      `${CONTAINER_PATH}/immutabilityPolicies/default/extend`,
    ]);
    expect(calls[0]?.url.searchParams.get("$maxpagesize")).toBe("2");
    expect(calls[4]?.headers.get("If-Match")).toBe(ETAG);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
