import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type Application,
  type ApplicationListResult,
  type FetchLike,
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

const APP: Application = {
  etag: "CF938302",
  id: "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.HDInsight/clusters/cluster1/applications/app",
  name: "app",
  properties: {
    applicationState: "Running",
    applicationType: "CustomApplication",
    provisioningState: "Succeeded",
  },
  tags: { key1: "val1" },
  type: "Microsoft.HDInsight/clusters/applications",
};

const APP_LIST: ApplicationListResult = { value: [APP] };

const CLUSTER = { subscriptionId: "sub", resourceGroupName: "rg1", clusterName: "cluster1" };
const APPLICATION = { ...CLUSTER, applicationName: "app" };
const APPLICATIONS_PATH =
  "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.HDInsight/clusters/cluster1/applications";
const APPLICATIONS_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.HDInsight/clusters/{clusterName}/applications";
const APPLICATION_TEMPLATE = `${APPLICATIONS_TEMPLATE}/{applicationName}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      `GET ${APPLICATIONS_TEMPLATE}`,
      `DELETE ${APPLICATION_TEMPLATE}`,
      `GET ${APPLICATION_TEMPLATE}`,
      `PUT ${APPLICATION_TEMPLATE}`,
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("applicationsList hits the cluster applications path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(APP_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.applicationsList(CLUSTER);
    expect(result).toEqual(APP_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(APPLICATIONS_PATH);
    expect(url.searchParams.get("api-version")).toBe("2015-03-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("applicationsGet interpolates and encodes path params", async () => {
    const { fetch, calls } = mockFetch(() => json(APP));
    const client = createClient({ fetch });
    const result = await client.applicationsGet({
      subscriptionId: "sub id",
      resourceGroupName: "rg 1",
      clusterName: "cluster1",
      applicationName: "app/one",
    });
    expect(result).toEqual(APP);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%201/providers/Microsoft.HDInsight/clusters/cluster1/applications/app%2Fone"
    );
  });

  test("applicationsCreate issues PUT with the JSON body and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(APP, 201));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.applicationsCreate({ ...APPLICATION, application: APP });
    expect(result).toEqual(APP);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(APP);
  });

  test("applicationsDelete issues DELETE and tolerates an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    const result = await client.applicationsDelete(APPLICATION);
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429", message: "slow down" }, 429, { "Retry-After": "0" }) : json(APP)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.applicationsGet(APPLICATION)).resolves.toEqual(APP);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.applicationsList(CLUSTER).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "400", message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.applicationsList(CLUSTER)).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.applicationsGet(APPLICATION)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters, unsupported protocols and CRLF headers", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl(APPLICATIONS_PATH)).toThrow("Unsupported protocol");
    const secure = new OrchidClient();
    expect(() => secure.applicationsList({ ...CLUSTER, subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    const crlf = new OrchidClient({ accessToken: "bad\r\nInjected: 1", fetch: mockFetch(() => json({})).fetch });
    await expect(crlf.applicationsList(CLUSTER)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.applicationsList(CLUSTER, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(4);
    expect(keys).toContain(`GET ${APPLICATIONS_TEMPLATE}`);
    expect(keys).toContain(`PUT ${APPLICATION_TEMPLATE}`);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("applications_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(APP_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "applications_list");
    if (!tool) {
      throw new Error("applications_list tool missing");
    }
    const result = await tool.handler(CLUSTER);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(APP_LIST));
  });

  test("applications_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "401", message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("applications_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("applications_get", APPLICATION);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("applications_create requires the application body and returns serialized data", async () => {
    const { fetch, calls } = mockFetch(() => json(APP));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const missingBody = await server.callTool("applications_create", APPLICATION);
    expect(missingBody.isError).toBe(true);
    expect(missingBody.content[0]?.text).toContain("Invalid input");
    const ok = await server.callTool("applications_create", { ...APPLICATION, application: APP });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(APP));
    expect(calls[0]?.method).toBe("PUT");
    expect(server.listTools()).toHaveLength(4);
  });

  test("applications_delete handler serializes the empty result and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "applications_delete");
    if (!tool) {
      throw new Error("applications_delete tool missing");
    }
    const result = await tool.handler(APPLICATION);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
    const server = createMcpServer(new OrchidClient({ fetch }));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
  });
});
