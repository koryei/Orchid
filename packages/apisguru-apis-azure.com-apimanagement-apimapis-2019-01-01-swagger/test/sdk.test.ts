import { describe, expect, test } from "bun:test";
import {
  ApiError,
  MCP_SERVER,
  MCP_TOOLS,
  OPERATIONS,
  OrchidClient,
  SDK_ENDPOINTS,
  createMcpServer,
  type FetchLike,
} from "../src/index";
import spec from "../../../specs/valid/apisguru-apis-azure.com-apimanagement-apimapis-2019-01-01-swagger.json";

const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"] as const;

type OperationDoc = { operationId?: string };
type SpecDoc = { paths: Record<string, Record<string, OperationDoc>> };

const SCOPE = "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.ApiManagement/service/apim";
const BASE_URL = "https://management.azure.com";

interface Recorded {
  readonly method: string;
  readonly url: URL;
  readonly headers: Headers;
  readonly body: string | null;
}

/** Stateful mock HTTP transport recording every request and replaying queued responses. */
function mockFetch(responses: Array<() => Response>): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const queue = [...responses];
  const fetch: FetchLike = async (input, init) => {
    const url = input instanceof URL ? input : new URL(typeof input === "string" ? input : input.url);
    calls.push({
      method: init?.method ?? "GET",
      url,
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    const next = queue.shift();
    if (next === undefined) {
      throw new Error("unexpected request");
    }
    return next();
  };
  return { fetch, calls };
}

function json(status: number, payload: unknown, headers: Record<string, string> = {}): () => Response {
  return () =>
    new Response(JSON.stringify(payload), {
      status,
      headers: { "Content-Type": "application/json", ...headers },
    });
}

function specKeys(): string[] {
  const doc = spec as unknown as SpecDoc;
  const keys = new Set<string>();
  for (const [endpointPath, ops] of Object.entries(doc.paths)) {
    for (const method of METHODS) {
      if (ops[method] !== undefined) {
        keys.add(`${method.toUpperCase()} ${endpointPath}`);
      }
    }
  }
  return [...keys].sort();
}

describe("endpoint parity", () => {
  test("SDK_ENDPOINTS covers every OpenAPI operation exactly once", () => {
    const expected = specKeys();
    const actual = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(actual.length).toBe(new Set(actual).size);
    expect([...actual].sort()).toEqual(expected);
    expect(SDK_ENDPOINTS.length).toBe(Object.keys(OPERATIONS).length);
  });

  test("MCP_TOOLS covers every OpenAPI operation with a strict schema and a handler", () => {
    const expected = specKeys();
    const actual = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect([...actual].sort()).toEqual(expected);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });
});

describe("OrchidClient", () => {
  test("builds the URL, query string and auth headers of a list operation", async () => {
    const { fetch, calls } = mockFetch([json(200, { value: [{ name: "echo-api" }] })]);
    const client = new OrchidClient({ fetch, accessToken: "token", subscriptionKey: "key" });
    const page = await client.invoke<"Api_ListByService", { value: Array<{ name: string }> }>(
      "Api_ListByService",
      {
        subscriptionId: "sub",
        resourceGroupName: "rg",
        serviceName: "apim",
        filter: "name eq 'echo'",
        top: 5,
        skip: 2,
        tags: "tag1",
        expandApiVersionSet: true,
      }
    );

    expect(page.value[0]?.name).toBe("echo-api");
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url.origin).toBe(BASE_URL);
    expect(call?.url.pathname).toBe(`${SCOPE}/apis`);
    expect(call?.url.searchParams.get("$filter")).toBe("name eq 'echo'");
    expect(call?.url.searchParams.get("$top")).toBe("5");
    expect(call?.url.searchParams.get("$skip")).toBe("2");
    expect(call?.url.searchParams.get("tags")).toBe("tag1");
    expect(call?.url.searchParams.get("expandApiVersionSet")).toBe("true");
    expect(call?.url.searchParams.get("api-version")).toBe("2019-01-01");
    expect(call?.headers.get("Authorization")).toBe("Bearer token");
    expect(call?.headers.get("Ocp-Apim-Subscription-Key")).toBe("key");
  });

  test("sends a JSON body and the If-Match header on an update", async () => {
    const { fetch, calls } = mockFetch([() => new Response(null, { status: 204 })]);
    const client = new OrchidClient({ fetch });
    await client.invoke(
      "Api_Update",
      {
        subscriptionId: "sub",
        resourceGroupName: "rg",
        serviceName: "apim",
        apiId: "echo-api",
        ifMatch: "*",
      },
      { body: { properties: { displayName: "Echo" } } }
    );

    const call = calls[0];
    expect(call?.method).toBe("PATCH");
    expect(call?.url.pathname).toBe(`${SCOPE}/apis/echo-api`);
    expect(call?.headers.get("If-Match")).toBe("*");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(call?.body).toBe(JSON.stringify({ properties: { displayName: "Echo" } }));
  });

  test("returns the ETag envelope of a HEAD operation", async () => {
    const { fetch } = mockFetch([() => new Response(null, { status: 200, headers: { ETag: 'W/"abc"' } })]);
    const client = new OrchidClient({ fetch });
    const tag = await client.invoke<"Api_GetEntityTag", { etag: string | null }>("Api_GetEntityTag", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      serviceName: "apim",
      apiId: "echo-api",
    });
    expect(tag.etag).toBe('W/"abc"');
  });

  test("retries a 429 honouring Retry-After then succeeds", async () => {
    const { fetch, calls } = mockFetch([
      () => new Response("throttled", { status: 429, headers: { "Retry-After": "0" } }),
      json(200, { name: "echo-api" }),
    ]);
    const client = new OrchidClient({ fetch, baseDelayMs: 1 });
    const api = await client.invoke<"Api_Get", { name: string }>("Api_Get", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      serviceName: "apim",
      apiId: "echo-api",
    });
    expect(api.name).toBe("echo-api");
    expect(calls).toHaveLength(2);
  });

  test("throws ApiError for a non-retryable failure", async () => {
    const { fetch } = mockFetch([json(404, { error: { code: "NotFound" } })]);
    const client = new OrchidClient({ fetch });
    let caught: unknown = null;
    try {
      await client.invoke("Api_Get", {
        subscriptionId: "sub",
        resourceGroupName: "rg",
        serviceName: "apim",
        apiId: "missing",
      });
    } catch (error) {
      caught = error;
    }
    expect(caught instanceof ApiError).toBe(true);
    expect((caught as ApiError).status).toBe(404);
  });

  test("follows nextLink across pages with listAll", async () => {
    const { fetch, calls } = mockFetch([
      json(200, { value: [{ name: "a" }], nextLink: `${BASE_URL}${SCOPE}/apis?$skip=1` }),
      json(200, { value: [{ name: "b" }] }),
    ]);
    const client = new OrchidClient({ fetch });
    const items = await client.listAll<"Api_ListByService", { name: string }>("Api_ListByService", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      serviceName: "apim",
    });
    expect(items.map((item) => item.name)).toEqual(["a", "b"]);
    expect(calls).toHaveLength(2);
  });

  test("rejects path traversal in a path parameter", async () => {
    const { fetch, calls } = mockFetch([]);
    const client = new OrchidClient({ fetch });
    await expect(
      client.invoke("Api_Get", {
        subscriptionId: "sub",
        resourceGroupName: "rg",
        serviceName: "apim",
        apiId: "../../secrets",
      })
    ).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("blocks a nextLink pointing to a foreign origin", async () => {
    const { fetch } = mockFetch([json(200, { value: [], nextLink: "https://attacker.example/steal" })]);
    const client = new OrchidClient({ fetch });
    await expect(
      client.listAll("Api_ListByService", {
        subscriptionId: "sub",
        resourceGroupName: "rg",
        serviceName: "apim",
      })
    ).rejects.toThrow("URL origin mismatch (SSRF blocked)");
  });
});

