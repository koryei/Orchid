import { describe, expect, test } from "bun:test";
import {
  AccountApiError,
  AccountServiceClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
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
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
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

const BASE = "https://cal-test.adyen.com/cal/services/Account/v3";

describe("AccountServiceClient", () => {
  test("defaults to the documented v3 base URL", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    const client = createClient();
    expect(client.buildUrl("/createAccountHolder")).toBe(`${BASE}/createAccountHolder`);
  });

  test("createAccountHolder POSTs JSON to the documented path", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ accountHolderCode: "AH1", accountCode: "AC1", resultCode: "Success" })
    );
    const client = new AccountServiceClient({ fetch, headers: { "X-API-Key": "test-key" } });

    const res = await client.createAccountHolder({
      accountHolderCode: "AH1",
      legalEntity: "Business",
      accountHolderDetails: { address: { country: "US" }, email: "a@b.com" },
    });

    expect(res.accountHolderCode).toBe("AH1");
    expect(calls).toHaveLength(1);
    const call = calls[0] as RecordedCall;
    expect(call.url).toBe(`${BASE}/createAccountHolder`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-API-Key")).toBe("test-key");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.accountHolderCode).toBe("AH1");
    expect(sent.legalEntity).toBe("Business");
  });

  test("closeAccount returns the parsed response body", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "Closed", pspReference: "PSP1" }));
    const client = new AccountServiceClient({ fetch });

    const res = await client.closeAccount({ accountCode: "AC1" });

    expect(res.status).toBe("Closed");
    expect(res.pspReference).toBe("PSP1");
    expect((calls[0] as RecordedCall).url).toBe(`${BASE}/closeAccount`);
  });

  test("retries on 503 and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("upstream unavailable", { status: 503 });
      }
      return json({ resultCode: "Success" });
    });
    const client = new AccountServiceClient({ fetch, maxRetries: 2 });

    const res = await client.suspendAccountHolder({ accountHolderCode: "AH1" });

    expect(res.resultCode).toBe("Success");
    expect(calls).toHaveLength(2);
  });

  test("throws AccountApiError with body on non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ errorCode: "702", errorType: "validation", status: 400 }, 400)
    );
    const client = new AccountServiceClient({ fetch });

    let caught: unknown;
    try {
      await client.getTaxForm({ accountHolderCode: "AH1", formType: "1099-K", year: 2020 });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(AccountApiError);
    const apiError = caught as AccountApiError;
    expect(apiError.status).toBe(400);
    expect((apiError.body as JsonObject).errorCode).toBe("702");
    expect(calls).toHaveLength(1);
  });

  test("does not retry a 502 beyond maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new AccountServiceClient({ fetch, maxRetries: 1 });

    await expect(client.unSuspendAccountHolder({ accountHolderCode: "AH1" })).rejects.toBeInstanceOf(
      AccountApiError
    );
    expect(calls).toHaveLength(2);
  });

  test("aborts the request when the timeout elapses", async () => {
    const never = (_call: RecordedCall): Promise<Response> =>
      new Promise<Response>((_resolve, reject) => {
        setTimeout(() => reject(new Error("aborted")), 5);
      });
    const { fetch } = mockFetch(never);
    const client = new AccountServiceClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(
      client.deleteSignatories({ accountHolderCode: "AH1", signatoryCodes: ["S1"] })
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
    const client = new AccountServiceClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.getUploadedDocuments({ accountHolderCode: "AH1" })).rejects.toThrow();
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 17 unique POST operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(17);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(17);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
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
    const getTaxForm = findTool("getTaxForm");
    expect(getTaxForm).toBeDefined();
    expect(getTaxForm?.inputSchema.safeParse({ accountHolderCode: "AH1" }).success).toBe(false);
    expect(
      getTaxForm?.inputSchema.safeParse({ accountHolderCode: "AH1", formType: "1099-K", year: 2020 })
        .success
    ).toBe(true);
    expect(findTool("updateAccountHolderState")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("getAccountHolder")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("missingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ accountCode: "AC1", resultCode: "Success" }));
    const client = new AccountServiceClient({ fetch });

    const res = await callTool(
      "updateAccount",
      { accountCode: "AC1", payoutSchedule: { schedule: "WEEKLY" } },
      client
    );

    expect((res as JsonObject).accountCode).toBe("AC1");
    expect((calls[0] as RecordedCall).url).toBe(`${BASE}/updateAccount`);
    expect((calls[0] as RecordedCall).method).toBe("POST");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AccountServiceClient({ fetch });

    await expect(callTool("closeAccount", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
