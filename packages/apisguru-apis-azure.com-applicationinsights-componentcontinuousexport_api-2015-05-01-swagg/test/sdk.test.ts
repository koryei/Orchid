import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  EXPORT_BASE_PATH,
  EXPORT_BASE_TEMPLATE,
  EXPORT_CONFIG,
  EXPORT_CONFIG_LIST,
  EXPORT_ID,
  EXPORT_ID_PATH,
  EXPORT_ID_TEMPLATE_PATH,
  EXPORT_REQUEST,
  RESOURCE_GROUP,
  RESOURCE_NAME,
  SUB_ID,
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

const COMPONENT = { resourceGroupName: RESOURCE_GROUP, resourceName: RESOURCE_NAME } as const;
const EXPORT_PARAMS = { ...COMPONENT, exportId: EXPORT_ID } as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${EXPORT_BASE_TEMPLATE}`,
      `POST ${EXPORT_BASE_TEMPLATE}`,
      `DELETE ${EXPORT_ID_TEMPLATE_PATH}`,
      `GET ${EXPORT_ID_TEMPLATE_PATH}`,
      `PUT ${EXPORT_ID_TEMPLATE_PATH}`,
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "ExportConfigurations_List",
      "ExportConfigurations_Create",
      "ExportConfigurations_Delete",
      "ExportConfigurations_Get",
      "ExportConfigurations_Update",
    ]);
  });
});

describe("OrchidClient", () => {
  test("listExportConfigurations hits the component path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(EXPORT_CONFIG_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listExportConfigurations(COMPONENT);
    expect(result).toEqual(EXPORT_CONFIG_LIST);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(EXPORT_BASE_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2015-05-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("createExportConfiguration posts the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(EXPORT_CONFIG_LIST));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const created = await client.createExportConfiguration(COMPONENT, EXPORT_REQUEST);
    expect(created).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe(EXPORT_BASE_PATH);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(EXPORT_REQUEST);
  });

  test("getExportConfiguration interpolates the export id into the path", async () => {
    const { fetch, calls } = mockFetch(() => json(EXPORT_CONFIG));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const config = await client.getExportConfiguration(EXPORT_PARAMS);
    expect(config.ExportStatus).toBe("Preparing");
    expect(calls[0]?.url.pathname).toBe(EXPORT_ID_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("updateExportConfiguration uses PUT with a body", async () => {
    const { fetch, calls } = mockFetch(() => json(EXPORT_CONFIG));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const updated = await client.updateExportConfiguration(EXPORT_PARAMS, { RecordTypes: "Requests" });
    expect(updated.ExportId).toBe(EXPORT_ID);
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ RecordTypes: "Requests" });
  });

  test("deleteExportConfiguration uses DELETE and returns the deleted configuration", async () => {
    const { fetch, calls } = mockFetch(() => json(EXPORT_CONFIG));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const deleted = await client.deleteExportConfiguration(EXPORT_PARAMS);
    expect(deleted.StorageName).toBe("mystorageblob");
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url.pathname).toBe(EXPORT_ID_PATH);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(EXPORT_CONFIG_LIST)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listExportConfigurations(COMPONENT)).resolves.toEqual(EXPORT_CONFIG_LIST);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listExportConfigurations(COMPONENT).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(client.getExportConfiguration(EXPORT_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listExportConfigurations(COMPONENT)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: SUB_ID });
    expect(() => ftpClient.buildUrl("/exportconfiguration")).toThrow("Unsupported protocol");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listExportConfigurations(COMPONENT, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(EXPORT_CONFIG));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.getExportConfiguration(EXPORT_PARAMS);
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(SDK_ENDPOINTS.length);
  });

  test("export_configurations_list handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(EXPORT_CONFIG_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "export_configurations_list");
    if (!tool) {
      throw new Error("export_configurations_list tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      resourceName: RESOURCE_NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(EXPORT_CONFIG_LIST));
  });

  test("export_configurations_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("export_configurations_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      resourceName: RESOURCE_NAME,
      exportId: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("export_configurations_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      resourceName: RESOURCE_NAME,
      exportId: EXPORT_ID,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create, update and delete tools round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "POST" ? json(EXPORT_CONFIG_LIST) : json(EXPORT_CONFIG)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, resourceName: RESOURCE_NAME };
    const created = await server.callTool("export_configurations_create", {
      ...base,
      exportConfiguration: EXPORT_REQUEST,
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "[]")).toHaveLength(1);
    const updated = await server.callTool("export_configurations_update", {
      ...base,
      exportId: EXPORT_ID,
      exportConfiguration: { RecordTypes: "Requests" },
    });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("export_configurations_delete", { ...base, exportId: EXPORT_ID });
    expect(deleted.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["POST", "PUT", "DELETE"]);
    expect(calls[1]?.url.pathname).toBe(EXPORT_ID_PATH);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
