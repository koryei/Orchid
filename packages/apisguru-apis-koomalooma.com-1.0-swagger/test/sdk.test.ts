import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type Commitment,
  type FetchLike,
  type User,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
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

const user: User = {
  partner_id: "partner-1",
  partner_user_id: "customer-1",
  user_session_id: "session-1",
};

const commitment: Commitment = {
  id: "commitment-1",
  loyalty_units: 100,
  free_loyalty_units: 10,
  loyalty_accumulation_value: "1.50",
  user_id: "user-1",
  partner_id: "partner-1",
  goal: { type: "purchase", value: "15.00" },
  redeemable_loyalty_units: 90,
  redeemed_loyalty_units: 0,
  redeemed: false,
  confirmation_status: "pending",
  promotion_goal_description: "Summer purchase",
  promotion_goal_category: "purchase",
  created_at: "2016-12-31T12:34:56+00:00",
  updated_at: "2016-12-31T12:34:56+00:00",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "POST /users",
      "POST /users/{user_id}/commitments",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("createUser posts the user body to /users and sends the JWT header", async () => {
    const { fetch, calls } = mockFetch(() => json(user, 201));
    const client = new OrchidClient({ fetch, apiKey: "jwt-token" });
    const created = await client.createUser(user);
    expect(created).toEqual(user);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.koomalooma.com/api/users");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("X-KoomaLooma-JWT")).toBe("jwt-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(user);
  });

  test("createCommitment encodes the path parameter and forwards the request body", async () => {
    const { fetch, calls } = mockFetch(() => json(commitment, 201));
    const client = createClient({ fetch, baseUrl: "https://example.test/api/" });
    const result = await client.createCommitment("user/1", {
      campaign_id: "campaign-1",
      transaction_value: "15.00",
      promotion_goal_description: "Summer purchase",
      promotion_goal_category: "purchase",
    });
    expect(result).toEqual(commitment);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/users/user%2F1/commitments");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      campaign_id: "campaign-1",
      transaction_value: "15.00",
      promotion_goal_description: "Summer purchase",
      promotion_goal_category: "purchase",
    });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(user, 201)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.createUser(user)).resolves.toEqual(user);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.createUser(user).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.createUser(user)).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 201 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.createUser(user)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects header values containing CRLF", async () => {
    const { fetch } = mockFetch(() => json(user, 201));
    const client = new OrchidClient({ fetch, apiKey: "bad\r\nvalue", maxRetries: 0 });
    await expect(client.createUser(user)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects empty path parameters", async () => {
    const { fetch } = mockFetch(() => json(commitment, 201));
    const client = new OrchidClient({ fetch });
    await expect(
      client.createCommitment("", {
        campaign_id: "campaign-1",
        transaction_value: "1",
        promotion_goal_description: "desc",
        promotion_goal_category: "category",
      })
    ).rejects.toThrow("Path parameter must not be empty");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/users")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["POST /users", "POST /users/{user_id}/commitments"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("create_user handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(user, 201));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "create_user");
    if (!tool) {
      throw new Error("create_user tool missing");
    }
    const result = await tool.handler(user);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(user);
  });

  test("assign_points handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("assign_points", { user_id: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("assign_points", {
      user_id: "user-1",
      campaign_id: "campaign-1",
      transaction_value: "15.00",
      promotion_goal_description: "Summer purchase",
      promotion_goal_category: "purchase",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(user, 201)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
