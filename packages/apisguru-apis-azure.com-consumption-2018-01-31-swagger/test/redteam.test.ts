import { describe, expect, test } from "bun:test";
import {
  OrchidClient,
  type Budget,
  type BudgetCreateOrUpdateParams,
  type FetchLike,
} from "../src/client";
import { createMcpServer } from "../src/mcp";
import { ValidationError } from "../src/sanitize";

interface Recorded {
  url: string;
  method: string;
  authorization: string | null;
  headers: Headers;
}

function recorder(): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      authorization: headers.get("Authorization"),
      headers,
    });
    return new Response(JSON.stringify({ value: [] }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

function hostileBody(): Budget {
  const parsed: unknown = JSON.parse('{"__proto__":{"polluted":true},"properties":{"amount":1}}');
  return parsed as Budget;
}

describe("red team: origin override / SSRF", () => {
  test("refuses a base URL with embedded credentials that swaps the origin", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com@evil.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Consumption/operations")).toThrow(
      "SSRF blocked"
    );
  });

  test("a protocol-relative path cannot switch the request host", () => {
    const client = new OrchidClient();
    const url = client.buildUrl("//evil.test/providers/Microsoft.Consumption/operations");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.host).toBe("management.azure.com");
  });

  test("refuses a non-http(s) scheme on the base URL", () => {
    const client = new OrchidClient({ baseUrl: "file:///etc/passwd" });
    expect(() => client.buildUrl("/providers/Microsoft.Consumption/operations")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("red team: path traversal", () => {
  test("dot segments, encoded dots and encoded slashes are refused", async () => {
    const { fetch, calls } = recorder();
    const client = new OrchidClient({ fetch });
    for (const subscriptionId of ["../admin", "%2e%2e/other", "..%2f..%2f", "a/../../b", "..\\x"]) {
      await expect(client.budgetsGet({ subscriptionId, budgetName: "b" })).rejects.toBeInstanceOf(
        ValidationError
      );
    }
    expect(calls).toHaveLength(0);
  });

  test("a hostile budget name never reaches fetch", async () => {
    const { fetch, calls } = recorder();
    const client = new OrchidClient({ fetch });
    await expect(
      client.budgetsDelete({ subscriptionId: "sub", budgetName: "../../subscriptions/other" })
    ).rejects.toThrow("Path traversal blocked");
    expect(calls).toHaveLength(0);
  });

  test("legitimate slashes inside a path parameter stay percent-encoded", async () => {
    const { fetch, calls } = recorder();
    const client = new OrchidClient({ fetch });
    await client.reservationsDetailsListByReservationOrderAndReservation({
      reservationOrderId: "order",
      reservationId: "res/1",
      filter: "properties/usageDate ge '2017-10-01'",
    });
    const pathname = new URL(calls[0]?.url ?? "https://management.azure.com").pathname;
    expect(pathname).toContain("/reservations/res%2F1/");
    expect(pathname).not.toContain("/reservations/res/1/");
  });
});

describe("red team: CRLF / header injection", () => {
  test("a bearer token with CRLF is refused before any request", async () => {
    const { fetch, calls } = recorder();
    const client = new OrchidClient({ fetch, accessToken: "abc\r\nX-Injected: 1" });
    await expect(client.operationsList()).rejects.toThrow("CRLF");
    expect(calls).toHaveLength(0);
  });

  test("custom header values and reserved header names are refused", async () => {
    const { fetch, calls } = recorder();
    const injected = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nX-Evil: 1" } });
    await expect(injected.operationsList()).rejects.toThrow("CRLF");
    const overridden = new OrchidClient({ fetch, headers: { Authorization: "Bearer stolen" } });
    await expect(overridden.operationsList()).rejects.toThrow("Header not allowed");
    const badName = new OrchidClient({ fetch, headers: { "Bad Name": "x" } });
    await expect(badName.operationsList()).rejects.toThrow("Invalid header name");
    expect(calls).toHaveLength(0);
  });
});

describe("red team: prototype pollution", () => {
  test("a __proto__ key in the request body is refused and polls nothing", async () => {
    const { fetch, calls } = recorder();
    const client = new OrchidClient({ fetch });
    const params: BudgetCreateOrUpdateParams = {
      subscriptionId: "sub",
      budgetName: "b",
      body: hostileBody(),
    };
    await expect(client.budgetsCreateOrUpdate(params)).rejects.toThrow("Prototype pollution");
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("the MCP schema rejects a polluted payload", async () => {
    const server = createMcpServer(new OrchidClient());
    const polluted: unknown = JSON.parse(
      '{"subscriptionId":"sub","budgetName":"b","__proto__":{"polluted":true}}'
    );
    const result = await server.callTool("budgets_get", polluted);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid input");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("red team: oversized payloads / ReDoS", () => {
  test("an oversized filter is refused by the SDK", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions/sub/providers/Microsoft.Consumption/usageDetails", {
        $filter: "a".repeat(5_000),
      })
    ).toThrow("Query parameter too long");
  });

  test("an oversized MCP argument is neutralised without calling fetch", async () => {
    const { fetch, calls } = recorder();
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("usage_details_list", {
      subscriptionId: "sub",
      filter: "(".repeat(4_000),
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("too long");
    expect(calls).toHaveLength(0);
  });
});

describe("red team: token leakage and refresh race", () => {
  test("the access token is redacted from network error messages", async () => {
    const token = "super-secret-token-123";
    const failing: FetchLike = async () => {
      throw new Error(`upstream rejected Bearer ${token}`);
    };
    const client = new OrchidClient({ fetch: failing, accessToken: token, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain(token);
    expect(message).toContain("[REDACTED]");
  });

  test("the token is never echoed by validation or HTTP errors", async () => {
    const token = "super-secret-token-123";
    const failing: FetchLike = async () =>
      new Response(JSON.stringify({ error: { message: token } }), { status: 400 });
    const client = new OrchidClient({ fetch: failing, accessToken: token, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain(token);
    expect(message).toContain("HTTP 400");
  });

  test("concurrent requests never share another client's token", async () => {
    const { fetch, calls } = recorder();
    const first = new OrchidClient({ fetch, accessToken: "token-aaaa" });
    const second = new OrchidClient({ fetch, accessToken: "token-bbbb" });
    const jobs: Promise<unknown>[] = [];
    for (let index = 0; index < 10; index += 1) {
      jobs.push(first.operationsList());
      jobs.push(second.operationsList());
    }
    await Promise.all(jobs);
    expect(calls).toHaveLength(20);
    calls.forEach((call, index) => {
      const expected = index % 2 === 0 ? "Bearer token-aaaa" : "Bearer token-bbbb";
      expect(call.authorization).toBe(expected);
    });
  });
});
