import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { EventarcApiError, EventarcClient, SDK_ENDPOINTS, buildUrl, encodePathValue } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/**
 * Stateful mock HTTP transport: records every call and replays a scripted
 * sequence of responses so retry/backoff behaviour can be asserted.
 */
function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: { maxRetries?: number; baseDelayMs?: number } = {}
): EventarcClient {
  return new EventarcClient({
    baseUrl: "https://eventarc.googleapis.com",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const TRIGGER = "projects/p1/locations/us-central1/triggers/t1";
const PARENT = "projects/p1/locations/us-central1";

describe("EventarcClient", () => {
  test("getTrigger issues a bearer-authenticated GET on the resource name", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: TRIGGER, uid: "uid-1" }));
    const client = makeClient(fetch);
    const trigger = await client.getTrigger(TRIGGER);
    expect(trigger.uid).toBe("uid-1");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(`https://eventarc.googleapis.com/v1/${TRIGGER}`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("createTrigger posts a JSON body and forwards the triggerId query", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "operations/op-1", done: false }));
    const client = makeClient(fetch);
    const op = await client.createTrigger(
      PARENT,
      { name: TRIGGER, eventFilters: [{ attribute: "type", value: "google.cloud.storage.object.v1.finalized" }] },
      { triggerId: "t1" }
    );
    expect(op.name).toBe("operations/op-1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`https://eventarc.googleapis.com/v1/${PARENT}/triggers?triggerId=t1`);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      name: TRIGGER,
      eventFilters: [{ attribute: "type", value: "google.cloud.storage.object.v1.finalized" }],
    });
  });

  test("patchTrigger interpolates the name and forwards the update mask", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "operations/op-2" }));
    const client = makeClient(fetch);
    await client.patchTrigger(TRIGGER, { serviceAccount: "sa@p1.iam.gserviceaccount.com" }, { updateMask: "serviceAccount" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.url).toBe(
      `https://eventarc.googleapis.com/v1/${TRIGGER}?updateMask=serviceAccount`
    );
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ serviceAccount: "sa@p1.iam.gserviceaccount.com" });
  });

  test("deleteTrigger tolerates an empty response body", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await expect(client.deleteTrigger(TRIGGER, { allowMissing: true })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe(`https://eventarc.googleapis.com/v1/${TRIGGER}?allowMissing=true`);
  });

  test("listOperations maps the operations collection", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { operations: [{ name: "operations/op-1" }], nextPageToken: "next" })
    );
    const client = makeClient(fetch);
    const page = await client.listOperations(PARENT, { filter: "done=true", pageSize: 5 });
    expect(page.nextPageToken).toBe("next");
    expect(page.operations).toHaveLength(1);
    expect(calls[0]?.url).toBe(
      `https://eventarc.googleapis.com/v1/${PARENT}/operations?filter=done%3Dtrue&pageSize=5`
    );
  });

  test("cancelOperation posts to the colon-verb path", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await client.cancelOperation("projects/p1/locations/us-central1/operations/op-1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(
      "https://eventarc.googleapis.com/v1/projects/p1/locations/us-central1/operations/op-1:cancel"
    );
  });

  test("getIamPolicy forwards options.requestedPolicyVersion", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { version: 3, bindings: [] }));
    const client = makeClient(fetch);
    const policy = await client.getIamPolicy(TRIGGER, { "options.requestedPolicyVersion": 3 });
    expect(policy.version).toBe(3);
    expect(calls[0]?.url).toBe(
      `https://eventarc.googleapis.com/v1/${TRIGGER}:getIamPolicy?options.requestedPolicyVersion=3`
    );
  });

  test("setIamPolicy sends the policy document", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { version: 1, etag: "abc" }));
    const client = makeClient(fetch);
    const policy = await client.setIamPolicy(TRIGGER, {
      policy: { bindings: [{ role: "roles/viewer", members: ["user:a@example.com"] }] },
    });
    expect(policy.etag).toBe("abc");
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      policy: { bindings: [{ role: "roles/viewer", members: ["user:a@example.com"] }] },
    });
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { error: { message: "unavailable" } }) : jsonResponse(200, { channels: [] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const page = await client.listChannels(PARENT);
    expect(page.channels).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("surfaces an EventarcApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { error: { code: 404, message: "Trigger not found", status: "NOT_FOUND" } })
    );
    const client = makeClient(fetch);
    const err = await client.getTrigger(TRIGGER).catch((error: unknown) => error);
    expect(err instanceof EventarcApiError).toBe(true);
    const apiError = err as EventarcApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("Trigger not found");
  });

  test("coalesces concurrent token refreshes into a single getToken call", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let refreshes = 0;
    let release: () => void = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const client = new EventarcClient({
      fetch,
      maxRetries: 0,
      getToken: async () => {
        refreshes += 1;
        await gate;
        return `token-${refreshes}`;
      },
    });
    const first = client.listLocations(PARENT);
    const second = client.listProviders(PARENT);
    release();
    await Promise.all([first, second]);
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-1");
  });

  test("forwards the API key as a query parameter when configured", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = new EventarcClient({ fetch, apiKey: "api-key-123", maxRetries: 0 });
    await client.listTriggers(PARENT);
    expect(calls[0]?.url).toBe(`https://eventarc.googleapis.com/v1/${PARENT}/triggers?key=api-key-123`);
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("aborts a request that exceeds the configured timeout", async () => {
    const hangingFetch = ((_input: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      })) as typeof globalThis.fetch;
    const client = new EventarcClient({ fetch: hangingFetch, maxRetries: 0, timeoutMs: 5 });
    await expect(client.listLocations(PARENT)).rejects.toThrow("aborted");
  });
});

