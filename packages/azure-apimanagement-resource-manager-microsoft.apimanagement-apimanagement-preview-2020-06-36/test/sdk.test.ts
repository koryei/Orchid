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

interface Mock {
  fetch: FetchLike;
  calls: Recorded[];
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): Mock {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body,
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

const scope = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "apim-1",
};

const basePath =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1";
const serviceTemplate =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${serviceTemplate}/namedValues`,
      `HEAD ${serviceTemplate}/namedValues/{namedValueId}`,
      `GET ${serviceTemplate}/namedValues/{namedValueId}`,
      `PUT ${serviceTemplate}/namedValues/{namedValueId}`,
      `PATCH ${serviceTemplate}/namedValues/{namedValueId}`,
      `DELETE ${serviceTemplate}/namedValues/{namedValueId}`,
      `POST ${serviceTemplate}/namedValues/{namedValueId}/listValue`,
      `POST ${serviceTemplate}/namedValues/{namedValueId}/refreshSecret`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listNamedValues sends OData query parameters and api-version", async () => {
    const collection = { value: [{ id: "nv1", name: "nv1" }], count: 1 };
    const { fetch, calls } = mockFetch(() => json(collection));
    const client = new OrchidClient({ fetch, ...scope });
    const result = await client.listNamedValues({ filter: "displayName eq 'x'", top: 5, skip: 2 });
    expect(result).toEqual(collection);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe(`${basePath}/namedValues`);
    expect(url.searchParams.get("$filter")).toBe("displayName eq 'x'");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$skip")).toBe("2");
    expect(url.searchParams.get("api-version")).toBe("2020-06-01-preview");
  });

  test("getNamedValueEntityTag performs a HEAD request and reads the ETag header", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: '"etag-1"' } })
    );
    const client = createClient({ fetch, ...scope });
    const etag = await client.getNamedValueEntityTag("nv1");
    expect(etag).toBe('"etag-1"');
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${basePath}/namedValues/nv1`);
  });

  test("createOrUpdateNamedValue serializes the body and forwards If-Match", async () => {
    const created = { id: "nv1", properties: { displayName: "demo", secret: false } };
    const { fetch, calls } = mockFetch(() => json(created, 201));
    const client = new OrchidClient({ fetch, ...scope, bearerToken: "token-abc" });
    const result = await client.createOrUpdateNamedValue(
      "nv1",
      { properties: { displayName: "demo", value: "v" } },
      { ifMatch: '"etag-0"' }
    );
    expect(result).toEqual(created);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe('"etag-0"');
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { displayName: "demo", value: "v" },
    });
  });

  test("updateNamedValue and deleteNamedValue require the entity ETag", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json({ id: "nv1" })
    );
    const client = new OrchidClient({ fetch, ...scope });
    await client.updateNamedValue("nv1", { properties: { tags: ["a"] } }, '"etag-1"');
    await client.deleteNamedValue("nv1", '"etag-1"');
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe('"etag-1"');
    expect(calls[1]?.method).toBe("DELETE");
    expect(calls[1]?.headers.get("If-Match")).toBe('"etag-1"');
  });

  test("listNamedValueSecret and refreshNamedValueSecret POST to their action paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/listValue")
        ? json({ id: "nv1", properties: { value: "secret" } })
        : json({ id: "nv1" }, 202)
    );
    const client = new OrchidClient({ fetch, ...scope });
    const secret = await client.listNamedValueSecret("nv1");
    expect(secret.properties?.value).toBe("secret");
    await client.refreshNamedValueSecret("nv1");
    expect(calls.map((c) => c.method)).toEqual(["POST", "POST"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${basePath}/namedValues/nv1/listValue`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${basePath}/namedValues/nv1/refreshSecret`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ id: "nv1" })
    );
    const client = new OrchidClient({ fetch, ...scope, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getNamedValue("nv1")).resolves.toEqual({ id: "nv1" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, ...scope, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getNamedValue("nv1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, ...scope, maxRetries: 3 });
    await expect(client.listNamedValues()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, ...scope, maxRetries: 0 });
    await expect(client.getNamedValue("nv1")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, ...scope, maxRetries: 0 });
    await expect(client.listNamedValues({}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and missing path parameters", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/namedValues")).toThrow("Unsupported protocol");
    const scoped = new OrchidClient({ fetch: mockFetch(() => json({})).fetch, maxRetries: 0 });
    await expect(scoped.listNamedValues()).rejects.toThrow("Missing path parameter: subscriptionId");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({
      fetch,
      ...scope,
      headers: { "X-Test": "value\r\nInjected: 1" },
    });
    await expect(client.listNamedValues()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("named_value_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ id: "nv1", properties: { displayName: "demo" } }));
    const tools = createMcpTools(new OrchidClient({ fetch, ...scope }));
    const tool = tools.find((entry) => entry.name === "named_value_get");
    if (!tool) {
      throw new Error("named_value_get tool missing");
    }
    const result = await tool.handler({ namedValueId: "nv1" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      id: "nv1",
      properties: { displayName: "demo" },
    });
  });

  test("named_value_delete handler reports success after a 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch, ...scope }));
    const result = await server.callTool("named_value_delete", {
      namedValueId: "nv1",
      ifMatch: '"etag-1"',
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("deleted");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("handlers validate input and surface HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, ...scope }));
    const invalid = await server.callTool("named_value_update", { namedValueId: "nv1" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("named_value_list_by_service", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe(
      "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2020-06-36"
    );
  });
});
