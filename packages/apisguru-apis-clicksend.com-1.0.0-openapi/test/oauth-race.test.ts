import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, createMcpServer } from "../src/index";
import { delay, jsonReply, startMock, stopAllMocks } from "./mock-server";

afterEach(() => {
  stopAllMocks();
});

describe("chaos: single-flight OAuth refresh races", () => {
  test("concurrent 401s share exactly one refresh round-trip", async () => {
    let issued = 0;
    const mock = startMock((request) => {
      const auth = request.headers.get("authorization") ?? "";
      return auth === "Bearer fresh-token"
        ? jsonReply({ authorized: true })
        : jsonReply({ response_code: "INVALID_CREDENTIALS" }, 401);
    });
    const client = new OrchidClient({
      baseUrl: mock.baseUrl,
      token: "stale-token",
      maxRetries: 0,
      refreshToken: async () => {
        issued += 1;
        await delay(20);
        return "fresh-token";
      },
    });

    const results = await Promise.all([
      client.call("GET", "/account"),
      client.call("GET", "/subaccounts"),
      client.call("GET", "/lists"),
      client.call("GET", "/timezones"),
    ]);

    expect(issued).toBe(1);
    expect(client.refreshCountValue).toBe(1);
    for (const result of results) {
      expect(result).toEqual({ authorized: true });
    }
    expect(mock.requests).toHaveLength(8);
  });

  test("a second wave of 401s after the refresh reuses the new token", async () => {
    let issued = 0;
    const mock = startMock((request) => {
      const auth = request.headers.get("authorization") ?? "";
      return auth === "Bearer fresh-token"
        ? jsonReply({ ok: true })
        : jsonReply({ response_code: "INVALID_CREDENTIALS" }, 401);
    });
    const client = new OrchidClient({
      baseUrl: mock.baseUrl,
      token: "stale-token",
      maxRetries: 0,
      refreshToken: async () => {
        issued += 1;
        return "fresh-token";
      },
    });

    await client.call("GET", "/account");
    await client.call("GET", "/account");

    expect(issued).toBe(1);
  });

  test("a rejected refresh propagates and clears the in-flight slot", async () => {
    let issued = 0;
    const mock = startMock(() => jsonReply({ response_code: "INVALID_CREDENTIALS" }, 401));
    const client = new OrchidClient({
      baseUrl: mock.baseUrl,
      token: "stale-token",
      maxRetries: 0,
      refreshToken: async () => {
        issued += 1;
        if (issued === 1) {
          throw new Error("refresh endpoint down");
        }
        return "fresh-token";
      },
    });

    const first = await client.call("GET", "/account").catch((caught: unknown) => caught);
    expect(first).toBeInstanceOf(Error);
    expect((first as Error).message).toMatch(/refresh endpoint down/);

    const second = await client.call("GET", "/account").catch((caught: unknown) => caught);
    expect(issued).toBe(2);
    expect(second).toBeInstanceOf(ApiError);
  });

  test("an empty refreshed credential is refused", async () => {
    const mock = startMock(() => jsonReply({ response_code: "INVALID_CREDENTIALS" }, 401));
    const client = new OrchidClient({
      baseUrl: mock.baseUrl,
      token: "stale-token",
      maxRetries: 0,
      refreshToken: async () => "",
    });

    const error = await client.call("GET", "/account").catch((caught: unknown) => caught);

    expect((error as Error).message).toMatch(/empty credential/);
  });

  test("without a refresh hook the 401 surfaces as ApiError", async () => {
    const mock = startMock(() => jsonReply({ response_code: "INVALID_CREDENTIALS" }, 401));
    const client = new OrchidClient({ baseUrl: mock.baseUrl, maxRetries: 0 });

    const error = await client.call("GET", "/account").catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(401);
    expect(mock.requests).toHaveLength(1);
  });

  test("only one replay happens per call even if the replay also 401s", async () => {
    const mock = startMock(() => jsonReply({ response_code: "INVALID_CREDENTIALS" }, 401));
    let issued = 0;
    const client = new OrchidClient({
      baseUrl: mock.baseUrl,
      token: "stale-token",
      maxRetries: 0,
      refreshToken: async () => {
        issued += 1;
        return `token-${issued}`;
      },
    });

    const error = await client.call("GET", "/account").catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect(issued).toBe(1);
    expect(mock.requests).toHaveLength(2);
  });

  test("refreshCredentials without a hook returns the current token", async () => {
    const client = new OrchidClient({ token: "static-token" });
    expect(await client.refreshCredentials()).toBe("static-token");
    const anonymous = new OrchidClient();
    expect(await anonymous.refreshCredentials()).toBe("");
  });

  test("the refreshed token is used as a Bearer header on the replay", async () => {
    const mock = startMock((request) =>
      request.headers.get("authorization") === "Bearer fresh-token"
        ? jsonReply({ ok: true })
        : jsonReply({}, 401)
    );
    const client = new OrchidClient({
      baseUrl: mock.baseUrl,
      token: "stale-token",
      maxRetries: 0,
      refreshToken: async () => "fresh-token",
    });

    await client.call("GET", "/account");

    expect(mock.requests[1]?.headers.get("authorization")).toBe("Bearer fresh-token");
  });
});

describe("chaos: MCP server under retry and refresh pressure", () => {
  test("tool handlers surface exhausted retries as tool errors", async () => {
    const mock = startMock(() => jsonReply({ response_code: "THROTTLED" }, 429, { "Retry-After": "0" }));
    const client = new OrchidClient({ baseUrl: mock.baseUrl, maxRetries: 1, baseDelayMs: 1 });
    const server = createMcpServer(client);
    const tool = server.tools.find((entry) => entry.method === "GET" && entry.path === "/account");
    expect(tool).toBeDefined();

    const result = await server.callTool(tool?.name ?? "", {});

    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("429")).toBe(true);
    expect(mock.requests).toHaveLength(2);
  });

  test("tool handlers recover once the mock stops throttling", async () => {
    const mock = startMock((_request, index) =>
      index === 0
        ? jsonReply({ response_code: "THROTTLED" }, 429, { "Retry-After": "0" })
        : jsonReply({ data: { balance: "9.99" } })
    );
    const client = new OrchidClient({ baseUrl: mock.baseUrl, maxRetries: 2, baseDelayMs: 1 });
    const server = createMcpServer(client);
    const tool = server.tools.find((entry) => entry.method === "GET" && entry.path === "/account");

    const result = await server.callTool(tool?.name ?? "", {});

    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ data: { balance: "9.99" } });
  });

  test("tool handlers turn malformed JSON into a tool error", async () => {
    const mock = startMock(() => ({ status: 200, body: "not json" }));
    const client = new OrchidClient({ baseUrl: mock.baseUrl, maxRetries: 0 });
    const server = createMcpServer(client);
    const tool = server.tools.find((entry) => entry.method === "GET" && entry.path === "/account");

    const result = await server.callTool(tool?.name ?? "", {});

    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toMatch(/Malformed JSON/);
  });

  test("tool handlers report timeouts without leaking the token", async () => {
    const mock = startMock(() => ({ hang: true }));
    const client = new OrchidClient({
      baseUrl: mock.baseUrl,
      token: "sk_live_secret_token",
      maxRetries: 0,
      timeoutMs: 30,
    });
    const server = createMcpServer(client);
    const tool = server.tools.find((entry) => entry.method === "GET" && entry.path === "/account");

    const result = await server.callTool(tool?.name ?? "", {});

    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain("sk_live_secret_token");
  });
});
