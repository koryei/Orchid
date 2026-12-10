import { describe, expect, test } from "bun:test";
import {
  DEFAULT_API_VERSION,
  DEFAULT_BASE_URL,
  DdosApiError,
  DdosCustomPolicyClient,
  OPERATION_IDS,
  POLICY_PATH,
  SDK_ENDPOINTS,
  appendQuery,
  createClient,
  expandPath,
  resolveSameOrigin,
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

const SUB = "11111111-2222-3333-4444-555555555555";
const RG = "rg1";
const POLICY = "test-ddos-custom-policy";
const PATH_PARAMS = { subscriptionId: SUB, resourceGroupName: RG, ddosCustomPolicyName: POLICY };
const POLICY_URI = `${DEFAULT_BASE_URL}/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/ddosCustomPolicies/${POLICY}`;

describe("DdosCustomPolicyClient", () => {
  test("defaults to the ARM base URL and the 2018-12-01 api version", () => {
    expect(DEFAULT_BASE_URL).toBe("https://management.azure.com");
    expect(DEFAULT_API_VERSION).toBe("2018-12-01");
    const client = createClient();
    expect(client.buildPath(PATH_PARAMS)).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/ddosCustomPolicies/${POLICY}`
    );
    expect(client.buildUrl(client.buildPath(PATH_PARAMS))).toBe(
      `${POLICY_URI}?api-version=2018-12-01`
    );
    expect(
      new DdosCustomPolicyClient({ baseUrl: "https://management.azure.com/" }).buildUrl("/x")
    ).toBe("https://management.azure.com/x?api-version=2018-12-01");
  });

  test("get sends a GET with the api-version query and returns the policy", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ name: POLICY, location: "westus", properties: { provisioningState: "Succeeded" } })
    );
    const client = new DdosCustomPolicyClient({ fetch, headers: { Authorization: "Bearer t" } });

    const policy = await client.get(PATH_PARAMS);

    expect(policy.name).toBe(POLICY);
    expect(policy.properties?.provisioningState).toBe("Succeeded");
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${POLICY_URI}?api-version=2018-12-01`);
    expect(call.headers.get("Authorization")).toBe("Bearer t");
    expect(call.headers.get("Accept")).toBe("application/json");
    expect(call.body).toBeUndefined();
  });

  test("createOrUpdate PUTs the policy body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: POLICY }, 201));
    const client = new DdosCustomPolicyClient({ fetch });

    const created = await client.createOrUpdate(PATH_PARAMS, {
      location: "westus",
      properties: { protocolCustomSettings: [{ protocol: "Tcp", triggerRateOverride: "20000" }] },
    });

    expect(created.name).toBe(POLICY);
    const call = callAt(calls, 0);
    expect(call.method).toBe("PUT");
    expect(call.url).toBe(`${POLICY_URI}?api-version=2018-12-01`);
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.location).toBe("westus");
    expect((sent.properties as JsonObject).protocolCustomSettings).toEqual([
      { protocol: "Tcp", triggerRateOverride: "20000" },
    ]);
  });

  test("updateTags PATCHes the tags object", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: { tag1: "value1" } }));
    const client = new DdosCustomPolicyClient({ fetch });

    const updated = await client.updateTags(PATH_PARAMS, { tags: { tag1: "value1" } });

    expect(updated.tags).toEqual({ tag1: "value1" });
    const call = callAt(calls, 0);
    expect(call.method).toBe("PATCH");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("delete sends a DELETE and resolves on a 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new DdosCustomPolicyClient({ fetch });

    await client.delete(PATH_PARAMS);

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(`${POLICY_URI}?api-version=2018-12-01`);
  });

  test("honours an apiVersion override per call", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new DdosCustomPolicyClient({ fetch });

    await client.get(PATH_PARAMS, { apiVersion: "2019-04-01" });

    expect(callAt(calls, 0).url).toBe(`${POLICY_URI}?api-version=2019-04-01`);
  });

  test("retries a 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("throttled", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ name: POLICY });
    });
    const client = new DdosCustomPolicyClient({ fetch, maxRetries: 2 });

    const policy = await client.get(PATH_PARAMS);

    expect(policy.name).toBe(POLICY);
    expect(calls).toHaveLength(2);
  });

  test("throws DdosApiError with the ARM error code on a 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ error: { code: "InvalidResourceGroup", message: "bad group" } }, 400)
    );
    const client = new DdosCustomPolicyClient({ fetch });

    let caught: unknown;
    try {
      await client.get(PATH_PARAMS);
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(DdosApiError);
    const apiError = caught as DdosApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe("InvalidResourceGroup");
    expect((apiError.body as { error: { message: string } }).error.message).toBe("bad group");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new DdosCustomPolicyClient({ fetch, maxRetries: 1 });

    await expect(client.updateTags(PATH_PARAMS, { tags: {} })).rejects.toBeInstanceOf(DdosApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new DdosCustomPolicyClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.get(PATH_PARAMS)).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new DdosCustomPolicyClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.delete(PATH_PARAMS)).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(DEFAULT_BASE_URL, "/subscriptions")).toBe(
      `${DEFAULT_BASE_URL}/subscriptions`
    );
  });

  test("expandPath encodes values and rejects missing parameters", () => {
    expect(expandPath("/a/{b}/c", { b: "x y" })).toBe("/a/x%20y/c");
    expect(() => expandPath("/a/{b}", {})).toThrow(/Missing path parameter: b/);
    expect(() => expandPath("/a/{b}", { b: "" })).toThrow(/Missing path parameter: b/);
  });

  test("appendQuery keeps fragments and skips empty values", () => {
    expect(appendQuery("/p", { a: undefined })).toBe("/p");
    expect(appendQuery("/p", { a: "1" })).toBe("/p?a=1");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });

  test("every endpoint path is dispatchable and locked to the ARM origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(client.buildPath(PATH_PARAMS)));
      expect(url.origin).toBe(DEFAULT_BASE_URL);
      expect(url.pathname).toBe(
        endpoint.path.replace(/\{[^{}]+\}/g, (token) => {
          const name = token.slice(1, -1);
          return encodeURIComponent(String(PATH_PARAMS[name as keyof typeof PATH_PARAMS]));
        })
      );
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares the 4 operations of the document on one shared path", () => {
    expect(SDK_ENDPOINTS).toHaveLength(4);
    expect(OPERATION_IDS).toHaveLength(4);
    expect(SDK_ENDPOINTS.map((e) => e.method)).toEqual(["DELETE", "GET", "PATCH", "PUT"]);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path).toBe(POLICY_PATH);
    }
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(4);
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
    expect(findTool("DdosCustomPolicies_Get")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("DdosCustomPolicies_Get")?.inputSchema.safeParse({
        ...PATH_PARAMS,
        subscriptionId: "nope",
      }).success
    ).toBe(false);
    expect(findTool("DdosCustomPolicies_Get")?.inputSchema.safeParse(PATH_PARAMS).success).toBe(
      true
    );
    expect(
      findTool("DdosCustomPolicies_UpdateTags")?.inputSchema.safeParse(PATH_PARAMS).success
    ).toBe(false);
    expect(
      findTool("DdosCustomPolicies_UpdateTags")?.inputSchema.safeParse({
        ...PATH_PARAMS,
        tags: { a: 1 },
      }).success
    ).toBe(false);
    expect(
      findTool("DdosCustomPolicies_CreateOrUpdate")?.inputSchema.safeParse({
        ...PATH_PARAMS,
        policy: { properties: { protocolCustomSettings: [{ protocol: "Icmp" }] } },
      }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("get handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: POLICY, location: "westus" }));
    const client = new DdosCustomPolicyClient({ fetch });

    const res = await callTool("DdosCustomPolicies_Get", PATH_PARAMS, client);

    expect((res as { name?: string }).name).toBe(POLICY);
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${POLICY_URI}?api-version=2018-12-01`);
  });

  test("createOrUpdate handler forwards the nested policy body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: POLICY }, 200));
    const client = new DdosCustomPolicyClient({ fetch });

    await callTool(
      "DdosCustomPolicies_CreateOrUpdate",
      {
        ...PATH_PARAMS,
        policy: {
          location: "westus",
          properties: { protocolCustomSettings: [{ protocol: "Udp" }] },
        },
      },
      client
    );

    const sent = JSON.parse(callAt(calls, 0).body ?? "{}") as JsonObject;
    expect(sent.location).toBe("westus");
    expect((sent.properties as JsonObject).protocolCustomSettings).toEqual([{ protocol: "Udp" }]);
  });

  test("updateTags handler sends the tags map", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: { tag2: "value2" } }));
    const client = new DdosCustomPolicyClient({ fetch });

    await callTool(
      "DdosCustomPolicies_UpdateTags",
      { ...PATH_PARAMS, tags: { tag2: "value2" } },
      client
    );

    expect(callAt(calls, 0).method).toBe("PATCH");
    expect(JSON.parse(callAt(calls, 0).body ?? "{}")).toEqual({ tags: { tag2: "value2" } });
  });

  test("delete handler issues a DELETE and reports success", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new DdosCustomPolicyClient({ fetch });

    const res = await callTool("DdosCustomPolicies_Delete", PATH_PARAMS, client);

    expect((res as { deleted?: boolean }).deleted).toBe(true);
    expect(callAt(calls, 0).method).toBe("DELETE");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new DdosCustomPolicyClient({ fetch });

    await expect(callTool("DdosCustomPolicies_Get", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
