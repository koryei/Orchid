import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type GlobalSchemaCollection,
  type GlobalSchemaContract,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "demo-rg";
const SVC = "demo-apim";
const TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/schemas";
const BASE = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service/${SVC}/schemas`;

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation of the spec", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${TEMPLATE}`,
      `HEAD ${TEMPLATE}/{schemaId}`,
      `GET ${TEMPLATE}/{schemaId}`,
      `PUT ${TEMPLATE}/{schemaId}`,
      `DELETE ${TEMPLATE}/{schemaId}`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listSchemas builds the ARM path with api-version and OData params", async () => {
    const collection: GlobalSchemaCollection = {
      value: [{ name: "demo", properties: { schemaType: "json" } }],
      count: 1,
    };
    const { fetch, calls } = mockFetch(() => json(collection));
    const client = new OrchidClient({ fetch });
    const result = await client.listSchemas({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SVC,
      $filter: "name eq 'demo'",
      $top: 10,
      $skip: 5,
    });
    expect(result).toEqual(collection);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(BASE);
    expect(url.searchParams.get("api-version")).toBe("2021-12-01-preview");
    expect(url.searchParams.get("$filter")).toBe("name eq 'demo'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getSchema returns the contract and getSchemaEntityTag returns the ETag", async () => {
    const contract: GlobalSchemaContract = { name: "demo", properties: { schemaType: "xml" } };
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/demo") && calls.length === 1
        ? new Response(null, { status: 200, headers: { ETag: '"etag-1"' } })
        : json(contract)
    );
    const client = createClient({ fetch });
    const etag = await client.getSchemaEntityTag({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SVC,
      schemaId: "demo",
    });
    expect(etag).toBe('"etag-1"');
    expect(calls[0]?.method).toBe("HEAD");
    const fetched = await client.getSchema({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SVC,
      schemaId: "demo",
    });
    expect(fetched).toEqual(contract);
    expect(calls[1]?.method).toBe("GET");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${BASE}/demo`);
  });

  test("createOrUpdateSchema sends a JSON body and If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "demo" }, 201));
    const client = new OrchidClient({ fetch, token: "secret-token" });
    const created = await client.createOrUpdateSchema(
      {
        subscriptionId: SUB,
        resourceGroupName: RG,
        serviceName: SVC,
        schemaId: "demo",
        ifMatch: "*",
      },
      { properties: { schemaType: "json", description: "demo schema" } }
    );
    expect(created).toEqual({ name: "demo" });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { schemaType: "json", description: "demo schema" },
    });
  });

  test("deleteSchema requires If-Match and resolves on 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.deleteSchema({
        subscriptionId: SUB,
        resourceGroupName: RG,
        serviceName: SVC,
        schemaId: "demo",
        ifMatch: '"etag-1"',
      })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe('"etag-1"');
  });

  test("async token providers are awaited per request", async () => {
    let issued = 0;
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({
      fetch,
      token: async () => {
        issued += 1;
        return `token-${issued}`;
      },
    });
    await client.listSchemas({ subscriptionId: SUB, resourceGroupName: RG, serviceName: SVC });
    await client.listSchemas({ subscriptionId: SUB, resourceGroupName: RG, serviceName: SVC });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listSchemas({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SVC,
    });
    expect(result).toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .getSchema({ subscriptionId: SUB, resourceGroupName: RG, serviceName: SVC, schemaId: "demo" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.getSchema({ subscriptionId: SUB, resourceGroupName: RG, serviceName: SVC, schemaId: "demo" })
    ).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.listSchemas({ subscriptionId: SUB, resourceGroupName: RG, serviceName: SVC })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listSchemas(
        { subscriptionId: SUB, resourceGroupName: RG, serviceName: SVC },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });

  test("encodes path parameters and rejects missing ones", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.getSchema({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SVC,
      schemaId: "a/b c",
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${BASE}/a%2Fb%20c`);
    await expect(
      client.getSchema({ subscriptionId: SUB, resourceGroupName: RG, serviceName: SVC, schemaId: "" })
    ).rejects.toThrow("Missing required path parameter: schemaId");
  });

  test("blocks path traversal, protocol smuggling and cross-origin bases", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/../../evil")).toThrow("SSRF blocked");
    expect(() => client.buildUrl("//evil.example/x")).toThrow("SSRF blocked");
    expect(() => client.buildUrl("\\\\evil.example\\x")).toThrow("SSRF blocked");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/schemas")).toThrow(
      "Unsupported protocol"
    );
  });

  test("honours a base URL path prefix", () => {
    const url = new OrchidClient({ baseUrl: "https://example.test/arm/" }).buildUrl("/schemas");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/arm/schemas");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "ok\r\nX-Injected: 1" } });
    await expect(
      client.listSchemas({ subscriptionId: SUB, resourceGroupName: RG, serviceName: SVC })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${TEMPLATE}`,
      `HEAD ${TEMPLATE}/{schemaId}`,
      `GET ${TEMPLATE}/{schemaId}`,
      `PUT ${TEMPLATE}/{schemaId}`,
      `DELETE ${TEMPLATE}/{schemaId}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list handler executes the SDK call and returns text content", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "demo" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "global_schema_list_by_service");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB, resourceGroupName: RG, serviceName: SVC });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"demo"}]}');
  });

  test("create/update handler forwards the body and delete handler reports success", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 200 }) : json({ name: "demo" })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("global_schema_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SVC,
      schemaId: "demo",
      body: { properties: { schemaType: "json" } },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { schemaType: "json" } });
    const deleted = await server.callTool("global_schema_delete", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SVC,
      schemaId: "demo",
      ifMatch: "*",
    });
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe('{"deleted":true,"schemaId":"demo"}');
  });

  test("validation failures and HTTP failures become tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("global_schema_get", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("global_schema_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SVC,
      schemaId: "demo",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
