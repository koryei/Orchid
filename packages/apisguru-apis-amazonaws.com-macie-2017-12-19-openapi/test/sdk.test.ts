import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  MacieApiError,
  MacieClient,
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

function empty(status = 200): Response {
  return new Response(null, { status });
}

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

const BASE = "https://macie.us-east-1.amazonaws.com";

describe("MacieClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/")).toBe(`${BASE}/`);
    expect(new MacieClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://macie.eu-west-1.amazonaws.com/"
    );
  });

  test("associateMemberAccount POSTs JSON with the MacieService target header", async () => {
    const { fetch, calls } = mockFetch(() => empty());
    const client = new MacieClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const result = await client.associateMemberAccount({ memberAccountId: "123456789012" });

    expect(result).toBeUndefined();
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    expect(call.headers.get("X-Amz-Target")).toBe("MacieService.AssociateMemberAccount");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.memberAccountId).toBe("123456789012");
  });

  test("associateS3Resources returns the failed resources payload", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ failedS3Resources: [{ errorCode: "403", errorMessage: "denied" }] })
    );
    const client = new MacieClient({ fetch });

    const res = await client.associateS3Resources({
      memberAccountId: "123456789012",
      s3Resources: [
        {
          bucketName: "logs-bucket",
          prefix: "2024/",
          classificationType: { oneTime: "FULL", continuous: "FULL" },
        },
      ],
    });

    expect(res.failedS3Resources?.[0]?.errorCode).toBe("403");
    const call = callAt(calls, 0);
    expect(call.headers.get("X-Amz-Target")).toBe("MacieService.AssociateS3Resources");
    expect(call.url).toBe(`${BASE}/`);
  });

  test("disassociateMemberAccount resolves with no body", async () => {
    const { fetch, calls } = mockFetch(() => empty());
    const client = new MacieClient({ fetch });

    await client.disassociateMemberAccount({ memberAccountId: "210987654321" });

    expect(callAt(calls, 0).headers.get("X-Amz-Target")).toBe(
      "MacieService.DisassociateMemberAccount"
    );
  });

  test("disassociateS3Resources sends the associated resources array", async () => {
    const { fetch, calls } = mockFetch(() => json({ failedS3Resources: [] }));
    const client = new MacieClient({ fetch });

    const res = await client.disassociateS3Resources({
      associatedS3Resources: [{ bucketName: "logs-bucket", prefix: "old/" }],
    });

    expect(res.failedS3Resources).toEqual([]);
    const sent = JSON.parse(callAt(calls, 0).body ?? "{}") as JsonObject;
    expect(sent.associatedS3Resources).toEqual([{ bucketName: "logs-bucket", prefix: "old/" }]);
  });

  test("listMemberAccounts keeps pagination params in the query string", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ memberAccounts: [{ accountId: "123456789012" }], nextToken: "t2" })
    );
    const client = new MacieClient({ fetch });

    const res = await client.listMemberAccounts({ maxResults: 5, nextToken: "t1" });

    expect(res.nextToken).toBe("t2");
    expect(res.memberAccounts?.[0]?.accountId).toBe("123456789012");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/?maxResults=5&nextToken=t1`);
    expect(call.headers.get("X-Amz-Target")).toBe("MacieService.ListMemberAccounts");
  });

  test("listS3Resources returns associated resources with classification", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        s3Resources: [
          {
            bucketName: "logs-bucket",
            classificationType: { oneTime: "NONE", continuous: "FULL" },
          },
        ],
      })
    );
    const client = new MacieClient({ fetch });

    const res = await client.listS3Resources({ memberAccountId: "123456789012" });

    expect(res.s3Resources?.[0]?.classificationType?.continuous).toBe("FULL");
    expect(callAt(calls, 0).url).toBe(`${BASE}/`);
  });

  test("updateS3Resources posts the classification update", async () => {
    const { fetch, calls } = mockFetch(() => json({ failedS3Resources: [] }));
    const client = new MacieClient({ fetch });

    await client.updateS3Resources({
      s3ResourcesUpdate: [
        { bucketName: "logs-bucket", classificationTypeUpdate: { oneTime: "NONE" } },
      ],
    });

    const sent = JSON.parse(callAt(calls, 0).body ?? "{}") as JsonObject;
    expect(sent.s3ResourcesUpdate).toEqual([
      { bucketName: "logs-bucket", classificationTypeUpdate: { oneTime: "NONE" } },
    ]);
    expect(callAt(calls, 0).headers.get("X-Amz-Target")).toBe("MacieService.UpdateS3Resources");
  });

  test("appendQuery leaves paths without params untouched", () => {
    expect(appendQuery("/#X-Amz-Target=MacieService.ListS3Resources", { a: undefined })).toBe(
      "/#X-Amz-Target=MacieService.ListS3Resources"
    );
    expect(appendQuery("/p", { a: "1" })).toBe("/p?a=1");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ memberAccounts: [] });
    });
    const client = new MacieClient({ fetch, maxRetries: 2 });

    const res = await client.listMemberAccounts();

    expect(res.memberAccounts).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws MacieApiError with the parsed body on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "InvalidInputException", message: "bad input" }, 400)
    );
    const client = new MacieClient({ fetch });

    let caught: unknown;
    try {
      await client.associateMemberAccount({ memberAccountId: "123456789012" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(MacieApiError);
    const apiError = caught as MacieApiError;
    expect(apiError.status).toBe(400);
    expect((apiError.body as JsonObject).message).toBe("bad input");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new MacieClient({ fetch, maxRetries: 1 });

    await expect(client.listS3Resources()).rejects.toBeInstanceOf(MacieApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new MacieClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.listMemberAccounts()).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new MacieClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(
      client.updateS3Resources({
        s3ResourcesUpdate: [
          { bucketName: "logs-bucket", classificationTypeUpdate: { continuous: "FULL" } },
        ],
      })
    ).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/")).toBe(`${BASE}/`);
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(url.pathname).toBe("/");
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 7 unique POST operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(7);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(7);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path).toBe(`/#X-Amz-Target=MacieService.${endpoint.operationId}`);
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
    expect(findTool("AssociateMemberAccount")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("AssociateMemberAccount")?.inputSchema.safeParse({ memberAccountId: "123456789012" })
        .success
    ).toBe(true);
    expect(
      findTool("AssociateMemberAccount")?.inputSchema.safeParse({ memberAccountId: "12345" }).success
    ).toBe(false);
    expect(findTool("ListMemberAccounts")?.inputSchema.safeParse({ maxResults: 500 }).success).toBe(
      false
    );
    expect(
      findTool("UpdateS3Resources")?.inputSchema.safeParse({
        s3ResourcesUpdate: [{ bucketName: "b", classificationTypeUpdate: {} }],
      }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ nextToken: "abc", memberAccounts: [] }));
    const client = new MacieClient({ fetch });

    const res = await callTool("ListMemberAccounts", { maxResults: 10 }, client);

    expect((res as { nextToken?: string }).nextToken).toBe("abc");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/?maxResults=10`);
    expect(call.method).toBe("POST");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new MacieClient({ fetch });

    await expect(callTool("AssociateMemberAccount", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
