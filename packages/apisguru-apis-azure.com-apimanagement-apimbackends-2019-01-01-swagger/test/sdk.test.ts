import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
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
    calls.push({
      url: url.toString(),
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

const SERVICE = {
  subscriptionId: "subid",
  resourceGroupName: "rg1",
  serviceName: "apimService1",
};

const SERVICE_PATH =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1";

const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${SERVICE_TEMPLATE}/backends`,
      `DELETE ${SERVICE_TEMPLATE}/backends/{backendId}`,
      `GET ${SERVICE_TEMPLATE}/backends/{backendId}`,
      `HEAD ${SERVICE_TEMPLATE}/backends/{backendId}`,
      `PATCH ${SERVICE_TEMPLATE}/backends/{backendId}`,
      `PUT ${SERVICE_TEMPLATE}/backends/{backendId}`,
      `POST ${SERVICE_TEMPLATE}/backends/{backendId}/reconnect`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("backendsList decodes the collection and forwards paging parameters", async () => {
    const payload = { value: [{ name: "proxybackend" }], nextLink: "" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.backendsList({ ...SERVICE, top: 10, skip: 0, filter: "name eq 'x'" });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${SERVICE_PATH}/backends`);
    expect(url.searchParams.get("api-version")).toBe("2019-01-01");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("0");
    expect(url.searchParams.get("$filter")).toBe("name eq 'x'");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("backendGet returns the payload together with the ETag header", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "sfbackend" }, 200, { ETag: "AAAAAAA" }));
    const client = createClient({ fetch, subscriptionId: "subid", accessToken: "token-value" });
    const result = await client.backendGet({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      backendId: "sfbackend",
    });
    expect(result.value).toEqual({ name: "sfbackend" });
    expect(result.etag).toBe("AAAAAAA");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${SERVICE_PATH}/backends/sfbackend`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("backendGetEntityTag issues a HEAD request and returns the ETag", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: "tag-1" } })
    );
    const client = new OrchidClient({ fetch });
    const etag = await client.backendGetEntityTag({ ...SERVICE, backendId: "sfbackend" });
    expect(etag).toBe("tag-1");
    expect(calls[0]?.method).toBe("HEAD");
  });

  test("backendCreateOrUpdate sends the JSON body and If-Match header", async () => {
    const body = { properties: { url: "https://backend/", protocol: "http" as const } };
    const { fetch, calls } = mockFetch(() => json(body));
    const client = new OrchidClient({ fetch });
    const created = await client.backendCreateOrUpdate({
      ...SERVICE,
      backendId: "sfbackend",
      body,
      ifMatch: "*",
    });
    expect(created).toEqual(body);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify(body));
  });

  test("backendUpdate sends a PATCH with the mandatory If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await client.backendUpdate({
      ...SERVICE,
      backendId: "proxybackend",
      ifMatch: "*",
      body: { properties: { description: "updated" } },
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.body).toBe(JSON.stringify({ properties: { description: "updated" } }));
  });

  test("backendDelete resolves for 204 responses", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.backendDelete({ ...SERVICE, backendId: "sfbackend", ifMatch: "*" })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("backendReconnect posts the reconnect payload and accepts 202", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.backendReconnect({
        ...SERVICE,
        backendId: "proxybackend",
        body: { properties: { after: "PT2M" } },
      })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SERVICE_PATH}/backends/proxybackend/reconnect`);
    expect(calls[0]?.body).toBe(JSON.stringify({ properties: { after: "PT2M" } }));
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.backendsList(SERVICE)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.backendsList(SERVICE).catch((err: unknown) => err);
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
    await expect(client.backendsList(SERVICE)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.backendsList(SERVICE)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsupported protocols and missing path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/backends")).toThrow("Unsupported protocol");
    const httpClient = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() =>
      httpClient.expandPath("/subscriptions/{subscriptionId}/backends", { subscriptionId: "" })
    ).toThrow("Missing path parameter: subscriptionId");
  });

  test("requires a subscription id from the call or the client options", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.backendsList({ resourceGroupName: "rg1", serviceName: "apimService1" })
    ).rejects.toThrow("Missing path parameter: subscriptionId");
  });

  test("rejects header values containing CRLF sequences", async () => {
    const client = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "x-injected": "value\r\nEvil: 1" },
    });
    await expect(client.backendsList(SERVICE)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.backendsList(SERVICE, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("backend_list_by_service handler executes the SDK call", async () => {
    const payload = { value: [{ name: "proxybackend" }] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "backend_list_by_service");
    if (!tool) {
      throw new Error("backend_list_by_service tool missing");
    }
    const result = await tool.handler(SERVICE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("backend_list_by_service validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("backend_list_by_service", { top: 1 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("backend_list_by_service", SERVICE);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("backend_reconnect handler forwards the ISO8601 duration", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("backend_reconnect", {
      ...SERVICE,
      backendId: "proxybackend",
      after: "PT2M",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("reconnect-accepted");
    expect(calls[0]?.body).toBe(JSON.stringify({ properties: { after: "PT2M" } }));
  });

  test("backend_create_or_update handler returns the created entity", async () => {
    const entity = { name: "sfbackend", properties: { url: "https://b/", protocol: "http" } };
    const { fetch } = mockFetch(() => json(entity));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("backend_create_or_update", {
      ...SERVICE,
      backendId: "sfbackend",
      body: { properties: { url: "https://b/", protocol: "http" } },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(entity));
  });

  test("backend_delete handler returns an acknowledgement", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("backend_delete", {
      ...SERVICE,
      backendId: "sfbackend",
      ifMatch: "*",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("deleted");
  });

  test("backend_get and backend_get_entity_tag handlers return entity data", async () => {
    const entity = { name: "sfbackend", properties: { url: "fabric:/app/svc", protocol: "http" } };
    const { fetch } = mockFetch((_url, init) =>
      init?.method === "HEAD"
        ? new Response(null, { status: 200, headers: { ETag: "etag-42" } })
        : json(entity, 200, { ETag: "etag-42" })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const got = await server.callTool("backend_get", { ...SERVICE, backendId: "sfbackend" });
    expect(got.content[0]?.text).toBe(JSON.stringify(entity));
    const tagged = await server.callTool("backend_get_entity_tag", {
      ...SERVICE,
      backendId: "sfbackend",
    });
    expect(tagged.content[0]?.text).toBe("etag-42");
  });

  test("backend_update handler acknowledges the PATCH", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("backend_update", {
      ...SERVICE,
      backendId: "proxybackend",
      ifMatch: "*",
      body: { properties: { title: "renamed" } },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("updated");
    expect(calls[0]?.method).toBe("PATCH");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
