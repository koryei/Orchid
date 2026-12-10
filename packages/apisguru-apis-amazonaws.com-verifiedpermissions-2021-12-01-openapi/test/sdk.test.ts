import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  VerifiedPermissionsApiError,
  VerifiedPermissionsClient,
  appendQuery,
  createClient,
  operationPath,
  pathQuery,
  type JsonObject,
} from "../src/client";
import { MCP_TOOLS, callTool, createdAtSchema, findTool, lastUpdatedAt, listTools } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function mockFetch(responder: Responder): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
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

const BASE = "https://verifiedpermissions.us-east-1.amazonaws.com";
const TARGET = `${BASE}/#X-Amz-Target=VerifiedPermissions.`;

describe("VerifiedPermissionsClient", () => {
  test("defaults to the us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/")).toBe(`${BASE}/`);
    expect(new VerifiedPermissionsClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://verifiedpermissions.eu-west-1.amazonaws.com/"
    );
    expect(createClient({ baseUrl: "https://example.test/" }).buildUrl("/x")).toBe(
      "https://example.test/x"
    );
  });

  test("getPolicy POSTs JSON with the X-Amz-Target routing header", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        policyStoreId: "PSEXAMPLEabcdefg111111",
        policyId: "SPEXAMPLEabcdefg111111",
        policyType: "STATIC",
        definition: { static: { statement: "permit(principal, action, resource);" } },
        createdDate: "2024-01-01T00:00:00Z",
        lastUpdatedDate: "2024-01-02T00:00:00Z",
      })
    );
    const client = new VerifiedPermissionsClient({
      fetch,
      headers: { "X-Amz-Security-Token": "session" },
    });

    const res = await client.getPolicy({
      policyStoreId: "PSEXAMPLEabcdefg111111",
      policyId: "SPEXAMPLEabcdefg111111",
    });

    expect(res.policyType).toBe("STATIC");
    expect(res.definition.static?.statement).toBe("permit(principal, action, resource);");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${TARGET}GetPolicy`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Target")).toBe("VerifiedPermissions.GetPolicy");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.policyStoreId).toBe("PSEXAMPLEabcdefg111111");
  });

  test("isAuthorized returns the decision, determining policies and errors", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        decision: "ALLOW",
        determiningPolicies: [{ policyId: "SPEXAMPLEabcdefg111111" }],
        errors: [],
      })
    );
    const client = new VerifiedPermissionsClient({ fetch });

    const res = await client.isAuthorized({
      policyStoreId: "PSEXAMPLEabcdefg111111",
      principal: { entityType: "User", entityId: "alice" },
      action: { actionType: "Action", actionId: "readPhoto" },
      resource: { entityType: "Photo", entityId: "VacationPhoto94.jpg" },
      context: { contextMap: { ip: { string: "10.0.0.1" }, authenticated: { boolean: true } } },
    });

    expect(res.decision).toBe("ALLOW");
    expect(res.determiningPolicies[0]?.policyId).toBe("SPEXAMPLEabcdefg111111");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${TARGET}IsAuthorized`);
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect((sent.principal as JsonObject).entityId).toBe("alice");
    expect((sent.context as JsonObject).contextMap).toEqual({
      ip: { string: "10.0.0.1" },
      authenticated: { boolean: true },
    });
  });

  test("listPolicyStores puts pagination parameters before the routing fragment", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        policyStores: [
          {
            policyStoreId: "PS1",
            arn: "arn:aws:avp:::policy-store/PS1",
            createdDate: "2024-01-01T00:00:00Z",
          },
        ],
        nextToken: "t2",
      })
    );
    const client = new VerifiedPermissionsClient({ fetch });

    const res = await client.listPolicyStores({ maxResults: 5, nextToken: "t1" });

    expect(res.nextToken).toBe("t2");
    expect(res.policyStores[0]?.policyStoreId).toBe("PS1");
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/?maxResults=5&nextToken=t1#X-Amz-Target=VerifiedPermissions.ListPolicyStores`
    );
    const parsed = new URL(call.url);
    expect(parsed.searchParams.get("maxResults")).toBe("5");
    expect(parsed.searchParams.get("nextToken")).toBe("t1");
    expect(call.headers.get("X-Amz-Target")).toBe("VerifiedPermissions.ListPolicyStores");
    expect(call.method).toBe("POST");
  });

  test("listPolicies sends no query string when no pagination is requested", async () => {
    const { fetch, calls } = mockFetch(() => json({ policies: [] }));
    const client = new VerifiedPermissionsClient({ fetch });

    await client.listPolicies({ policyStoreId: "PS1" });

    expect(callAt(calls, 0).url).toBe(`${TARGET}ListPolicies`);
  });

  test("appendQuery, pathQuery and operationPath compose routing paths", () => {
    expect(appendQuery("/x", undefined)).toBe("/x");
    expect(appendQuery("/x", { a: undefined, b: "" })).toBe("/x");
    expect(appendQuery("/x", { a: "1" })).toBe("/x?a=1");
    expect(appendQuery("/x#frag", { a: "1" })).toBe("/x?a=1#frag");
    expect(appendQuery("/x?y=0#frag", { a: "1" })).toBe("/x?y=0&a=1#frag");
    expect(pathQuery("/x#frag")).toEqual({});
    expect(pathQuery("/x?a=1&b=2#frag")).toEqual({ a: "1", b: "2" });
    expect(operationPath("GetSchema")).toBe("/#X-Amz-Target=VerifiedPermissions.GetSchema");
  });

  test("retries a 429 honouring Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ policyStoreId: "PS1", arn: "arn", validationSettings: { mode: "OFF" } });
    });
    const client = new VerifiedPermissionsClient({ fetch, maxRetries: 2 });

    const res = await client.getPolicyStore({ policyStoreId: "PS1" });

    expect(res.validationSettings.mode).toBe("OFF");
    expect(calls).toHaveLength(2);
  });

  test("throws VerifiedPermissionsApiError with the parsed body on a 480 ValidationException", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ValidationException", message: "invalid policy" }, 480)
    );
    const client = new VerifiedPermissionsClient({ fetch });

    let caught: unknown;
    try {
      await client.createPolicy({
        policyStoreId: "PS1",
        definition: { static: { statement: "permit(principal, action, resource);" } },
      });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(VerifiedPermissionsApiError);
    const apiError = caught as VerifiedPermissionsApiError;
    expect(apiError.status).toBe(480);
    expect((apiError.body as JsonObject).message).toBe("invalid policy");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new VerifiedPermissionsClient({ fetch, maxRetries: 1 });

    await expect(client.deletePolicyStore({ policyStoreId: "PS1" })).rejects.toBeInstanceOf(
      VerifiedPermissionsApiError
    );
    expect(calls).toHaveLength(2);
  });

  test("aborts when the request timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new VerifiedPermissionsClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.getSchema({ policyStoreId: "PS1" })).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new VerifiedPermissionsClient({
      fetch,
      maxRetries: 0,
      signal: controller.signal,
    });
    controller.abort();

    await expect(client.putSchema({ policyStoreId: "PS1", definition: {} })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(client.buildUrl("relative")).toBe(`${BASE}/relative`);
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(url.pathname).toBe("/");
      expect(url.hash).toBe(`#X-Amz-Target=VerifiedPermissions.${endpoint.operationId}`);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 24 unique POST operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(24);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(24);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.startsWith("/#X-Amz-Target=VerifiedPermissions.")).toBe(true);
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
    expect(
      findTool("GetPolicy")?.inputSchema.safeParse({
        policyStoreId: "PSEXAMPLEabcdefg111111",
        policyId: "SPEXAMPLEabcdefg111111",
      }).success
    ).toBe(true);
    expect(
      findTool("GetPolicy")?.inputSchema.safeParse({
        policyStoreId: "not a valid id!",
        policyId: "SP1",
      }).success
    ).toBe(false);
    expect(findTool("ListPolicyStores")?.inputSchema.safeParse({ maxResults: 500 }).success).toBe(
      false
    );
    expect(
      findTool("IsAuthorized")?.inputSchema.safeParse({
        policyStoreId: "PS1",
        principal: { entityType: "User" },
      }).success
    ).toBe(false);
    expect(
      findTool("CreatePolicyStore")?.inputSchema.safeParse({ validationSettings: { mode: "LAX" } })
        .success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        decision: "DENY",
        determiningPolicies: [],
        errors: [{ errorDescription: "missing attribute" }],
      })
    );
    const client = new VerifiedPermissionsClient({ fetch });

    const res = await callTool(
      "IsAuthorized",
      {
        policyStoreId: "PS1",
        principal: { entityType: "User", entityId: "alice" },
        action: { actionType: "Action", actionId: "read" },
        resource: { entityType: "Photo", entityId: "p1" },
      },
      client
    );

    const decision = res as { decision?: string; errors?: Array<{ errorDescription?: string }> };
    expect(decision.decision).toBe("DENY");
    expect(decision.errors?.[0]?.errorDescription).toBe("missing attribute");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${TARGET}IsAuthorized`);
    expect(call.method).toBe("POST");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new VerifiedPermissionsClient({ fetch });

    await expect(callTool("GetPolicy", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });

  test("response helpers read timestamps and validate them", () => {
    expect(lastUpdatedAt({ lastUpdatedDate: "2024-01-02T00:00:00Z" })).toBe(
      "2024-01-02T00:00:00Z"
    );
    expect(lastUpdatedAt({ lastUpdatedDate: 7 })).toBeUndefined();
    expect(lastUpdatedAt({})).toBeUndefined();
    expect(createdAtSchema.safeParse("2024-01-02T00:00:00Z").success).toBe(true);
  });
});
