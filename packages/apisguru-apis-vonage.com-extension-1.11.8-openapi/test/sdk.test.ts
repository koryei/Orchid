import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type EndUserRouteHalResponse,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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

const HAL_RESPONSE: EndUserRouteHalResponse = {
  _embedded: {
    data: {
      extension_number: "789",
      location_id: 145214,
      caller_id: "John Smith",
      dnd_enabled: false,
      block_caller_id: false,
      vtt_enabled: true,
      user: { email: "john.smith@example.com", login_name: "jsmith" },
      dids: [{ phone_number: "14155550100", custom_tag: "My Tag" }],
      extension_handsets: [{ handset_name: "line1-VH6370927", sip_id: "VH16370927" }],
    },
  },
  _links: { self: { href: "https://api.vonage.com/t/vbc.prod/provisioning/self" } },
  page: 1,
  page_size: 10,
  total_items: 100,
  total_pages: 10,
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /api/accounts/{account_id}/extensions",
      "GET /api/accounts/{account_id}/extensions/{extension_number}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getAccountExtensions hits the collection path and forwards filters", async () => {
    const { fetch, calls } = mockFetch(() => json(HAL_RESPONSE));
    const client = new OrchidClient({ fetch, token: "secret-token" });
    const result = await client.getAccountExtensions("acc 1", {
      pageSize: 10,
      page: 2,
      locationId: 145214,
      phoneNumber: "14155550100",
      loginName: "jsmith",
      email: "john.smith@example.com",
    });

    expect(result).toEqual(HAL_RESPONSE);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");

    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/t/vbc.prod/provisioning/api/accounts/acc%201/extensions");
    expect(url.searchParams.get("page_size")).toBe("10");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.get("location_id")).toBe("145214");
    expect(url.searchParams.get("phone_number")).toBe("14155550100");
    expect(url.searchParams.get("login_name")).toBe("jsmith");
    expect(url.searchParams.get("email")).toBe("john.smith@example.com");
  });

  test("omits unset query filters from the collection request", async () => {
    const { fetch, calls } = mockFetch(() => json({ total_items: 0 }));
    const client = createClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.getAccountExtensions("42");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/api/accounts/42/extensions");
    expect([...url.searchParams.keys()]).toEqual([]);
  });

  test("getAccountExtensionByID interpolates the extension number into the path", async () => {
    const { fetch, calls } = mockFetch(() => json(HAL_RESPONSE));
    const client = new OrchidClient({ fetch });
    const result = await client.getAccountExtensionByID("1234567", { extensionNumber: 789 });
    expect(result._embedded?.data?.extension_number).toBe("789");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/t/vbc.prod/provisioning/api/accounts/1234567/extensions/789");
  });

  test("rejects a non-integer extension number before performing any request", async () => {
    const { fetch, calls } = mockFetch(() => json(HAL_RESPONSE));
    const client = new OrchidClient({ fetch });
    await expect(client.getAccountExtensionByID("1", { extensionNumber: 1.5 })).rejects.toThrow(
      "extensionNumber must be an integer"
    );
    expect(calls).toHaveLength(0);
  });

  test("surfaces 404 as ApiError carrying the parsed error body", async () => {
    const { fetch, calls } = mockFetch(() => json({ msg: "Extension not found", status: 404 }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.getAccountExtensionByID("1", { extensionNumber: 9 }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ msg: "Extension not found", status: 404 });
    }
    expect(calls).toHaveLength(1);
  });

  test("retries 429 honouring Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ msg: "slow down" }, 429, { "Retry-After": "0" }) : json(HAL_RESPONSE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getAccountExtensions("1")).resolves.toEqual(HAL_RESPONSE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ msg: "unavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.getAccountExtensions("1")).rejects.toThrow("HTTP 503");
    expect(calls).toHaveLength(2);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getAccountExtensions("1")).rejects.toThrow("Malformed JSON response");
  });

  test("rejects non-http protocols for the configured base URL", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/api/accounts/1/extensions")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /api/accounts/{account_id}/extensions",
      "GET /api/accounts/{account_id}/extensions/{extension_number}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_account_extensions handler executes the SDK call with mapped arguments", async () => {
    const { fetch, calls } = mockFetch(() => json(HAL_RESPONSE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_account_extensions");
    if (!tool) {
      throw new Error("get_account_extensions tool missing");
    }
    const result = await tool.handler({ account_id: "1234567", page_size: 10, login_name: "jsmith" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(HAL_RESPONSE));
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/t/vbc.prod/provisioning/api/accounts/1234567/extensions");
    expect(url.searchParams.get("page_size")).toBe("10");
    expect(url.searchParams.get("login_name")).toBe("jsmith");
  });

  test("get_account_extension_by_id validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ msg: "Extension not found", status: 404 }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));

    const invalid = await server.callTool("get_account_extension_by_id", {
      account_id: "",
      extension_number: 789,
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);

    const failure = await server.callTool("get_account_extension_by_id", {
      account_id: "1234567",
      extension_number: 789,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers both operations", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
    expect(server.name).toBe("apisguru-apis-vonage.com-extension-1.11.8-openapi");
    expect(server.version).toBe("1.11.8");
  });
});
