import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type OperationListResult,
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

const OPERATIONS_PATH = "/providers/Microsoft.DomainRegistration/operations";

const samplePage: OperationListResult = {
  value: [
    {
      name: "Microsoft.DomainRegistration/domains/Read",
      origin: "user,system",
      display: {
        description: "Get the list of domains",
        operation: "Get Domains",
        provider: "Microsoft Domains",
        resource: "Domain",
      },
    },
    {
      name: "Microsoft.DomainRegistration/register/action",
      origin: "user,system",
      display: { operation: "Register Microsoft Domains resource provider" },
    },
  ],
  nextLink: "https://management.azure.com/providers/Microsoft.DomainRegistration/operations?page=2",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${OPERATIONS_PATH}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("DomainRegistrationProvider_ListOperations");
  });
});

describe("OrchidClient", () => {
  test("listOperations hits the operations path with the default api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(samplePage));
    const client = new OrchidClient({ fetch });
    const page = await client.listOperations();
    expect(page.value).toHaveLength(2);
    expect(page.nextLink).toBe(samplePage.nextLink);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(OPERATIONS_PATH);
    expect(url.searchParams.get("api-version")).toBe("2015-04-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listOperations forwards an explicit api-version and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, accessToken: "token-value" });
    const page = await client.listOperations({ apiVersion: "2020-01-01" });
    expect(page.value).toEqual([]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("listOperations follows a nextLink page and listAllOperations concatenates pages", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.searchParams.get("page") === "2"
        ? json({ value: [{ name: "second-page-operation" }] })
        : json(samplePage)
    );
    const client = new OrchidClient({ fetch });
    const all = await client.listAllOperations();
    expect(all.map((entry) => entry.name)).toEqual([
      "Microsoft.DomainRegistration/domains/Read",
      "Microsoft.DomainRegistration/register/action",
      "second-page-operation",
    ]);
    expect(calls).toHaveLength(2);
    expect(calls[1]?.url).toBe(samplePage.nextLink);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects a payload without the value array", async () => {
    const { fetch } = mockFetch(() => json({ nextLink: "x" }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Unexpected operations payload");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listOperations().catch((err: unknown) => err);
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
    await expect(client.listOperations()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listOperations({}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and cross-origin nextLinks", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl(OPERATIONS_PATH)).toThrow("Unsupported protocol");
    const same = new OrchidClient({ baseUrl: "https://management.azure.com" });
    await expect(
      same.listOperations({ nextLink: "https://evil.example/providers/operations" })
    ).rejects.toThrow("URL origin mismatch");
  });

  test("rejects CRLF sequences in configured header values", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({
      fetch,
      maxRetries: 0,
      headers: { "X-Trace": "value\r\nInjected: 1" },
    });
    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([`GET ${OPERATIONS_PATH}`]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.operationId).toBe("DomainRegistrationProvider_ListOperations");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("handler executes the SDK call and returns the operations catalogue", async () => {
    const { fetch, calls } = mockFetch(() => json(samplePage));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_domain_registration_operations");
    if (!tool) {
      throw new Error("operations tool missing");
    }
    const result = await tool.handler({ apiVersion: "2015-04-01" });
    expect(result.isError).toBeUndefined();
    const parsed = JSON.parse(result.content[0]?.text ?? "{}") as OperationListResult;
    expect(parsed.value).toHaveLength(2);
    expect(calls).toHaveLength(1);
  });

  test("handler can follow every page when followAllPages is set", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.searchParams.get("page") === "2"
        ? json({ value: [{ name: "second-page-operation" }] })
        : json(samplePage)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("list_domain_registration_operations", {
      followAllPages: true,
    });
    expect(result.isError).toBeUndefined();
    const parsed = JSON.parse(result.content[0]?.text ?? "[]") as { name?: string }[];
    expect(parsed).toHaveLength(3);
    expect(calls).toHaveLength(2);
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("list_domain_registration_operations", {
      apiVersion: 42,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("list_domain_registration_operations", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
    expect(server.name).toBe(
      "apisguru-apis-azure.com-web-domainregistrationprovider-2015-04-01-swagger"
    );
  });
});
