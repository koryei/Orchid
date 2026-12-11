import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

interface Recorded {
  method: string;
  pathname: string;
  search: URLSearchParams;
  headers: Headers;
  body: string;
}

interface Reply {
  status?: number;
  headers?: Record<string, string>;
  body?: unknown;
}

const servers: Array<{ stop: (force?: boolean) => void }> = [];

afterEach(() => {
  while (servers.length > 0) {
    servers.pop()?.stop(true);
  }
});

function startMock(respond: (call: Recorded, index: number) => Reply): {
  baseUrl: string;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = request.method === "GET" || request.method === "HEAD" ? "" : await request.text();
      const call: Recorded = {
        method: request.method,
        pathname: url.pathname,
        search: url.searchParams,
        headers: request.headers,
        body,
      };
      calls.push(call);
      const reply = respond(call, calls.length);
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        ...(reply.headers ?? {}),
      };
      const payload = reply.body === undefined ? null : JSON.stringify(reply.body);
      return new Response(request.method === "HEAD" ? null : payload, {
        status: reply.status ?? 200,
        headers,
      });
    },
  });
  servers.push(server);
  return { baseUrl: `http://127.0.0.1:${server.port}`, calls };
}

const scope = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "apim-1",
  workspaceId: "ws-1",
};

const specPath =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/workspaces/{workspaceId}/backends";

const collectionPath = specPath
  .replace("{subscriptionId}", "sub-1")
  .replace("{resourceGroupName}", "rg-1")
  .replace("{serviceName}", "apim-1")
  .replace("{workspaceId}", "ws-1");

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${specPath}`,
      `HEAD ${specPath}/{backendId}`,
      `GET ${specPath}/{backendId}`,
      `PUT ${specPath}/{backendId}`,
      `PATCH ${specPath}/{backendId}`,
      `DELETE ${specPath}/{backendId}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listBackendsByWorkspace sends api-version and OData query parameters", async () => {
    const payload = { value: [{ id: "b1", name: "b1" }], count: 1 };
    const { baseUrl, calls } = startMock(() => ({ body: payload }));
    const client = createClient({ baseUrl });
    const page = await client.listBackendsByWorkspace({ ...scope, filter: "name eq 'b1'", top: 5, skip: 2 });
    expect(page).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.pathname).toBe(collectionPath);
    expect(calls[0]?.search.get("api-version")).toBe("2023-09-01-preview");
    expect(calls[0]?.search.get("$filter")).toBe("name eq 'b1'");
    expect(calls[0]?.search.get("$top")).toBe("5");
    expect(calls[0]?.search.get("$skip")).toBe("2");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getBackendEntityTag returns the ETag header from a HEAD request", async () => {
    const { baseUrl, calls } = startMock(() => ({ headers: { ETag: "W/\"abc\"" } }));
    const client = new OrchidClient({ baseUrl });
    const etag = await client.getBackendEntityTag({ ...scope, backendId: "b1" });
    expect(etag).toBe("W/\"abc\"");
    expect(calls[0]?.method).toBe("HEAD");
    expect(calls[0]?.pathname).toBe(`${collectionPath}/b1`);
  });

  test("createOrUpdateBackend PUTs the JSON contract with content type", async () => {
    const contract = { properties: { url: "https://example.test", protocol: "http" } };
    const { baseUrl, calls } = startMock(() => ({ status: 201, body: { id: "b1", ...contract } }));
    const client = createClient({ baseUrl, headers: { Authorization: "Bearer token" } });
    const created = await client.createOrUpdateBackend({ ...scope, backendId: "b1" }, contract);
    expect(created.id).toBe("b1");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(contract);
  });

  test("updateBackend sends If-Match and deleteBackend resolves on 204", async () => {
    const { baseUrl, calls } = startMock((call) =>
      call.method === "PATCH" ? { body: { id: "b1", name: "b1" } } : { status: 204 }
    );
    const client = createClient({ baseUrl });
    const updated = await client.updateBackend(
      { ...scope, backendId: "b1", ifMatch: "W/\"etag-1\"" },
      { properties: { title: "updated" } }
    );
    expect(updated.name).toBe("b1");
    await expect(
      client.deleteBackend({ ...scope, backendId: "b1", ifMatch: "W/\"etag-1\"" })
    ).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
    expect(calls[0]?.headers.get("If-Match")).toBe("W/\"etag-1\"");
    expect(calls[1]?.headers.get("If-Match")).toBe("W/\"etag-1\"");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { baseUrl, calls } = startMock((_call, index) =>
      index === 1
        ? { status: 429, headers: { "Retry-After": "0" }, body: { error: { message: "slow down" } } }
        : { body: { value: [] } }
    );
    const client = new OrchidClient({ baseUrl, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listBackendsByWorkspace(scope)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError for a non-retryable failure", async () => {
    const { baseUrl } = startMock(() => ({ status: 404, body: { error: { code: "NotFound" } } }));
    const client = new OrchidClient({ baseUrl, maxRetries: 0 });
    const error = await client.getBackend({ ...scope, backendId: "missing" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ error: { code: "NotFound" } });
    }
  });

  test("rejects path traversal in identifiers and CRLF header injection", async () => {
    const { baseUrl } = startMock(() => ({ body: {} }));
    const client = new OrchidClient({ baseUrl });
    await expect(client.getBackend({ ...scope, backendId: "../escape" })).rejects.toThrow(
      "Invalid path segment for backendId"
    );
    await expect(client.getBackend({ ...scope, backendId: "b1" })).resolves.toEqual({});
    const injected = new OrchidClient({ baseUrl, headers: { "X-Evil": "a\r\nb" } });
    await expect(injected.getBackend({ ...scope, backendId: "b1" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      `GET ${specPath}`,
      `HEAD ${specPath}/{backendId}`,
      `GET ${specPath}/{backendId}`,
      `PUT ${specPath}/{backendId}`,
      `PATCH ${specPath}/{backendId}`,
      `DELETE ${specPath}/{backendId}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("workspace_backend_get handler executes the SDK call", async () => {
    const { baseUrl, calls } = startMock(() => ({ body: { id: "b1", name: "b1" } }));
    const server = createMcpServer(new OrchidClient({ baseUrl }));
    const result = await server.callTool("workspace_backend_get", { ...scope, backendId: "b1" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ id: "b1", name: "b1" });
    expect(calls[0]?.method).toBe("GET");
  });

  test("workspace_backend_create_or_update rejects invalid input and reports HTTP errors", async () => {
    const { baseUrl } = startMock(() => ({ status: 500, body: { error: { message: "boom" } } }));
    const server = createMcpServer(new OrchidClient({ baseUrl, maxRetries: 0 }));
    const invalid = await server.callTool("workspace_backend_create_or_update", { ...scope });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("workspace_backend_create_or_update", {
      ...scope,
      backendId: "b1",
      body: { properties: { title: "t" } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("workspace_backend_delete handler removes the entity", async () => {
    const { baseUrl, calls } = startMock(() => ({ status: 204 }));
    const server = createMcpServer(new OrchidClient({ baseUrl }));
    const result = await server.callTool("workspace_backend_delete", { ...scope, backendId: "b1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("deleted b1");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("unknown tools return an error result", async () => {
    const { baseUrl } = startMock(() => ({ body: {} }));
    const server = createMcpServer(new OrchidClient({ baseUrl }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
