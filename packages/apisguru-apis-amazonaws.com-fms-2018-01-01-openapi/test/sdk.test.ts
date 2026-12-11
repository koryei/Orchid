import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  FmsApiError,
  FmsClient,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, resolveSameOrigin } from "../src/url";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";
import * as index from "../src/index";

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

const BASE = "https://fms.us-east-1.amazonaws.com";
const POLICY_ID = "a1b2c3d4-e5f6-7890-abcd-ef1234567890";
const LIST_ID = "11111111-2222-3333-4444-555555555555";
const SET_ID = "abcdefghij0123456789AB";

describe("FmsClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/GetAdminAccount")).toBe(`${BASE}/GetAdminAccount`);
    expect(new FmsClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://fms.eu-west-1.amazonaws.com/"
    );
    expect(new FmsClient({ baseUrl: "http://fms.local:8080/" }).buildUrl("/x")).toBe(
      "http://fms.local:8080/x"
    );
  });

  test("getPolicy POSTs JSON with the X-Amz-Target header and parses the policy", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Policy: { PolicyName: "sg-audit" }, PolicyArn: "arn:aws:fms::1:policy/x" })
    );
    const client = new FmsClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.getPolicy({ PolicyId: POLICY_ID });

    expect(res.Policy?.PolicyName).toBe("sg-audit");
    expect(res.PolicyArn).toBe("arn:aws:fms::1:policy/x");
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=AWSFMS_20180101.GetPolicy`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Target")).toBe("AWSFMS_20180101.GetPolicy");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.PolicyId).toBe(POLICY_ID);
  });

  test("listPolicies keeps pagination params in the query string", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ PolicyList: [{ PolicyName: "p1" }], NextToken: "t2" })
    );
    const client = new FmsClient({ fetch });

    const res = await client.listPolicies({ MaxResults: 10, NextToken: "t1" });

    expect(res.NextToken).toBe("t2");
    expect(res.PolicyList?.[0]?.PolicyName).toBe("p1");
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/?MaxResults=10&NextToken=t1#X-Amz-Target=AWSFMS_20180101.ListPolicies`
    );
    expect(call.headers.get("X-Amz-Target")).toBe("AWSFMS_20180101.ListPolicies");
  });

  test("appendQuery leaves paths without params untouched", () => {
    expect(appendQuery("/ListPolicies", { a: undefined })).toBe("/ListPolicies");
    expect(appendQuery("/ListPolicies", { a: "1" })).toBe("/ListPolicies?a=1");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
    expect(appendQuery("/#t", { a: "1" })).toBe("/?a=1#t");
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ AdminAccount: "123456789012", RoleStatus: "READY" });
    });
    const client = new FmsClient({ fetch, maxRetries: 2 });

    const res = await client.getAdminAccount();

    expect(res.AdminAccount).toBe("123456789012");
    expect(res.RoleStatus).toBe("READY");
    expect(calls).toHaveLength(2);
  });

  test("throws FmsApiError with the parsed body on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "InvalidInputException", message: "bad policy id" }, 400)
    );
    const client = new FmsClient({ fetch });

    let caught: unknown;
    try {
      await client.deletePolicy({ PolicyId: POLICY_ID });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(FmsApiError);
    const apiError = caught as FmsApiError;
    expect(apiError.status).toBe(400);
    expect((apiError.body as JsonObject).message).toBe("bad policy id");
    expect(apiError.message).toContain("DeletePolicy");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new FmsClient({ fetch, maxRetries: 1 });

    await expect(client.getAdminAccount()).rejects.toBeInstanceOf(FmsApiError);
    expect(calls).toHaveLength(2);
  });

  test("returns plain text bodies and undefined for empty responses", async () => {
    const text = mockFetch(() => new Response("not json"));
    const textResult = await new FmsClient({ fetch: text.fetch }).getAdminAccount();
    expect(textResult as unknown).toBe("not json");

    const empty = mockFetch(() => new Response(""));
    await expect(
      new FmsClient({ fetch: empty.fetch }).deleteNotificationChannel()
    ).resolves.toBeUndefined();
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new FmsClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.getAdminAccount()).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new FmsClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.getAdminAccount()).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/GetAdminAccount")).toBe(`${BASE}/GetAdminAccount`);
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(url.pathname).toBe("/");
      expect(url.hash).toBe(`#X-Amz-Target=AWSFMS_20180101.${endpoint.operationId}`);
    }
  });

  test("index.ts re-exports the public surface", () => {
    expect(index.SDK_ENDPOINTS).toHaveLength(SDK_ENDPOINTS.length);
    expect(index.MCP_TOOLS).toHaveLength(MCP_TOOLS.length);
    expect(typeof index.createClient).toBe("function");
    expect(index.FmsApiError).toBe(FmsApiError);
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 42 unique POST operations matching the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(42);
    expect(OPERATION_IDS).toHaveLength(42);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(42);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.startsWith("/#X-Amz-Target=AWSFMS_20180101.")).toBe(true);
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
    expect(findTool("GetPolicy")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("GetPolicy")?.inputSchema.safeParse({ PolicyId: POLICY_ID }).success).toBe(true);
    expect(findTool("GetPolicy")?.inputSchema.safeParse({ PolicyId: "short" }).success).toBe(false);
    expect(findTool("DeleteAppsList")?.inputSchema.safeParse({ ListId: LIST_ID }).success).toBe(
      true
    );
    expect(findTool("GetResourceSet")?.inputSchema.safeParse({ Identifier: SET_ID }).success).toBe(
      true
    );
    expect(findTool("GetResourceSet")?.inputSchema.safeParse({ Identifier: "nope" }).success).toBe(
      false
    );
    expect(findTool("ListAppsLists")?.inputSchema.safeParse({ MaxResults: 500 }).success).toBe(
      false
    );
    expect(findTool("ListAppsLists")?.inputSchema.safeParse({ MaxResults: 5 }).success).toBe(true);
    expect(
      findTool("AssociateThirdPartyFirewall")?.inputSchema.safeParse({
        ThirdPartyFirewall: "NOT_A_VENDOR",
      }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Policy: { PolicyName: "billing" }, PolicyArn: "arn:aws:fms::1:policy/billing" })
    );
    const client = new FmsClient({ fetch });

    const res = await callTool("GetPolicy", { PolicyId: POLICY_ID }, client);

    const policy = (res as { Policy?: { PolicyName?: string } }).Policy;
    expect(policy?.PolicyName).toBe("billing");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=AWSFMS_20180101.GetPolicy`);
    expect(call.method).toBe("POST");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new FmsClient({ fetch });

    await expect(callTool("GetPolicy", {}, client)).rejects.toThrow();
    await expect(callTool("GetResourceSet", { Identifier: "bad" }, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
