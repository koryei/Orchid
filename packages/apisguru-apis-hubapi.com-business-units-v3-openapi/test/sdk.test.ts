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
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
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

const collection = {
  results: [
    { id: "101", name: "Sample Business Unit", logoMetadata: { logoUrl: "examplelogourl.com" } },
    { id: "102", name: "Second Business Unit" },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers the Business Units OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /business-units/v3/business-units/user/{userId}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getBusinessUnitsByUserId hits the user path and decodes the collection", async () => {
    const { fetch, calls } = mockFetch(() => json(collection));
    const client = new OrchidClient({ fetch });
    const result = await client.getBusinessUnitsByUserId({ userId: "12345" });
    expect(result).toEqual(collection);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.hubapi.com/business-units/v3/business-units/user/12345");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("forwards repeated properties and name query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ results: [] }));
    const client = createClient({ fetch });
    await client.getBusinessUnitsByUserId({
      userId: "9",
      properties: ["logoMetadata"],
      name: ["Alpha", "Beta"],
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/business-units/v3/business-units/user/9");
    expect(url.searchParams.getAll("properties")).toEqual(["logoMetadata"]);
    expect(url.searchParams.getAll("name")).toEqual(["Alpha", "Beta"]);
  });

  test("encodes path identifiers and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ results: [] }));
    const client = new OrchidClient({ fetch, accessToken: "secret-token", baseUrl: "https://example.test/api/" });
    await client.getBusinessUnitsByUserId({ userId: "a/b c" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/business-units/v3/business-units/user/a%2Fb%20c");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(collection)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getBusinessUnitsByUserId({ userId: "1" })).resolves.toEqual(collection);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getBusinessUnitsByUserId({ userId: "1" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ category: "INVALID_AUTHENTICATION" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getBusinessUnitsByUserId({ userId: "1" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getBusinessUnitsByUserId({ userId: "1" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.getBusinessUnitsByUserId({ userId: "1" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects empty identifiers and unsupported protocols", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/business-units/v3/business-units/user/1")).toThrow("Unsupported protocol");
    await expect(client.getBusinessUnitsByUserId({ userId: "" })).rejects.toThrow("userId is required");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /business-units/v3/business-units/user/{userId}"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ userId: "" }).success).toBe(false);
    }
  });

  test("handler executes the SDK call with validated input", async () => {
    const { fetch, calls } = mockFetch(() => json(collection));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_business_units_by_user_id");
    if (!tool) {
      throw new Error("get_business_units_by_user_id tool missing");
    }
    const result = await tool.handler({ userId: "12345", properties: ["logoMetadata"] });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(collection));
    expect(new URL(calls[0]?.url ?? "").searchParams.getAll("properties")).toEqual(["logoMetadata"]);
  });

  test("reports validation and HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_business_units_by_user_id", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_business_units_by_user_id", { userId: "1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ results: [] })).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
