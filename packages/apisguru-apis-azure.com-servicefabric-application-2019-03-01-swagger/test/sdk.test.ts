import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

function empty(status: number): Response {
  return new Response(null, { status });
}

const scope = { subscriptionId: "sub-1", resourceGroupName: "resRg", clusterName: "myCluster" };
const templateCluster =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(19);
    expect(new Set(keys).size).toBe(19);
    expect(keys).toContain("GET /providers/Microsoft.ServiceFabric/operations");
    expect(keys).toContain(`PATCH ${templateCluster}/applications/{applicationName}`);
    expect(keys).toContain(`DELETE ${templateCluster}/applications/{applicationName}/services/{serviceName}`);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });

  test("buildUrl fills path parameters, encodes them and sets api-version", () => {
    const client = new OrchidClient({ subscriptionId: "sub-1" });
    const url = client.buildUrl(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}/applications/{applicationName}",
      { subscriptionId: "sub-1", resourceGroupName: "resRg", clusterName: "myCluster", applicationName: "a/b" }
    );
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toContain("/applications/a%2Fb");
    expect(url.searchParams.get("api-version")).toBe("2019-03-01");
  });

  test("buildUrl rejects missing path parameters", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Missing path parameter: subscriptionId");
  });
});

describe("OrchidClient", () => {
  test("operationsList calls the provider operations endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "Microsoft.ServiceFabric/clusters/read" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result.value?.[0]?.name).toBe("Microsoft.ServiceFabric/clusters/read");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/providers/Microsoft.ServiceFabric/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-03-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("applicationTypesList resolves the cluster scope and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, token: "abc123" });
    await client.applicationTypesList(scope);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/resRg/providers/Microsoft.ServiceFabric/clusters/myCluster/applicationTypes"
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer abc123");
  });

  test("applicationTypesCreateOrUpdate serialises the body as JSON with a content type", async () => {
    const body = { location: "eastus", properties: { provisioningState: "Succeeded" } };
    const { fetch, calls } = mockFetch(() => json({ name: "myAppType", ...body }));
    const client = new OrchidClient({ fetch });
    const result = await client.applicationTypesCreateOrUpdate(scope, "myAppType", body);
    expect(result.name).toBe("myAppType");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("applicationTypesDelete tolerates 202 and 204 empty responses", async () => {
    const accepted = mockFetch(() => empty(202));
    await expect(new OrchidClient({ fetch: accepted.fetch }).applicationTypesDelete(scope, "myAppType")).resolves.toBe(
      undefined
    );
    const notFound = mockFetch(() => empty(204));
    await expect(
      new OrchidClient({ fetch: notFound.fetch }).applicationTypesDelete(scope, "myAppType")
    ).resolves.toBe(undefined);
  });

  test("applicationsList and servicesGet hit the nested resource paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/services/myService") ? json({ name: "myService" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1" });
    await client.applicationsList({ resourceGroupName: "resRg", clusterName: "myCluster" });
    const service = await client.servicesGet(
      { resourceGroupName: "resRg", clusterName: "myCluster" },
      "myApp",
      "myService"
    );
    expect(service.name).toBe("myService");
    const base = "/subscriptions/sub-1/resourceGroups/resRg/providers/Microsoft.ServiceFabric/clusters/myCluster";
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${base}/applications`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${base}/applications/myApp/services/myService`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.applicationsList(scope)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.applicationsGet(scope, "myApp").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.servicesList(scope, "myApp")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.applicationTypeVersionsList(scope, "myAppType")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.applicationsList(scope, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http protocols and CRLF header injection", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/operations")).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.applicationsList(scope)).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(19);
    expect(new Set(keys).size).toBe(19);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("applications_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "myApp" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "applications_list");
    if (!tool) {
      throw new Error("applications_list tool missing");
    }
    const result = await tool.handler(scope);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [{ name: "myApp" }] });
  });

  test("services_delete handler reports deletions and validates scope", async () => {
    const { fetch, calls } = mockFetch(() => empty(202));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("services_delete", { resourceGroupName: "resRg", clusterName: "c" });
    expect(invalid.isError).toBe(true);
    const result = await server.callTool("services_delete", {
      ...scope,
      applicationName: "myApp",
      serviceName: "myService",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ deleted: "myApp/myService" });
    expect(calls).toHaveLength(1);
  });

  test("handlers surface HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("applications_get", { ...scope, applicationName: "myApp" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result and listTools reports 19 entries", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(19);
  });
});
