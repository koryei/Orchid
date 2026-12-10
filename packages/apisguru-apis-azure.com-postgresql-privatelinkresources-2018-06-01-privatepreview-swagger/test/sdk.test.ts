import { describe, expect, test } from "bun:test";
import {
  API_VERSION,
  ApiError,
  MCP_TOOLS,
  OrchidClient,
  SDK_ENDPOINTS,
  createMcpServer,
  type FetchLike,
} from "../src/index";

const SUBSCRIPTION = "00000000-1111-2222-3333-444444444444";
const SERVER_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/Default/providers/Microsoft.DBforPostgreSQL/servers/test-svr/privateLinkResources`;

interface RecordedCall {
  readonly url: URL;
  readonly method: string;
  readonly headers: Headers;
}

function mockFetch(
  handler: (call: RecordedCall) => Response
): { fetch: FetchLike; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchFn: FetchLike = async (input, init) => {
    const url = input instanceof URL ? input : new URL(String(input));
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
    };
    calls.push(call);
    return handler(call);
  };
  return { fetch: fetchFn, calls };
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const LIST_BODY = {
  value: [
    {
      id: "subscriptions/00000000-1111-2222-3333-444444444444/resourceGroups/Default/providers/Microsoft.DBforPostgreSQL/servers/test-svr/privateLinkResources/plr",
      name: "plr",
      type: "Microsoft.DBforPostgreSQL/servers/privateLinkResources",
      properties: { groupId: "postgresqlServer", requiredMembers: ["postgresqlServer"] },
    },
  ],
};

const GET_BODY = {
  id: "subscriptions/00000000-1111-2222-3333-444444444444/resourceGroups/Default/providers/Microsoft.DBforPostgreSQL/servers/test-svr/privateLinkResources/plr",
  name: "plr",
  properties: { groupId: "postgresqlServer", requiredMembers: ["postgresqlServer"] },
};

const params = {
  subscriptionId: SUBSCRIPTION,
  resourceGroupName: "Default",
  serverName: "test-svr",
};

describe("SDK_ENDPOINTS parity", () => {
  test("exposes both OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(2);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "PrivateLinkResources_ListByServer",
      "PrivateLinkResources_Get",
    ]);
  });
});

describe("OrchidClient", () => {
  test("listByServer issues GET with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse(LIST_BODY));
    const client = new OrchidClient({ accessToken: "test-token", fetch });
    const result = await client.listByServer(params);

    expect(result.value?.[0]?.name).toBe("plr");
    expect(calls.length).toBe(1);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url.pathname).toBe(SERVER_PATH);
    expect(call?.url.searchParams.get("api-version")).toBe(API_VERSION);
    expect(call?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(call?.headers.get("Accept")).toBe("application/json");
  });

  test("get encodes groupName into the path", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse(GET_BODY));
    const client = new OrchidClient({ fetch });
    const resource = await client.get({ ...params, groupName: "plr" });

    expect(resource.properties?.groupId).toBe("postgresqlServer");
    expect(calls[0]?.url.pathname).toBe(`${SERVER_PATH}/plr`);
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("retries on 429 honoring Retry-After then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return jsonResponse({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" });
      }
      return jsonResponse(LIST_BODY);
    });
    const client = new OrchidClient({ fetch, baseDelayMs: 1 });
    const result = await client.listByServer(params);

    expect(result.value?.length).toBe(1);
    expect(calls.length).toBe(2);
  });

  test("throws ApiError with status and body for non-retryable failures", async () => {
    const errorBody = { error: { code: "ResourceNotFound", message: "missing" } };
    const { fetch } = mockFetch(() => jsonResponse(errorBody, 404));
    const client = new OrchidClient({ fetch, maxRetries: 0 });

    let caught: unknown = null;
    try {
      await client.get({ ...params, groupName: "plr" });
    } catch (error) {
      caught = error;
    }
    expect(caught instanceof ApiError).toBe(true);
    const apiError = caught as ApiError;
    expect(apiError.status).toBe(404);
    expect(apiError.body).toEqual(errorBody);
  });

  test("rejects hostile path parameters and unsupported protocols", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse(GET_BODY));
    const client = new OrchidClient({ fetch });
    const unsafe = new OrchidClient({ baseUrl: "ftp://management.azure.com", fetch });

    expect(() => unsafe.buildUrl("/subscriptions", {})).toThrow("Unsupported protocol: ftp:");
    await expect(
      client.get({ ...params, serverName: "../evil", groupName: "plr" })
    ).rejects.toThrow("Invalid path parameter serverName");
    await expect(client.get({ ...params, groupName: "a/../b" })).rejects.toThrow(
      "Invalid path parameter groupName"
    );
    expect(calls.length).toBe(0);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(
      () => new Response("{not json", { status: 200, headers: { "Content-Type": "application/json" } })
    );
    const client = new OrchidClient({ fetch });
    await expect(client.listByServer(params)).rejects.toThrow("Malformed JSON response");
  });
});

describe("MCP tools", () => {
  test("MCP_TOOLS covers every endpoint with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(2);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.method).toBe("GET");
      const key = `${tool.method} ${tool.path}`;
      expect(SDK_ENDPOINTS.some((entry) => `${entry.method} ${entry.path}` === key)).toBe(true);
    }
  });

  test("handlers execute the SDK and forward results as text content", async () => {
    const { fetch, calls } = mockFetch((call) =>
      call.url.pathname.endsWith("/plr") ? jsonResponse(GET_BODY) : jsonResponse(LIST_BODY)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));

    const listResult = await server.callTool("private_link_resources_list_by_server", params);
    expect(listResult.isError).toBeUndefined();
    expect(JSON.parse(listResult.content[0]?.text ?? "{}")).toEqual(LIST_BODY);

    const getResult = await server.callTool("private_link_resources_get", {
      ...params,
      groupName: "plr",
    });
    expect(getResult.isError).toBeUndefined();
    expect(JSON.parse(getResult.content[0]?.text ?? "{}")).toEqual(GET_BODY);
    expect(calls.length).toBe(2);
  });

  test("rejects invalid input and unknown tools", async () => {
    const { fetch } = mockFetch(() => jsonResponse(LIST_BODY));
    const server = createMcpServer(new OrchidClient({ fetch }));

    const invalid = await server.callTool("private_link_resources_get", { ...params });
    expect(invalid.isError).toBe(true);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toBe("Unknown tool: does_not_exist");
  });

  test("reports API errors as isError results", async () => {
    const { fetch } = mockFetch(() => jsonResponse({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("private_link_resources_list_by_server", params);

    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("400: ")).toBe(true);
  });
});
