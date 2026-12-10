import { describe, expect, test } from "bun:test";
import {
  ApiError,
  NetworkOperationsClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type OperationListResult,
} from "../src/client";
import { MCP_TOOLS, OPERATION_LIST_SCHEMA, createMcpServer, createMcpTools } from "../src/mcp";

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

const OPERATIONS_PATH = "/providers/Microsoft.Network/operations";

const LIST_RESULT: OperationListResult = {
  value: [
    {
      name: "Microsoft.Network/localnetworkgateways/read",
      display: {
        provider: "Microsoft Network",
        resource: "LocalNetworkGateway",
        operation: "Get LocalNetworkGateway",
        description: "Gets LocalNetworkGateway",
      },
      origin: "user,system",
      properties: {
        serviceSpecification: {
          logSpecifications: [{ name: "NetworkSecurityGroupEvent", displayName: "Event", blobDuration: "PT1H" }],
          metricSpecifications: [
            {
              name: "BytesSentRate",
              displayName: "Bytes Sent",
              unit: "Count",
              aggregationType: "Total",
              availabilities: [{ timeGrain: "00:01:00", retention: "00:00:00", blobDuration: "01:00:00" }],
              dimensions: [{ name: "Direction", displayName: "Direction", internalName: "direction" }],
              fillGapWithZero: false,
              enableRegionalMdmAccount: false,
              isInternal: false,
            },
          ],
        },
      },
    },
  ],
  nextLink: "https://management.azure.com/providers/Microsoft.Network/operations?page=2",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([`GET ${OPERATIONS_PATH}`]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("Operations_List");
  });
});

describe("NetworkOperationsClient", () => {
  test("listOperations targets the management host with api-version and decodes JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const client = new NetworkOperationsClient({ fetch, token: "secret-token" });
    const result = await client.listOperations();
    expect(result).toEqual(LIST_RESULT);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(OPERATIONS_PATH);
    expect(url.searchParams.get("api-version")).toBe("2019-04-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("honours a per-call api version and a custom base URL", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const client = createClient({ fetch, baseUrl: "https://management.azure.com/" });
    const result = await client.listOperations({ apiVersion: "2020-01-01" });
    expect(result.value).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(OPERATIONS_PATH);
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(LIST_RESULT)
    );
    const client = new NetworkOperationsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations()).resolves.toEqual(LIST_RESULT);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new NetworkOperationsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects malformed JSON, empty api versions and unsafe base URLs", async () => {
    const malformed = new NetworkOperationsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listOperations()).rejects.toThrow("Malformed JSON response");

    const client = new NetworkOperationsClient({ fetch: mockFetch(() => json(LIST_RESULT)).fetch });
    await expect(client.listOperations({ apiVersion: "" })).rejects.toThrow("Missing query parameter: api-version");

    expect(() => new NetworkOperationsClient({ baseUrl: "ftp://example.test" }).buildUrl(OPERATIONS_PATH)).toThrow(
      "Unsupported protocol"
    );
  });

  test("aborts in-flight requests and rejects CRLF header injection", async () => {
    const controller = new AbortController();
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = new NetworkOperationsClient({ fetch: hanging, maxRetries: 0, timeoutMs: 5_000 });
    const pending = client.listOperations({ signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toThrow("aborted");

    const injected = new NetworkOperationsClient({
      fetch: mockFetch(() => json(LIST_RESULT)).fetch,
      headers: { "X-Trace": "value\r\nX-Evil: 1" },
    });
    await expect(injected.listOperations()).rejects.toThrow("Invalid CRLF sequence");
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
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(["Operations_List"]);
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const tools = createMcpTools(new NetworkOperationsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({ apiVersion: "2019-04-01" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(LIST_RESULT));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(OPERATIONS_PATH);
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new NetworkOperationsClient({ fetch }));
    const invalid = await server.callTool("operations_list", { apiVersion: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("operations_list", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools fail and the catalogue lists every tool", async () => {
    const server = createMcpServer(
      new NetworkOperationsClient({ fetch: mockFetch(() => json(LIST_RESULT)).fetch })
    );
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
    expect(server.listTools()[0]?.name).toBe("operations_list");
    expect(OPERATION_LIST_SCHEMA.safeParse(LIST_RESULT).success).toBe(true);
  });
});
