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
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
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

const scope = {
  subscriptionId: "00000000-0000-0000-0000-000000000000",
  resourceGroupName: "rg-orchid",
  serviceName: "apim-orchid",
};

const revisionScope = { ...scope, portalRevisionId: "rev-1" };

const prefix =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalRevisions";
const itemPath = `${prefix}/{portalRevisionId}`;

const EXPECTED_OPERATIONS = [
  `GET ${prefix}`,
  `HEAD ${itemPath}`,
  `GET ${itemPath}`,
  `PUT ${itemPath}`,
  `PATCH ${itemPath}`,
];

const resolvedCollection =
  "/subscriptions/00000000-0000-0000-0000-000000000000/resourceGroups/rg-orchid/providers/Microsoft.ApiManagement/service/apim-orchid/portalRevisions";
const resolvedItem = `${resolvedCollection}/rev-1`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(EXPECTED_OPERATIONS);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual([
      "PortalRevision_ListByService",
      "PortalRevision_GetEntityTag",
      "PortalRevision_Get",
      "PortalRevision_CreateOrUpdate",
      "PortalRevision_Update",
    ]);
  });
});

describe("OrchidClient", () => {
  test("listPortalRevisions forwards filter, top and skip as OData query params", async () => {
    const payload = { value: [{ id: "rev-1", properties: { isCurrent: true } }], count: 1 };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.listPortalRevisions({
      ...scope,
      filter: "isCurrent eq true",
      top: 10,
      skip: 5,
    });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(resolvedCollection);
    expect(url.searchParams.get("$filter")).toBe("isCurrent eq true");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(url.searchParams.get("api-version")).toBe("2021-01-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getPortalRevisionEntityTag returns the ETag header from a HEAD request", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: "\"abc123\"" } })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.getPortalRevisionEntityTag(revisionScope);
    expect(result).toEqual({ etag: "\"abc123\"", status: 200 });
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(resolvedItem);
  });

  test("getPortalRevision decodes the revision contract and sends the bearer token", async () => {
    const revision = { id: "rev-1", properties: { description: "first", isCurrent: false } };
    const { fetch, calls } = mockFetch(() => json(revision));
    const client = new OrchidClient({ fetch, accessToken: "secret-token" });
    await expect(client.getPortalRevision(revisionScope)).resolves.toEqual(revision);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("createOrUpdatePortalRevision sends a JSON body with PUT", async () => {
    const created = { id: "rev-1", properties: { description: "portal publish" } };
    const { fetch, calls } = mockFetch(() => json(created, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdatePortalRevision(revisionScope, {
      properties: { description: "portal publish" },
    });
    expect(result).toEqual(created);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { description: "portal publish" },
    });
  });

  test("updatePortalRevision sends the If-Match conditional header with PATCH", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "rev-1" }, 200));
    const client = new OrchidClient({ fetch });
    await client.updatePortalRevision(
      revisionScope,
      { properties: { isCurrent: true } },
      { ifMatch: "\"abc123\"" }
    );
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("\"abc123\"");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listPortalRevisions(scope)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getPortalRevision(revisionScope).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listPortalRevisions(scope)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getPortalRevision(revisionScope)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listPortalRevisions(scope, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects non-http base URLs but accepts the Azure management host", () => {
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/portalRevisions")
    ).toThrow("Unsupported protocol");
    expect(() =>
      new OrchidClient({ baseUrl: "https://management.azure.com" }).buildUrl(
        "/subscriptions/{subscriptionId}",
        { subscriptionId: "sub" }
      )
    ).not.toThrow();
  });

  test("requires every path parameter to be present", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/portalRevisions", {})
    ).toThrow("Missing path parameter: subscriptionId");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(EXPECTED_OPERATIONS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("portal_revision_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ id: "rev-1", properties: { isCurrent: true } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "portal_revision_get");
    if (!tool) {
      throw new Error("portal_revision_get tool missing");
    }
    const result = await tool.handler(revisionScope);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      id: "rev-1",
      properties: { isCurrent: true },
    });
  });

  test("portal_revision_update validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "PreconditionFailed" } }, 412));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("portal_revision_update", revisionScope);
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("portal_revision_update", {
      ...revisionScope,
      ifMatch: "\"abc123\"",
      properties: { isCurrent: true },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("412:")).toBe(true);
  });

  test("portal_revision_list_by_service rejects invalid paging input", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("portal_revision_list_by_service", { ...scope, top: -1 });
    expect(result.isError).toBe(true);
  });

  test("unknown tools return an error result and every operation is listed", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
