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
  body: string | null;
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
      body: typeof init?.body === "string" ? init.body : null,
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

const scope = { resourceGroupName: "rg-orchid", serviceName: "apim-orchid" };
const revision = { ...scope, portalRevisionId: "rev-1" };
const templatePath =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalRevisions";
const resolvedPath =
  "/subscriptions/sub-1/resourceGroups/rg-orchid/providers/Microsoft.ApiManagement/service/apim-orchid/portalRevisions";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${templatePath}`,
      `HEAD ${templatePath}/{portalRevisionId}`,
      `GET ${templatePath}/{portalRevisionId}`,
      `PUT ${templatePath}/{portalRevisionId}`,
      `PATCH ${templatePath}/{portalRevisionId}`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listPortalRevisions builds the ARM URL with api-version and OData query", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ value: [{ name: "rev-1", properties: { isCurrent: true } }] })
    );
    const client = createClient({ fetch, subscriptionId: "sub-1", token: "tok" });
    const result = await client.listPortalRevisions({ ...scope, filter: "isCurrent eq true", top: 5, skip: 1 });
    expect(result.value).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(resolvedPath);
    expect(url.searchParams.get("api-version")).toBe("2022-09-01-preview");
    expect(url.searchParams.get("$filter")).toBe("isCurrent eq true");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$skip")).toBe("1");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getPortalRevisionEntityTag issues HEAD and returns the ETag header", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: '"abc123"' } })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1" });
    const etag = await client.getPortalRevisionEntityTag(revision);
    expect(etag).toBe('"abc123"');
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${resolvedPath}/rev-1`);
  });

  test("getPortalRevision decodes the revision contract", async () => {
    const payload = { name: "rev-1", properties: { description: "first", isCurrent: false } };
    const { fetch } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1" });
    await expect(client.getPortalRevision(revision)).resolves.toEqual(payload);
  });

  test("createOrUpdatePortalRevision sends a JSON PUT body", async () => {
    const body = { properties: { description: "publish" } };
    const { fetch, calls } = mockFetch(() => json({ name: "rev-1", ...body }, 201));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1" });
    const created = await client.createOrUpdatePortalRevision(revision, body);
    expect(created.name).toBe("rev-1");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify(body));
  });

  test("updatePortalRevision forwards If-Match and the patch payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "rev-1" }));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1" });
    await client.updatePortalRevision(revision, { properties: { isCurrent: true } }, '"etag-9"');
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe('"etag-9"');
    expect(calls[0]?.body).toBe(JSON.stringify({ properties: { isCurrent: true } }));
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: "slow down" }, 429, { "Retry-After": "0" })
        : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1", baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listPortalRevisions(scope)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting 503 retries", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1", baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listPortalRevisions(scope).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1", maxRetries: 3 });
    await expect(client.getPortalRevision(revision)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1", maxRetries: 0 });
    await expect(client.getPortalRevision(revision)).rejects.toThrow("Malformed JSON response");
  });

  test("tokenProvider supplies a fresh bearer token per request", async () => {
    let issued = 0;
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({
      fetch,
      subscriptionId: "sub-1",
      tokenProvider: () => {
        issued += 1;
        return `token-${issued}`;
      },
    });
    await client.listPortalRevisions(scope);
    await client.listPortalRevisions(scope);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("rejects path traversal values and cross-origin base URLs", () => {
    const client = new OrchidClient({ subscriptionId: "sub-1" });
    expect(() => client.getPortalRevision({ ...scope, portalRevisionId: "../secrets" })).toThrow(
      "Illegal path parameter"
    );
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      `GET ${templatePath}`,
      `HEAD ${templatePath}/{portalRevisionId}`,
      `GET ${templatePath}/{portalRevisionId}`,
      `PUT ${templatePath}/{portalRevisionId}`,
      `PATCH ${templatePath}/{portalRevisionId}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("portal_revision_list_by_service handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "rev-1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "sub-1" }));
    const tool = tools.find((entry) => entry.name === "portal_revision_list_by_service");
    if (!tool) {
      throw new Error("portal_revision_list_by_service tool missing");
    }
    const result = await tool.handler(scope);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [{ name: "rev-1" }] }));
  });

  test("portal_revision_create_or_update validates its payload schema", async () => {
    const { fetch } = mockFetch(() => json({ name: "rev-1" }, 201));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "sub-1" }));
    const invalid = await server.callTool("portal_revision_create_or_update", {
      ...revision,
      body: { properties: { status: "unknown" } },
    });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("portal_revision_create_or_update", {
      ...revision,
      body: { properties: { description: "publish" } },
    });
    expect(ok.isError).toBeUndefined();
  });

  test("portal_revision_update reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "precondition failed" }, 412));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "sub-1" }));
    const failure = await server.callTool("portal_revision_update", {
      ...revision,
      ifMatch: '"etag-1"',
      body: { properties: { isCurrent: true } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("412:")).toBe(true);
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch, subscriptionId: "sub-1" })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
