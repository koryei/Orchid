import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  CONTAINER_SERVICE,
  CONTAINER_SERVICES,
  CREATE_BODY,
  RG,
  RG_SERVICES_PATH,
  SERVICE_NAME,
  SERVICE_PARAMS,
  SERVICE_PATH,
  SUB_ID,
  SUB_SERVICES_PATH,
} from "./fixtures";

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
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(5);
    expect(SDK_ENDPOINTS[0]).toEqual({
      method: "GET",
      path: SUB_SERVICES_PATH.replace(SUB_ID, "{subscriptionId}"),
      operationId: "ContainerServices_List",
    });
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids).toEqual(
      new Set([
        "ContainerServices_List",
        "ContainerServices_ListByResourceGroup",
        "ContainerServices_Delete",
        "ContainerServices_Get",
        "ContainerServices_CreateOrUpdate",
      ])
    );
  });
});

describe("OrchidClient", () => {
  test("containerServicesList targets the subscription route with api-version and auth", async () => {
    const { fetch, calls } = mockFetch(() => json(CONTAINER_SERVICES));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.containerServicesList(SUB_ID);
    expect(result.value).toHaveLength(1);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(SUB_SERVICES_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2017-07-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("containerServicesListByResourceGroup interpolates the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json(CONTAINER_SERVICES));
    const client = createClient({ fetch });
    const result = await client.containerServicesListByResourceGroup({
      subscriptionId: SUB_ID,
      resourceGroupName: RG,
    });
    expect(result.value?.[0]?.name).toBe(SERVICE_NAME);
    expect(calls[0]?.url.pathname).toBe(RG_SERVICES_PATH);
  });

  test("containerServicesGet and containerServicesDelete use the service route", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(undefined, { status: 202 }) : json(CONTAINER_SERVICE)
    );
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com/" });
    const details = await client.containerServicesGet(SERVICE_PARAMS);
    expect(details.properties?.orchestratorProfile?.orchestratorType).toBe("DCOS");
    const deleted = await client.containerServicesDelete(SERVICE_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "DELETE"]);
    expect(calls.map((call) => call.url.pathname)).toEqual([SERVICE_PATH, SERVICE_PATH]);
  });

  test("containerServicesCreateOrUpdate sends the PUT body as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(CONTAINER_SERVICE, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.containerServicesCreateOrUpdate(SERVICE_PARAMS, CREATE_BODY);
    expect(created.name).toBe(SERVICE_NAME);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url.pathname).toBe(SERVICE_PATH);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CREATE_BODY);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429", message: "slow down" }, 429, { "Retry-After": "0" }) : json(CONTAINER_SERVICE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.containerServicesGet(SERVICE_PARAMS)).resolves.toEqual(CONTAINER_SERVICE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.containerServicesList(SUB_ID).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.containerServicesGet(SERVICE_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.containerServicesList(SUB_ID)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing params and non-http base URLs", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.ContainerService", {
        subscriptionId: "../other",
      })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Missing required path parameter");
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(
        "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/containerServices",
        { subscriptionId: SUB_ID }
      )
    ).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection and forwards caller aborts", async () => {
    const { fetch } = mockFetch(() => json(CONTAINER_SERVICES));
    const injected = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" } });
    await expect(injected.containerServicesList(SUB_ID)).rejects.toThrow("Invalid CRLF sequence in header value");

    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const abortingClient = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(abortingClient.containerServicesList(SUB_ID, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("container_services_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(CONTAINER_SERVICES));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "container_services_list");
    if (!tool) {
      throw new Error("container_services_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(CONTAINER_SERVICES));
  });

  test("container_services_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("container_services_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RG,
      containerServiceName: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("container_services_get", SERVICE_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create_or_update and delete handlers round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(undefined, { status: 204 }) : json(CONTAINER_SERVICE)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("container_services_create_or_update", {
      ...SERVICE_PARAMS,
      body: CREATE_BODY,
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(SERVICE_NAME);
    const deleted = await server.callTool("container_services_delete", SERVICE_PARAMS);
    expect(deleted.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
    expect(calls.map((call) => call.url.pathname)).toEqual([SERVICE_PATH, SERVICE_PATH]);
  });

  test("list_by_resource_group reaches its endpoint and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json(CONTAINER_SERVICES));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const listed = await server.callTool("container_services_list_by_resource_group", {
      subscriptionId: SUB_ID,
      resourceGroupName: RG,
    });
    expect(listed.isError).toBeUndefined();
    expect(calls[0]?.url.pathname).toBe(RG_SERVICES_PATH);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
