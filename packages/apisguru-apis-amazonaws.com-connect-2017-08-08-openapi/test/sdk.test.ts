import { describe, expect, test } from "bun:test";
import {
  ConnectApiError,
  ConnectClient,
  DEFAULT_BASE_URL,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  appendQuery,
  createClient,
  fillPath,
  findEndpoint,
  resolveSameOrigin,
  type JsonObject,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool, listTools, pathParamNames, queryParamNames } from "../src/mcp";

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

const BASE = "https://connect.us-east-1.amazonaws.com";
const INSTANCE = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
const USER = "11111111-2222-3333-4444-555555555555";

describe("ConnectClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/users-summary/abc")).toBe(`${BASE}/users-summary/abc`);
    expect(new ConnectClient({ region: "eu-west-2" }).buildUrl("/instance")).toBe(
      "https://connect.eu-west-2.amazonaws.com/instance"
    );
  });

  test("listUsers issues a GET with the InstanceId in the path", async () => {
    const { fetch, calls } = mockFetch(() => json({ UserSummaryList: [{ Id: USER }] }));
    const client = new ConnectClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.call<{ UserSummaryList?: Array<{ Id?: string }> }>("ListUsers", {
      path: { InstanceId: INSTANCE },
    });

    expect(res.UserSummaryList?.[0]?.Id).toBe(USER);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/users-summary/${INSTANCE}`);
    expect(call.method).toBe("GET");
    expect(call.body).toBeUndefined();
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
  });

  test("createUser PUTs the JSON body with a content type", async () => {
    const { fetch, calls } = mockFetch(() => json({ UserId: USER }));
    const client = new ConnectClient({ fetch });

    const res = await client.call<{ UserId?: string }>("CreateUser", {
      path: { InstanceId: INSTANCE },
      body: { Username: "agent", RoutingProfileId: "rp" },
    });

    expect(res.UserId).toBe(USER);
    const call = callAt(calls, 0);
    expect(call.method).toBe("PUT");
    expect(call.url).toBe(`${BASE}/users/${INSTANCE}`);
    expect(call.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.Username).toBe("agent");
  });

  test("describeUser encodes path params", async () => {
    const { fetch, calls } = mockFetch(() => json({ User: { Id: USER } }));
    const client = new ConnectClient({ fetch });

    await client.call("DescribeUser", { path: { InstanceId: INSTANCE, UserId: "a/b c" } });

    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/users/${INSTANCE}/a%2Fb%20c`);
    expect(call.method).toBe("GET");
  });

  test("listInstanceStorageConfigs keeps required query params in the URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ StorageConfigs: [] }));
    const client = new ConnectClient({ fetch });

    await client.call("ListInstanceStorageConfigs", {
      path: { InstanceId: INSTANCE },
      query: { resourceType: "CALL_RECORDINGS", maxResults: 5 },
    });

    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/instance/${INSTANCE}/storage-configs?resourceType=CALL_RECORDINGS&maxResults=5#resourceType`
    );
    expect(call.method).toBe("GET");
  });

  test("a fragment selector stays after the query string", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ConnectClient({ fetch });

    await client.call("ListBots", {
      path: { InstanceId: INSTANCE },
      query: { lexVersion: "V2" },
    });

    expect(callAt(calls, 0).url).toBe(`${BASE}/instance/${INSTANCE}/bots?lexVersion=V2#lexVersion`);
  });

  test("startOutboundVoiceContact PUTs to the outbound voice path", async () => {
    const { fetch, calls } = mockFetch(() => json({ ContactId: "contact-1" }));
    const client = new ConnectClient({ fetch });

    const res = await client.call<{ ContactId?: string }>("StartOutboundVoiceContact", {
      body: {
        DestinationPhoneNumber: "+15555550100",
        ContactFlowId: "flow",
        InstanceId: INSTANCE,
      },
    });

    expect(res.ContactId).toBe("contact-1");
    const call = callAt(calls, 0);
    expect(call.method).toBe("PUT");
    expect(call.url).toBe(`${BASE}/contact/outbound-voice`);
  });

  test("retries on a 503 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("throttled", { status: 503, headers: { "Retry-After": "0" } });
      }
      return json({ InstanceSummaryList: [] });
    });
    const client = new ConnectClient({ fetch, maxRetries: 2 });

    await client.call("ListInstances");

    expect(calls).toHaveLength(2);
  });

  test("throws ConnectApiError with the parsed body on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "InvalidParameterException", message: "bad instance" }, 400)
    );
    const client = new ConnectClient({ fetch });

    let caught: unknown;
    try {
      await client.call("DescribeInstance", { path: { InstanceId: INSTANCE } });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(ConnectApiError);
    const apiError = caught as ConnectApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe("InvalidParameterException");
    expect((apiError.body as JsonObject).message).toBe("bad instance");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 502 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new ConnectClient({ fetch, maxRetries: 1 });

    await expect(
      client.call("DeleteInstance", { path: { InstanceId: INSTANCE } })
    ).rejects.toBeInstanceOf(ConnectApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new ConnectClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.call("ListInstances")).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new ConnectClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.call("ListInstances")).rejects.toThrow();
  });

  test("rejects unknown operations and missing path parameters before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ConnectClient({ fetch });

    await expect(client.call("NoSuchOperation")).rejects.toThrow(/Unknown operation/);
    await expect(client.call("DescribeQueue", { path: { InstanceId: INSTANCE } })).rejects.toThrow(
      /Missing value for path parameter "QueueId"/
    );
    expect(calls).toHaveLength(0);
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/users-summary/x")).toBe(`${BASE}/users-summary/x`);
    expect(fillPath("/queues/{InstanceId}/{QueueId}", { InstanceId: "i", QueueId: "q" })).toBe(
      "/queues/i/q"
    );
    expect(appendQuery("/a#frag", { b: undefined, c: 2 })).toBe("/a?c=2#frag");
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const params: Record<string, string> = {};
      for (const name of pathParamNames(endpoint)) {
        params[name] = "x";
      }
      const filled = fillPath(endpoint.path.split("#")[0] ?? endpoint.path, params);
      const url = new URL(client.buildUrl(filled));
      expect(url.origin).toBe(BASE);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 197 unique operations from the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(197);
    expect(OPERATION_IDS).toHaveLength(197);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(197);
    expect(new Set(OPERATION_IDS).size).toBe(197);
    expect(findEndpoint("ListUsers")?.method).toBe("GET");
    expect(findEndpoint("ListUsers")?.path).toBe("/users-summary/{InstanceId}");
    expect(findEndpoint("Missing")).toBeUndefined();
  });

  test("uses only the documented HTTP verbs", () => {
    const allowed = new Set(["GET", "POST", "PUT", "DELETE", "PATCH"]);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(allowed.has(endpoint.method)).toBe(true);
      expect(endpoint.path.startsWith("/")).toBe(true);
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
    const describeUser = findTool("DescribeUser");
    expect(describeUser).toBeDefined();
    expect(describeUser?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      describeUser?.inputSchema.safeParse({ InstanceId: INSTANCE, UserId: USER }).success
    ).toBe(true);
    expect(describeUser?.inputSchema.safeParse({ InstanceId: "", UserId: USER }).success).toBe(
      false
    );
    expect(
      describeUser?.inputSchema.safeParse({ InstanceId: INSTANCE, UserId: USER, nope: 1 }).success
    ).toBe(false);
    expect(queryParamNames({ method: "GET", path: "/x#a&b", operationId: "X" })).toEqual(["a", "b"]);
    expect(pathParamNames({ method: "GET", path: "/x/{Y}#z", operationId: "X" })).toEqual(["Y"]);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ UserSummaryList: [{ Id: USER }] }));
    const client = new ConnectClient({ fetch });

    const res = await callTool("ListUsers", { InstanceId: INSTANCE }, client);

    const summaries = (res as { UserSummaryList?: Array<{ Id?: string }> }).UserSummaryList ?? [];
    expect(summaries[0]?.Id).toBe(USER);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/users-summary/${INSTANCE}`);
    expect(call.method).toBe("GET");
  });

  test("handler forwards body and query fields", async () => {
    const { fetch, calls } = mockFetch(() => json({ StorageConfigs: [] }));
    const client = new ConnectClient({ fetch });

    await callTool(
      "ListInstanceStorageConfigs",
      { InstanceId: INSTANCE, resourceType: "AGENT_EVENTS", body: { maxResults: 3 } },
      client
    );

    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/instance/${INSTANCE}/storage-configs?resourceType=AGENT_EVENTS#resourceType`
    );
    expect(JSON.parse(call.body ?? "{}")).toEqual({ maxResults: 3 });
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ConnectClient({ fetch });

    await expect(callTool("DescribeUser", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
