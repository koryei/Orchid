import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ComputeResource,
  type FetchLike,
  type Workspace,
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

const SUB = "00000000-1111-2222-3333-444444444444";
const RG = "workspace-1234";
const WS = "testworkspace";
const COMPUTE = "compute123";
const BASE = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.MachineLearningServices/workspaces/${WS}`;
const TEMPLATE_WORKSPACE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}";

const WORKSPACE: Workspace = {
  id: `${BASE}`,
  location: "eastus2euap",
  name: WS,
  type: "Microsoft.MachineLearningServices/workspaces",
  properties: {
    friendlyName: "HelloName",
    provisioningState: "Succeeded",
    discoveryUrl: "http://example.com",
  },
};

const COMPUTE_RESOURCE: ComputeResource = {
  id: `${BASE}/computes/${COMPUTE}`,
  name: COMPUTE,
  properties: { computeType: "AKS", provisioningState: "Succeeded" },
};

describe("SDK endpoint manifest", () => {
  test("covers all 15 OpenAPI operations with operation ids", () => {
    expect(SDK_ENDPOINTS).toHaveLength(15);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toContain("GET /providers/Microsoft.MachineLearningServices/operations");
    expect(keys).toContain(`POST ${TEMPLATE_WORKSPACE}/computes/{computeName}/listKeys`);
    expect(keys).toContain(`POST ${TEMPLATE_WORKSPACE}/listKeys`);
    expect(keys).toContain(`POST ${TEMPLATE_WORKSPACE}/resyncKeys`);
    expect(keys).toContain(`PATCH ${TEMPLATE_WORKSPACE}`);
    expect(new Set(keys).size).toBe(15);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the provider operations path with api-version", async () => {
    const payload = { value: [{ name: "Microsoft.MachineLearningServices/workspaces/read" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.MachineLearningServices/operations");
    expect(url.searchParams.get("api-version")).toBe("2018-03-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("workspace list operations interpolate paths and forward $skiptoken", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [WORKSPACE], nextLink: "next" }));
    const client = createClient({ fetch });
    const bySub = await client.workspacesListBySubscription({ subscriptionId: SUB, skiptoken: "tok" });
    const byGroup = await client.workspacesListByResourceGroup({
      subscriptionId: SUB,
      resourceGroupName: RG,
    });
    expect(bySub.nextLink).toBe("next");
    expect(byGroup.value).toHaveLength(1);
    const subUrl = new URL(calls[0]?.url ?? "");
    expect(subUrl.pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.MachineLearningServices/workspaces`
    );
    expect(subUrl.searchParams.get("$skiptoken")).toBe("tok");
    const groupUrl = new URL(calls[1]?.url ?? "");
    expect(groupUrl.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.MachineLearningServices/workspaces`
    );
    expect(groupUrl.searchParams.has("$skiptoken")).toBe(false);
  });

  test("workspace get, create, update and delete use the right verbs", async () => {
    const { fetch, calls } = mockFetch((_url, init) => {
      if (init?.method === "DELETE") {
        return new Response(null, { status: 200 });
      }
      return json(WORKSPACE);
    });
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const params = { subscriptionId: SUB, resourceGroupName: RG, workspaceName: WS };

    expect(await client.workspacesGet(params)).toEqual(WORKSPACE);
    expect(await client.workspacesCreateOrUpdate({ ...params, body: WORKSPACE })).toEqual(WORKSPACE);
    const updated = await client.workspacesUpdate({
      ...params,
      body: { properties: { friendlyName: "New friendly name" }, tags: { env: "test" } },
    });
    expect(updated.name).toBe(WS);
    await client.workspacesDelete(params);

    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "PATCH", "DELETE"]);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[1]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({
      properties: { friendlyName: "New friendly name" },
      tags: { env: "test" },
    });
    expect(new URL(calls[3]?.url ?? "").pathname).toBe(BASE);
  });

  test("compute operations cover list, get, create, system update, keys and delete", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (url.pathname.endsWith("/listKeys")) {
        return json({ computeType: "AKS", adminKubeConfig: "admin" });
      }
      if (init?.method === "GET" && url.pathname.endsWith("/computes")) {
        return json({ value: [COMPUTE_RESOURCE] });
      }
      if (init?.method === "GET") {
        return json(COMPUTE_RESOURCE);
      }
      if (init?.method === "PUT") {
        return json(COMPUTE_RESOURCE, 201);
      }
      return new Response(null, { status: 202 });
    });
    const client = new OrchidClient({ fetch });
    const params = { subscriptionId: SUB, resourceGroupName: RG, workspaceName: WS };
    const computeParams = { ...params, computeName: COMPUTE };

    const list = await client.machineLearningComputeListByWorkspace(params);
    expect(list.value).toHaveLength(1);
    expect((await client.machineLearningComputeGet(computeParams)).name).toBe(COMPUTE);
    const created = await client.machineLearningComputeCreateOrUpdate({
      ...computeParams,
      body: COMPUTE_RESOURCE,
    });
    expect(created.name).toBe(COMPUTE);
    await client.machineLearningComputeSystemUpdate(computeParams);
    const keys = await client.machineLearningComputeListKeys(computeParams);
    expect(keys.computeType).toBe("AKS");
    await client.machineLearningComputeDelete(computeParams);

    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "POST", "POST", "DELETE"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${BASE}/computes`);
    expect(new URL(calls[5]?.url ?? "").pathname).toBe(`${BASE}/computes/${COMPUTE}`);
  });

  test("workspace key operations post to listKeys and resyncKeys", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/listKeys")
        ? json({ userStorageKey: "key", userStorageResourceId: "/subscriptions/x" })
        : new Response(null, { status: 200 })
    );
    const client = new OrchidClient({ fetch });
    const params = { subscriptionId: SUB, resourceGroupName: RG, workspaceName: WS };
    const keys = await client.workspacesListKeys(params);
    expect(keys.userStorageKey).toBe("key");
    await client.workspacesResyncKeys(params);
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      `POST ${BASE}/listKeys`,
      `POST ${BASE}/resyncKeys`,
    ]);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(WORKSPACE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.workspacesGet({
      subscriptionId: SUB,
      resourceGroupName: RG,
      workspaceName: WS,
    });
    expect(result).toEqual(WORKSPACE);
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
    await expect(client.operationsList()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.MachineLearningServices/operations")).toThrow(
      "Unsupported protocol"
    );
    expect(() =>
      client.workspacesGet({ subscriptionId: "", resourceGroupName: RG, workspaceName: WS })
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
    await expect(client.operationsList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one strict-Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(15);
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(keys.size).toBe(15);
    expect(keys.has(`PUT ${TEMPLATE_WORKSPACE}`)).toBe(true);
    expect(keys.has(`GET ${TEMPLATE_WORKSPACE}/computes`)).toBe(true);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const payload = { value: [{ name: "Microsoft.MachineLearningServices/workspaces/write" }] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("workspaces_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("workspaces_get", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("workspaces_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      workspaceName: WS,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("workspaces_create_or_update returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(WORKSPACE)).fetch }));
    const ok = await server.callTool("workspaces_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      workspaceName: WS,
      body: WORKSPACE,
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(WORKSPACE));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(15);
  });

  test("workspaces_resync_keys handler serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "workspaces_resync_keys");
    if (!tool) {
      throw new Error("workspaces_resync_keys tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB, resourceGroupName: RG, workspaceName: WS });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("POST");
  });
});
