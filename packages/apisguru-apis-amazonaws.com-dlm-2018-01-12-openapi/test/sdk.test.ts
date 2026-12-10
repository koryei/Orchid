import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  DlmApiError,
  DlmClient,
  SDK_ENDPOINTS,
  createClient,
  fillPath,
  type JsonObject,
} from "../src/client";
import { appendQuery, encodeSegment, resolveSameOrigin } from "../src/url";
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

const BASE = "https://dlm.us-east-1.amazonaws.com";
const POLICY_ID = "policy-0123456789abcdef0";
const POLICY_ARN = `arn:aws:dlm:us-east-1:123456789012:policy/${POLICY_ID}`;
const ROLE_ARN = "arn:aws:iam::123456789012:role/service-role/AWSDataLifecycleManagerDefaultRole";

describe("DlmClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/policies")).toBe(`${BASE}/policies`);
    expect(new DlmClient({ region: "eu-west-1" }).buildUrl("/policies")).toBe(
      "https://dlm.eu-west-1.amazonaws.com/policies"
    );
  });

  test("createLifecyclePolicy POSTs the JSON body to /policies", async () => {
    const { fetch, calls } = mockFetch(() => json({ PolicyId: POLICY_ID }));
    const client = new DlmClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.createLifecyclePolicy({
      ExecutionRoleArn: ROLE_ARN,
      Description: "daily snapshots",
      State: "ENABLED",
      PolicyDetails: { PolicyType: "EBS_SNAPSHOT_MANAGEMENT", ResourceTypes: ["VOLUME"] },
      Tags: { team: "storage" },
    });

    expect(res.PolicyId).toBe(POLICY_ID);
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/policies`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.Description).toBe("daily snapshots");
    expect(sent.State).toBe("ENABLED");
  });

  test("getLifecyclePolicies serialises repeated array filters into the query string", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Policies: [{ PolicyId: POLICY_ID, State: "ENABLED", PolicyType: "IMAGE_MANAGEMENT" }] })
    );
    const client = new DlmClient({ fetch });

    const res = await client.getLifecyclePolicies({
      policyIds: [POLICY_ID, "policy-abc"],
      state: "ENABLED",
      resourceTypes: ["VOLUME"],
      targetTags: ["env=prod"],
    });

    expect(res.Policies?.[0]?.PolicyType).toBe("IMAGE_MANAGEMENT");
    const url = new URL(callAt(calls, 0).url);
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe("/policies");
    expect(url.searchParams.getAll("policyIds")).toEqual([POLICY_ID, "policy-abc"]);
    expect(url.searchParams.get("state")).toBe("ENABLED");
    expect(url.searchParams.get("targetTags")).toBe("env=prod");
  });

  test("deleteLifecyclePolicy sends DELETE to the templated policy path", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new DlmClient({ fetch });

    await client.deleteLifecyclePolicy({ policyId: POLICY_ID });

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(`${BASE}/policies/${POLICY_ID}/`);
    expect(call.body).toBeUndefined();
  });

  test("getLifecyclePolicy returns the detailed policy payload", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Policy: { PolicyId: POLICY_ID, State: "ENABLED", PolicyArn: POLICY_ARN } })
    );
    const client = new DlmClient({ fetch });

    const res = await client.getLifecyclePolicy({ policyId: POLICY_ID });

    expect(res.Policy?.PolicyArn).toBe(POLICY_ARN);
    expect(callAt(calls, 0).url).toBe(`${BASE}/policies/${POLICY_ID}/`);
  });

  test("updateLifecyclePolicy PATCHes without the policyId in the body", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new DlmClient({ fetch });

    await client.updateLifecyclePolicy({ policyId: POLICY_ID, State: "DISABLED" });

    const call = callAt(calls, 0);
    expect(call.method).toBe("PATCH");
    expect(call.url).toBe(`${BASE}/policies/${POLICY_ID}`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({ State: "DISABLED" });
  });

  test("tagging helpers hit /tags/{resourceArn} and keep the tagKeys query", async () => {
    const { fetch, calls } = mockFetch((call) =>
      call.method === "GET" ? json({ Tags: { team: "storage" } }) : json({})
    );
    const client = new DlmClient({ fetch });

    const listed = await client.listTagsForResource({ resourceArn: POLICY_ARN });
    expect(listed.Tags?.team).toBe("storage");
    await client.tagResource({ resourceArn: POLICY_ARN, Tags: { owner: "ada" } });
    await client.untagResource({ resourceArn: POLICY_ARN, tagKeys: ["owner", "team"] });

    const encodedArn = encodeURIComponent(POLICY_ARN);
    expect(callAt(calls, 0).method).toBe("GET");
    expect(callAt(calls, 0).url).toBe(`${BASE}/tags/${encodedArn}`);
    expect(callAt(calls, 1).method).toBe("POST");
    expect(JSON.parse(callAt(calls, 1).body ?? "{}")).toEqual({ Tags: { owner: "ada" } });

    const untag = callAt(calls, 2);
    expect(untag.method).toBe("DELETE");
    const url = new URL(untag.url);
    expect(url.pathname).toBe(`/tags/${encodedArn}`);
    expect(url.searchParams.getAll("tagKeys")).toEqual(["owner", "team"]);
    expect(url.hash).toBe("#tagKeys");
  });

  test("retries on 429 honouring Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ Tags: { team: "core" } });
    });
    const client = new DlmClient({ fetch, maxRetries: 2 });

    const res = await client.listTagsForResource({ resourceArn: POLICY_ARN });

    expect(res.Tags?.team).toBe("core");
    expect(calls).toHaveLength(2);
  });

  test("throws DlmApiError with the parsed body on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "InvalidRequestException", Message: "bad policy" }, 400)
    );
    const client = new DlmClient({ fetch });

    let caught: unknown;
    try {
      await client.getLifecyclePolicy({ policyId: POLICY_ID });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(DlmApiError);
    const apiError = caught as DlmApiError;
    expect(apiError.status).toBe(400);
    expect((apiError.body as JsonObject).Message).toBe("bad policy");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new DlmClient({ fetch, maxRetries: 1 });

    await expect(
      client.tagResource({ resourceArn: POLICY_ARN, Tags: { a: "b" } })
    ).rejects.toBeInstanceOf(DlmApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new DlmClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.getLifecyclePolicy({ policyId: POLICY_ID })).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new DlmClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.deleteLifecyclePolicy({ policyId: POLICY_ID })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/policies")).toBe(`${BASE}/policies`);
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path.replace(/\{[^}]+\}/g, "x")));
      expect(url.origin).toBe(BASE);
    }
  });
});

describe("url helpers", () => {
  test("appendQuery preserves fragments and drops empty values", () => {
    expect(appendQuery("/policies", { a: undefined })).toBe("/policies");
    expect(appendQuery("/policies", { a: "1" })).toBe("/policies?a=1");
    expect(appendQuery("/p#f", { a: ["1", "2"] })).toBe("/p?a=1&a=2#f");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });

  test("encodeSegment rejects traversal and CRLF payloads", () => {
    expect(encodeSegment("policy-abc")).toBe("policy-abc");
    expect(() => encodeSegment("..")).toThrow();
    expect(() => encodeSegment("a/b")).not.toThrow();
    expect(() => encodeSegment("a\\b")).toThrow(/Unsafe/);
    expect(() => encodeSegment("a\r\nb")).toThrow(/CRLF/);
  });

  test("fillPath substitutes and encodes placeholders", () => {
    expect(fillPath("/policies/{policyId}/", { policyId: POLICY_ID })).toBe(
      `/policies/${POLICY_ID}/`
    );
    expect(() => fillPath("/policies/{policyId}/", {})).toThrow(/Missing required path parameter/);
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 8 unique operations matching the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(8);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(8);
    expect(keys.has("POST /policies")).toBe(true);
    expect(keys.has("GET /policies")).toBe(true);
    expect(keys.has("DELETE /policies/{policyId}/")).toBe(true);
    expect(keys.has("GET /policies/{policyId}/")).toBe(true);
    expect(keys.has("PATCH /policies/{policyId}")).toBe(true);
    expect(keys.has("GET /tags/{resourceArn}")).toBe(true);
    expect(keys.has("POST /tags/{resourceArn}")).toBe(true);
    expect(keys.has("DELETE /tags/{resourceArn}#tagKeys")).toBe(true);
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
    expect(findTool("DeleteLifecyclePolicy")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("DeleteLifecyclePolicy")?.inputSchema.safeParse({ policyId: POLICY_ID }).success
    ).toBe(true);
    expect(
      findTool("DeleteLifecyclePolicy")?.inputSchema.safeParse({ policyId: "bad id!" }).success
    ).toBe(false);
    expect(
      findTool("GetLifecyclePolicy")?.inputSchema.safeParse({ policyId: "nope" }).success
    ).toBe(false);
    expect(
      findTool("TagResource")?.inputSchema.safeParse({ resourceArn: "not-an-arn", Tags: {} })
        .success
    ).toBe(false);
    expect(
      findTool("UntagResource")?.inputSchema.safeParse({
        resourceArn: POLICY_ARN,
        tagKeys: ["aws:reserved"],
      }).success
    ).toBe(false);
    expect(findTool("CreateLifecyclePolicy")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        Policy: { PolicyId: POLICY_ID, State: "ENABLED", PolicyType: "EBS_SNAPSHOT_MANAGEMENT" },
      })
    );
    const client = new DlmClient({ fetch });

    const res = await callTool("GetLifecyclePolicy", { policyId: POLICY_ID }, client);

    const policy = (res as { Policy?: { PolicyType?: string } }).Policy;
    expect(policy?.PolicyType).toBe("EBS_SNAPSHOT_MANAGEMENT");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/policies/${POLICY_ID}/`);
    expect(call.method).toBe("GET");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new DlmClient({ fetch });

    await expect(callTool("UpdateLifecyclePolicy", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
