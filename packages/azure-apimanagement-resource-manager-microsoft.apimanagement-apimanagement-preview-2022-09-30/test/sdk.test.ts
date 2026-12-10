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

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "rg-orchid";
const SERVICE = "apim-orchid";
const CONNECTION = "conn-1";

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

const scope = { subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE };
const basePath = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service/${SERVICE}`;
const templatePath =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      `GET ${templatePath}/privateEndpointConnections`,
      `GET ${templatePath}/privateEndpointConnections/{privateEndpointConnectionName}`,
      `PUT ${templatePath}/privateEndpointConnections/{privateEndpointConnectionName}`,
      `DELETE ${templatePath}/privateEndpointConnections/{privateEndpointConnectionName}`,
      `GET ${templatePath}/privateLinkResources`,
      `GET ${templatePath}/privateLinkResources/{privateLinkSubResourceName}`,
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listByService hits the collection path with api-version and bearer auth", async () => {
    const payload = { value: [{ id: "a", name: CONNECTION }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, token: "secret-token" });
    const result = await client.listByService(scope);
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${basePath}/privateEndpointConnections`);
    expect(url.searchParams.get("api-version")).toBe("2022-09-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getByName and getPrivateLinkResource encode path segments", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "x" }));
    const client = createClient({ fetch });
    await client.getByName({ ...scope, privateEndpointConnectionName: "conn/1" });
    await client.getPrivateLinkResource({ ...scope, privateLinkSubResourceName: "link 1" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `${basePath}/privateEndpointConnections/conn%2F1`
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${basePath}/privateLinkResources/link%201`);
  });

  test("createOrUpdate sends a JSON body on PUT", async () => {
    const body = {
      properties: { privateLinkServiceConnectionState: { status: "Approved" } },
    };
    const { fetch, calls } = mockFetch(() => json({ name: CONNECTION }, 202));
    const client = new OrchidClient({ fetch });
    await client.createOrUpdate({ ...scope, privateEndpointConnectionName: CONNECTION }, body);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("delete resolves on 204 with an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.delete({ ...scope, privateEndpointConnectionName: CONNECTION })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listPrivateLinkResources(scope)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getByName({ ...scope, privateEndpointConnectionName: CONNECTION }).catch(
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
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listByService(scope)).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listByService(scope)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects cross-origin and non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.listByService(scope)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listByService(scope, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list tool handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: CONNECTION }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "private_endpoint_connection_list_by_service");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler(scope);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [{ name: CONNECTION }] });
  });

  test("create_or_update handler validates input and forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: CONNECTION }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("private_endpoint_connection_create_or_update", {
      ...scope,
      privateEndpointConnectionName: CONNECTION,
      body: { properties: {} },
    });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("private_endpoint_connection_create_or_update", {
      ...scope,
      privateEndpointConnectionName: CONNECTION,
      body: { properties: { privateLinkServiceConnectionState: { status: "Approved" } } },
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
  });

  test("HTTP failures are reported as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("private_endpoint_connection_get_by_name", {
      ...scope,
      privateEndpointConnectionName: CONNECTION,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
