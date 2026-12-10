import { describe, expect, test } from "bun:test";
import {
  BudgetsApiError,
  BudgetsClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, resolveSameOrigin } from "../src/url";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

const BASE = "https://budgets.amazonaws.com";
const ACCOUNT = "123456789012";
const ACTION_ID = "12345678-1234-1234-1234-123456789012";

const notification = {
  NotificationType: "ACTUAL" as const,
  ComparisonOperator: "GREATER_THAN" as const,
  Threshold: 80,
};

describe("BudgetsClient", () => {
  test("defaults to the documented base URL and honours baseUrl overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/DescribeBudgets")).toBe(`${BASE}/DescribeBudgets`);
    expect(
      new BudgetsClient({ baseUrl: "https://budgets.eu-west-1.amazonaws.com/" }).buildUrl("/")
    ).toBe("https://budgets.eu-west-1.amazonaws.com/");
  });

  test("describeBudgets POSTs JSON with the X-Amz-Target header and paginates", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        Budgets: [{ BudgetName: "monthly", TimeUnit: "MONTHLY", BudgetType: "COST" }],
        NextToken: "t2",
      })
    );
    const client = new BudgetsClient({ fetch, headers: { Authorization: "AWS4-HMAC-SHA256 sig" } });

    const res = await client.describeBudgets({ AccountId: ACCOUNT, MaxResults: 5, NextToken: "t1" });

    expect(res.NextToken).toBe("t2");
    expect(res.Budgets?.[0]?.BudgetName).toBe("monthly");
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/?MaxResults=5&NextToken=t1#X-Amz-Target=AWSBudgetServiceGateway.DescribeBudgets`
    );
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("Authorization")).toBe("AWS4-HMAC-SHA256 sig");
    expect(call.headers.get("X-Amz-Target")).toBe("AWSBudgetServiceGateway.DescribeBudgets");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.AccountId).toBe(ACCOUNT);
  });

  test("createBudget sends the budget payload and returns an empty success body", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new BudgetsClient({ fetch });

    const res = await client.createBudget({
      AccountId: ACCOUNT,
      Budget: { BudgetName: "monthly", TimeUnit: "MONTHLY", BudgetType: "COST" },
    });

    expect(res).toEqual({});
    const call = callAt(calls, 0);
    expect(call.headers.get("X-Amz-Target")).toBe("AWSBudgetServiceGateway.CreateBudget");
    const sent = JSON.parse(call.body ?? "{}") as { Budget?: { BudgetName?: string } };
    expect(sent.Budget?.BudgetName).toBe("monthly");
  });

  test("executeBudgetAction round-trips the execution type", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        AccountId: ACCOUNT,
        BudgetName: "monthly",
        ActionId: ACTION_ID,
        ExecutionType: "APPROVE_BUDGET_ACTION",
      })
    );
    const client = new BudgetsClient({ fetch });

    const res = await client.executeBudgetAction({
      AccountId: ACCOUNT,
      BudgetName: "monthly",
      ActionId: ACTION_ID,
      ExecutionType: "APPROVE_BUDGET_ACTION",
    });

    expect(res.ExecutionType).toBe("APPROVE_BUDGET_ACTION");
    expect(callAt(calls, 0).headers.get("X-Amz-Target")).toBe(
      "AWSBudgetServiceGateway.ExecuteBudgetAction"
    );
  });

  test("appendQuery leaves paths without params untouched", () => {
    expect(appendQuery("/DescribeBudgets", { a: undefined })).toBe("/DescribeBudgets");
    expect(appendQuery("/DescribeBudgets", { a: "1" })).toBe("/DescribeBudgets?a=1");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
    expect(appendQuery("/#target", { a: "1" })).toBe("/?a=1#target");
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ Budget: { BudgetName: "monthly" } });
    });
    const client = new BudgetsClient({ fetch, maxRetries: 2 });

    const res = await client.describeBudget({ AccountId: ACCOUNT, BudgetName: "monthly" });

    expect(res.Budget?.BudgetName).toBe("monthly");
    expect(calls).toHaveLength(2);
  });

  test("throws BudgetsApiError with the parsed body on a non-retryable 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: "denied" }, 403)
    );
    const client = new BudgetsClient({ fetch });

    let caught: unknown;
    try {
      await client.deleteBudget({ AccountId: ACCOUNT, BudgetName: "monthly" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(BudgetsApiError);
    const apiError = caught as BudgetsApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new BudgetsClient({ fetch, maxRetries: 1 });

    await expect(
      client.updateBudget({
        AccountId: ACCOUNT,
        NewBudget: { BudgetName: "monthly", TimeUnit: "MONTHLY", BudgetType: "COST" },
      })
    ).rejects.toBeInstanceOf(BudgetsApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new BudgetsClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(
      client.describeBudgetNotificationsForAccount({ AccountId: ACCOUNT })
    ).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new BudgetsClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(
      client.updateSubscriber({
        AccountId: ACCOUNT,
        BudgetName: "monthly",
        Notification: notification,
        OldSubscriber: { SubscriptionType: "EMAIL", Address: "old@example.com" },
        NewSubscriber: { SubscriptionType: "EMAIL", Address: "new@example.com" },
      })
    ).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/DescribeBudgets")).toBe(`${BASE}/DescribeBudgets`);
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(`${url.pathname}${url.hash}`).toBe(endpoint.path);
      expect(url.search).toBe("");
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 23 unique POST operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(23);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(23);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.startsWith("/#X-Amz-Target=AWSBudgetServiceGateway.")).toBe(true);
      expect(endpoint.path.endsWith(endpoint.operationId)).toBe(true);
    }
  });
});

describe("MCP_TOOLS", () => {
  test("covers exactly the SDK endpoint surface with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    const toolKeys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    expect(toolKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });

  test("listTools exposes name, description and input schema", () => {
    const listed = listTools();
    expect(listed).toHaveLength(MCP_TOOLS.length);
    for (const entry of listed) {
      expect(entry.name.length).toBeGreaterThan(0);
      expect(entry.description.length).toBeGreaterThan(0);
      expect(typeof entry.inputSchema.safeParse).toBe("function");
    }
  });

  test("input schemas reject invalid payloads", () => {
    expect(findTool("DescribeBudget")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("DescribeBudget")?.inputSchema.safeParse({
        AccountId: ACCOUNT,
        BudgetName: "monthly",
      }).success
    ).toBe(true);
    expect(
      findTool("DescribeBudget")?.inputSchema.safeParse({
        AccountId: "12345",
        BudgetName: "monthly",
      }).success
    ).toBe(false);
    expect(
      findTool("DescribeBudget")?.inputSchema.safeParse({
        AccountId: ACCOUNT,
        BudgetName: "bad/action/name",
      }).success
    ).toBe(false);
    expect(
      findTool("DescribeBudgets")?.inputSchema.safeParse({ AccountId: ACCOUNT, MaxResults: 500 })
        .success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Notifications: [{ NotificationType: "ACTUAL", Threshold: 80 }] })
    );
    const client = new BudgetsClient({ fetch });

    const res = await callTool(
      "DescribeNotificationsForBudget",
      { AccountId: ACCOUNT, BudgetName: "monthly" },
      client
    );

    const notifications = (res as { Notifications?: Array<{ Threshold?: number }> }).Notifications;
    expect(notifications?.[0]?.Threshold).toBe(80);
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/#X-Amz-Target=AWSBudgetServiceGateway.DescribeNotificationsForBudget`
    );
    expect(call.method).toBe("POST");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new BudgetsClient({ fetch });

    await expect(callTool("DeleteBudgetAction", { AccountId: ACCOUNT }, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
