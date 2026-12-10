import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  RecycleBinApiError,
  RecycleBinClient,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, fillPath, resolveSameOrigin } from "../src/url";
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

const BASE = "https://rbin.us-east-1.amazonaws.com";
const RULE_ID = "abc12345678";
const RULE_ARN = "arn:aws:rbin:us-east-1:123456789012:rule/abc12345678";

describe("RecycleBinClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/rules")).toBe(`${BASE}/rules`);
    expect(new RecycleBinClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://rbin.eu-west-1.amazonaws.com/"
    );
  });

  test("createRule POSTs JSON and returns the parsed rule", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Identifier: RULE_ID, Status: "pending", LockState: "unlocked" }, 201)
    );
    const client = new RecycleBinClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.createRule({
      RetentionPeriod: { RetentionPeriodValue: 30, RetentionPeriodUnit: "DAYS" },
      ResourceType: "EBS_SNAPSHOT",
      Description: "keep snapshots",
    });

    expect(res.Identifier).toBe(RULE_ID);
    expect(res.Status).toBe("pending");
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/rules`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.ResourceType).toBe("EBS_SNAPSHOT");
  });

  test("getRule interpolates and encodes the identifier path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ Identifier: RULE_ID, LockState: "locked" }));
    const client = new RecycleBinClient({ fetch });

    const res = await client.getRule(RULE_ID);

    expect(res.LockState).toBe("locked");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/rules/${RULE_ID}`);
    expect(call.method).toBe("GET");
    expect(call.body).toBeUndefined();
  });

  test("deleteRule sends DELETE and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new RecycleBinClient({ fetch });

    const res = await client.deleteRule(RULE_ID);

    expect(res).toBeUndefined();
    expect(callAt(calls, 0).method).toBe("DELETE");
    expect(callAt(calls, 0).url).toBe(`${BASE}/rules/${RULE_ID}`);
  });

  test("updateRule PATCHes the rule body", async () => {
    const { fetch, calls } = mockFetch(() => json({ Identifier: RULE_ID, LockState: "unlocked" }));
    const client = new RecycleBinClient({ fetch });

    await client.updateRule(RULE_ID, { Description: "updated" });

    const call = callAt(calls, 0);
    expect(call.method).toBe("PATCH");
    expect(call.url).toBe(`${BASE}/rules/${RULE_ID}`);
    expect((JSON.parse(call.body ?? "{}") as JsonObject).Description).toBe("updated");
  });

  test("listRules keeps pagination params in the query string", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Rules: [{ Identifier: RULE_ID, LockState: "unlocked" }], NextToken: "t2" })
    );
    const client = new RecycleBinClient({ fetch });

    const res = await client.listRules({
      ResourceType: "EBS_SNAPSHOT",
      MaxResults: 5,
      NextToken: "t1",
    });

    expect(res.NextToken).toBe("t2");
    expect(res.Rules?.[0]?.Identifier).toBe(RULE_ID);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/list-rules?MaxResults=5&NextToken=t1`);
    expect(call.method).toBe("POST");
  });

  test("tag endpoints hit /tags/{resourceArn}", async () => {
    const { fetch, calls } = mockFetch(() => json({ Tags: [{ Key: "env", Value: "prod" }] }));
    const client = new RecycleBinClient({ fetch });

    const listed = await client.listTagsForResource(RULE_ARN);
    await client.tagResource(RULE_ARN, { Tags: [{ Key: "env", Value: "prod" }] });

    expect(listed.Tags?.[0]?.Key).toBe("env");
    expect(callAt(calls, 0).method).toBe("GET");
    expect(callAt(calls, 0).url).toBe(`${BASE}/tags/${encodeURIComponent(RULE_ARN)}`);
    expect(callAt(calls, 1).method).toBe("POST");
  });

  test("lockRule and unlockRule PATCH their sub-resources", async () => {
    const { fetch, calls } = mockFetch(() => json({ Identifier: RULE_ID, LockState: "locked" }));
    const client = new RecycleBinClient({ fetch });

    await client.lockRule(RULE_ID, {
      LockConfiguration: { UnlockDelay: { UnlockDelayValue: 7, UnlockDelayUnit: "DAYS" } },
    });
    await client.unlockRule(RULE_ID);

    expect(callAt(calls, 0).url).toBe(`${BASE}/rules/${RULE_ID}/lock`);
    expect(callAt(calls, 0).method).toBe("PATCH");
    expect(callAt(calls, 1).url).toBe(`${BASE}/rules/${RULE_ID}/unlock`);
  });

  test("untagResource repeats tagKeys query params and strips the fragment", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new RecycleBinClient({ fetch });

    await client.untagResource(RULE_ARN, ["env", "owner"]);

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(`${BASE}/tags/${encodeURIComponent(RULE_ARN)}?tagKeys=env&tagKeys=owner`);
    expect(call.url.includes("#")).toBe(false);
  });

  test("appendQuery handles arrays, fragments and empty params", () => {
    expect(appendQuery("/list-rules", { a: undefined })).toBe("/list-rules");
    expect(appendQuery("/list-rules", { a: "1" })).toBe("/list-rules?a=1");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
    expect(appendQuery("/p", { k: ["a", "b"] })).toBe("/p?k=a&k=b");
  });

  test("fillPath encodes values and rejects missing params", () => {
    expect(fillPath("/rules/{identifier}", { identifier: "a b" })).toBe("/rules/a%20b");
    expect(() => fillPath("/rules/{identifier}", {})).toThrow(/Missing path parameter/);
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ Identifier: RULE_ID, LockState: "unlocked" });
    });
    const client = new RecycleBinClient({ fetch, maxRetries: 2 });

    const res = await client.getRule(RULE_ID);

    expect(res.LockState).toBe("unlocked");
    expect(calls).toHaveLength(2);
  });

  test("throws RecycleBinApiError with the parsed body on a non-retryable 404", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ResourceNotFoundException", message: "missing" }, 404)
    );
    const client = new RecycleBinClient({ fetch });

    let caught: unknown;
    try {
      await client.deleteRule(RULE_ID);
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(RecycleBinApiError);
    const apiError = caught as RecycleBinApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as JsonObject).message).toBe("missing");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new RecycleBinClient({ fetch, maxRetries: 1 });

    await expect(client.listRules({ ResourceType: "EC2_IMAGE" })).rejects.toBeInstanceOf(
      RecycleBinApiError
    );
    expect(calls).toHaveLength(2);
  });

  test("returns raw text for a malformed JSON success body", async () => {
    const { fetch } = mockFetch(() => new Response("{not json", { status: 200 }));
    const client = new RecycleBinClient({ fetch });

    const res = await client.getRule(RULE_ID);

    expect(res as unknown as string).toBe("{not json");
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 10);
        })
    );
    const client = new RecycleBinClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.getRule(RULE_ID)).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 10);
        })
    );
    const client = new RecycleBinClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(
      client.createRule({
        RetentionPeriod: { RetentionPeriodValue: 7, RetentionPeriodUnit: "DAYS" },
        ResourceType: "EC2_IMAGE",
      })
    ).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/rules")).toBe(`${BASE}/rules`);
  });

  test("path traversal in a path parameter stays on the service origin", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new RecycleBinClient({ fetch });

    await client.getRule("../../admin");

    const call = callAt(calls, 0);
    expect(new URL(call.url).origin).toBe(BASE);
    expect(call.url).toBe(`${BASE}/rules/..%2F..%2Fadmin`);
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    const pathnames = new Set<string>();
    for (const endpoint of SDK_ENDPOINTS) {
      const withoutFragment = endpoint.path.split("#")[0] ?? endpoint.path;
      const filled = fillPath(withoutFragment, {
        identifier: RULE_ID,
        resourceArn: RULE_ARN,
      });
      const url = new URL(client.buildUrl(filled));
      expect(url.origin).toBe(BASE);
      expect(url.pathname.length).toBeGreaterThan(1);
      pathnames.add(url.pathname);
    }
    expect(pathnames.size).toBe(6);
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 10 unique operations matching the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(10);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(10);
    expect(keys.has("DELETE /tags/{resourceArn}#tagKeys")).toBe(true);
    expect(keys.has("PATCH /rules/{identifier}/lock")).toBe(true);
    for (const endpoint of SDK_ENDPOINTS) {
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
    expect(findTool("GetRule")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("GetRule")?.inputSchema.safeParse({ identifier: "short" }).success).toBe(false);
    expect(findTool("GetRule")?.inputSchema.safeParse({ identifier: RULE_ID }).success).toBe(true);
    expect(findTool("ListRules")?.inputSchema.safeParse({ MaxResults: 5 }).success).toBe(false);
    expect(
      findTool("ListRules")?.inputSchema.safeParse({ ResourceType: "EBS_SNAPSHOT", MaxResults: 5 })
        .success
    ).toBe(true);
    expect(
      findTool("CreateRule")?.inputSchema.safeParse({
        RetentionPeriod: { RetentionPeriodValue: 4000, RetentionPeriodUnit: "DAYS" },
        ResourceType: "EBS_SNAPSHOT",
      }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ Identifier: RULE_ID, Status: "available" }));
    const client = new RecycleBinClient({ fetch });

    const res = await callTool("GetRule", { identifier: RULE_ID }, client);

    expect((res as { Status?: string }).Status).toBe("available");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/rules/${RULE_ID}`);
    expect(call.method).toBe("GET");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new RecycleBinClient({ fetch });

    await expect(callTool("GetRule", { identifier: "nope" }, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
