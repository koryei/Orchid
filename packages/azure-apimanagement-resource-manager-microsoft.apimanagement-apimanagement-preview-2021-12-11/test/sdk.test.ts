import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const scope = { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "apim-1" };
const revision = { ...scope, portalRevisionId: "rev-1" };
const serviceTemplate =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalRevisions";
const servicePath =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/portalRevisions";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      `GET ${serviceTemplate}`,
      `HEAD ${serviceTemplate}/{portalRevisionId}`,
      `GET ${serviceTemplate}/{portalRevisionId}`,
      `PUT ${serviceTemplate}/{portalRevisionId}`,
      `PATCH ${serviceTemplate}/{portalRevisionId}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("portalRevisionListByService sends filter, paging and api-version", async () => {
    const payload = { value: [{ name: "rev-1", properties: { isCurrent: true } }], count: 1 };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, token: "tok-1" });
    const result = await client.portalRevisionListByService({
      ...scope,
      filter: "isCurrent eq true",
      top: 10,
      skip: 5,
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(servicePath);
    expect(url.searchParams.get("$filter")).toBe("isCurrent eq true");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(url.searchParams.get("api-version")).toBe("2021-12-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("portalRevisionGetEntityTag issues HEAD and returns the ETag", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: "W/\"etag-1\"" } })
    );
    const client = createClient({ fetch });
    const result = await client.portalRevisionGetEntityTag(revision);
    expect(result).toEqual({ etag: "W/\"etag-1\"" });
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${servicePath}/rev-1`);
  });

  test("portalRevisionGet decodes the revision contract", async () => {
    const contract = { id: "rev-1", name: "rev-1", properties: { description: "first", isCurrent: false } };
    const { fetch, calls } = mockFetch(() => json(contract));
    const client = new OrchidClient({ fetch });
    await expect(client.portalRevisionGet(revision)).resolves.toEqual(contract);
    expect(calls[0]?.method).toBe("GET");
  });

  test("portalRevisionCreateOrUpdate PUTs the JSON body", async () => {
    const body = { properties: { description: "new revision", isCurrent: true } };
    const { fetch, calls } = mockFetch(() => json({ id: "rev-1", ...body }, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.portalRevisionCreateOrUpdate(revision, body);
    expect(result.id).toBe("rev-1");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("portalRevisionUpdate requires If-Match and sends it", async () => {
    const body = { properties: { isCurrent: true } };
    const { fetch, calls } = mockFetch(() => json({ id: "rev-1" }));
    const client = new OrchidClient({ fetch });
    await client.portalRevisionUpdate({ ...revision, ifMatch: "W/\"etag-1\"" }, body);
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("W/\"etag-1\"");
    await expect(client.portalRevisionUpdate({ ...revision, ifMatch: "" }, body)).rejects.toThrow(
      "ifMatch is required"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.portalRevisionListByService(scope)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.portalRevisionGet(revision).catch((err: unknown) => err);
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
    await expect(client.portalRevisionGet(revision)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.portalRevisionGet(revision)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.portalRevisionListByService(scope, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects non-http protocols and missing path parameters", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/portalRevisions")).toThrow("Unsupported protocol");
    await expect(client.portalRevisionGet({ ...revision, subscriptionId: "" })).rejects.toThrow(
      "subscriptionId, resourceGroupName and serviceName are required"
    );
    await expect(client.portalRevisionGet({ ...revision, portalRevisionId: "" })).rejects.toThrow(
      "portalRevisionId is required"
    );
  });

  test("encodes path segments so traversal cannot escape the service scope", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.portalRevisionGet({ ...revision, portalRevisionId: "../../secrets" });
    const pathname = new URL(calls[0]?.url ?? "").pathname;
    expect(pathname.startsWith(servicePath)).toBe(true);
    expect(pathname).toBe(`${servicePath}/..%2F..%2Fsecrets`);
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "ok\r\nX-Evil: 1" } });
    await expect(client.portalRevisionGet(revision)).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      `GET ${serviceTemplate}`,
      `HEAD ${serviceTemplate}/{portalRevisionId}`,
      `GET ${serviceTemplate}/{portalRevisionId}`,
      `PUT ${serviceTemplate}/{portalRevisionId}`,
      `PATCH ${serviceTemplate}/{portalRevisionId}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("portal_revision_list_by_service handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "rev-1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "portal_revision_list_by_service");
    if (!tool) {
      throw new Error("portal_revision_list_by_service tool missing");
    }
    const result = await tool.handler(scope);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"rev-1"}]}');
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("portal_revision_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("portal_revision_get", revision);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("write tools forward their bodies to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "rev-1" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("portal_revision_create_or_update", {
      ...revision,
      body: { description: "created", isCurrent: true },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { description: "created", isCurrent: true },
    });

    const updated = await server.callTool("portal_revision_update", {
      ...revision,
      ifMatch: "W/\"etag-1\"",
      body: { isCurrent: true },
    });
    expect(updated.isError).toBeUndefined();
    expect(calls[1]?.method).toBe("PATCH");
    expect(calls[1]?.headers.get("If-Match")).toBe("W/\"etag-1\"");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
