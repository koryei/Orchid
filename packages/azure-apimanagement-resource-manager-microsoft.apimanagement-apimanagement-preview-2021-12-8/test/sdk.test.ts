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

const scope = { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "apim-1" };
const basePath = "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1";
const listTemplate =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/diagnostics";
const itemTemplate = `${listTemplate}/{diagnosticId}`;
const diagnostic = { id: "applicationinsights", properties: { enabled: true } };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${listTemplate}`,
      `HEAD ${itemTemplate}`,
      `GET ${itemTemplate}`,
      `PUT ${itemTemplate}`,
      `PATCH ${itemTemplate}`,
      `DELETE ${itemTemplate}`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("diagnosticListByService sends $filter/$top/$skip and api-version", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ value: [diagnostic], nextLink: "https://management.azure.com/next" }, 200, { ETag: "etag-1" })
    );
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.diagnosticListByService({ ...scope, filter: "name eq 'a'", top: 5, skip: 2 });
    expect(result.status).toBe(200);
    expect(result.etag).toBe("etag-1");
    expect(result.data).toEqual({ value: [diagnostic], nextLink: "https://management.azure.com/next" });
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${basePath}/diagnostics`);
    expect(url.searchParams.get("$filter")).toBe("name eq 'a'");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$skip")).toBe("2");
    expect(url.searchParams.get("api-version")).toBe("2021-12-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("diagnosticGetEntityTag issues a HEAD request and reads the ETag", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: "etag-2" } }));
    const client = createClient({ fetch });
    const result = await client.diagnosticGetEntityTag({ ...scope, diagnosticId: "applicationinsights" });
    expect(result.status).toBe(200);
    expect(result.etag).toBe("etag-2");
    expect(result.data).toBeUndefined();
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${basePath}/diagnostics/applicationinsights`);
  });

  test("diagnosticGet returns the diagnostic contract", async () => {
    const { fetch, calls } = mockFetch(() => json(diagnostic));
    const client = new OrchidClient({ fetch });
    const result = await client.diagnosticGet({ ...scope, diagnosticId: "applicationinsights" });
    expect(result.data).toEqual(diagnostic);
    expect(calls[0]?.method).toBe("GET");
  });

  test("diagnosticCreateOrUpdate sends JSON body and If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => json(diagnostic, 201, { ETag: "etag-3" }));
    const client = new OrchidClient({ fetch });
    const result = await client.diagnosticCreateOrUpdate({
      ...scope,
      diagnosticId: "applicationinsights",
      body: diagnostic,
      ifMatch: "etag-old",
    });
    expect(result.status).toBe(201);
    expect(result.etag).toBe("etag-3");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-old");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual(diagnostic);
  });

  test("diagnosticUpdate uses PATCH with a required If-Match", async () => {
    const { fetch, calls } = mockFetch(() => json(diagnostic));
    const client = new OrchidClient({ fetch });
    await client.diagnosticUpdate({
      ...scope,
      diagnosticId: "applicationinsights",
      body: { properties: { enabled: false } },
      ifMatch: "*",
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("diagnosticDelete returns an empty result for 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.diagnosticDelete({ ...scope, diagnosticId: "applicationinsights", ifMatch: "etag-4" });
    expect(result.status).toBe(204);
    expect(result.data).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-4");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(diagnostic)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.diagnosticGet({ ...scope, diagnosticId: "x" })).resolves.toMatchObject({ status: 200 });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.diagnosticGet({ ...scope, diagnosticId: "x" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.diagnosticGet({ ...scope, diagnosticId: "x" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.diagnosticGet({ ...scope, diagnosticId: "x" })).rejects.toThrow("Malformed JSON response");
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
      client.diagnosticGet({ ...scope, diagnosticId: "x" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and path traversal segments", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/diagnostics")).toThrow("Unsupported protocol");
    expect(() => client.diagnosticGet({ ...scope, diagnosticId: "../secrets" })).toThrow("forbidden character");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${listTemplate}`,
      `HEAD ${itemTemplate}`,
      `GET ${itemTemplate}`,
      `PUT ${itemTemplate}`,
      `PATCH ${itemTemplate}`,
      `DELETE ${itemTemplate}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("diagnostic_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(diagnostic, 200, { ETag: "etag-5" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "diagnostic_get");
    if (!tool) {
      throw new Error("diagnostic_get tool missing");
    }
    const result = await tool.handler({ ...scope, diagnosticId: "applicationinsights" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      status: 200,
      etag: "etag-5",
      body: diagnostic,
    });
    expect(calls[0]?.method).toBe("GET");
  });

  test("diagnostic_create_or_update handler validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad request" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("diagnostic_create_or_update", { ...scope, diagnosticId: "a" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text.startsWith("Invalid input:")).toBe(true);
    const failure = await server.callTool("diagnostic_create_or_update", {
      ...scope,
      diagnosticId: "a",
      body: { properties: {} },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("diagnostic_delete handler forwards If-Match and returns a status envelope", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("diagnostic_delete", {
      ...scope,
      diagnosticId: "applicationinsights",
      ifMatch: "etag-6",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ status: 200 });
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-6");
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
    expect(server.name).toContain("azure-apimanagement");
    expect(server.version).toBe("0.0.1");
  });
});
