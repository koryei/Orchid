import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface RecordedRequest {
  method: string;
  url: URL;
  headers: Headers;
  body: string | null;
}

type Responder = (request: RecordedRequest, call: number) => Response;

interface MockServer {
  baseUrl: string;
  calls: RecordedRequest[];
  stop: () => void;
}

const running: MockServer[] = [];

function startServer(responder: Responder): MockServer {
  const calls: RecordedRequest[] = [];
  const server = Bun.serve({
    port: 0,
    async fetch(request: Request): Promise<Response> {
      const method = request.method.toUpperCase();
      const body = method === "GET" || method === "HEAD" ? null : await request.text();
      const recorded: RecordedRequest = {
        method,
        url: new URL(request.url),
        headers: request.headers,
        body,
      };
      calls.push(recorded);
      return responder(recorded, calls.length);
    },
  });
  const mock: MockServer = {
    baseUrl: `http://127.0.0.1:${server.port}`,
    calls,
    stop: () => {
      server.stop(true);
    },
  };
  running.push(mock);
  return mock;
}

afterEach(() => {
  while (running.length > 0) {
    running.pop()?.stop();
  }
});

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";
const RESOURCE_GROUP = "orchid-rg";
const SERVICE_NAME = "orchid-apim";
const REVISION_ID = "rev-1";

const SERVICE_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  serviceName: SERVICE_NAME,
} as const;

const REVISION_PARAMS = { ...SERVICE_PARAMS, portalRevisionId: REVISION_ID } as const;

const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const REVISIONS_TEMPLATE = `${SERVICE_TEMPLATE}/portalRevisions`;
const REVISION_TEMPLATE = `${REVISIONS_TEMPLATE}/{portalRevisionId}`;

