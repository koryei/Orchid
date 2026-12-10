import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ApiVersionSetContract,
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

const SERVICE = {
  subscriptionId: "subid",
  resourceGroupName: "rg1",
  serviceName: "apimService1",
};

const SERVICE_PATH =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1";

const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

const VERSION_SET_PAYLOAD: ApiVersionSetContract = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1/api-version-sets/vs1",
  name: "vs1",
  type: "Microsoft.ApiManagement/service/api-version-sets",
  properties: {
    description: "Version configuration",
    displayName: "api set 1",
    versioningScheme: "Segment",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${SERVICE_TEMPLATE}/api-version-sets`,
      `DELETE ${SERVICE_TEMPLATE}/api-version-sets/{versionSetId}`,
      `GET ${SERVICE_TEMPLATE}/api-version-sets/{versionSetId}`,
      `HEAD ${SERVICE_TEMPLATE}/api-version-sets/{versionSetId}`,
      `PATCH ${SERVICE_TEMPLATE}/api-version-sets/{versionSetId}`,
      `PUT ${SERVICE_TEMPLATE}/api-version-sets/{versionSetId}`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("apiVersionSetList forwards OData query options and api-version", async () => {
    const payload = { nextLink: "", value: [VERSION_SET_PAYLOAD] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.apiVersionSetList({
      ...SERVICE,
      filter: "startswith(displayName,'api')",
      top: 10,
      skip: 5,
    });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${SERVICE_PATH}/api-version-sets`);
    expect(url.searchParams.get("api-version")).toBe("2017-03-01");
    expect(url.searchParams.get("$filter")).toBe("startswith(displayName,'api')");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("apiVersionSetGet uses the client subscription id and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(VERSION_SET_PAYLOAD));
    const client = createClient({
      fetch,
      subscriptionId: "subid",
      accessToken: "token-value",
      baseUrl: "https://example.test/",
    });
    const result = await client.apiVersionSetGet({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      versionSetId: "vs1",
    });
    expect(result).toEqual(VERSION_SET_PAYLOAD);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(`${SERVICE_PATH}/api-version-sets/vs1`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("apiVersionSetGetEntityTag issues a HEAD request and returns the ETag", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: "etag-value" } })
    );
    const client = new OrchidClient({ fetch });
    const etag = await client.apiVersionSetGetEntityTag({ ...SERVICE, versionSetId: "vs1" });
    expect(etag).toBe("etag-value");
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SERVICE_PATH}/api-version-sets/vs1`);
  });

  test("apiVersionSetCreateOrUpdate sends the JSON body and If-Match header", async () => {
    const body = {
      properties: { displayName: "api set 1", versioningScheme: "Segment" as const },
    };
    const { fetch, calls } = mockFetch(() => json(VERSION_SET_PAYLOAD, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.apiVersionSetCreateOrUpdate({
      ...SERVICE,
      versionSetId: "vs1",
      body,
      ifMatch: "*",
    });
    expect(result).toEqual(VERSION_SET_PAYLOAD);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify(body));
  });

  test("apiVersionSetUpdate patches and resolves for 204 responses", async () => {
    const body = { properties: { displayName: "renamed" } };
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.apiVersionSetUpdate({ ...SERVICE, versionSetId: "vs1", body, ifMatch: "*" })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.body).toBe(JSON.stringify(body));
  });

  test("apiVersionSetDelete sends If-Match and resolves for 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.apiVersionSetDelete({ ...SERVICE, versionSetId: "vs1", ifMatch: "*" })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.apiVersionSetList(SERVICE)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.apiVersionSetGet({ ...SERVICE, versionSetId: "vs1" }).catch(
      (err: unknown) => err
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.apiVersionSetList(SERVICE)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.apiVersionSetList(SERVICE)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/api-version-sets")).toThrow("Unsupported protocol");
    const httpClient = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() =>
      httpClient.expandPath("/subscriptions/{subscriptionId}/regions", { subscriptionId: "" })
    ).toThrow("Missing path parameter: subscriptionId");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.apiVersionSetList(SERVICE, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("api_version_set_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(VERSION_SET_PAYLOAD));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "api_version_set_get");
    if (!tool) {
      throw new Error("api_version_set_get tool missing");
    }
    const result = await tool.handler({ ...SERVICE, versionSetId: "vs1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(VERSION_SET_PAYLOAD));
    expect(calls[0]?.method).toBe("GET");
  });

  test("api_version_set_list_by_service validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("api_version_set_list_by_service", { top: 10 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("api_version_set_list_by_service", SERVICE);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("api_version_set_delete handler returns an acknowledgement", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("api_version_set_delete", {
      ...SERVICE,
      versionSetId: "vs1",
      ifMatch: "*",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("deleted");
  });

  test("api_version_set_get_entity_tag returns the ETag text", async () => {
    const { fetch } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: "etag-value" } })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("api_version_set_get_entity_tag", {
      ...SERVICE,
      versionSetId: "vs1",
    });
    expect(result.content[0]?.text).toBe("etag-value");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
