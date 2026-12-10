import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ServerAzureADAdministrator,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const SUB_ID = "00000000-1111-2222-3333-444444444444";
const RG = "sqlcrudtest-4799";
const SERVER_NAME = "sqlcrudtest-6440";
const ADMIN_NAME = "ActiveDirectory";

const ADMINISTRATORS_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/administrators";
const ADMINISTRATOR_TEMPLATE = `${ADMINISTRATORS_TEMPLATE}/{administratorName}`;

const ADMINISTRATORS_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.Sql/servers/${SERVER_NAME}/administrators`;
const ADMINISTRATOR_PATH = `${ADMINISTRATORS_PATH}/${ADMIN_NAME}`;

const SERVER_PARAMS = { subscriptionId: SUB_ID, resourceGroupName: RG, serverName: SERVER_NAME };
const ADMIN_PARAMS = { ...SERVER_PARAMS, administratorName: ADMIN_NAME };

const ADMINISTRATOR: ServerAzureADAdministrator = {
  id: ADMINISTRATOR_PATH,
  name: ADMIN_NAME,
  type: "Microsoft.Sql/servers/administrators",
  properties: {
    administratorType: "ActiveDirectory",
    login: "bob@contoso.com",
    sid: "c6b82b90-a647-49cb-8a62-0d2d3cb7ac7c",
    tenantId: "c6b82b90-a647-49cb-8a62-0d2d3cb7ac7c",
  },
};

const ADMINISTRATOR_LIST = {
  value: [ADMINISTRATOR],
  nextLink: "https://management.azure.com/next-page",
};

const CREATE_BODY: ServerAzureADAdministrator = {
  properties: {
    administratorType: "ActiveDirectory",
    login: "bob@contoso.com",
    sid: "c6b82b90-a647-49cb-8a62-0d2d3cb7ac7c",
    tenantId: "c6b82b90-a647-49cb-8a62-0d2d3cb7ac7c",
  },
};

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

function parseName(payload: string | undefined): string | undefined {
  const parsed: unknown = JSON.parse(payload ?? "{}");
  if (parsed && typeof parsed === "object" && "name" in parsed) {
    const name = (parsed as { name?: unknown }).name;
    return typeof name === "string" ? name : undefined;
  }
  return undefined;
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(4);
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort()).toEqual(
      [
        `GET ${ADMINISTRATORS_TEMPLATE}`,
        `DELETE ${ADMINISTRATOR_TEMPLATE}`,
        `GET ${ADMINISTRATOR_TEMPLATE}`,
        `PUT ${ADMINISTRATOR_TEMPLATE}`,
      ].sort()
    );
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(4);
    for (const operationId of [
      "ServerAzureADAdministrators_ListByServer",
      "ServerAzureADAdministrators_Delete",
      "ServerAzureADAdministrators_Get",
      "ServerAzureADAdministrators_CreateOrUpdate",
    ]) {
      expect(SDK_ENDPOINTS.some((entry) => entry.operationId === operationId)).toBe(true);
    }
  });
});

describe("OrchidClient", () => {
  test("administratorsListByServer targets the collection path with api-version and auth", async () => {
    const { fetch, calls } = mockFetch(() => json(ADMINISTRATOR_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.administratorsListByServer(SERVER_PARAMS);
    expect(result.value).toHaveLength(1);
    expect(result.nextLink).toBe("https://management.azure.com/next-page");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(ADMINISTRATORS_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2018-06-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("administratorsGet resolves the administrator resource", async () => {
    const { fetch, calls } = mockFetch(() => json(ADMINISTRATOR));
    const client = createClient({ fetch });
    const result = await client.administratorsGet(ADMIN_PARAMS);
    expect(result.properties?.login).toBe("bob@contoso.com");
    expect(calls[0]?.url.pathname).toBe(ADMINISTRATOR_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("administratorsCreateOrUpdate sends the PUT body and honours api-version overrides", async () => {
    const { fetch, calls } = mockFetch(() => json(ADMINISTRATOR, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.administratorsCreateOrUpdate(ADMIN_PARAMS, CREATE_BODY, {
      apiVersion: "2018-06-01-preview",
    });
    expect(created.name).toBe(ADMIN_NAME);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url.pathname).toBe(ADMINISTRATOR_PATH);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CREATE_BODY);
  });

  test("administratorsDelete tolerates 200, 202 and 204 responses", async () => {
    for (const status of [200, 202, 204]) {
      const { fetch, calls } = mockFetch(() => new Response(null, { status }));
      const client = new OrchidClient({ fetch });
      const deleted = await client.administratorsDelete(ADMIN_PARAMS);
      expect(deleted).toBeUndefined();
      expect(calls[0]?.method).toBe("DELETE");
      expect(calls[0]?.url.pathname).toBe(ADMINISTRATOR_PATH);
    }
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429", message: "slow down" }, 429, { "Retry-After": "0" }) : json(ADMINISTRATOR)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.administratorsGet(ADMIN_PARAMS)).resolves.toEqual(ADMINISTRATOR);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.administratorsListByServer(SERVER_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.administratorsGet(ADMIN_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.administratorsListByServer(SERVER_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing params and non-http base URLs", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Missing required path parameter");
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(ADMINISTRATORS_TEMPLATE, SERVER_PARAMS)
    ).toThrow("Unsupported protocol");
    expect(client.buildUrl(ADMINISTRATORS_TEMPLATE, SERVER_PARAMS).pathname).toBe(ADMINISTRATORS_PATH);
  });

  test("rejects CRLF header injection and forwards caller aborts", async () => {
    const { fetch } = mockFetch(() => json(ADMINISTRATOR_LIST));
    const injected = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" } });
    await expect(injected.administratorsListByServer(SERVER_PARAMS)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );

    const controller = new AbortController();
    const abortingFetch: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const abortingClient = new OrchidClient({ fetch: abortingFetch, maxRetries: 0 });
    await expect(
      abortingClient.administratorsListByServer(SERVER_PARAMS, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort());
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("administrators_list_by_server handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(ADMINISTRATOR_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "administrators_list_by_server");
    if (!tool) {
      throw new Error("administrators_list_by_server tool missing");
    }
    const result = await tool.handler(SERVER_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(ADMINISTRATOR_LIST));
  });

  test("administrators_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("administrators_get", { ...ADMIN_PARAMS, administratorName: "bad/name" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("administrators_get", ADMIN_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("administrators_create_or_update and administrators_delete round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(ADMINISTRATOR)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("administrators_create_or_update", {
      ...ADMIN_PARAMS,
      body: CREATE_BODY,
    });
    expect(created.isError).toBeUndefined();
    expect(parseName(created.content[0]?.text)).toBe(ADMIN_NAME);
    const deleted = await server.callTool("administrators_delete", ADMIN_PARAMS);
    expect(deleted.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-azure.com-sql-serverazureadadministrators-2018-06-01-preview-swagger");
  });
});
