import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  CREATE_BODY,
  IP_NAME,
  IP_PARAMS,
  IP_PATH,
  PUBLIC_IP,
  PUBLIC_IP_LIST,
  RG,
  RG_PATH,
  SUB_ID,
  SUB_PATH,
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

const SUB_TEMPLATE = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPAddresses";
const RG_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses";
const IP_TEMPLATE = `${RG_TEMPLATE}/{publicIpAddressName}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS).toHaveLength(5);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "PublicIPAddresses_ListAll",
      "PublicIPAddresses_List",
      "PublicIPAddresses_Delete",
      "PublicIPAddresses_Get",
      "PublicIPAddresses_CreateOrUpdate",
    ]);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    expect(keys.has(`GET ${SUB_TEMPLATE}`)).toBe(true);
    expect(keys.has(`GET ${RG_TEMPLATE}`)).toBe(true);
    expect(keys.has(`DELETE ${IP_TEMPLATE}`)).toBe(true);
    expect(keys.has(`GET ${IP_TEMPLATE}`)).toBe(true);
    expect(keys.has(`PUT ${IP_TEMPLATE}`)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("publicIPAddressesListAll hits the subscription path with api-version and auth", async () => {
    const { fetch, calls } = mockFetch(() => json(PUBLIC_IP_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.publicIPAddressesListAll(SUB_ID);
    expect(result).toEqual(PUBLIC_IP_LIST);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(SUB_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2017-08-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("publicIPAddressesList interpolates the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json(PUBLIC_IP_LIST));
    const client = createClient({ fetch });
    const result = await client.publicIPAddressesList({ subscriptionId: SUB_ID, resourceGroupName: RG });
    expect(result.value?.[0]?.name).toBe(IP_NAME);
    expect(calls[0]?.url.pathname).toBe(RG_PATH);
  });

  test("publicIPAddressesGet forwards $expand and returns the resource", async () => {
    const { fetch, calls } = mockFetch(() => json(PUBLIC_IP));
    const client = new OrchidClient({ fetch });
    const result = await client.publicIPAddressesGet(IP_PARAMS, { expand: "ipConfigurations" });
    expect(result.sku?.name).toBe("Basic");
    expect(calls[0]?.url.pathname).toBe(IP_PATH);
    expect(calls[0]?.url.searchParams.get("$expand")).toBe("ipConfigurations");
  });

  test("publicIPAddressesCreateOrUpdate sends PUT with the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(PUBLIC_IP, 201));
    const client = new OrchidClient({ fetch });
    await client.publicIPAddressesCreateOrUpdate(IP_PARAMS, CREATE_BODY);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url.pathname).toBe(IP_PATH);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CREATE_BODY);
  });

  test("publicIPAddressesDelete accepts an empty 202 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    const result = await client.publicIPAddressesDelete(IP_PARAMS);
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url.pathname).toBe(IP_PATH);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429", message: "slow down" }, 429, { "Retry-After": "0" }) : json(PUBLIC_IP)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.publicIPAddressesGet(IP_PARAMS)).resolves.toEqual(PUBLIC_IP);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.publicIPAddressesListAll(SUB_ID).catch((err: unknown) => err);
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
    await expect(client.publicIPAddressesGet(IP_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.publicIPAddressesListAll(SUB_ID)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing params and non-http base URLs", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.Network", {
        subscriptionId: "../other",
      })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow(
      "Missing required path parameter"
    );
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(SUB_PATH)).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection and aborts via caller signal", async () => {
    const clean = new OrchidClient({ headers: { "X-Test": "ok" } });
    expect(clean.buildUrl(SUB_PATH).toString()).toContain(SUB_PATH);

    const { fetch } = mockFetch(() => json(PUBLIC_IP_LIST));
    const injected = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" } });
    await expect(injected.publicIPAddressesListAll(SUB_ID)).rejects.toThrow(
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
      abortingClient.publicIPAddressesListAll(SUB_ID, { signal: controller.signal })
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

  test("public_ip_addresses_list_all handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(PUBLIC_IP_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "public_ip_addresses_list_all");
    if (!tool) {
      throw new Error("public_ip_addresses_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(PUBLIC_IP_LIST));
  });

  test("public_ip_addresses_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("public_ip_addresses_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RG,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("public_ip_addresses_get", IP_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("public_ip_addresses_create_or_update and delete handlers round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(PUBLIC_IP)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("public_ip_addresses_create_or_update", {
      ...IP_PARAMS,
      body: CREATE_BODY,
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(IP_NAME);
    const deleted = await server.callTool("public_ip_addresses_delete", IP_PARAMS);
    expect(deleted.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