describe("MCP server", () => {
  test("lists every tool and executes a tool handler against the SDK", async () => {
    const { fetch, calls } = mockFetch([json(200, { name: "echo-api" })]);
    const client = new OrchidClient({ fetch });
    const server = createMcpServer(client);
    expect(server.listTools().length).toBe(SDK_ENDPOINTS.length);
    const result = await server.callTool("api_get", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      serviceName: "apim",
      apiId: "echo-api",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ name: "echo-api" }));
    expect(calls[0]?.url.pathname).toBe(`${SCOPE}/apis/echo-api`);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2019-01-01");
  });

  test("forwards query and header fields through the tool handler", async () => {
    const { fetch, calls } = mockFetch([() => new Response(null, { status: 204 })]);
    const client = new OrchidClient({ fetch });
    const server = createMcpServer(client);
    const result = await server.callTool("api_delete", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      serviceName: "apim",
      apiId: "echo-api",
      ifMatch: "*",
      deleteRevisions: true,
      apiVersion: "2019-01-01",
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.url.searchParams.get("deleteRevisions")).toBe("true");
  });

  test("returns a validation error for an invalid tool input", async () => {
    const result = await MCP_SERVER.callTool("api_get", { subscriptionId: "sub" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("Invalid input:")).toBe(true);
  });

  test("reports an unknown tool", async () => {
    const result = await MCP_SERVER.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
  });

  test("surfaces the API error status through the tool result", async () => {
    const { fetch } = mockFetch([json(403, { error: { code: "Forbidden" } })]);
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("api_delete", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      serviceName: "apim",
      apiId: "echo-api",
      ifMatch: "*",
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("403:")).toBe(true);
    expect(MCP_SERVER.name).toContain("2019-01-01");
  });
});
