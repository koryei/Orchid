import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS } from "../src/client";
import { MCP_SERVER, MCP_TOOLS, createMcpServer, createMcpTools, toolName } from "../src/mcp";
import { ENDPOINT_TABLE, parseParams } from "../src/endpoints/index";

interface Recorded {
  method: string;
  pathname: string;
  query: Record<string, string>;
  auth: string | null;
}

const recorded: Recorded[] = [];
let server: ReturnType<typeof Bun.serve> | undefined;
let baseUrl = "";

beforeAll(() => {
  const started = Bun.serve({
    port: 0,
    fetch(request) {
      const url = new URL(request.url);
      recorded.push({
        method: request.method,
        pathname: url.pathname,
        query: Object.fromEntries(url.searchParams.entries()),
        auth: request.headers.get("X-Auth"),
      });
      if (url.pathname === "/v5/kkid/user") {
        return Response.json({ success: true, user: [{ userId: 10, username: "janedoe" }] });
      }
      if (url.pathname === "/v5/kkid/userlist" && request.method === "POST") {
        return Response.json({ added: "{}", user_id: 42 });
      }
      if (url.pathname === "/v5/kkid/allowance") {
        return Response.json({ success: 1, balance: 25, id: 24 });
      }
      if (url.pathname === "/v5/kkid/wishlist" && request.method === "GET") {
        return Response.json({ success: true, wish: [{ id: 1, title: "Pokemon Cards" }] });
      }
      if (url.pathname === "/v5/authentication/authkey") {
        return Response.json({ auth_key: "8ou7jyubj878h7iunk", success: true });
      }
      if (url.pathname === "/v5/kkid/share") {
        return Response.json({
          auth_link: "https://khome.kumpeapps.com/portal/wish-list.php?token=abc",
          success: true,
        });
      }
      return Response.json({ error: "bad input parameter", success: false }, { status: 400 });
    },
  });
  server = started;
  baseUrl = `http://127.0.0.1:${started.port}/v5`;
});

afterAll(() => {
  server?.stop(true);
});

describe("SDK table", () => {
  test("SDK_ENDPOINTS covers the table and has unique operation ids", () => {
    expect(SDK_ENDPOINTS.length).toBe(ENDPOINT_TABLE.length);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.method).toBe(entry.method.toUpperCase());
      expect(entry.path.startsWith("/")).toBe(true);
    }
  });

  test("parseParams decodes required and optional parameters", () => {
    expect(parseParams("kidUserId:i!,transactionDays:i")).toEqual([
      { name: "kidUserId", type: "i", required: true },
      { name: "transactionDays", type: "i", required: false },
    ]);
  });

  test("buildUrl blocks foreign origins", () => {
    const client = new OrchidClient({ baseUrl });
    const url = client.buildUrl("/kkid/user", { enableBool: true });
    expect(url.searchParams.get("enableBool")).toBe("true");
    expect(() => client.buildUrl("https://evil.example.com/kkid/user")).toThrow();
  });
});

describe("SDK requests", () => {
  test("call sends method, path, query and credential", async () => {
    recorded.length = 0;
    const client = new OrchidClient({ baseUrl, authKey: "secret-key" });
    const data = await client.call<{ success: boolean }>("GET", "/kkid/user", { enableBool: true });
    expect(data.success).toBe(true);
    expect(recorded[0]).toEqual({
      method: "GET",
      pathname: "/v5/kkid/user",
      query: { enableBool: "true" },
      auth: "secret-key",
    });
  });

  test("callOperation resolves an operationId from the table", async () => {
    recorded.length = 0;
    const client = new OrchidClient({ baseUrl });
    const data = await client.callOperation<{ balance: number }>("kkid_allowance_get", {
      kidUserId: 3,
      transactionDays: 7,
    });
    expect(data.balance).toBe(25);
    expect(recorded[0]?.pathname).toBe("/v5/kkid/allowance");
    expect(recorded[0]?.query).toEqual({ kidUserId: "3", transactionDays: "7" });
  });

  test("call rejects a missing required parameter before sending", async () => {
    recorded.length = 0;
    const client = new OrchidClient({ baseUrl });
    await expect(client.call("GET", "/kkid/allowance", {})).rejects.toThrow(ApiError);
    expect(recorded.length).toBe(0);
  });

  test("call surfaces HTTP errors with the documented body", async () => {
    recorded.length = 0;
    const client = new OrchidClient({ baseUrl, maxRetries: 0 });
    await expect(client.call("GET", "/kkid/uncharted")).rejects.toThrow(ApiError);
    expect(recorded.length).toBe(1);
  });

  test("call retries on 429 and honours Retry-After", async () => {
    let attempts = 0;
    const flaky = Bun.serve({
      port: 0,
      fetch() {
        attempts += 1;
        if (attempts === 1) {
          return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
        }
        return Response.json({ success: true });
      },
    });
    try {
      const client = new OrchidClient({
        baseUrl: `http://127.0.0.1:${flaky.port}/v5`,
        maxRetries: 2,
        baseDelayMs: 1,
      });
      const data = await client.call<{ success: boolean }>("GET", "/kkid/user");
      expect(data.success).toBe(true);
      expect(attempts).toBe(2);
    } finally {
      flaky.stop(true);
    }
  });
});

describe("MCP tools", () => {
  test("MCP_TOOLS exposes a strict schema and handler for every operation", () => {
    expect(MCP_TOOLS.length).toBe(ENDPOINT_TABLE.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.name).toBe(toolName(tool.operationId));
    }
  });

  test("generated schema marks required parameters", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "kkid_allowance_get");
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ kidUserId: 3 }).success).toBe(true);
  });

  test("tool handler calls the SDK and returns text content", async () => {
    recorded.length = 0;
    const client = new OrchidClient({ baseUrl });
    const tool = createMcpTools(client).find((entry) => entry.operationId === "kkid_wishlist_get");
    const result = await tool?.handler({ kidUserId: 9 });
    expect(result?.isError).toBeUndefined();
    expect(result?.content[0]?.text).toContain("Pokemon Cards");
    expect(recorded[0]?.query).toEqual({ kidUserId: "9" });
  });

  test("tool handler reports schema violations without a request", async () => {
    recorded.length = 0;
    const client = new OrchidClient({ baseUrl });
    const tool = createMcpTools(client).find((entry) => entry.operationId === "kkid_wishlist_post");
    const result = await tool?.handler({ kidUserId: "not-a-number" });
    expect(result?.isError).toBe(true);
    expect(recorded.length).toBe(0);
  });

  test("MCP server dispatches by tool name", async () => {
    recorded.length = 0;
    const unknown = await MCP_SERVER.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    const bound = createMcpServer(new OrchidClient({ baseUrl }));
    const ok = await bound.callTool("kkid_share_get", {
      linkUserId: "10",
      link: "https://khome.kumpeapps.com/portal/wish-list.php",
      scope: "WishList",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toContain("auth_link");
  });

  test("tool handler surfaces API errors", async () => {
    const tools = createMcpTools(new OrchidClient({ baseUrl, maxRetries: 0 }));
    const created = tools.find((entry) => entry.operationId === "kkid_userlist_post");
    const createdResult = await created?.handler({
      username: "jane",
      password: "pw",
      email: "jane@doe.com",
      firstName: "Jane",
      lastName: "Doe",
    });
    expect(createdResult?.isError).toBeUndefined();
    const failing = tools.find((entry) => entry.operationId === "kkid_apns_post");
    const failed = await failing?.handler({ kidUserId: 1, tool: "register" });
    expect(failed?.isError).toBe(true);
  });
});
