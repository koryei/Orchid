import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  CREATE_BODY,
  DATA_EXPORTS,
  DATA_EXPORT,
  DATA_EXPORT_PATH,
  DATA_EXPORT_TEMPLATE,
  DATA_EXPORTS_PATH,
  DATA_EXPORTS_TEMPLATE,
  EXPORT_NAME,
  EXPORT_PARAMS,
  RG,
  SUB_ID,
  WORKSPACE,
  WORKSPACE_PARAMS,
} from "./fixtures";

interface Recorded {
  url: URL;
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
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS).toHaveLength(4);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "DataExport_ListByWorkspace",
      "DataExport_Delete",
      "DataExport_Get",
      "DataExport_CreateOrUpdate",
    ]);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    expect(keys.has(`GET ${DATA_EXPORTS_TEMPLATE}`)).toBe(true);
    expect(keys.has(`DELETE ${DATA_EXPORT_TEMPLATE}`)).toBe(true);
    expect(keys.has(`GET ${DATA_EXPORT_TEMPLATE}`)).toBe(true);
    expect(keys.has(`PUT ${DATA_EXPORT_TEMPLATE}`)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("dataExportListByWorkspace hits the workspace dataExports path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(DATA_EXPORTS));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.dataExportListByWorkspace(WORKSPACE_PARAMS);
    expect(result).toEqual(DATA_EXPORTS);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(DATA_EXPORTS_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2019-08-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("dataExportGet and dataExportDelete use the data export scoped path", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 200 }) : json(DATA_EXPORT)
    );
    const client = createClient({ fetch, baseUrl: "https://management.azure.com/" });
    const details = await client.dataExportGet(EXPORT_PARAMS);
    expect(details.name).toBe(EXPORT_NAME);
    const deleted = await client.dataExportDelete(EXPORT_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "DELETE"]);
    expect(calls.map((call) => call.url.pathname)).toEqual([DATA_EXPORT_PATH, DATA_EXPORT_PATH]);
  });

  test("dataExportCreateOrUpdate sends a PUT with the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(DATA_EXPORT, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.dataExportCreateOrUpdate(EXPORT_PARAMS, CREATE_BODY);
    expect(created.name).toBe(EXPORT_NAME);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url.pathname).toBe(DATA_EXPORT_PATH);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CREATE_BODY);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429", message: "slow down" }, 429, { "Retry-After": "0" }) : json(DATA_EXPORT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.dataExportGet(EXPORT_PARAMS)).resolves.toEqual(DATA_EXPORT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.dataExportListByWorkspace(WORKSPACE_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.dataExportGet(EXPORT_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.dataExportListByWorkspace(WORKSPACE_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing params and non-http base URLs", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.OperationalInsights", {
        subscriptionId: "../other",
      })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Missing required path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(DATA_EXPORTS_TEMPLATE, WORKSPACE_PARAMS)).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection and aborts via caller signal", async () => {
    const clean = new OrchidClient({ headers: { "X-Test": "ok" } });
    expect(clean.buildUrl(DATA_EXPORTS_TEMPLATE, WORKSPACE_PARAMS).pathname).toBe(DATA_EXPORTS_PATH);

    const { fetch } = mockFetch(() => json(DATA_EXPORTS));
    const injected = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" } });
    await expect(injected.dataExportListByWorkspace(WORKSPACE_PARAMS)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );

    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const abortingClient = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      abortingClient.dataExportListByWorkspace(WORKSPACE_PARAMS, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("resolves async access tokens per request", async () => {
    const { fetch, calls } = mockFetch(() => json(DATA_EXPORT));
    let issued = 0;
    const client = new OrchidClient({
      fetch,
      accessToken: async () => {
        issued += 1;
        return `async-token-${issued}`;
      },
    });
    await client.dataExportGet(EXPORT_PARAMS);
    await client.dataExportGet(EXPORT_PARAMS);
    expect(calls.map((call) => call.headers.get("Authorization"))).toEqual([
      "Bearer async-token-1",
      "Bearer async-token-2",
    ]);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("data_export_list_by_workspace handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(DATA_EXPORTS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "data_export_list_by_workspace");
    if (!tool) {
      throw new Error("data_export_list_by_workspace tool missing");
    }
    const result = await tool.handler(WORKSPACE_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(DATA_EXPORTS));
  });

  test("data_export_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound", message: "not found" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("data_export_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RG,
      workspaceName: WORKSPACE,
      dataExportName: "no",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("data_export_get", EXPORT_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("data_export_create_or_update and data_export_delete round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 200 }) : json(DATA_EXPORT)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("data_export_create_or_update", {
      ...EXPORT_PARAMS,
      body: CREATE_BODY,
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(EXPORT_NAME);
    const deleted = await server.callTool("data_export_delete", EXPORT_PARAMS);
    expect(deleted.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CREATE_BODY);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
