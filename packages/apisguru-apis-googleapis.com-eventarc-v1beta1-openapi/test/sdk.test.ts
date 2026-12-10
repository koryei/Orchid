import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { EventarcApiError, EventarcClient, SDK_ENDPOINTS, buildUrl } from "../src/client";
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

const TRIGGER_NAME = "projects/p1/locations/us-central1/triggers/t1";

describe("EventarcClient", () => {
  test("getTrigger issues a bearer-authenticated GET on the trigger resource", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: TRIGGER_NAME, uid: "u1" }));
    const client = makeClient(fetch);
    const trigger = await client.getTrigger(TRIGGER_NAME);
    expect(trigger).toEqual({ name: TRIGGER_NAME, uid: "u1" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(`https://eventarc.googleapis.com/v1beta1/${TRIGGER_NAME}`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("createTrigger sends a JSON body and forwards triggerId and validateOnly", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "operations/op-1", done: false }));
    const client = makeClient(fetch);
    const body = {
      matchingCriteria: [{ attribute: "type", value: "google.cloud.pubsub.topic.v1.messagePublished" }],
      destination: { cloudRunService: { service: "svc", region: "us-central1" } },
    };
    const op = await client.createTrigger("projects/p1/locations/us-central1", body, {
      triggerId: "t1",
      validateOnly: true,
    });
    expect(op.name).toBe("operations/op-1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe("/v1beta1/projects/p1/locations/us-central1/triggers");
    expect(url.searchParams.get("triggerId")).toBe("t1");
    expect(url.searchParams.get("validateOnly")).toBe("true");
  });

  test("deleteTrigger forwards allowMissing, etag and validateOnly as query parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "operations/op-2", done: true }));
    const client = makeClient(fetch);
    await client.deleteTrigger(TRIGGER_NAME, { allowMissing: true, etag: "abc", validateOnly: false });
    const url = new URL(String(calls[0]?.url));
    expect(calls[0]?.method).toBe("DELETE");
    expect(url.pathname).toBe(`/v1beta1/${TRIGGER_NAME}`);
    expect(url.searchParams.get("allowMissing")).toBe("true");
    expect(url.searchParams.get("etag")).toBe("abc");
    expect(url.searchParams.get("validateOnly")).toBe("false");
  });

  test("updateTrigger patches with update mask and returns the operation", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "operations/op-3" }));
    const client = makeClient(fetch);
    await client.updateTrigger(TRIGGER_NAME, { labels: { env: "dev" } }, { updateMask: "labels" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ labels: { env: "dev" } });
    expect(new URL(String(calls[0]?.url)).searchParams.get("updateMask")).toBe("labels");
  });

  test("listTriggers paginates with orderBy, pageSize and pageToken", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { triggers: [{ name: TRIGGER_NAME }], nextPageToken: "n1" })
    );
    const client = makeClient(fetch);
    const page = await client.listTriggers("projects/p1/locations/us-central1", {
      orderBy: "name desc",
      pageSize: 5,
      pageToken: "p1",
    });
    expect(page.nextPageToken).toBe("n1");
    expect(page.triggers).toHaveLength(1);
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe("/v1beta1/projects/p1/locations/us-central1/triggers");
    expect(url.searchParams.get("orderBy")).toBe("name desc");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("p1");
  });

  test("listLocations and listOperations share the paginated list query shape", async () => {
    const { fetch, calls } = mockTransport((call) =>
      call.url.includes("/locations")
        ? jsonResponse(200, { locations: [{ locationId: "us-central1" }] })
        : jsonResponse(200, { operations: [{ name: "operations/op-1" }] })
    );
    const client = makeClient(fetch);
    const locations = await client.listLocations("projects/p1", { filter: "displayName=tokyo", pageSize: 10 });
    const operations = await client.listOperations("projects/p1", { filter: "done=true", pageToken: "t0" });
    expect(locations.locations?.[0]?.locationId).toBe("us-central1");
    expect(operations.operations?.[0]?.name).toBe("operations/op-1");
    const locUrl = new URL(String(calls[0]?.url));
    expect(locUrl.pathname).toBe("/v1beta1/projects/p1/locations");
    expect(locUrl.searchParams.get("filter")).toBe("displayName=tokyo");
    expect(locUrl.searchParams.get("pageSize")).toBe("10");
    const opUrl = new URL(String(calls[1]?.url));
    expect(opUrl.pathname).toBe("/v1beta1/projects/p1/operations");
    expect(opUrl.searchParams.get("filter")).toBe("done=true");
    expect(opUrl.searchParams.get("pageToken")).toBe("t0");
  });

  test("cancelOperation posts to the custom method and tolerates an empty body", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await expect(client.cancelOperation("projects/p1/operations/op-1")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://eventarc.googleapis.com/v1beta1/projects/p1/operations/op-1:cancel");
  });

  test("getIamPolicy forwards options.requestedPolicyVersion", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { version: 3, etag: "Bw" }));
    const client = makeClient(fetch);
    const policy = await client.getIamPolicy(TRIGGER_NAME, { requestedPolicyVersion: 3 });
    expect(policy.version).toBe(3);
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe(`/v1beta1/${TRIGGER_NAME}:getIamPolicy`);
    expect(url.searchParams.get("options.requestedPolicyVersion")).toBe("3");
  });

  test("setIamPolicy and testIamPermissions post their request bodies", async () => {
    const { fetch, calls } = mockTransport((call) =>
      call.url.includes("testIamPermissions")
        ? jsonResponse(200, { permissions: ["eventarc.triggers.get"] })
        : jsonResponse(200, { version: 1, etag: "xyz" })
    );
    const client = makeClient(fetch);
    const policy = await client.setIamPolicy(TRIGGER_NAME, {
      policy: { version: 1, bindings: [{ role: "roles/viewer", members: ["user:a@example.com"] }] },
    });
    const perms = await client.testIamPermissions(TRIGGER_NAME, { permissions: ["eventarc.triggers.get"] });
    expect(policy.etag).toBe("xyz");
    expect(perms.permissions).toEqual(["eventarc.triggers.get"]);
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      policy: { version: 1, bindings: [{ role: "roles/viewer", members: ["user:a@example.com"] }] },
    });
    expect(JSON.parse(String(calls[1]?.body))).toEqual({ permissions: ["eventarc.triggers.get"] });
    expect(String(calls[1]?.url)).toEndWith(":testIamPermissions");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(503, { error: { message: "unavailable" } })
        : jsonResponse(200, { triggers: [{ name: TRIGGER_NAME }] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const page = await client.listTriggers("projects/p1/locations/us-central1");
    expect(page.triggers).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("surfaces an EventarcApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { error: { code: 404, message: "Trigger not found", status: "NOT_FOUND" } })
    );
    const client = makeClient(fetch);
    const err = await client.getTrigger(TRIGGER_NAME).catch((e: unknown) => e);
    expect(err instanceof EventarcApiError).toBe(true);
    const apiError = err as EventarcApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("Trigger not found");
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new EventarcClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.getTrigger(TRIGGER_NAME);
    await client.getTrigger(TRIGGER_NAME);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("aborts a request that exceeds the configured timeout", async () => {
    const fetchImpl = (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = new EventarcClient({
      fetch: fetchImpl as typeof globalThis.fetch,
      timeoutMs: 5,
      maxRetries: 0,
      baseDelayMs: 1,
    });
    await expect(client.getTrigger(TRIGGER_NAME)).rejects.toThrow("aborted");
  });
});

describe("buildUrl", () => {
  test("keeps resource-name slashes and appends query strings", () => {
    const url = buildUrl(
      "https://eventarc.googleapis.com",
      "/v1beta1/{parent}/triggers",
      { parent: "projects/p1/locations/us central1" },
      { pageSize: 10, pageToken: undefined }
    );
    expect(url).toBe(
      "https://eventarc.googleapis.com/v1beta1/projects/p1/locations/us%20central1/triggers?pageSize=10"
    );
  });

  test("rejects path traversal segments", () => {
    expect(() =>
      buildUrl("https://eventarc.googleapis.com", "/v1beta1/{name}", { name: "projects/p1/../../admin" })
    ).toThrow();
  });

  test("rejects backslashes and encoded traversal", () => {
    expect(() => buildUrl("https://eventarc.googleapis.com", "/v1beta1/{name}", { name: "projects\\p1" })).toThrow();
    expect(() => buildUrl("https://eventarc.googleapis.com", "/v1beta1/{name}", { name: "projects/%2e%2e" })).toThrow();
  });

  test("rejects non-http protocols (SSRF)", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1beta1/x")).toThrow();
    expect(() => buildUrl("gopher://eventarc.googleapis.com", "/v1beta1/x")).toThrow();
  });

  test("rejects CRLF injection and missing path parameters", () => {
    expect(() => buildUrl("https://eventarc.googleapis.com", "/v1beta1/{name}", { name: "a\r\nX: 1" })).toThrow();
    expect(() => buildUrl("https://eventarc.googleapis.com", "/v1beta1/{name}", {})).toThrow(
      "Missing required path parameter"
    );
  });

  test("query values with CRLF are percent-encoded, never raw", () => {
    const url = buildUrl("https://eventarc.googleapis.com", "/v1beta1/x", undefined, { fields: "a\r\nb" });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
  });

  test("eventarc_triggers_get handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: TRIGGER_NAME }));
    const client = makeClient(fetch);
    const result = await callMcpTool("eventarc_triggers_get", { name: TRIGGER_NAME }, client);
    expect(result).toEqual({ name: TRIGGER_NAME });
    expect(calls[0]?.url).toBe(`https://eventarc.googleapis.com/v1beta1/${TRIGGER_NAME}`);
  });

  test("eventarc_triggers_create handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "operations/op-9" }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "eventarc_triggers_create",
      {
        parent: "projects/p1/locations/us-central1",
        triggerId: "t9",
        body: { matchingCriteria: [{ attribute: "type", value: "google.cloud.storage.object.v1.finalized" }] },
      },
      client
    );
    expect(result).toEqual({ name: "operations/op-9" });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      matchingCriteria: [{ attribute: "type", value: "google.cloud.storage.object.v1.finalized" }],
    });
    expect(new URL(String(calls[0]?.url)).searchParams.get("triggerId")).toBe("t9");
  });

  test("eventarc_triggers_test_iam_permissions handler posts the permission list", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { permissions: ["eventarc.triggers.update"] }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "eventarc_triggers_test_iam_permissions",
      { resource: TRIGGER_NAME, body: { permissions: ["eventarc.triggers.update"] } },
      client
    );
    expect(result).toEqual({ permissions: ["eventarc.triggers.update"] });
    expect(String(calls[0]?.url)).toEndWith(":testIamPermissions");
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("eventarc_triggers_get");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: TRIGGER_NAME, extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: TRIGGER_NAME }).success).toBe(true);
    const client = makeClient(mockTransport(() => jsonResponse(200, {})).fetch);
    expect(() => tool?.handler({ name: "" }, client)).toThrow();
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
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/v1beta1/")).toBe(true);
      expect(["GET", "POST", "PATCH", "DELETE", "PUT"]).toContain(ep.method);
    }
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(
      here.endsWith(path.join("packages", "apisguru-apis-googleapis.com-eventarc-v1beta1-openapi", "test"))
    ).toBe(true);
  });
});
