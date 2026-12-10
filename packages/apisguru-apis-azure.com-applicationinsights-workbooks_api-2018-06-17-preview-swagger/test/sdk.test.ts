import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike, type Workbook } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  LOCATION,
  RESOURCE_GROUP,
  RESOURCE_NAME,
  SOURCE_ID,
  SUB_ID,
  WORKBOOK,
  WORKBOOK_LIST,
  WORKBOOK_PATH,
  WORKBOOKS_PATH,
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

const WORKBOOK_PARAMS = { resourceGroupName: RESOURCE_GROUP, resourceName: RESOURCE_NAME } as const;
const WORKBOOKS_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroup/{resourceGroupName}/providers/microsoft.insights/workbooks";
const WORKBOOK_TEMPLATE = `${WORKBOOKS_TEMPLATE}/{resourceName}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      `GET ${WORKBOOKS_TEMPLATE}`,
      `DELETE ${WORKBOOK_TEMPLATE}`,
      `GET ${WORKBOOK_TEMPLATE}`,
      `PATCH ${WORKBOOK_TEMPLATE}`,
      `PUT ${WORKBOOK_TEMPLATE}`,
    ]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(5);
  });
});

describe("OrchidClient", () => {
  test("listByResourceGroup sends category, tags, sourceId and canFetchContent as query params", async () => {
    const { fetch, calls } = mockFetch(() => json(WORKBOOK_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listByResourceGroup(RESOURCE_GROUP, {
      category: "workbook",
      tags: ["a", "b"],
      sourceId: SOURCE_ID,
      canFetchContent: true,
    });
    expect(result).toEqual(WORKBOOK_LIST);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.url.origin).toBe("https://management.azure.com");
    expect(call?.url.pathname).toBe(WORKBOOKS_PATH);
    expect(call?.url.searchParams.get("category")).toBe("workbook");
    expect(call?.url.searchParams.get("tags")).toBe("a,b");
    expect(call?.url.searchParams.get("sourceId")).toBe(SOURCE_ID);
    expect(call?.url.searchParams.get("canFetchContent")).toBe("true");
    expect(call?.url.searchParams.get("api-version")).toBe("2018-06-17-preview");
    expect(call?.method).toBe("GET");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("get interpolates resource group and resource name into the path", async () => {
    const { fetch, calls } = mockFetch(() => json(WORKBOOK));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.get(WORKBOOK_PARAMS);
    expect(result.properties?.displayName).toBe("My New Workbook");
    expect(calls[0]?.url.pathname).toBe(WORKBOOK_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("createOrUpdate sends the PUT body as JSON and forwards sourceId", async () => {
    const { fetch, calls } = mockFetch(() => json(WORKBOOK, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const body: Workbook = { location: LOCATION, properties: WORKBOOK.properties };
    const created = await client.createOrUpdate({ ...WORKBOOK_PARAMS, sourceId: SOURCE_ID }, body);
    expect(created.name).toBe(RESOURCE_NAME);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    expect(calls[0]?.url.searchParams.get("sourceId")).toBe(SOURCE_ID);
  });

  test("update uses PATCH and delete tolerates a 204 No Content response", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(WORKBOOK)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const updated = await client.update(WORKBOOK_PARAMS, { properties: { displayName: "Renamed" } });
    expect(updated.location).toBe(LOCATION);
    const deleted = await client.deleteWorkbook(WORKBOOK_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(WORKBOOK)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.get(WORKBOOK_PARAMS)).resolves.toEqual(WORKBOOK);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError when retries are exhausted and does not retry 404", async () => {
    const exhausted = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const retrying = new OrchidClient({
      fetch: exhausted.fetch,
      subscriptionId: SUB_ID,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const error = await retrying
      .listByResourceGroup(RESOURCE_GROUP, { category: "workbook" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
    }
    expect(exhausted.calls).toHaveLength(2);

    const notFound = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch: notFound.fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(client.get(WORKBOOK_PARAMS)).rejects.toThrow("HTTP 404");
    expect(notFound.calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.get(WORKBOOK_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, invalid resource groups, missing params and non-http base URLs", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/x/{resourceName}", { resourceName: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/x/{resourceName}", { resourceName: "a/b" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/resourceGroup/{resourceGroupName}", {
        resourceGroupName: "bad group",
      })
    ).toThrow("Invalid resource group name");
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: SUB_ID });
    expect(() => ftpClient.buildUrl("/workbooks")).toThrow("Unsupported protocol");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(
      client.listByResourceGroup(RESOURCE_GROUP, { category: "workbook" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(WORKBOOK));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.get(WORKBOOK_PARAMS);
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

  test("workbooks_list_by_resource_group handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(WORKBOOK_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "workbooks_list_by_resource_group");
    if (!tool) {
      throw new Error("workbooks_list_by_resource_group tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      category: "workbook",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(WORKBOOK_LIST));
  });

  test("workbooks_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("workbooks_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("workbooks_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      resourceName: RESOURCE_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("workbooks_create_or_update, workbooks_update and workbooks_delete round-trip", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(WORKBOOK)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, resourceName: RESOURCE_NAME };
    const created = await server.callTool("workbooks_create_or_update", {
      ...base,
      workbook: { location: LOCATION, properties: WORKBOOK.properties },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(RESOURCE_NAME);
    const updated = await server.callTool("workbooks_update", {
      ...base,
      parameters: { properties: { tags: ["updated"] } },
    });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("workbooks_delete", base);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
