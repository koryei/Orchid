import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ClassicAdministratorsClient,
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
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";

const administratorsPayload: ClassicAdministratorListResult = {
  value: [
    {
      id: `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Authorization/classicAdministrators/classicadminid`,
      name: "classicadminid",
      type: "Microsoft.Authorization/classicAdministrators",
      properties: { emailAddress: "test@test.com", role: "ServiceAdministrator;AccountAdministrator" },
    },
    {
      id: `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Authorization/classicAdministrators/classicadminid2`,
      name: "classicadminid2",
      type: "Microsoft.Authorization/classicAdministrators",
      properties: { emailAddress: "coadmin@test.com", role: "CoAdministrator" },
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers the OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/classicAdministrators",
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("ClassicAdministrators_List");
  });
});

describe("ClassicAdministratorsClient", () => {
  test("listClassicAdministrators targets the management host with api-version and decodes JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(administratorsPayload));
    const client = new ClassicAdministratorsClient({ fetch, token: "secret-token" });
    const result = await client.listClassicAdministrators({ subscriptionId: SUBSCRIPTION });
    expect(result).toEqual(administratorsPayload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Authorization/classicAdministrators`
    );
    expect(url.searchParams.get("api-version")).toBe("2015-06-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls).toHaveLength(1);
  });

  test("createClient honours custom baseUrl, apiVersion and headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({
      fetch,
      baseUrl: "https://management.azure.com/",
      apiVersion: "2099-01-01",
      headers: { "x-ms-client-request-id": "abc" },
    });
    await client.listClassicAdministrators({ subscriptionId: SUBSCRIPTION });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Authorization/classicAdministrators`
    );
    expect(url.searchParams.get("api-version")).toBe("2099-01-01");
    expect(calls[0]?.headers.get("x-ms-client-request-id")).toBe("abc");
  });

  test("listAllClassicAdministrators follows nextLink across pages", async () => {
    const pageOne: ClassicAdministratorListResult = {
      value: [{ name: "classicadminid" }],
      nextLink: "https://management.azure.com/subscriptions/sub/providers/Microsoft.Authorization/classicAdministrators?$skiptoken=page2",
    };
    const pageTwo: ClassicAdministratorListResult = { value: [{ name: "classicadminid2" }] };
    const { fetch, calls } = mockFetch((_url, _init, call) => (call === 1 ? json(pageOne) : json(pageTwo)));
    const client = new ClassicAdministratorsClient({ fetch });
    const all = await client.listAllClassicAdministrators({ subscriptionId: SUBSCRIPTION });
    expect(all.map((entry) => entry.name)).toEqual(["classicadminid", "classicadminid2"]);
    expect(calls).toHaveLength(2);
    expect(new URL(calls[1]?.url ?? "").searchParams.get("$skiptoken")).toBe("page2");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(administratorsPayload)
    );
    const client = new ClassicAdministratorsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listClassicAdministrators({ subscriptionId: SUBSCRIPTION })).resolves.toEqual(
      administratorsPayload
    );
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new ClassicAdministratorsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing
      .listClassicAdministrators({ subscriptionId: SUBSCRIPTION })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new ClassicAdministratorsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.listClassicAdministrators({ subscriptionId: ".." })).rejects.toThrow(
      "Path traversal segment rejected"
    );
    await expect(traversal.listClassicAdministrators({ subscriptionId: "" })).rejects.toThrow(
      "Missing path parameter: subscriptionId"
    );

    const malformed = new ClassicAdministratorsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listClassicAdministrators({ subscriptionId: SUBSCRIPTION })).rejects.toThrow(
      "Malformed JSON response"
    );

    expect(() => new ClassicAdministratorsClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects off-origin nextLink continuation (SSRF)", async () => {
    const { fetch } = mockFetch(() =>
      json({ value: [], nextLink: "https://evil.test/steal" } satisfies ClassicAdministratorListResult)
    );
    const client = new ClassicAdministratorsClient({ fetch });
    await expect(client.listAllClassicAdministrators({ subscriptionId: SUBSCRIPTION })).rejects.toThrow(
      "URL origin mismatch (SSRF blocked)"
    );
  });

  test("aborts when the caller signal is triggered", async () => {
    const slowFetch: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          reject(new DOMException("Aborted", "AbortError"));
        });
      });
    const client = new ClassicAdministratorsClient({ fetch: slowFetch, maxRetries: 0, timeoutMs: 5_000 });
    const controller = new AbortController();
    const pending = client.listClassicAdministrators({ subscriptionId: SUBSCRIPTION }, { signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toThrow("Aborted");
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("classic_administrators_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(administratorsPayload));
    const tools = createMcpTools(new ClassicAdministratorsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "classic_administrators_list");
    if (!tool) {
      throw new Error("classic_administrators_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(administratorsPayload));
    expect(calls).toHaveLength(1);
  });

  test("followNextLink returns the flattened administrator list", async () => {
    const pageOne: ClassicAdministratorListResult = {
      value: [{ name: "classicadminid" }],
      nextLink: "https://management.azure.com/subscriptions/sub/providers/Microsoft.Authorization/classicAdministrators?$skiptoken=p2",
    };
    const { fetch } = mockFetch((_url, _init, call) =>
      call === 1 ? json(pageOne) : json({ value: [{ name: "classicadminid2" }] })
    );
    const server = createMcpServer(new ClassicAdministratorsClient({ fetch }));
    const result = await server.callTool("classic_administrators_list", {
      subscriptionId: SUBSCRIPTION,
      followNextLink: true,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify([{ name: "classicadminid" }, { name: "classicadminid2" }]));
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new ClassicAdministratorsClient({ fetch }));
    const invalid = await server.callTool("classic_administrators_list", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("classic_administrators_list", { subscriptionId: SUBSCRIPTION });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools fail and listTools reports the catalogue", async () => {
    const server = createMcpServer(new ClassicAdministratorsClient({ fetch: mockFetch(() => json({})).fetch }));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
    expect(server.listTools()[0]?.name).toBe("classic_administrators_list");
    expect(server.name).toContain("classicadmincalls-2015-06-01-swagger");
  });
});
