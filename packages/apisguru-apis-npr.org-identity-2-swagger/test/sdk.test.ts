import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type UserDocument,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : null,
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

const userDocument: UserDocument = {
  version: "1.0",
  href: "https://identity.api.npr.org/v2/user",
  attributes: {
    id: "user-1",
    firstName: "Ada",
    lastName: "Lovelace",
    cohort: { id: "control", name: "Control" },
    organizations: [
      { id: "org-1", displayName: "WNYC", call: "WNYC", city: "New York" },
    ],
    algolia: [{ apiKey: "search-key" }],
  },
  items: [],
  links: {},
  errors: [],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "POST /v2/following",
      "PUT /v2/stations",
      "DELETE /v2/user",
      "GET /v2/user",
      "POST /v2/user/inherit",
    ]);
    const unique = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(unique.size).toBe(SDK_ENDPOINTS.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getUser issues GET /v2/user with the bearer token and Accept header", async () => {
    const { fetch, calls } = mockFetch(() => json(userDocument));
    const client = new OrchidClient({ fetch, accessToken: "token-abc" });
    const user = await client.getUser();
    expect(user.attributes.firstName).toBe("Ada");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://identity.api.npr.org/v2/user");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("deleteUser issues DELETE /v2/user", async () => {
    const { fetch, calls } = mockFetch(() => json(userDocument));
    const client = createClient({ fetch, accessToken: "token-abc" });
    const result = await client.deleteUser();
    expect(result.attributes.id).toBe("user-1");
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe("https://identity.api.npr.org/v2/user");
  });

  test("postFollowing serializes the affiliation body as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(userDocument, 201));
    const client = new OrchidClient({ fetch });
    await client.postFollowing({ id: "agg-1", href: "https://api.npr.org/agg-1", following: true });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual({
      id: "agg-1",
      href: "https://api.npr.org/agg-1",
      following: true,
    });
  });

  test("updateStations sends the station array with a Collection.Doc content type", async () => {
    const { fetch, calls } = mockFetch(() => json(userDocument, 201));
    const client = new OrchidClient({ fetch });
    await client.updateStations([101, 202], {
      contentType: "application/vnd.collection.doc+json",
    });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url).toBe("https://identity.api.npr.org/v2/stations");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/vnd.collection.doc+json");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual([101, 202]);
  });

  test("inheritFromTempUser passes temp_user as a query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(userDocument, 202));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/" });
    await client.inheritFromTempUser(4242);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/v2/user/inherit");
    expect(url.searchParams.get("temp_user")).toBe("4242");
    expect(calls[0]?.method).toBe("POST");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json(userDocument)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const user = await client.getUser();
    expect(user.attributes.id).toBe("user-1");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "maintenance" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getUser().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "maintenance" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "token expired" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getUser()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getUser()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects header values containing CRLF", async () => {
    const { fetch } = mockFetch(() => json(userDocument));
    const client = new OrchidClient({ fetch, accessToken: "bad\r\nInjected: 1" });
    await expect(client.getUser()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getUser({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v2/user")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "POST /v2/following",
      "PUT /v2/stations",
      "DELETE /v2/user",
      "GET /v2/user",
      "POST /v2/user/inherit",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_user handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(userDocument));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_user");
    if (!tool) {
      throw new Error("get_user tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "null").attributes.id).toBe("user-1");
  });

  test("update_stations handler validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad request" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("update_stations", { stationIds: [] });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("update_stations", { stationIds: [1] });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("inherit_from_temp_user handler forwards temp_user", async () => {
    const { fetch, calls } = mockFetch(() => json(userDocument, 202));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("inherit_from_temp_user", { temp_user: 7 });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("temp_user")).toBe("7");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(userDocument)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
