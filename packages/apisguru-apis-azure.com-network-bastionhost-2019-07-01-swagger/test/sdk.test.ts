import { describe, expect, test } from "bun:test";
import {
  API_VERSION,
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type BastionHost,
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
    const body = typeof init?.body === "string" ? init.body : null;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const HOST: BastionHost = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/bastionHosts/bh1",
  location: "West US",
  name: "bh1",
  properties: {
    dnsName: "bst-9d89d361.bastion.azure.com",
    provisioningState: "Succeeded",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/bastionHosts",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/bastionHosts",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/bastionHosts/{bastionHostName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/bastionHosts/{bastionHostName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/bastionHosts/{bastionHostName}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS.every((entry) => entry.method === entry.method.toUpperCase())).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listBastionHosts hits the subscription path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [HOST] }));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.listBastionHosts("subid");
    expect(result.value).toEqual([HOST]);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/bastionHosts");
    expect(url.searchParams.get("api-version")).toBe(API_VERSION);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("listBastionHostsByResourceGroup encodes path segments and follows nextLink", async () => {
    const nextLink =
      "https://management.azure.com/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/bastionHosts?api-version=2019-07-01&$skiptoken=page2";
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ value: [HOST], nextLink }) : json({ value: [] })
    );
    const client = createClient({ fetch });
    const first = await client.listBastionHostsByResourceGroup("subid", "rg 1");
    expect(first.nextLink).toBe(nextLink);
    const second = await client.listBastionHostsByResourceGroup("subid", "rg 1", { nextLink });
    expect(second.value).toEqual([]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg%201/providers/Microsoft.Network/bastionHosts"
    );
    expect(new URL(calls[1]?.url ?? "").searchParams.get("$skiptoken")).toBe("page2");
    expect(calls).toHaveLength(2);
  });

  test("getBastionHost returns the typed resource", async () => {
    const { fetch, calls } = mockFetch(() => json(HOST));
    const client = new OrchidClient({ fetch, apiVersion: "2019-07-01" });
    const host = await client.getBastionHost("subid", "rg1", "bh1");
    expect(host.name).toBe("bh1");
    expect(host.properties?.dnsName).toBe("bst-9d89d361.bastion.azure.com");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/bastionHosts/bh1"
    );
  });

  test("createOrUpdateBastionHost sends a JSON body with the PUT method", async () => {
    const { fetch, calls } = mockFetch(() => json(HOST, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.createOrUpdateBastionHost("subid", "rg1", "bh1", {
      location: "West US",
      properties: { ipConfigurations: [] },
    });
    expect(created).toEqual(HOST);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "West US",
      properties: { ipConfigurations: [] },
    });
  });

  test("deleteBastionHost tolerates an empty 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteBastionHost("subid", "rg1", "bh1")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(HOST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getBastionHost("subid", "rg1", "bh1")).resolves.toEqual(HOST);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listBastionHosts("subid").catch((err: unknown) => err);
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
    await expect(client.listBastionHosts("subid")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getBastionHost("subid", "rg1", "bh1")).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listBastionHosts("subid", { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and missing path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/providers")).toThrow(
      "Missing path parameter: subscriptionId"
    );
    expect(() => client.buildUrl("/subscriptions/x/providers")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(HOST));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.listBastionHosts("subid")).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort()).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort()
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("bastion_hosts_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [HOST] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "bastion_hosts_list");
    if (!tool) {
      throw new Error("bastion_hosts_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subid" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [HOST] });
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("bastion_hosts_get", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("bastion_hosts_get", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      bastionHostName: "bh1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("create and delete tools round-trip through the server", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 200 }) : json(HOST, 200)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    expect(server.listTools()).toHaveLength(5);
    const created = await server.callTool("bastion_hosts_create_or_update", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      bastionHostName: "bh1",
      body: { location: "West US" },
    });
    expect(created.isError).toBeUndefined();
    const deleted = await server.callTool("bastion_hosts_delete", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      bastionHostName: "bh1",
    });
    expect(deleted.content[0]?.text).toBe("deleted");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
  });
});
