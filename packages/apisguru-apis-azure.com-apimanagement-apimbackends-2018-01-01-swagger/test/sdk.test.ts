import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type BackendContract,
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

const BACKEND_TEMPLATE = `${SERVICE_TEMPLATE}/backends/{backendid}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${SERVICE_TEMPLATE}/backends`,
      `DELETE ${BACKEND_TEMPLATE}`,
      `GET ${BACKEND_TEMPLATE}`,
      `HEAD ${BACKEND_TEMPLATE}`,
      `PATCH ${BACKEND_TEMPLATE}`,
      `PUT ${BACKEND_TEMPLATE}`,
      `POST ${BACKEND_TEMPLATE}/reconnect`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("backendsList decodes the collection and forwards OData paging", async () => {
    const payload = { nextLink: "", value: [{ name: "sfbackend" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.backendsList({
      ...SERVICE,
      filter: "host eq 'a'",
      top: 10,
      skip: 5,
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${SERVICE_PATH}/backends`);
    expect(url.searchParams.get("api-version")).toBe("2018-01-01");
    expect(url.searchParams.get("$filter")).toBe("host eq 'a'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("backendGet encodes path parameters and uses the client subscription id", async () => {
    const payload: BackendContract = {
      name: "sfbackend",
      properties: { protocol: "http", url: "https://backendname2644/" },
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch, subscriptionId: "subid", accessToken: "token-value" });
    const result = await client.backendGet({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      backendid: "sfbackend",
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${SERVICE_PATH}/backends/sfbackend`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("backendGetEntityTag surfaces the ETag header", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: "etag-value" } })
    );
    const client = new OrchidClient({ fetch });
    const state = await client.backendGetEntityTag({ ...SERVICE, backendid: "sfbackend" });
    expect(state).toEqual({ etag: "etag-value" });
    expect(calls[0]?.method).toBe("HEAD");
  });

  test("backendCreateOrUpdate sends the JSON body and optional If-Match header", async () => {
    const body = {
      properties: { protocol: "http" as const, url: "https://backendname2644/" },
    };
    const { fetch, calls } = mockFetch(() => json({ name: "proxybackend", ...body }));
    const client = new OrchidClient({ fetch });
    await client.backendCreateOrUpdate({
      ...SERVICE,
      backendid: "proxybackend",
      body,
      ifMatch: "*",
    });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify(body));
  });

  test("backendUpdate and backendDelete require If-Match and tolerate empty responses", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await client.backendUpdate({
      ...SERVICE,
      backendid: "proxybackend",
      ifMatch: "etag-value",
      body: { properties: { title: "updated" } },
    });
    await client.backendDelete({ ...SERVICE, backendid: "proxybackend", ifMatch: "*" });
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-value");
    expect(calls[0]?.body).toBe(JSON.stringify({ properties: { title: "updated" } }));
    expect(calls[1]?.headers.get("If-Match")).toBe("*");
  });

  test("backendReconnect posts the reconnect payload", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.backendReconnect({
        ...SERVICE,
        backendid: "proxybackend",
        body: { properties: { after: "PT2M" } },
      })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `${SERVICE_PATH}/backends/proxybackend/reconnect`
    );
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

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/backends")).toThrow("Unsupported protocol");
    const httpClient = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() =>
      httpClient.expandPath("/subscriptions/{subscriptionId}/backends", { subscriptionId: "" })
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
    await expect(client.backendsList(SERVICE, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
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
    const payload = { value: [{ name: "sfbackend" }] };
    const { fetch } = mockFetch(() => json(payload));
    const tool = createMcpTools(new OrchidClient({ fetch })).find(
      (entry) => entry.name === "backend_list_by_service"
    );
    if (!tool) {
      throw new Error("backend_list_by_service tool missing");
    }
    const result = await tool.handler(SERVICE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("backend_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("backend_get", { backendid: "sfbackend" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("backend_get", { ...SERVICE, backendid: "sfbackend" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("mutating handlers return acknowledgements", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const deleted = await server.callTool("backend_delete", {
      ...SERVICE,
      backendid: "sfbackend",
      ifMatch: "*",
    });
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("deleted");
    const updated = await server.callTool("backend_update", {
      ...SERVICE,
      backendid: "sfbackend",
      ifMatch: "*",
      body: { properties: { description: "updated" } },
    });
    expect(updated.isError).toBeUndefined();
    expect(updated.content[0]?.text).toBe("updated");
  });

  test("backend_reconnect handler posts and acknowledges", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("backend_reconnect", {
      ...SERVICE,
      backendid: "proxybackend",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("reconnect requested");
    expect(calls[0]?.method).toBe("POST");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
