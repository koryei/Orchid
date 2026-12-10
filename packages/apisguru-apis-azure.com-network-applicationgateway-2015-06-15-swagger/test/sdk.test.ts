import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  API_VERSION,
  CREATE_BODY,
  GATEWAY,
  GATEWAY_NAME,
  GATEWAY_PARAMS,
  GATEWAY_PATH,
  GATEWAYS,
  RG,
  RG_GATEWAYS_PATH,
  SUB_GATEWAYS_PATH,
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(7);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(7);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(7);
    for (const operationId of [
      "ApplicationGateways_ListAll",
      "ApplicationGateways_List",
      "ApplicationGateways_Delete",
      "ApplicationGateways_Get",
      "ApplicationGateways_CreateOrUpdate",
      "ApplicationGateways_Start",
      "ApplicationGateways_Stop",
    ]) {
      expect(ids.has(operationId)).toBe(true);
    }
  });
});

describe("OrchidClient", () => {
  test("applicationGatewaysListAll hits the subscription route with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAYS));
    const client = createClient({ fetch, accessToken: "token-123" });
    const result = await client.applicationGatewaysListAll({ subscriptionId: SUB_ID });
    expect(result.value).toHaveLength(1);
    expect(result.value?.[0]?.name).toBe(GATEWAY_NAME);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(SUB_GATEWAYS_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe(API_VERSION);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("applicationGatewaysList interpolates the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAYS));
    const client = new OrchidClient({ fetch });
    const result = await client.applicationGatewaysList({ subscriptionId: SUB_ID, resourceGroupName: RG });
    expect(result.value?.[0]?.location).toBe("westus");
    expect(calls[0]?.url.pathname).toBe(RG_GATEWAYS_PATH);
  });

  test("applicationGatewaysGet and applicationGatewaysDelete share the gateway path", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(GATEWAY)
    );
    const client = new OrchidClient({ fetch });
    const details = await client.applicationGatewaysGet(GATEWAY_PARAMS);
    expect(details.properties?.sku?.name).toBe("Standard_Medium");
    const deleted = await client.applicationGatewaysDelete(GATEWAY_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "DELETE"]);
    expect(calls.map((call) => call.url.pathname)).toEqual([GATEWAY_PATH, GATEWAY_PATH]);
  });

  test("applicationGatewaysCreateOrUpdate sends PUT with the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.applicationGatewaysCreateOrUpdate(GATEWAY_PARAMS, CREATE_BODY);
    expect(created.name).toBe(GATEWAY_NAME);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CREATE_BODY);
  });

  test("start and stop target their action sub-paths with POST", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await client.applicationGatewaysStart(GATEWAY_PARAMS);
    await client.applicationGatewaysStop(GATEWAY_PARAMS);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${GATEWAY_PATH}/start`,
      `${GATEWAY_PATH}/stop`,
    ]);
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST"]);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429", message: "slow down" }, 429, { "Retry-After": "0" }) : json(GATEWAY)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.applicationGatewaysGet(GATEWAY_PARAMS)).resolves.toEqual(GATEWAY);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .applicationGatewaysListAll({ subscriptionId: SUB_ID })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound", message: "not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.applicationGatewaysGet(GATEWAY_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.applicationGatewaysListAll({ subscriptionId: SUB_ID })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("blocks path traversal, missing params and non-http base URLs", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGateways", {
        subscriptionId: "../other",
      })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow(
      "Missing required path parameter"
    );
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/gateways")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection and aborts via caller signal", async () => {
    const { fetch } = mockFetch(() => json(GATEWAYS));
    const injected = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" } });
    await expect(injected.applicationGatewaysListAll({ subscriptionId: SUB_ID })).rejects.toThrow(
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
      abortingClient.applicationGatewaysListAll({ subscriptionId: SUB_ID }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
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

  test("list tools execute the SDK calls through the handlers", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAYS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const listAll = tools.find((entry) => entry.name === "application_gateways_list_all");
    const listGroup = tools.find((entry) => entry.name === "application_gateways_list");
    if (!listAll || !listGroup) {
      throw new Error("expected MCP tools are missing");
    }
    const all = await listAll.handler({ subscriptionId: SUB_ID });
    expect(all.isError).toBeUndefined();
    expect(JSON.parse(all.content[0]?.text ?? "{}").value).toHaveLength(1);
    const grouped = await listGroup.handler({
      subscriptionId: SUB_ID,
      resourceGroupName: RG,
      apiVersion: API_VERSION,
    });
    expect(grouped.isError).toBeUndefined();
    expect(calls.map((call) => call.url.pathname)).toEqual([SUB_GATEWAYS_PATH, RG_GATEWAYS_PATH]);
  });

  test("get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("application_gateways_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RG,
      applicationGatewayName: "bad/name",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("application_gateways_get", GATEWAY_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create_or_update and delete handlers round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(GATEWAY)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("application_gateways_create_or_update", {
      ...GATEWAY_PARAMS,
      body: CREATE_BODY,
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(GATEWAY_NAME);
    const deleted = await server.callTool("application_gateways_delete", GATEWAY_PARAMS);
    expect(deleted.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
  });

  test("start and stop action tools reach their endpoints", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    for (const name of ["application_gateways_start", "application_gateways_stop"]) {
      const result = await server.callTool(name, GATEWAY_PARAMS);
      expect(result.isError).toBeUndefined();
    }
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${GATEWAY_PATH}/start`,
      `${GATEWAY_PATH}/stop`,
    ]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
