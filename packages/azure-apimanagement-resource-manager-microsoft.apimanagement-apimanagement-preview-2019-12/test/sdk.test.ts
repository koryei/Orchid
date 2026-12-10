import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ApiManagementClient,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const sub = "0000-1111";
const rg = "orchid-rg";
const svc = "orchid-apim";
const diag = "applicationinsights";

const serviceTemplate =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/diagnostics";
const entityTemplate = `${serviceTemplate}/{diagnosticId}`;
const servicePath = `/subscriptions/${sub}/resourceGroups/${rg}/providers/Microsoft.ApiManagement/service/${svc}/diagnostics`;
const entityPath = `${servicePath}/${diag}`;

const pathParams = { subscriptionId: sub, resourceGroupName: rg, serviceName: svc };
const entityParams = { ...pathParams, diagnosticId: diag };

const diagnostic = {
  id: entityPath,
  name: diag,
  type: "Microsoft.ApiManagement/service/diagnostics",
  properties: { loggerId: "/loggers/appinsights", sampling: { samplingType: "fixed", samplingCounter: 100 } },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${serviceTemplate}`,
      `HEAD ${entityTemplate}`,
      `GET ${entityTemplate}`,
      `PUT ${entityTemplate}`,
      `PATCH ${entityTemplate}`,
      `DELETE ${entityTemplate}`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.startsWith("Diagnostic_"))).toBe(true);
  });
});

describe("ApiManagementClient", () => {
  test("listDiagnostics sends api-version, OData paging and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [diagnostic], nextLink: "next" }));
    const client = new ApiManagementClient({ fetch, token: "tok" });
    const page = await client.listDiagnostics({
      ...pathParams,
      filter: "name eq 'applicationinsights'",
      top: 10,
      skip: 5,
    });
    expect(page.value?.[0]?.name).toBe(diag);
    expect(page.nextLink).toBe("next");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(servicePath);
    expect(url.searchParams.get("api-version")).toBe("2019-12-01-preview");
    expect(url.searchParams.get("$filter")).toBe("name eq 'applicationinsights'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getDiagnosticEntityTag issues a HEAD request and returns the ETag header", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: '"AAAAAAAANSU="' } })
    );
    const client = createClient({ fetch });
    const etag = await client.getDiagnosticEntityTag(entityParams);
    expect(etag).toBe('"AAAAAAAANSU="');
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(entityPath);
  });

  test("getDiagnostic decodes the JSON entity", async () => {
    const { fetch, calls } = mockFetch(() => json(diagnostic));
    const client = new ApiManagementClient({ fetch });
    const result = await client.getDiagnostic(entityParams);
    expect(result.properties?.loggerId).toBe("/loggers/appinsights");
    expect(calls[0]?.method).toBe("GET");
  });

  test("createOrUpdateDiagnostic PUTs the JSON body with optional If-Match", async () => {
    const { fetch, calls } = mockFetch(() => json(diagnostic, 201, { ETag: '"v2"' }));
    const client = new ApiManagementClient({ fetch });
    const created = await client.createOrUpdateDiagnostic(
      { ...entityParams, ifMatch: '"v1"' },
      { properties: { loggerId: "/loggers/appinsights" } }
    );
    expect(created.name).toBe(diag);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe('"v1"');
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { loggerId: "/loggers/appinsights" } });
  });

  test("updateDiagnostic PATCHes and resolves void on 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new ApiManagementClient({ fetch });
    await expect(
      client.updateDiagnostic({ ...entityParams, ifMatch: '"v2"' }, { properties: { alwaysLog: "allErrors" } })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe('"v2"');
  });

  test("deleteDiagnostic DELETEs and resolves void on 200", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new ApiManagementClient({ fetch });
    await expect(client.deleteDiagnostic({ ...entityParams, ifMatch: '"v2"' })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new ApiManagementClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listDiagnostics(pathParams)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError with the parsed body when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new ApiManagementClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getDiagnostic(entityParams).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new ApiManagementClient({ fetch, maxRetries: 3 });
    await expect(client.getDiagnostic(entityParams)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new ApiManagementClient({ fetch, maxRetries: 0 });
    await expect(client.getDiagnostic(entityParams)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new ApiManagementClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getDiagnostic(entityParams, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-HTTP base URLs and keeps requests on the configured origin", () => {
    expect(() => new ApiManagementClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    const url = new ApiManagementClient({ baseUrl: "https://management.azure.com" }).buildUrl("/subscriptions");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions");
  });

  test("rejects CRLF header injection and path traversal parameters", async () => {
    const { fetch } = mockFetch(() => json(diagnostic));
    const client = new ApiManagementClient({ fetch, headers: { "X-Trace": "a\r\nb" } });
    await expect(client.getDiagnostic(entityParams)).rejects.toThrow("Invalid CRLF sequence");
    const clean = new ApiManagementClient({ fetch });
    await expect(clean.getDiagnostic({ ...entityParams, diagnosticId: "../secrets" })).rejects.toThrow(
      "Invalid path parameter"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${serviceTemplate}`,
      `HEAD ${entityTemplate}`,
      `GET ${entityTemplate}`,
      `PUT ${entityTemplate}`,
      `PATCH ${entityTemplate}`,
      `DELETE ${entityTemplate}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.operationId.length).toBeGreaterThan(0);
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("diagnostic_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(diagnostic));
    const tool = createMcpTools(new ApiManagementClient({ fetch })).find((t) => t.name === "diagnostic_get");
    if (!tool) {
      throw new Error("diagnostic_get tool missing");
    }
    const result = await tool.handler(entityParams);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(diagnostic);
  });

  test("diagnostic_list_by_service forwards paging parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new ApiManagementClient({ fetch }));
    const result = await server.callTool("diagnostic_list_by_service", { ...pathParams, top: 3 });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("3");
  });

  test("diagnostic_create_or_update sends the payload and diagnostic_update needs If-Match", async () => {
    const { fetch, calls } = mockFetch(() => json(diagnostic, 200));
    const server = createMcpServer(new ApiManagementClient({ fetch }));
    const created = await server.callTool("diagnostic_create_or_update", {
      ...entityParams,
      body: { properties: { loggerId: "/loggers/appinsights" } },
    });
    expect(created.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    const invalid = await server.callTool("diagnostic_update", { ...entityParams, body: {} });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(1);
  });

  test("diagnostic_get_entity_tag and diagnostic_delete handlers reach the API", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "HEAD"
        ? new Response(null, { status: 200, headers: { ETag: '"tag"' } })
        : new Response(null, { status: 204 })
    );
    const tools = createMcpTools(new ApiManagementClient({ fetch }));
    const head = tools.find((t) => t.name === "diagnostic_get_entity_tag");
    const del = tools.find((t) => t.name === "diagnostic_delete");
    if (!head || !del) {
      throw new Error("expected tools missing");
    }
    const headResult = await head.handler(entityParams);
    expect(headResult.content[0]?.text).toBe('"tag"');
    const deleteResult = await del.handler({ ...entityParams, ifMatch: '"tag"' });
    expect(deleteResult.isError).toBeUndefined();
    expect(calls.map((c) => c.method)).toEqual(["HEAD", "DELETE"]);
  });

  test("HTTP failures and unknown tools become error results", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new ApiManagementClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("diagnostic_get", entityParams);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
