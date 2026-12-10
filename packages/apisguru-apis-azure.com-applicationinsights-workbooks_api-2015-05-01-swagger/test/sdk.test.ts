import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Workbook,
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
    calls.push({
      url: url.toString(),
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

const COLLECTION_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroup/{resourceGroupName}/providers/microsoft.insights/workbooks";
const ITEM_TEMPLATE = `${COLLECTION_TEMPLATE}/{resourceName}`;

const COLLECTION_PATH = "/subscriptions/subid/resourceGroup/my-group/providers/microsoft.insights/workbooks";
const ITEM_PATH = `${COLLECTION_PATH}/my-workbook`;

const scope = { subscriptionId: "subid", resourceGroupName: "my-group" };
const itemScope = { ...scope, resourceName: "my-workbook" };

const workbookBody: Workbook = {
  location: "westus",
  kind: "shared",
  properties: {
    category: "workbook",
    kind: "shared",
    name: "My Workbook",
    serializedData: "{}",
    userId: "userId",
    workbookId: "deadb33f-8bee-4d3b-a059-9be8dac93960",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${COLLECTION_TEMPLATE}`,
      `DELETE ${ITEM_TEMPLATE}`,
      `GET ${ITEM_TEMPLATE}`,
      `PATCH ${ITEM_TEMPLATE}`,
      `PUT ${ITEM_TEMPLATE}`,
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "Workbooks_ListByResourceGroup",
      "Workbooks_Delete",
      "Workbooks_Get",
      "Workbooks_Update",
      "Workbooks_CreateOrUpdate",
    ]);
  });
});

describe("OrchidClient", () => {
  test("listWorkbooksByResourceGroup sends category, tags and canFetchContent", async () => {
    const payload = { value: [{ name: "My Workbook 1" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listWorkbooksByResourceGroup(scope, {
      category: "workbook",
      tags: ["SampleTag01", "SampleTag2"],
      canFetchContent: true,
    });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(COLLECTION_PATH);
    expect(url.searchParams.get("api-version")).toBe("2015-05-01");
    expect(url.searchParams.get("category")).toBe("workbook");
    expect(url.searchParams.get("tags")).toBe("SampleTag01,SampleTag2");
    expect(url.searchParams.get("canFetchContent")).toBe("true");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getWorkbook hits the item path and decodes the workbook", async () => {
    const payload = { id: "c0deea5e", name: "deadb33f-8bee-4d3b-a059-9be8dac93960" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    await expect(client.getWorkbook(itemScope)).resolves.toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ITEM_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("deleteWorkbook issues a DELETE with no body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(undefined, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteWorkbook(itemScope)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.body).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ITEM_PATH);
  });

  test("updateWorkbook sends a PATCH with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(workbookBody));
    const client = new OrchidClient({ fetch });
    await expect(client.updateWorkbook(itemScope, workbookBody)).resolves.toEqual(workbookBody);
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(workbookBody);
  });

  test("createOrUpdateWorkbook sends a PUT with a JSON body", async () => {
    const created = { ...workbookBody, id: "c0deea5e" };
    const { fetch, calls } = mockFetch(() => json(created, 201));
    const client = new OrchidClient({ fetch });
    await expect(client.createOrUpdateWorkbook(itemScope, workbookBody)).resolves.toEqual(created);
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(workbookBody);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ITEM_PATH);
  });

  test("retries 429 responses honouring Retry-After", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listWorkbooksByResourceGroup(scope, { category: "TSG" })).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting 503 retries", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getWorkbook(itemScope).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "denied" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.deleteWorkbook(itemScope)).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listWorkbooksByResourceGroup(scope, { category: "workbook" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("blocks path traversal, unsupported protocols and missing params", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: "../evil" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x", {})).toThrow(
      "Unsupported protocol"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}", {})).toThrow(
      "Missing required path parameter"
    );
    expect(client.buildUrl("/x", {}, { q: "ok" }).searchParams.get("q")).toBe("ok");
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
      client.listWorkbooksByResourceGroup(scope, { category: "workbook" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${COLLECTION_TEMPLATE}`,
      `DELETE ${ITEM_TEMPLATE}`,
      `GET ${ITEM_TEMPLATE}`,
      `PATCH ${ITEM_TEMPLATE}`,
      `PUT ${ITEM_TEMPLATE}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("workbooks_list_by_resource_group handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "test" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "workbooks_list_by_resource_group");
    if (!tool) {
      throw new Error("workbooks_list_by_resource_group tool missing");
    }
    const result = await tool.handler({ ...scope, category: "workbook" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"test"}]}');
  });

  test("workbooks_create_or_update validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "denied" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("workbooks_create_or_update", {
      ...itemScope,
      body: { properties: { name: 42 } },
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const missingScope = await server.callTool("workbooks_create_or_update", { body: workbookBody });
    expect(missingScope.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("workbooks_create_or_update", { ...itemScope, body: workbookBody });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("workbooks_get, workbooks_update and workbooks_delete run against the item path", async () => {
    const { fetch, calls } = mockFetch(() => json(workbookBody));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const got = await server.callTool("workbooks_get", itemScope);
    const updated = await server.callTool("workbooks_update", { ...itemScope, body: workbookBody });
    const deleted = await server.callTool("workbooks_delete", itemScope);
    expect(got.isError).toBeUndefined();
    expect(updated.isError).toBeUndefined();
    expect(deleted.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "PATCH", "DELETE"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ITEM_PATH);
    expect(server.listTools()).toHaveLength(5);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
  });
});
