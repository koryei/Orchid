import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ClassicAdministratorListResult,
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

const ADMINISTRATORS: ClassicAdministratorListResult = {
  value: [
    {
      id: "/subscriptions/subId/providers/Microsoft.Authorization/classicAdministrators/classicadminid",
      name: "classicadminid",
      properties: { emailAddress: "test@test.com", role: "ServiceAdministrator;AccountAdministrator" },
      type: "Microsoft.Authorization/classicAdministrators",
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/classicAdministrators",
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("ClassicAdministrators_List");
  });
});

describe("OrchidClient", () => {
  test("classicAdministratorsList hits the administrators path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(ADMINISTRATORS));
    const client = new OrchidClient({ fetch });
    const result = await client.classicAdministratorsList({ subscriptionId: "subId" });
    expect(result).toEqual(ADMINISTRATORS);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subId/providers/Microsoft.Authorization/classicAdministrators");
    expect(url.searchParams.get("api-version")).toBe("2015-07-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("encodes path params and forwards the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(ADMINISTRATORS));
    const client = createClient({ fetch, accessToken: "token-value" });
    await client.classicAdministratorsList({ subscriptionId: "sub id", apiVersion: "2015-07-01" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/providers/Microsoft.Authorization/classicAdministrators"
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("rejects unsafe or missing path parameters", async () => {
    const { fetch } = mockFetch(() => json(ADMINISTRATORS));
    const client = new OrchidClient({ fetch });
    await expect(client.classicAdministratorsList({ subscriptionId: "" })).rejects.toThrow(
      "Missing required path parameter"
    );
    await expect(client.classicAdministratorsList({ subscriptionId: "../other" })).rejects.toThrow(
      "Unsafe path parameter"
    );
  });

  test("rejects unsupported protocols when building URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() =>
      client.buildUrl("/subscriptions/subId/providers/Microsoft.Authorization/classicAdministrators")
    ).toThrow("Unsupported protocol");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(ADMINISTRATORS)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.classicAdministratorsList({ subscriptionId: "sub" })).resolves.toEqual(ADMINISTRATORS);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.classicAdministratorsList({ subscriptionId: "sub" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.classicAdministratorsList({ subscriptionId: "sub" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.classicAdministratorsList({ subscriptionId: "sub" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("classicAdministratorsListAll follows nextLink pagination", async () => {
    const secondPage: ClassicAdministratorListResult = {
      value: [
        {
          id: "/subscriptions/subId/providers/Microsoft.Authorization/classicAdministrators/classicadminid2",
          name: "classicadminid2",
          properties: { emailAddress: "coadmin@test.com", role: "CoAdministrator" },
        },
      ],
    };
    const firstPage: ClassicAdministratorListResult = {
      value: ADMINISTRATORS.value,
      nextLink:
        "https://management.azure.com/subscriptions/subId/providers/Microsoft.Authorization/classicAdministrators?$skiptoken=page2",
    };
    const { fetch, calls } = mockFetch((_url, _init, call) => json(call === 1 ? firstPage : secondPage));
    const client = new OrchidClient({ fetch });
    const all = await client.classicAdministratorsListAll({ subscriptionId: "subId" });
    expect(all).toHaveLength(2);
    expect(all[1]?.name).toBe("classicadminid2");
    expect(calls).toHaveLength(2);
  });

  test("classicAdministratorsListAll refuses cross-origin nextLink values", async () => {
    const page: ClassicAdministratorListResult = {
      value: [],
      nextLink: "https://attacker.test/subscriptions/subId/providers/Microsoft.Authorization/classicAdministrators",
    };
    const { fetch } = mockFetch(() => json(page));
    const client = new OrchidClient({ fetch });
    await expect(client.classicAdministratorsListAll({ subscriptionId: "subId" })).rejects.toThrow(
      "URL origin mismatch"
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
    await expect(
      client.classicAdministratorsList({ subscriptionId: "sub" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes tools covering every OpenAPI operation with strict Zod schemas", () => {
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/classicAdministrators")).toBe(
      true
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ subscriptionId: "" }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ subscriptionId: "sub" }).success).toBe(true);
    }
  });

  test("classic_administrators_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(ADMINISTRATORS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "classic_administrators_list");
    if (!tool) {
      throw new Error("classic_administrators_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subId" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(ADMINISTRATORS));
    expect(calls[0]?.method).toBe("GET");
  });

  test("classic_administrators_list_all handler concatenates pages", async () => {
    const secondPage: ClassicAdministratorListResult = {
      value: [{ name: "classicadminid2", properties: { role: "CoAdministrator" } }],
    };
    const firstPage: ClassicAdministratorListResult = {
      value: ADMINISTRATORS.value,
      nextLink: "https://management.azure.com/next?$skiptoken=page2",
    };
    const { fetch } = mockFetch((_url, _init, call) => json(call === 1 ? firstPage : secondPage));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "classic_administrators_list_all");
    if (!tool) {
      throw new Error("classic_administrators_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subId" });
    expect(result.isError).toBeUndefined();
    const parsed = JSON.parse(result.content[0]?.text ?? "[]") as readonly { name?: string }[];
    expect(parsed).toHaveLength(2);
    expect(parsed[1]?.name).toBe("classicadminid2");
  });

  test("validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("classic_administrators_list", { unexpected: true });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("classic_administrators_list", { subscriptionId: "sub" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools error and listTools reports the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(ADMINISTRATORS)).fetch }));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
    expect(server.tools.length).toBeGreaterThan(0);
    expect(server.version).toBe("0.0.1");
  });
});
