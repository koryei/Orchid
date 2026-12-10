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

const base = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "apim-1",
};
const BACKENDS_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/backends";
const BACKEND_TEMPLATE = `${BACKENDS_TEMPLATE}/{backendId}`;
const BACKEND_PATH =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/backends";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${BACKENDS_TEMPLATE}`,
      `HEAD ${BACKEND_TEMPLATE}`,
      `GET ${BACKEND_TEMPLATE}`,
      `PUT ${BACKEND_TEMPLATE}`,
      `PATCH ${BACKEND_TEMPLATE}`,
      `DELETE ${BACKEND_TEMPLATE}`,
      `POST ${BACKEND_TEMPLATE}/reconnect`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.startsWith("Backend_"))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listBackends forwards OData query parameters and the api-version", async () => {
    const payload = { value: [{ name: "b1" }], count: 1 };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, token: "tok" });
    const result = await client.listBackends({ ...base, filter: "name eq 'b1'", top: 5, skip: 2 });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(BACKEND_PATH);
    expect(url.searchParams.get("api-version")).toBe("2022-09-01-preview");
    expect(url.searchParams.get("$filter")).toBe("name eq 'b1'");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$skip")).toBe("2");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok");
  });

  test("getBackendEntityTag issues HEAD and returns the ETag header", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: "\"abc123\"" } })
    );
    const client = createClient({ fetch });
    const etag = await client.getBackendEntityTag({ ...base, backendId: "b1" });
    expect(etag).toBe("\"abc123\"");
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${BACKEND_PATH}/b1`);
  });

  test("getBackend returns the backend contract", async () => {
    const backend = { id: "/backends/b1", name: "b1", properties: { url: "https://api.test" } };
    const { fetch, calls } = mockFetch(() => json(backend));
    const client = new OrchidClient({ fetch });
    await expect(client.getBackend({ ...base, backendId: "b1" })).resolves.toEqual(backend);
    expect(calls[0]?.method).toBe("GET");
  });

  test("createOrUpdateBackend sends PUT with If-Match and a JSON body", async () => {
    const body = { properties: { url: "https://api.test", protocol: "http" } };
    const { fetch, calls } = mockFetch(() => json({ name: "b1", properties: body.properties }, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdateBackend({ ...base, backendId: "b1", ifMatch: "*", body });
    expect(result.name).toBe("b1");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("updateBackend sends PATCH and deleteBackend accepts 204", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) => {
      if (call === 1) {
        return json({ name: "b1", properties: { title: "updated" } });
      }
      return new Response(null, { status: 204 });
    });
    const client = new OrchidClient({ fetch });
    const updated = await client.updateBackend({
      ...base,
      backendId: "b1",
      ifMatch: "\"v1\"",
      body: { properties: { title: "updated" } },
    });
    expect(updated.properties?.title).toBe("updated");
    await expect(
      client.deleteBackend({ ...base, backendId: "b1", ifMatch: "\"v1\"" })
    ).resolves.toBeUndefined();
    expect(calls.map((c) => c.method)).toEqual(["PATCH", "DELETE"]);
    expect(calls[1]?.headers.get("If-Match")).toBe("\"v1\"");
  });

  test("reconnectBackend posts to the reconnect sub-resource", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    await client.reconnectBackend({
      ...base,
      backendId: "b1",
      body: { properties: { after: "PT2M" } },
    });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${BACKEND_PATH}/b1/reconnect`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { after: "PT2M" } });
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when exhausted", async () => {
    const retrying = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { message: "slow" } }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch: retrying.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listBackends(base)).resolves.toEqual({ value: [] });
    expect(retrying.calls).toHaveLength(2);

    const failing = mockFetch(() => json({ error: { code: "Conflict", message: "locked" } }, 503));
    const failingClient = new OrchidClient({ fetch: failing.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failingClient.listBackends(base).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.message).toContain("locked");
    }
    expect(failing.calls).toHaveLength(2);
  });

  test("does not retry 4xx and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ error: { message: "bad token" } }, 401));
    const client = new OrchidClient({ fetch: unauthorized.fetch, maxRetries: 3 });
    await expect(client.getBackend({ ...base, backendId: "b1" })).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const broken = mockFetch(() => new Response("{not-json", { status: 200 }));
    const brokenClient = new OrchidClient({ fetch: broken.fetch, maxRetries: 0 });
    await expect(brokenClient.getBackend({ ...base, backendId: "b1" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects CRLF header injection, unsupported protocols and missing path params", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.getBackend({ ...base, backendId: "b1" })).rejects.toThrow("CRLF");
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test", fetch });
    expect(() => ftpClient.buildUrl("/backends")).toThrow("Unsupported protocol");
    const empty = new OrchidClient({ fetch });
    await expect(empty.getBackend({ ...base, backendId: "" })).rejects.toThrow("Invalid path parameter");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listBackends(base, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${BACKENDS_TEMPLATE}`,
      `HEAD ${BACKEND_TEMPLATE}`,
      `GET ${BACKEND_TEMPLATE}`,
      `PUT ${BACKEND_TEMPLATE}`,
      `PATCH ${BACKEND_TEMPLATE}`,
      `DELETE ${BACKEND_TEMPLATE}`,
      `POST ${BACKEND_TEMPLATE}/reconnect`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("backend_list_by_service handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "b1" }], count: 1 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "backend_list_by_service");
    if (!tool) {
      throw new Error("backend_list_by_service tool missing");
    }
    const result = await tool.handler({ ...base, top: 1 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [{ name: "b1" }], count: 1 });
  });

  test("backend_get handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "not found" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("backend_get", { ...base, backendId: "missing" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("mutation tools validate input before calling the API", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "b1" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("backend_update", { ...base, backendId: "b1" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const created = await server.callTool("backend_create_or_update", {
      ...base,
      backendId: "b1",
      body: { properties: { url: "https://api.test" } },
    });
    expect(created.isError).toBeUndefined();
    expect(calls).toHaveLength(1);
  });

  test("delete and reconnect tools accept 202/204 responses", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? new Response(null, { status: 202 }) : new Response(null, { status: 204 })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const reconnected = await server.callTool("backend_reconnect", { ...base, backendId: "b1" });
    expect(reconnected.isError).toBeUndefined();
    const deleted = await server.callTool("backend_delete", { ...base, backendId: "b1", ifMatch: "*" });
    expect(deleted.isError).toBeUndefined();
    expect(calls.map((c) => c.method)).toEqual(["POST", "DELETE"]);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(7);
  });
});
