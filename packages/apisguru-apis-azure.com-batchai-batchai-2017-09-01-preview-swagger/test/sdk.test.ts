import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const SUB_ID = "00000000-0000-0000-0000-000000000000";
const RG = "demo_resource_group";
const CLUSTER = "demo_cluster";
const FILE_SERVER = "demo_nfs";
const JOB = "demo_job";

const RG_BASE = `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.BatchAI`;
const CLUSTER_PATH = `${RG_BASE}/clusters/${CLUSTER}`;
const FILE_SERVER_PATH = `${RG_BASE}/fileServers/${FILE_SERVER}`;
const JOB_PATH = `${RG_BASE}/jobs/${JOB}`;
const OPERATIONS_PATH = "/providers/Microsoft.BatchAI/operations";

const CLUSTER_BODY = {
  id: CLUSTER_PATH,
  name: CLUSTER,
  location: "eastus",
  properties: { provisioningState: "succeeded", vmSize: "STANDARD_NC6" },
};

const JOB_BODY = {
  id: JOB_PATH,
  name: JOB,
  location: "eastus",
  properties: { executionState: "running", nodeCount: 1 },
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

describe("SDK endpoint manifest", () => {
  test("covers all 21 OpenAPI operations with unique keys", () => {
    expect(SDK_ENDPOINTS).toHaveLength(21);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
    expect(keys.has(`GET ${OPERATIONS_PATH}`)).toBe(true);
    expect(
      keys.has(
        "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/jobs/{jobName}/listOutputFiles"
      )
    ).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the provider operations path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "Microsoft.BatchAI/clusters/read" }] }));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.operationsList();
    expect(result.value).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(OPERATIONS_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2017-09-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("subscription list methods forward OData query options", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.clustersList(SUB_ID, { $filter: "name eq 'x'", maxresults: 10 });
    await client.fileServersList(SUB_ID);
    await client.jobsList(SUB_ID, { $select: "name" });
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `/subscriptions/${SUB_ID}/providers/Microsoft.BatchAI/clusters`,
      `/subscriptions/${SUB_ID}/providers/Microsoft.BatchAI/fileServers`,
      `/subscriptions/${SUB_ID}/providers/Microsoft.BatchAI/jobs`,
    ]);
    expect(calls[0]?.url.searchParams.get("$filter")).toBe("name eq 'x'");
    expect(calls[0]?.url.searchParams.get("maxresults")).toBe("10");
    expect(calls[2]?.url.searchParams.get("$select")).toBe("name");
  });

  test("cluster CRUD uses the right verbs, paths and bodies", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(CLUSTER_BODY)
    );
    const client = new OrchidClient({ fetch });
    const params = { subscriptionId: SUB_ID, resourceGroupName: RG, clusterName: CLUSTER };
    await client.clustersListByResourceGroup({ subscriptionId: SUB_ID, resourceGroupName: RG });
    const created = await client.clustersCreate(params, { location: "eastus" });
    expect(created.name).toBe(CLUSTER);
    await client.clustersGet(params);
    await client.clustersUpdate(params, { tags: { env: "test" } });
    await client.clustersDelete(params);
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "GET", "PATCH", "DELETE"]);
    expect(calls[1]?.url.pathname).toBe(CLUSTER_PATH);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ location: "eastus" });
    expect(JSON.parse(calls[3]?.body ?? "{}")).toEqual({ tags: { env: "test" } });
  });

  test("file server and job operations reach their endpoints", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(JOB_BODY)
    );
    const client = new OrchidClient({ fetch });
    await client.fileServersListByResourceGroup({ subscriptionId: SUB_ID, resourceGroupName: RG });
    await client.fileServersCreate(
      { subscriptionId: SUB_ID, resourceGroupName: RG, fileServerName: FILE_SERVER },
      { location: "eastus" }
    );
    await client.fileServersGet({ subscriptionId: SUB_ID, resourceGroupName: RG, fileServerName: FILE_SERVER });
    await client.fileServersDelete({ subscriptionId: SUB_ID, resourceGroupName: RG, fileServerName: FILE_SERVER });
    await client.jobsListByResourceGroup({ subscriptionId: SUB_ID, resourceGroupName: RG });
    await client.jobsCreate({ subscriptionId: SUB_ID, resourceGroupName: RG, jobName: JOB }, { location: "eastus" });
    await client.jobsGet({ subscriptionId: SUB_ID, resourceGroupName: RG, jobName: JOB });
    await client.jobsDelete({ subscriptionId: SUB_ID, resourceGroupName: RG, jobName: JOB });
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `GET ${RG_BASE}/fileServers`,
      `PUT ${FILE_SERVER_PATH}`,
      `GET ${FILE_SERVER_PATH}`,
      `DELETE ${FILE_SERVER_PATH}`,
      `GET ${RG_BASE}/jobs`,
      `PUT ${JOB_PATH}`,
      `GET ${JOB_PATH}`,
      `DELETE ${JOB_PATH}`,
    ]);
  });

  test("remote login, output files and terminate actions target their sub-paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/listOutputFiles")
        ? json({ value: [{ name: "stdout.txt", downloadUrl: "https://example.test/stdout.txt" }] })
        : url.pathname.endsWith("/listRemoteLoginInformation")
          ? json({ value: [{ nodeId: "node-1", ipAddress: "10.0.0.4", port: 50000 }] })
          : new Response(null, { status: 200 })
    );
    const client = new OrchidClient({ fetch });
    const clusterParams = { subscriptionId: SUB_ID, resourceGroupName: RG, clusterName: CLUSTER };
    const jobParams = { subscriptionId: SUB_ID, resourceGroupName: RG, jobName: JOB };
    await client.clustersListRemoteLoginInformation(clusterParams);
    const files = await client.jobsListOutputFiles(jobParams, { outputdirectoryid: "stdouterr" });
    const remotes = await client.jobsListRemoteLoginInformation(jobParams);
    await client.jobsTerminate(jobParams);
    expect(files.value?.[0]?.name).toBe("stdout.txt");
    expect(remotes.value?.[0]?.port).toBe(50000);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${CLUSTER_PATH}/listRemoteLoginInformation`,
      `${JOB_PATH}/listOutputFiles`,
      `${JOB_PATH}/listRemoteLoginInformation`,
      `${JOB_PATH}/terminate`,
    ]);
    expect(calls[1]?.url.searchParams.get("outputdirectoryid")).toBe("stdouterr");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429", message: "slow down" }, 429, { "Retry-After": "0" }) : json(CLUSTER_BODY)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.clustersGet({ subscriptionId: SUB_ID, resourceGroupName: RG, clusterName: CLUSTER });
    expect(result.name).toBe(CLUSTER);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError when retries are exhausted and does not retry 404", async () => {
    const flaky = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(flaky.calls).toHaveLength(2);

    const notFound = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const strict = new OrchidClient({ fetch: notFound.fetch, maxRetries: 3 });
    await expect(
      strict.jobsGet({ subscriptionId: SUB_ID, resourceGroupName: RG, jobName: JOB })
    ).rejects.toThrow("HTTP 404");
    expect(notFound.calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing params and non-http base URLs", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.BatchAI", { subscriptionId: "../other" })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Missing required path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(OPERATIONS_PATH)).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection and forwards caller aborts", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const injected = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" } });
    await expect(injected.operationsList()).rejects.toThrow("Invalid CRLF sequence in header value");

    const controller = new AbortController();
    const aborting: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: aborting, maxRetries: 0 });
    await expect(client.operationsList({ signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const toolKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(toolKeys)).toEqual(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "op" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [{ name: "op" }] }));
  });

  test("clusters_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("clusters_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RG,
      clusterName: "bad/name",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("clusters_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RG,
      clusterName: CLUSTER,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("cluster create and delete handlers round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(CLUSTER_BODY)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("clusters_create", {
      subscriptionId: SUB_ID,
      resourceGroupName: RG,
      clusterName: CLUSTER,
      body: { location: "eastus" },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(CLUSTER);
    const deleted = await server.callTool("clusters_delete", {
      subscriptionId: SUB_ID,
      resourceGroupName: RG,
      clusterName: CLUSTER,
    });
    expect(deleted.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
  });

  test("job action tools reach their endpoints through the MCP handlers", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/listRemoteLoginInformation")
        ? json({ value: [{ nodeId: "node-1", ipAddress: "10.0.0.4", port: 50000 }] })
        : url.pathname.endsWith("/listOutputFiles")
          ? json({ value: [] })
          : new Response(null, { status: 200 })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RG, jobName: JOB };
    const terminated = await server.callTool("jobs_terminate", base);
    expect(terminated.isError).toBeUndefined();
    const remotes = await server.callTool("jobs_list_remote_login_information", base);
    expect(remotes.isError).toBeUndefined();
    const files = await server.callTool("jobs_list_output_files", { ...base, outputdirectoryid: "stdouterr" });
    expect(files.isError).toBeUndefined();
    expect(calls).toHaveLength(3);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
