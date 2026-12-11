import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { AccountInfoClient, AccountInfoError, MCP_TOOLS, SDK_ENDPOINTS } from "../src/index";
import { ENDPOINT_ROWS, pathParams } from "../src/endpoints";
import { AccountInfoMCPServer } from "../src/mcp";

interface CapturedRequest {
  method: string;
  path: string;
  search: string;
  authorization: string | null;
  contentType: string | null;
  body: string;
}

const captured: CapturedRequest[] = [];
let baseUrl = "";
let server: ReturnType<typeof Bun.serve> | undefined;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = request.method === "GET" || request.method === "DELETE" ? "" : await request.text();
      captured.push({
        method: request.method,
        path: url.pathname,
        search: url.search,
        authorization: request.headers.get("authorization"),
        contentType: request.headers.get("content-type"),
        body,
      });
      if (url.pathname.endsWith("/statements/S1/file")) {
        return new Response("PDF-BYTES", { headers: { "content-type": "application/octet-stream" } });
      }
      if (url.pathname === "/rate-limited") {
        return new Response(JSON.stringify({ Message: "Too Many Requests" }), {
          status: 429,
          headers: { "content-type": "application/json", "Retry-After": "1" },
        });
      }
      if (url.pathname === "/slow") {
        await Bun.sleep(200);
        return Response.json({ ok: true });
      }
      return Response.json({ Data: { path: url.pathname }, Links: { Self: url.toString() } }, { status: 200 });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server?.stop(true);
});

function makeClient(): AccountInfoClient {
  return new AccountInfoClient({ baseUrl, accessToken: "test-token" });
}

describe("SDK client", () => {
  test("GET /accounts sends the bearer token and decodes JSON", async () => {
    captured.length = 0;
    const client = makeClient();
    const result = (await client.call("GetAccounts")) as Record<string, unknown>;
    expect(result["Data"]).toEqual({ path: "/accounts" });
    expect(captured).toHaveLength(1);
    expect(captured[0]?.method).toBe("GET");
    expect(captured[0]?.authorization).toBe("Bearer test-token");
  });

  test("path parameters are substituted and query filters encoded", async () => {
    captured.length = 0;
    const client = makeClient();
    await client.call("GetAccountsAccountIdTransactions", {
      pathParams: { AccountId: "ACC 1" },
      query: { fromBookingDateTime: "2024-01-01T00:00:00Z", toBookingDateTime: undefined },
    });
    expect(captured[0]?.path).toBe("/accounts/ACC%201/transactions");
    expect(captured[0]?.search).toContain("fromBookingDateTime=2024-01-01T00%3A00%3A00Z");
    expect(captured[0]?.search).not.toContain("toBookingDateTime");
  });

  test("POST /account-access-consents sends a JSON body", async () => {
    captured.length = 0;
    const client = makeClient();
    const payload = { Data: { Permissions: ["ReadAccountsBasic"] }, Risk: {} };
    await client.call("CreateAccountAccessConsents", { body: payload });
    expect(captured[0]?.method).toBe("POST");
    expect(captured[0]?.contentType).toBe("application/json");
    expect(JSON.parse(captured[0]?.body ?? "{}")).toEqual(payload);
  });

  test("non JSON responses are returned as text", async () => {
    const client = makeClient();
    const file = await client.call("GetAccountsAccountIdStatementsStatementIdFile", {
      pathParams: { AccountId: "A1", StatementId: "S1" },
    });
    expect(file).toBe("PDF-BYTES");
  });

  test("429 responses raise AccountInfoError with status and payload", async () => {
    const client = new AccountInfoClient({ baseUrl });
    await expect(client.request("GET", "/rate-limited")).rejects.toBeInstanceOf(AccountInfoError);
    try {
      await client.request("GET", "/rate-limited");
    } catch (error) {
      const typed = error as AccountInfoError;
      expect(typed.status).toBe(429);
      expect(typed.message).toBe("Too Many Requests");
    }
  });

  test("missing path parameters are rejected before any request", async () => {
    captured.length = 0;
    const client = makeClient();
    await expect(client.call("GetAccountsAccountId", {})).rejects.toBeInstanceOf(AccountInfoError);
    expect(captured).toHaveLength(0);
  });

  test("timeoutMs aborts a slow request", async () => {
    const client = makeClient();
    await expect(client.request("GET", "/slow", { timeoutMs: 20 })).rejects.toBeInstanceOf(AccountInfoError);
  });
});

describe("MCP server", () => {
  test("tool handlers call the SDK endpoint", async () => {
    captured.length = 0;
    const mcp = new AccountInfoMCPServer(makeClient());
    const result = (await mcp.invoke("GetBalances")) as Record<string, unknown>;
    expect(result["Data"]).toEqual({ path: "/balances" });
    expect(captured[0]?.path).toBe("/balances");
  });

  test("inputSchema rejects a missing path parameter", () => {
    const tool = MCP_TOOLS.find((candidate) => candidate.name === "GetAccountsAccountIdBalances");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ AccountId: "A1" }).success).toBe(true);
  });

  test("every tool has a strict schema matching its path parameters", () => {
    expect(MCP_TOOLS.length).toBe(ENDPOINT_ROWS.length);
    ENDPOINT_ROWS.forEach((row, index) => {
      const tool = MCP_TOOLS[index];
      expect(tool?.name).toBe(row.operationId);
      const needsInput = pathParams(row.path).length > 0 || row.body === true;
      expect(tool?.inputSchema.safeParse({}).success).toBe(!needsInput);
      expect(typeof tool?.handler).toBe("function");
    });
  });
});

describe("manifest parity", () => {
  test("SDK_ENDPOINTS lists every spec operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(29);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    expect(keys.has("POST /account-access-consents")).toBe(true);
    expect(keys.has("DELETE /account-access-consents/{ConsentId}")).toBe(true);
    expect(keys.has("GET /accounts/{AccountId}/statements/{StatementId}/transactions")).toBe(true);
  });
});