const SERVICE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}`;
const REVISIONS_PATH = `${SERVICE_PATH}/portalRevisions`;
const REVISION_PATH = `${REVISIONS_PATH}/${REVISION_ID}`;

const REVISION = {
  id: REVISION_PATH,
  name: REVISION_ID,
  type: "Microsoft.ApiManagement/service/portalRevisions",
  properties: { description: "first publication", isCurrent: true, status: "completed" },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${REVISIONS_TEMPLATE}`,
      `HEAD ${REVISION_TEMPLATE}`,
      `GET ${REVISION_TEMPLATE}`,
      `PUT ${REVISION_TEMPLATE}`,
      `PATCH ${REVISION_TEMPLATE}`,
    ]);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("portalRevisionListByService sends paging query params and auth headers", async () => {
    const server = startServer(() => json({ value: [REVISION], nextLink: "next" }));
    const client = new OrchidClient({ baseUrl: server.baseUrl, accessToken: "token-123" });
    const result = await client.portalRevisionListByService({ ...SERVICE_PARAMS, top: 5, skip: 0, filter: "name eq 'a'" });

    expect(result.nextLink).toBe("next");
    expect(server.calls).toHaveLength(1);
    const call = server.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url.pathname).toBe(REVISIONS_PATH);
    expect(call?.url.searchParams.get("api-version")).toBe("2023-05-01-preview");
    expect(call?.url.searchParams.get("$top")).toBe("5");
    expect(call?.url.searchParams.get("$skip")).toBe("0");
    expect(call?.url.searchParams.get("$filter")).toBe("name eq 'a'");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("omits paging parameters that were not supplied", async () => {
    const server = startServer(() => json({ value: [] }));
    const client = new OrchidClient({ baseUrl: server.baseUrl });
    await client.portalRevisionListByService(SERVICE_PARAMS);

    const url = server.calls[0]?.url;
    expect(url?.searchParams.has("$top")).toBe(false);
    expect(url?.searchParams.has("$skip")).toBe(false);
    expect(url?.searchParams.has("$filter")).toBe(false);
    expect(server.calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("portalRevisionGetEntityTag returns the ETag header from a HEAD request", async () => {
    const server = startServer(() => new Response(null, { status: 200, headers: { ETag: "\"abc123\"" } }));
    const client = new OrchidClient({ baseUrl: server.baseUrl });
    const tag = await client.portalRevisionGetEntityTag(REVISION_PARAMS);

    expect(tag.etag).toBe("\"abc123\"");
    expect(server.calls[0]?.method).toBe("HEAD");
    expect(server.calls[0]?.url.pathname).toBe(REVISION_PATH);
  });

  test("portalRevisionCreateOrUpdate PUTs the JSON body", async () => {
    const server = startServer(() => json(REVISION, 201));
    const client = new OrchidClient({ baseUrl: server.baseUrl });
    const created = await client.portalRevisionCreateOrUpdate(REVISION_PARAMS, { properties: { description: "first publication" } });

    expect(created.name).toBe(REVISION_ID);
    const call = server.calls[0];
    expect(call?.method).toBe("PUT");
    expect(call?.url.pathname).toBe(REVISION_PATH);
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ properties: { description: "first publication" } });
  });

  test("portalRevisionUpdate sends the If-Match precondition", async () => {
    const server = startServer(() => json(REVISION));
    const client = createClient({ baseUrl: server.baseUrl });
    const updated = await client.portalRevisionUpdate(REVISION_PARAMS, { properties: { isCurrent: true } }, { ifMatch: "\"etag-1\"" });

    expect(updated.properties?.isCurrent).toBe(true);
    expect(server.calls[0]?.method).toBe("PATCH");
    expect(server.calls[0]?.headers.get("If-Match")).toBe("\"etag-1\"");
  });

  test("retries 429 honouring Retry-After and then succeeds", async () => {
    const server = startServer((_request, call) =>
      call === 1 ? json({ code: "TooManyRequests", message: "slow down" }, 429, { "Retry-After": "0" }) : json(REVISION)
    );
    const client = new OrchidClient({ baseUrl: server.baseUrl, baseDelayMs: 1, maxRetries: 2 });
    const revision = await client.portalRevisionGet(REVISION_PARAMS);

    expect(revision.name).toBe(REVISION_ID);
    expect(server.calls).toHaveLength(2);
  });

  test("surfaces ApiError with the parsed body when retries are exhausted", async () => {
    const server = startServer(() => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const client = new OrchidClient({ baseUrl: server.baseUrl, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.portalRevisionGet(REVISION_PARAMS).catch((err: unknown) => err);

    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable", message: "down" });
    }
    expect(server.calls).toHaveLength(2);
  });

  test("does not retry 404 and rejects malformed JSON on success", async () => {
    const notFound = startServer(() => json({ code: "NotFound", message: "missing" }, 404));
    const client = new OrchidClient({ baseUrl: notFound.baseUrl, maxRetries: 3 });
    await expect(client.portalRevisionGet(REVISION_PARAMS)).rejects.toThrow("HTTP 404");
    expect(notFound.calls).toHaveLength(1);

    const malformed = startServer(() => new Response("{not-json", { status: 200 }));
    const second = new OrchidClient({ baseUrl: malformed.baseUrl, maxRetries: 0 });
    await expect(second.portalRevisionGet(REVISION_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal and missing path parameters", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl(REVISION_TEMPLATE, { ...REVISION_PARAMS, portalRevisionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl(REVISION_TEMPLATE, SERVICE_PARAMS)).toThrow("Missing required path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(REVISIONS_TEMPLATE)).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${REVISIONS_TEMPLATE}`,
      `HEAD ${REVISION_TEMPLATE}`,
      `GET ${REVISION_TEMPLATE}`,
      `PUT ${REVISION_TEMPLATE}`,
      `PATCH ${REVISION_TEMPLATE}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("portal_revision_get handler executes the SDK call against the mock server", async () => {
    const server = startServer(() => json(REVISION));
    const tools = createMcpTools(new OrchidClient({ baseUrl: server.baseUrl }));
    const tool = tools.find((entry) => entry.name === "portal_revision_get");
    if (!tool) {
      throw new Error("portal_revision_get tool missing");
    }
    const result = await tool.handler(REVISION_PARAMS);

    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(REVISION));
    expect(server.calls[0]?.url.pathname).toBe(REVISION_PATH);
  });

  test("validates input and reports HTTP failures for portal_revision_update", async () => {
    const server = startServer(() => json({ code: "NotFound", message: "missing" }, 404));
    const mcp = createMcpServer(new OrchidClient({ baseUrl: server.baseUrl }));

    const invalid = await mcp.callTool("portal_revision_update", { ...REVISION_PARAMS, body: {} });
    expect(invalid.isError).toBe(true);

    const failure = await mcp.callTool("portal_revision_update", { ...REVISION_PARAMS, ifMatch: "\"e\"", body: {} });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = startServer(() => json({ value: [] }));
    const mcp = createMcpServer(new OrchidClient({ baseUrl: server.baseUrl }));

    const result = await mcp.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(mcp.listTools()).toHaveLength(SDK_ENDPOINTS.length);

    const listed = await mcp.callTool("portal_revision_list_by_service", SERVICE_PARAMS);
    expect(listed.isError).toBeUndefined();
    expect(server.calls[0]?.url.pathname).toBe(REVISIONS_PATH);
  });
});
