import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ClusterConfiguration,
  type ClusterConfigurations,
  type FetchLike,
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
    const body = typeof init?.body === "string" ? init.body : null;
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

const ALL_CONFIGURATIONS: ClusterConfigurations = {
  configurations: {
    "core-site": { "fs.defaultFS": "wasb://test.blob.core.windows.net" },
    gateway: { "restAuthCredential.isEnabled": "true" },
  },
};

const CORE_SITE: ClusterConfiguration = {
  "fs.azure.account.key.test.blob.core.windows.net": "accountKey",
  "fs.defaultFS": "wasb://test.blob.core.windows.net",
};

const CLUSTER_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HDInsight/clusters/{clusterName}/configurations";

const CLUSTER_PATH =
  "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.HDInsight/clusters/cluster1/configurations";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      `POST ${CLUSTER_TEMPLATE}`,
      `GET ${CLUSTER_TEMPLATE}/{configurationName}`,
      `POST ${CLUSTER_TEMPLATE}/{configurationName}`,
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("configurationsList posts to the cluster configurations path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(ALL_CONFIGURATIONS));
    const client = new OrchidClient({ fetch });
    const result = await client.configurationsList({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      clusterName: "cluster1",
    });
    expect(result).toEqual(ALL_CONFIGURATIONS);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(CLUSTER_PATH);
    expect(url.searchParams.get("api-version")).toBe("2015-03-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("configurationsGet interpolates and encodes every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(CORE_SITE));
    const client = createClient({ fetch });
    const result = await client.configurationsGet({
      subscriptionId: "sub id",
      resourceGroupName: "rg/1",
      clusterName: "cluster1",
      configurationName: "core-site",
    });
    expect(result).toEqual(CORE_SITE);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%2F1/providers/Microsoft.HDInsight/clusters/cluster1/configurations/core-site"
    );
    expect(url.searchParams.get("api-version")).toBe("2015-03-01-preview");
  });

  test("configurationsUpdate posts the JSON body and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const body: ClusterConfiguration = {
      "restAuthCredential.isEnabled": "true",
      "restAuthCredential.username": "admin",
    };
    const result = await client.configurationsUpdate({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      clusterName: "cluster1",
      configurationName: "gateway",
      body,
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(CORE_SITE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.configurationsGet({
        subscriptionId: "sub",
        resourceGroupName: "rg1",
        clusterName: "cluster1",
        configurationName: "core-site",
      })
    ).resolves.toEqual(CORE_SITE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .configurationsList({ subscriptionId: "sub", resourceGroupName: "rg1", clusterName: "cluster1" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "404", message: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.configurationsGet({
        subscriptionId: "sub",
        resourceGroupName: "rg1",
        clusterName: "cluster1",
        configurationName: "core-site",
      })
    ).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.configurationsList({ subscriptionId: "sub", resourceGroupName: "rg1", clusterName: "cluster1" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl(CLUSTER_PATH)).toThrow("Unsupported protocol");
    expect(() =>
      client.configurationsList({ subscriptionId: "", resourceGroupName: "rg1", clusterName: "cluster1" })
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
    await expect(
      client.configurationsList(
        { subscriptionId: "sub", resourceGroupName: "rg1", clusterName: "cluster1" },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      `POST ${CLUSTER_TEMPLATE}`,
      `GET ${CLUSTER_TEMPLATE}/{configurationName}`,
      `POST ${CLUSTER_TEMPLATE}/{configurationName}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("configurations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(ALL_CONFIGURATIONS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "configurations_list");
    if (!tool) {
      throw new Error("configurations_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub", resourceGroupName: "rg1", clusterName: "cluster1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(ALL_CONFIGURATIONS));
  });

  test("configurations_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "401", message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("configurations_get", { subscriptionId: "sub" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("configurations_get", {
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      clusterName: "cluster1",
      configurationName: "core-site",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("configurations_update handler posts the body and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "configurations_update");
    if (!tool) {
      throw new Error("configurations_update tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      clusterName: "cluster1",
      configurationName: "gateway",
      body: { "restAuthCredential.isEnabled": "false" },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ "restAuthCredential.isEnabled": "false" });
  });

  test("unknown tools error and listTools covers the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
    expect(server.listTools()).toHaveLength(3);
  });
});