describe("buildUrl", () => {
  test("encodes path segments and appends query strings", () => {
    const url = buildUrl(
      "https://eventarc.googleapis.com",
      "/v1/{parent}/triggers",
      { parent: "projects/p 1/locations/us-central1" },
      { pageSize: 10, pageToken: undefined }
    );
    expect(url).toBe("https://eventarc.googleapis.com/v1/projects/p%201/locations/us-central1/triggers?pageSize=10");
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://eventarc.googleapis.com", "/v1/{name}", { name: "projects/../../admin" })).toThrow();
    expect(() => encodePathValue("projects/..")).toThrow();
    expect(() => encodePathValue("projects\\p1")).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1/{name}", { name: "x" })).toThrow();
  });

  test("rejects header injection through query values", () => {
    const url = buildUrl("https://eventarc.googleapis.com", "/v1/{name}", { name: "projects/p1" }, { filter: "a\r\nX-Injected: 1" });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://eventarc.googleapis.com", "/v1/{name}", {})).toThrow("Missing required path parameter");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
      expect(tool.path.startsWith("/")).toBe(true);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
  });

  test("list_triggers handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { triggers: [{ name: TRIGGER }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("list_triggers", { parent: PARENT, pageSize: 3 }, client);
    expect(result).toEqual({ triggers: [{ name: TRIGGER }] });
    expect(calls[0]?.url).toBe(`https://eventarc.googleapis.com/v1/${PARENT}/triggers?pageSize=3`);
  });

  test("create_channel handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "operations/op-3" }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "create_channel",
      { parent: PARENT, channelId: "ch1", body: { name: `${PARENT}/channels/ch1`, provider: "github" } },
      client
    );
    expect(result).toEqual({ name: "operations/op-3" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`https://eventarc.googleapis.com/v1/${PARENT}/channels?channelId=ch1`);
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      name: `${PARENT}/channels/ch1`,
      provider: "github",
    });
  });

  test("set_iam_policy handler posts the nested policy document", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { version: 3, etag: "xyz" }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "set_iam_policy",
      { resource: TRIGGER, body: { policy: { version: 3, bindings: [{ role: "roles/owner", members: ["user:a@b.c"] }] } } },
      client
    );
    expect(result).toEqual({ version: 3, etag: "xyz" });
    expect(calls[0]?.url).toBe(`https://eventarc.googleapis.com/v1/${TRIGGER}:setIamPolicy`);
  });

  test("test_iam_permissions handler forwards the permission list", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { permissions: ["eventarc.triggers.get"] }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "test_iam_permissions",
      { resource: TRIGGER, body: { permissions: ["eventarc.triggers.get"] } },
      client
    );
    expect(result).toEqual({ permissions: ["eventarc.triggers.get"] });
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ permissions: ["eventarc.triggers.get"] });
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_trigger");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: TRIGGER, extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: TRIGGER }).success).toBe(true);
    const deleteTool = MCP_TOOLS_BY_NAME.get("delete_trigger");
    expect(deleteTool?.inputSchema.safeParse({ name: TRIGGER, alt: "yaml" }).success).toBe(false);
    expect(deleteTool?.inputSchema.safeParse({ name: TRIGGER, alt: "json", prettyPrint: true }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.startsWith("eventarc.")).toBe(true);
      expect(ep.path.startsWith("/v1/")).toBe(true);
      expect(["GET", "POST", "PATCH", "DELETE"]).toContain(ep.method);
    }
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(
      here.endsWith(path.join("packages", "apisguru-apis-googleapis.com-eventarc-v1-openapi", "test"))
    ).toBe(true);
  });
});
