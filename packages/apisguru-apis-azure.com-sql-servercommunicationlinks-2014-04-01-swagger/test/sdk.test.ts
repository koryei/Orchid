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

const SCOPE = {
  subscriptionId: "00000000-1111-2222-3333-444444444444",
  resourceGroupName: "sqlcrudtest-7398",
  serverName: "sqlcrudtest-4645",
};

const COLLECTION_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/communicationLinks";
const ITEM_TEMPLATE = `${COLLECTION_TEMPLATE}/{communicationLinkName}`;

const LINK = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Sql/servers/srv/communicationLinks/link1",
  location: "Central US",
  name: "link1",
  properties: { partnerServer: "sqlcrudtest-test", state: "Ready" },
  type: "Microsoft.Sql/servers/communicationLinks",
};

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

const COLLECTION = `/subscriptions/${SCOPE.subscriptionId}/resourceGroups/${SCOPE.resourceGroupName}/providers/Microsoft.Sql/servers/${SCOPE.serverName}/communicationLinks`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique method/path pair", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${COLLECTION_TEMPLATE}`,
      `DELETE ${ITEM_TEMPLATE}`,
      `GET ${ITEM_TEMPLATE}`,
      `PUT ${ITEM_TEMPLATE}`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listByServer issues GET with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [LINK] }));
    const client = new OrchidClient({ fetch, token: "secret-token" });
    const result = await client.listByServer(SCOPE);
    expect(result.value).toEqual([LINK]);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(COLLECTION);
    expect(url.searchParams.get("api-version")).toBe("2014-04-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getCommunicationLink hits the item path with encoded segments", async () => {
    const { fetch, calls } = mockFetch(() => json(LINK));
    const client = createClient({ fetch, baseUrl: "https://example.test/" });
    const link = await client.getCommunicationLink({ ...SCOPE, communicationLinkName: "link 1" });
    expect(link).toEqual(LINK);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/communicationLinks/link%201")).toBe(true);
    expect(url.searchParams.get("api-version")).toBe("2014-04-01");
  });

  test("createOrUpdateCommunicationLink sends a JSON PUT body", async () => {
    const { fetch, calls } = mockFetch(() => json(LINK, 201));
    const client = new OrchidClient({ fetch });
    const body = { location: "Central US", properties: { partnerServer: "partner" } };
    const created = await client.createOrUpdateCommunicationLink(
      { ...SCOPE, communicationLinkName: "link1" },
      body
    );
    expect(created).toEqual(LINK);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("createOrUpdateCommunicationLink tolerates a 202 with no body", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    const created = await client.createOrUpdateCommunicationLink(
      { ...SCOPE, communicationLinkName: "link1" },
      { properties: { partnerServer: "partner" } }
    );
    expect(created).toBeUndefined();
  });

  test("deleteCommunicationLink resolves on 200", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.deleteCommunicationLink({ ...SCOPE, communicationLinkName: "link1" })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listByServer(SCOPE)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listByServer(SCOPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.getCommunicationLink({ ...SCOPE, communicationLinkName: "link1" })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listByServer(SCOPE)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listByServer(SCOPE, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json({}));
    const injectable = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(injectable.listByServer(SCOPE)).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      `GET ${COLLECTION_TEMPLATE}`,
      `GET ${ITEM_TEMPLATE}`,
      `PUT ${ITEM_TEMPLATE}`,
      `DELETE ${ITEM_TEMPLATE}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list tool handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [LINK] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_server_communication_links");
    if (!tool) {
      throw new Error("list_server_communication_links tool missing");
    }
    const result = await tool.handler(SCOPE);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [LINK] });
  });

  test("create tool handler validates input and executes the PUT", async () => {
    const { fetch, calls } = mockFetch(() => json(LINK, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_or_update_server_communication_link", {
      ...SCOPE,
      communicationLinkName: "link1",
      body: { properties: { partnerServer: "" } },
    });
    expect(invalid.isError).toBe(true);
    const created = await server.callTool("create_or_update_server_communication_link", {
      ...SCOPE,
      communicationLinkName: "link1",
      body: { properties: { partnerServer: "partner" } },
    });
    expect(created.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
  });

  test("delete tool handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("delete_server_communication_link", {
      ...SCOPE,
      communicationLinkName: "link1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
