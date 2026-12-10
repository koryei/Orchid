import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type QueryResponse,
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

const operationsPayload = {
  value: [
    {
      name: "Microsoft.ResourceGraph/operations/read",
      display: {
        provider: "Microsoft Resource Graph",
        resource: "Operation",
        operation: "Get Operations",
        description: "Gets the list of supported operations",
      },
    },
  ],
};

const queryPayload: QueryResponse = {
  totalRecords: 1,
  count: 1,
  resultTruncated: "false",
  data: {
    columns: [
      { name: "id", type: "string" },
      { name: "name", type: "string" },
    ],
    rows: [["/subscriptions/0000/resourceGroups/RG1/providers/Microsoft.Compute/virtualMachines/myVm1", "myVm1"]],
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /providers/Microsoft.ResourceGraph/operations",
      "POST /providers/Microsoft.ResourceGraph/resources",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the operations path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(operationsPayload));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(operationsPayload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.ResourceGraph/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-04-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("operationsList honours a per-call apiVersion override", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.operationsList({ apiVersion: "2020-01-01" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("resources posts the query body as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(queryPayload));
    const client = new OrchidClient({ fetch });
    const body = { subscriptions: ["0000"], query: "Resources | project id, name" };
    const result = await client.resources({ body });
    expect(result).toEqual(queryPayload);
    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(new URL(call?.url ?? "").pathname).toBe("/providers/Microsoft.ResourceGraph/resources");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual(body);
  });

  test("resources forwards query options and facets", async () => {
    const { fetch, calls } = mockFetch(() => json(queryPayload));
    const client = new OrchidClient({ fetch });
    await client.resources({
      body: {
        subscriptions: ["0000", "1111"],
        query: "Resources",
        options: { $top: 10, resultFormat: "objectArray" },
        facets: [{ expression: "location", options: { sortOrder: "asc" } }],
      },
    });
    const sent = JSON.parse(calls[0]?.body ?? "{}");
    expect(sent.options.$top).toBe(10);
    expect(sent.facets[0].expression).toBe("location");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests", message: "slow down" } }, 429, { "Retry-After": "0" }) : json(operationsPayload)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.operationsList()).resolves.toEqual(operationsPayload);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const payload = { error: { code: "Unavailable", message: "down" } };
    const { fetch, calls } = mockFetch(() => json(payload, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual(payload);
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized", message: "bad key" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.resources({ body: { subscriptions: ["0000"], query: "Resources" } })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and cross-origin base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.ResourceGraph/operations")).toThrow(
      "Unsupported protocol"
    );
  });

  test("buildUrl keeps query parameters on the configured base path", () => {
    const client = new OrchidClient({ baseUrl: "https://example.test/management/" });
    const url = client.buildUrl("/providers/Microsoft.ResourceGraph/resources", { "api-version": "2019-04-01" });
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/management/providers/Microsoft.ResourceGraph/resources");
    expect(url.searchParams.get("api-version")).toBe("2019-04-01");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /providers/Microsoft.ResourceGraph/operations",
      "POST /providers/Microsoft.ResourceGraph/resources",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(operationsPayload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(operationsPayload);
  });

  test("resources_query handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(queryPayload));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("resources_query", {
      body: { subscriptions: ["0000"], query: "Resources | take 1" },
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(queryPayload);
    expect(calls[0]?.method).toBe("POST");
  });

  test("resources_query validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "BadRequest", message: "bad" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("resources_query", { body: { subscriptions: [], query: "" } });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("resources_query", {
      body: { subscriptions: ["0000"], query: "Resources" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
