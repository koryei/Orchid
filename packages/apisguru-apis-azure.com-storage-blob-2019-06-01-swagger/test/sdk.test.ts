import { describe, expect, it } from "bun:test";
import {
  SDK_ENDPOINTS,
  StorageBlobClient,
  StorageBlobError,
  type StorageBlobClientOptions,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool } from "../src/mcp";

interface RecordedRequest {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

interface MockRoute {
  status?: number;
  body?: unknown;
  headers?: Record<string, string>;
}

function createMockFetch(routes: Record<string, MockRoute>): {
  calls: RecordedRequest[];
  fetch: (input: string, init?: RequestInit) => Promise<Response>;
} {
  const calls: RecordedRequest[] = [];
  return {
    calls,
    fetch: async (input: string, init?: RequestInit): Promise<Response> => {
      calls.push({
        url: input,
        method: init?.method ?? "GET",
        headers: new Headers(init?.headers),
        body: typeof init?.body === "string" ? init.body : undefined,
      });
      const pathname = new URL(input).pathname;
      const route = routes[`${init?.method ?? "GET"} ${pathname}`] ?? routes[`* ${pathname}`];
      if (!route) {
        return new Response(JSON.stringify({ error: "no mock route" }), { status: 404 });
      }
      const status = route.status ?? 200;
      const payload = route.body === undefined ? undefined : JSON.stringify(route.body);
      return new Response(payload, { status, headers: route.headers });
    },
  };
}

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "res4410";
const ACCOUNT = "sto8607";
const CONTAINER = "container1634";
const ACCOUNT_PATH = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Storage/storageAccounts/${ACCOUNT}`;
const CONTAINER_PATH = `${ACCOUNT_PATH}/blobServices/default/containers/${CONTAINER}`;
const CONTAINER_TEMPLATE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/blobServices/default/containers/{containerName}";

function makeClient(
  fetchImpl: (input: string, init?: RequestInit) => Promise<Response>,
  extra?: Partial<StorageBlobClientOptions>
): StorageBlobClient {
  return new StorageBlobClient({
    subscriptionId: SUB,
    fetch: fetchImpl,
    maxRetries: 0,
    baseDelayMs: 1,
    ...extra,
  });
}

describe("SDK endpoint parity", () => {
  it("exposes 16 unique endpoints covering every spec operation", () => {
    expect(SDK_ENDPOINTS.length).toBe(16);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(16);
    expect(keys.has(`POST ${CONTAINER_TEMPLATE}/lease`)).toBe(true);
    expect(keys.has(`GET ${CONTAINER_TEMPLATE}`)).toBe(true);
    expect(keys.has(`PATCH ${CONTAINER_TEMPLATE}`)).toBe(true);
    expect(keys.has(`DELETE ${CONTAINER_TEMPLATE}/immutabilityPolicies/{immutabilityPolicyName}`)).toBe(true);
  });
});

describe("StorageBlobClient", () => {
  it("lists blob services with api-version and bearer auth", async () => {
    const mock = createMockFetch({
      [`GET ${ACCOUNT_PATH}/blobServices`]: {
        body: { value: [{ id: "svc", name: "default", properties: { changeFeed: { enabled: true } } }] },
      },
    });
    const client = makeClient(mock.fetch, { getToken: () => "Bearer test-token" });
    const result = await client.blobServicesList(RG, ACCOUNT);
    expect(result.value?.length).toBe(1);
    expect(mock.calls.length).toBe(1);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url).toContain("api-version=2019-06-01");
    expect(call?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  it("lists containers passing $maxpagesize and $filter query parameters", async () => {
    const mock = createMockFetch({
      [`GET ${ACCOUNT_PATH}/blobServices/default/containers`]: {
        body: { nextLink: "https://next", value: [{ name: "container1644" }] },
      },
    });
    const client = makeClient(mock.fetch);
    const result = await client.blobContainersList(RG, ACCOUNT, { maxpagesize: "2", filter: "container" });
    expect(result.nextLink).toBe("https://next");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("$maxpagesize")).toBe("2");
    expect(url.searchParams.get("$filter")).toBe("container");
  });

  it("creates a container with a JSON body using PUT", async () => {
    const mock = createMockFetch({
      [`PUT ${CONTAINER_PATH}`]: { status: 201, body: { name: CONTAINER, properties: { publicAccess: "None" } } },
    });
    const client = makeClient(mock.fetch);
    const result = await client.blobContainersCreate(RG, ACCOUNT, CONTAINER, {
      properties: { metadata: { team: "storage" }, publicAccess: "None" },
    });
    expect(result.name).toBe(CONTAINER);
    const call = mock.calls[0];
    expect(call?.method).toBe("PUT");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      properties: { metadata: { team: "storage" }, publicAccess: "None" },
    });
  });

  it("sends If-Match for immutability policy lock and parses the ETag body", async () => {
    const mock = createMockFetch({
      [`POST ${CONTAINER_PATH}/immutabilityPolicies/default/lock`]: {
        body: { etag: "8d57a8a5edb084a", properties: { immutabilityPeriodSinceCreationInDays: 3, state: "Locked" } },
      },
    });
    const client = makeClient(mock.fetch);
    const result = await client.blobContainersLockImmutabilityPolicy(RG, ACCOUNT, CONTAINER, '"8d59f825b721dd3"');
    expect(result.properties?.state).toBe("Locked");
    expect(mock.calls[0]?.headers.get("If-Match")).toBe('"8d59f825b721dd3"');
  });

  it("throws StorageBlobError with status and parsed body on 404", async () => {
    const mock = createMockFetch({
      [`GET ${CONTAINER_PATH}`]: { status: 404, body: { error: { code: "NotFound" } } },
    });
    const client = makeClient(mock.fetch);
    let captured: unknown;
    try {
      await client.blobContainersGet(RG, ACCOUNT, CONTAINER);
    } catch (error) {
      captured = error;
    }
    expect(captured instanceof StorageBlobError).toBe(true);
    const err = captured as StorageBlobError;
    expect(err.status).toBe(404);
    expect(err.body).toEqual({ error: { code: "NotFound" } });
  });

  it("retries 429 responses honoring Retry-After then succeeds", async () => {
    let attempts = 0;
    const fetchImpl = async (input: string, init?: RequestInit): Promise<Response> => {
      attempts++;
      if (attempts === 1) {
        return new Response(JSON.stringify({ error: "throttled" }), {
          status: 429,
          headers: { "Retry-After": "0" },
        });
      }
      expect(new URL(input).pathname).toBe(`${ACCOUNT_PATH}/blobServices`);
      expect(init?.method).toBe("GET");
      return new Response(JSON.stringify({ value: [] }), { status: 200 });
    };
    const client = makeClient(fetchImpl, { maxRetries: 2 });
    const result = await client.blobServicesList(RG, ACCOUNT);
    expect(result.value).toEqual([]);
    expect(attempts).toBe(2);
  });

  it("rejects path parameters containing traversal sequences", async () => {
    const mock = createMockFetch({});
    const client = makeClient(mock.fetch);
    await expect(client.blobContainersGet(RG, ACCOUNT, "../etc")).rejects.toThrow();
    expect(mock.calls.length).toBe(0);
  });

  it("aborts requests that exceed the configured timeout", async () => {
    const hangingFetch = (_input: string, init?: RequestInit): Promise<Response> =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = makeClient(hangingFetch, { timeoutMs: 5 });
    await expect(client.blobServicesList(RG, ACCOUNT)).rejects.toThrow("aborted");
  });
});

describe("MCP tools", () => {
  it("exposes one tool per endpoint with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(16);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
    expect(findTool("blob_containers_set_legal_hold")?.method).toBe("POST");
    expect(findTool("missing_tool")).toBeUndefined();
  });

  it("dispatches a validated tool call to the SDK client", async () => {
    const mock = createMockFetch({
      [`POST ${CONTAINER_PATH}/lease`]: { body: { leaseId: "8698f513-fa75-44a1-b8eb-30ba336af27d" } },
    });
    const client = makeClient(mock.fetch);
    const result = await callTool(
      "blob_containers_lease",
      {
        resourceGroupName: RG,
        accountName: ACCOUNT,
        containerName: CONTAINER,
        body: { action: "Acquire", leaseDuration: -1 },
      },
      { client }
    );
    expect(result).toEqual({ leaseId: "8698f513-fa75-44a1-b8eb-30ba336af27d" });
    expect(mock.calls[0]?.method).toBe("POST");
  });

  it("routes the immutability policy tools to their real endpoints", async () => {
    const mock = createMockFetch({
      [`GET ${CONTAINER_PATH}/immutabilityPolicies/default`]: {
        body: { etag: "8d59f828e64b75c", properties: { immutabilityPeriodSinceCreationInDays: 5, state: "Unlocked" } },
      },
    });
    const client = makeClient(mock.fetch);
    const result = await callTool(
      "blob_containers_get_immutability_policy",
      { resourceGroupName: RG, accountName: ACCOUNT, containerName: CONTAINER, immutabilityPolicyName: "default" },
      { client }
    );
    expect(result).toEqual({
      etag: "8d59f828e64b75c",
      properties: { immutabilityPeriodSinceCreationInDays: 5, state: "Unlocked" },
    });
    expect(mock.calls[0]?.method).toBe("GET");
  });

  it("rejects invalid tool input via the strict Zod schema", async () => {
    const mock = createMockFetch({});
    const client = makeClient(mock.fetch);
    expect(() => callTool("blob_containers_lease", { resourceGroupName: RG, accountName: ACCOUNT }, { client })).toThrow();
    expect(mock.calls.length).toBe(0);
  });

  it("rejects unknown tool names", async () => {
    const mock = createMockFetch({});
    const client = makeClient(mock.fetch);
    await expect(callTool("nope", {}, { client })).rejects.toThrow("Unknown MCP tool");
  });
});
