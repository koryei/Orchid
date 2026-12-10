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

const paging = {
  pageNumber: 1,
  pageSize: 10,
  totalResults: 0,
  _links: { self: { href: "/meta/companies" }, current: { href: "/meta/companies?page=1" } },
};

const companyId = "8a210b68-6988-11ed-a1eb-0242ac120002";
const connectionId = "2e9d2c44-f675-40ba-8049-353bfcb5e171";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(17);
    expect(new Set(keys).size).toBe(17);
    expect(keys).toContain("GET /meta/companies");
    expect(keys).toContain("PATCH /sync/commerce/config/ui/text");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listCompanies sends paging query params and decodes the envelope", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...paging, results: [{ id: companyId, name: "Acme", redirect: "https://link.codat.io/c/1" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listCompanies({ page: 2, pageSize: 50, query: "name=Acme" });
    expect(result.results).toHaveLength(1);
    expect(result.results[0]?.id).toBe(companyId);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe("/meta/companies");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.get("pageSize")).toBe("50");
    expect(url.searchParams.get("query")).toBe("name=Acme");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("path parameters are substituted and URL-encoded", async () => {
    const { fetch, calls } = mockFetch(() => json({ visibleAccounts: ["a", "b"] }));
    const client = createClient({ fetch, baseUrl: "https://api.example.test/" });
    const result = await client.getVisibleAccounts(companyId, "mhco key");
    expect(result.visibleAccounts).toEqual(["a", "b"]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/clients/${companyId}/config/ui/accounts/platform/mhco%20key`);
  });

  test("createCompany posts a JSON body and sets Content-Type", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ id: companyId, name: "Bob's Burgers", redirect: "https://link.codat.io/c/1" })
    );
    const client = new OrchidClient({ fetch });
    const company = await client.createCompany({ name: "Bob's Burgers" });
    expect(company.name).toBe("Bob's Burgers");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "Bob's Burgers" });
  });

  test("updateConnection patches the connection status", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: connectionId, status: "Linked" }));
    const client = new OrchidClient({ fetch });
    const connection = await client.updateConnection(companyId, connectionId, { status: "Linked" });
    expect(connection.status).toBe("Linked");
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.url).toContain(`/meta/companies/${companyId}/connections/${connectionId}`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ status: "Linked" });
  });

  test("sends a Basic Authorization header when an API key is configured", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, apiKey: "secret-key" });
    await client.getSyncStatus(companyId);
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa("secret-key")}`);
  });

  test("getSyncStatus resolves with no body on a 200 response", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.getSyncStatus(companyId)).resolves.toBeUndefined();
  });

  test("getSyncFlowUrl forwards merchantIdentifier as a query param", async () => {
    const { fetch, calls } = mockFetch(() => json({ url: "https://sync-flow.codat.io/x/start?otp=1" }));
    const client = new OrchidClient({ fetch });
    const result = await client.getSyncFlowUrl("gbol", "aiwb", "merchant-1");
    expect(result.url).toContain("otp=1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/config/sync/commerce/gbol/aiwb/start");
    expect(url.searchParams.get("merchantIdentifier")).toBe("merchant-1");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ visibleAccounts: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getVisibleAccounts(companyId, companyId)).resolves.toEqual({ visibleAccounts: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getConfiguration(companyId).catch((err: unknown) => err);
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
    await expect(client.listIntegrations()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getConfigTextSyncFlow()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getConfigTextSyncFlow({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and missing path params", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/meta/companies")).toThrow("Unsupported protocol");
    const plain = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(plain.getConfiguration("")).rejects.toThrow("Missing path parameter: companyId");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(17);
    expect(new Set(keys).size).toBe(17);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_companies handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ ...paging, results: [] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_companies");
    if (!tool) {
      throw new Error("list_companies tool missing");
    }
    const result = await tool.handler({ page: 1 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").pageNumber).toBe(1);
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_configuration", { companyId: "not-a-uuid" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_configuration", { companyId });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("update_config_text_sync_flow forwards the localization body", async () => {
    const { fetch, calls } = mockFetch(() => json({ salesTitle: { required: true, text: "Sales" } }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("update_config_text_sync_flow", {
      body: { salesTitle: { required: true, text: "Sales" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ salesTitle: { required: true, text: "Sales" } });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(17);
  });
});
