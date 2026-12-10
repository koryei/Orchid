import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type DiagnosticContract,
  type DiagnosticList,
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

const DIAGNOSTICS =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1/diagnostics";
const DIAGNOSTIC = `${DIAGNOSTICS}/applicationinsights`;
const DIAGNOSTICS_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/diagnostics";
const DIAGNOSTIC_TEMPLATE = `${DIAGNOSTICS_TEMPLATE}/{diagnosticId}`;

const SAMPLE_DIAGNOSTIC: DiagnosticContract = {
  id: DIAGNOSTIC,
  name: "applicationinsights",
  type: "Microsoft.ApiManagement/service/diagnostics",
  properties: {
    alwaysLog: "allErrors",
    backend: {
      request: { body: { bytes: 512 }, headers: ["Content-type"] },
      response: { body: { bytes: 512 }, headers: ["Content-type"] },
    },
    frontend: {
      request: { body: { bytes: 512 }, headers: ["Content-type"] },
      response: { body: { bytes: 512 }, headers: ["Content-type"] },
    },
    loggerId: "/loggers/applicationinsights",
    sampling: { percentage: 50, samplingType: "fixed" },
  },
};

const SAMPLE_PAGE: DiagnosticList = { nextLink: "", value: [SAMPLE_DIAGNOSTIC] };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${DIAGNOSTICS_TEMPLATE}`,
      `DELETE ${DIAGNOSTIC_TEMPLATE}`,
      `GET ${DIAGNOSTIC_TEMPLATE}`,
      `HEAD ${DIAGNOSTIC_TEMPLATE}`,
      `PATCH ${DIAGNOSTIC_TEMPLATE}`,
      `PUT ${DIAGNOSTIC_TEMPLATE}`,
    ]);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual([
      "Diagnostic_ListByService",
      "Diagnostic_Delete",
      "Diagnostic_Get",
      "Diagnostic_GetEntityTag",
      "Diagnostic_Update",
      "Diagnostic_CreateOrUpdate",
    ]);
  });
});

describe("OrchidClient", () => {
  test("diagnosticListByService decodes the page and sends auth headers", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_PAGE));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", accessToken: "token-abc" });
    const page = await client.diagnosticListByService({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
    });
    expect(page).toEqual(SAMPLE_PAGE);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(DIAGNOSTICS);
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
  });

  test("diagnosticListByService forwards $filter, $top and $skip", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, subscriptionId: "subid" });
    await client.diagnosticListByService({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      filter: "name eq 'applicationinsights'",
      top: 10,
      skip: 5,
      apiVersion: "2018-06-01-preview",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("name eq 'applicationinsights'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
  });

  test("diagnosticGet returns the entity and encodes path segments", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_DIAGNOSTIC));
    const client = new OrchidClient({ fetch, subscriptionId: "s/1" });
    const diag = await client.diagnosticGet({
      resourceGroupName: "rg one",
      serviceName: "svc",
      diagnosticId: "applicationinsights",
    });
    expect(diag).toEqual(SAMPLE_DIAGNOSTIC);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toContain("/subscriptions/s%2F1/resourceGroups/rg%20one/");
    expect(url.pathname.endsWith("/diagnostics/applicationinsights")).toBe(true);
  });

  test("diagnosticGetEntityTag issues HEAD and reads the ETag header", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: 'W/"etag-42"' } })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const etag = await client.diagnosticGetEntityTag({
      resourceGroupName: "rg1",
      serviceName: "svc",
      diagnosticId: "applicationinsights",
    });
    expect(etag).toBe('W/"etag-42"');
    expect(calls[0]?.method).toBe("HEAD");
  });

  test("diagnosticCreateOrUpdate sends the body and If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_DIAGNOSTIC, 201));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const created = await client.diagnosticCreateOrUpdate({
      resourceGroupName: "rg1",
      serviceName: "svc",
      diagnosticId: "applicationinsights",
      ifMatch: "*",
      body: {
        properties: { loggerId: "/loggers/applicationinsights", sampling: { percentage: 50 } },
      },
    });
    expect(created).toEqual(SAMPLE_DIAGNOSTIC);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { loggerId: "/loggers/applicationinsights", sampling: { percentage: 50 } },
    });
  });

  test("diagnosticUpdate sends PATCH with If-Match and returns the status", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const status = await client.diagnosticUpdate({
      resourceGroupName: "rg1",
      serviceName: "svc",
      diagnosticId: "applicationinsights",
      ifMatch: "*",
      body: { properties: { loggerId: "/loggers/azuremonitor" } },
    });
    expect(status).toBe(204);
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { loggerId: "/loggers/azuremonitor" },
    });
  });

  test("diagnosticDelete returns the status code", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const status = await client.diagnosticDelete({
      resourceGroupName: "rg1",
      serviceName: "svc",
      diagnosticId: "applicationinsights",
      ifMatch: "*",
    });
    expect(status).toBe(200);
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SAMPLE_PAGE)
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 2 });
    const page = await client.diagnosticListByService({ resourceGroupName: "rg1", serviceName: "svc" });
    expect(page).toEqual(SAMPLE_PAGE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .diagnosticGet({ resourceGroupName: "rg1", serviceName: "svc", diagnosticId: "d1" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 3 });
    await expect(
      client.diagnosticGet({ resourceGroupName: "rg1", serviceName: "svc", diagnosticId: "d1" })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 0 });
    await expect(
      client.diagnosticListByService({ resourceGroupName: "rg1", serviceName: "svc" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: "subid", maxRetries: 0 });
    await expect(
      client.diagnosticListByService(
        { resourceGroupName: "rg1", serviceName: "svc" },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: "subid" });
    expect(() => client.buildUrl("/diagnostics")).toThrow("Unsupported protocol");

    const { fetch } = mockFetch(() => json({ value: [] }));
    const injected = new OrchidClient({
      fetch,
      subscriptionId: "subid",
      headers: { "X-Test": "value\r\nX-Evil: 1" },
      maxRetries: 0,
    });
    await expect(
      injected.diagnosticListByService({ resourceGroupName: "rg1", serviceName: "svc" })
    ).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${DIAGNOSTICS_TEMPLATE}`,
      `DELETE ${DIAGNOSTIC_TEMPLATE}`,
      `GET ${DIAGNOSTIC_TEMPLATE}`,
      `HEAD ${DIAGNOSTIC_TEMPLATE}`,
      `PATCH ${DIAGNOSTIC_TEMPLATE}`,
      `PUT ${DIAGNOSTIC_TEMPLATE}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("diagnostic_list_by_service handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(SAMPLE_PAGE));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const tool = tools.find((entry) => entry.name === "diagnostic_list_by_service");
    if (!tool) {
      throw new Error("diagnostic_list_by_service tool missing");
    }
    const result = await tool.handler({ resourceGroupName: "rg1", serviceName: "apimService1" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(SAMPLE_PAGE);
  });

  test("get, get_entity_tag, update, create_or_update and delete handlers run", async () => {
    const { fetch, calls } = mockFetch((_url, init) => {
      if (init?.method === "HEAD") {
        return new Response(null, { status: 200, headers: { ETag: "etag-7" } });
      }
      if (init?.method === "DELETE" || init?.method === "PATCH") {
        return new Response(null, { status: 204 });
      }
      return json(SAMPLE_DIAGNOSTIC);
    });
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const base = { resourceGroupName: "rg1", serviceName: "svc", diagnosticId: "applicationinsights" };
    const body = { properties: { loggerId: "/loggers/applicationinsights" } };

    const got = await server.callTool("diagnostic_get", base);
    expect(got.isError).toBeUndefined();
    expect(JSON.parse(got.content[0]?.text ?? "{}")).toEqual(SAMPLE_DIAGNOSTIC);

    const tag = await server.callTool("diagnostic_get_entity_tag", base);
    expect(JSON.parse(tag.content[0]?.text ?? "{}")).toEqual({ etag: "etag-7" });

    const put = await server.callTool("diagnostic_create_or_update", {
      ...base,
      ifMatch: "*",
      body,
    });
    expect(put.isError).toBeUndefined();
    expect(JSON.parse(put.content[0]?.text ?? "{}")).toEqual(SAMPLE_DIAGNOSTIC);

    const patch = await server.callTool("diagnostic_update", { ...base, ifMatch: "*", body });
    expect(JSON.parse(patch.content[0]?.text ?? "{}")).toEqual({ status: 204 });

    const del = await server.callTool("diagnostic_delete", { ...base, ifMatch: "*" });
    expect(JSON.parse(del.content[0]?.text ?? "{}")).toEqual({ status: 204 });

    expect(calls.map((call) => call.method)).toEqual(["GET", "HEAD", "PUT", "PATCH", "DELETE"]);
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const invalid = await server.callTool("diagnostic_get", {
      resourceGroupName: "",
      serviceName: "svc",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("diagnostic_get", {
      resourceGroupName: "rg1",
      serviceName: "svc",
      diagnosticId: "d1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
