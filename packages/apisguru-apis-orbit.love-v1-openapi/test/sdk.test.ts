import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { OrbitApiError, OrbitClient, SDK_ENDPOINTS, buildUrl } from "../src/client";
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
): OrbitClient {
  return new OrbitClient({
    baseUrl: "https://app.orbit.love/api/v1",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

describe("OrbitClient", () => {
  test("getUser issues a bearer-authenticated GET on the user path", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { data: { id: "Ze1FV4", type: "user", attributes: { name: "Pia", email: "pia@example.com" } } })
    );
    const client = makeClient(fetch);
    const user = await client.getUser();
    expect(user.data?.attributes?.name).toBe("Pia");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://app.orbit.love/api/v1/user");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("listWorkspaces returns the JSON:API collection envelope", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { data: [{ id: "15Vt67", type: "workspace", attributes: { slug: "fake-workspace" } }] })
    );
    const client = makeClient(fetch);
    const workspaces = await client.listWorkspaces();
    expect(workspaces.data).toHaveLength(1);
    expect(workspaces.data?.[0]?.attributes?.slug).toBe("fake-workspace");
    expect(calls[0]?.url).toBe("https://app.orbit.love/api/v1/workspaces");
  });

  test("getWorkspace encodes the slug and forwards boolean query params", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { data: { id: "PvetbL" } }));
    const client = makeClient(fetch);
    await client.getWorkspace("fake-workspace", { include_orbit_level_counts: true });
    expect(calls[0]?.url).toBe(
      "https://app.orbit.love/api/v1/workspaces/fake-workspace?include_orbit_level_counts=true"
    );
  });

  test("listActivities forwards filters including bracketed query keys", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { data: [] }));
    const client = makeClient(fetch);
    await client.listActivities("acme", {
      activity_type: "issues:opened",
      direction: "DESC",
      items: "50",
      "countries[]": "France",
    });
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe("/api/v1/acme/activities");
    expect(url.searchParams.get("activity_type")).toBe("issues:opened");
    expect(url.searchParams.get("direction")).toBe("DESC");
    expect(url.searchParams.get("items")).toBe("50");
    expect(url.searchParams.get("countries[]")).toBe("France");
  });

  test("createActivity sends a JSON body and returns 201 payload", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(201, { data: { id: "6zoslV", type: "custom_activity" } })
    );
    const client = makeClient(fetch);
    const created = await client.createActivity("acme", {
      activity: { title: "Did a thing", properties: { prop: "value" } },
      identity: { source: "github", username: "dzello" },
    });
    expect(created.data?.id).toBe("6zoslV");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      activity: { title: "Did a thing", properties: { prop: "value" } },
      identity: { source: "github", username: "dzello" },
    });
  });

  test("upsertMember interpolates the workspace slug and posts the member payload", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { data: { id: "4ndS8E" } }));
    const client = makeClient(fetch);
    await client.upsertMember("missmarvisblanda", { member: { name: "Katerine", twitter: "dzello" } });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://app.orbit.love/api/v1/missmarvisblanda/members");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ member: { name: "Katerine", twitter: "dzello" } });
  });

  test("updateMember tolerates a 204 No Content response", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await expect(client.updateMember("acme", "josh", { title: "CTO" })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url).toBe("https://app.orbit.love/api/v1/acme/members/josh");
  });

  test("deleteMember issues a DELETE and accepts 204", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await expect(client.deleteMember("acme", "josh")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe("https://app.orbit.love/api/v1/acme/members/josh");
  });

  test("createNote posts the note body to the member notes path", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, { data: { id: "qR4fVo" } }));
    const client = makeClient(fetch);
    const note = await client.createNote("acme", "clyde", { body: "heyo" });
    expect(note.data?.id).toBe("qR4fVo");
    expect(calls[0]?.url).toBe("https://app.orbit.love/api/v1/acme/members/clyde/notes");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ body: "heyo" });
  });

  test("updateOrganization sends the CRM metadata body", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await client.updateOrganization("acme", "org-1", {
      lifecycle_stage: "customer",
      crm_url: "https://crm.example.com/1",
      source: "Fake CRM",
    });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url).toBe("https://app.orbit.love/api/v1/acme/organizations/org-1");
  });

  test("createWebhook posts the subscription and accepts 201 without a body", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 201 }));
    const client = makeClient(fetch);
    await client.createWebhook("acme", { name: "hook", event_type: "activity:created", url: "https://example.com/hook" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://app.orbit.love/api/v1/acme/webhooks");
  });

  test("getReports returns statistics attributes", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { data: { id: "1XOtmn", type: "statistics", attributes: { workspace_id: "1XOtmn" } } })
    );
    const client = makeClient(fetch);
    const report = await client.getReports("acme", { relative: "this_30_days" });
    expect(report.data?.attributes?.workspace_id).toBe("1XOtmn");
    expect(String(calls[0]?.url)).toContain("relative=this_30_days");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { message: "unavailable" }) : jsonResponse(200, { data: [] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const result = await client.listActivityTypes("acme");
    expect(result.data).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 response before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { message: "slow down" }, { "Retry-After": "0" })
        : jsonResponse(200, { data: [] })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const result = await client.listMembers("acme");
    expect(result.data).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("surfaces an OrbitApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(422, { errors: { base: ["Either identity or member name is required"] } })
    );
    const client = makeClient(fetch);
    const err = await client.createActivity("acme", {}).catch((caught: unknown) => caught);
    expect(err instanceof OrbitApiError).toBe(true);
    const apiError = err as OrbitApiError;
    expect(apiError.status).toBe(422);
    expect((apiError.body as { errors: { base: string[] } }).errors.base[0]).toContain("identity");
  });

  test("aborts a request that exceeds the configured timeout", async () => {
    const hangingFetch = ((_input: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      })) as typeof globalThis.fetch;
    const client = new OrbitClient({ fetch: hangingFetch, maxRetries: 0, timeoutMs: 5 });
    await expect(client.getUser()).rejects.toThrow("aborted");
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new OrbitClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.getUser();
    await client.getUser();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and skips undefined query values", () => {
    const url = buildUrl(
      "https://app.orbit.love/api/v1",
      "/{workspace_slug}/members",
      { workspace_slug: "acme corp" },
      { page: 2, direction: undefined }
    );
    expect(url).toBe("https://app.orbit.love/api/v1/acme%20corp/members?page=2");
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://app.orbit.love/api/v1", "/{workspace_slug}", { workspace_slug: "../admin" })).toThrow();
    expect(() => buildUrl("https://app.orbit.love/api/v1", "/{workspace_slug}", { workspace_slug: "a/b" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/user")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://app.orbit.love/api/v1", "/{workspace_slug}/members")).toThrow(
      "Missing required path parameter"
    );
  });

  test("does not let CRLF query values inject headers", () => {
    const url = buildUrl("https://app.orbit.love/api/v1", "/user", undefined, { q: "a\r\nX-Injected: 1" });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema, handler and description", () => {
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

  test("get_user handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { data: { id: "Ze1FV4" } }));
    const client = makeClient(fetch);
    const result = await callMcpTool("get_user", {}, client);
    expect(result).toEqual({ data: { id: "Ze1FV4" } });
    expect(calls[0]?.url).toBe("https://app.orbit.love/api/v1/user");
  });

  test("get_workspace handler validates and forwards its boolean flag", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { data: { id: "PvetbL" } }));
    const client = makeClient(fetch);
    await callMcpTool("get_workspace", { workspace_slug: "acme", include_orbit_level_counts: false }, client);
    expect(calls[0]?.url).toBe(
      "https://app.orbit.love/api/v1/workspaces/acme?include_orbit_level_counts=false"
    );
  });

  test("create_activity handler posts the validated body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, { data: { id: "6zoslV" } }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "create_activity",
      { workspace_slug: "acme", activity: { title: "Did a thing", weight: "0.2" }, identity: { source: "email", email: "a@b.co" } },
      client
    );
    expect(result).toEqual({ data: { id: "6zoslV" } });
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      activity: { title: "Did a thing", weight: "0.2" },
      identity: { source: "email", email: "a@b.co" },
    });
  });

  test("create_note handler rejects an empty note body", async () => {
    const { fetch } = mockTransport(() => jsonResponse(201, { data: { id: "n1" } }));
    const client = makeClient(fetch);
    await expect(callMcpTool("create_note", { workspace_slug: "acme", member_slug: "josh", body: { body: "" } }, client)).rejects.toThrow();
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("list_members");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ workspace_slug: "acme", extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ workspace_slug: "acme", items: "25" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ workspace_slug: "acme", items: "50" }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });

  test("delete_webhook handler sends an authenticated DELETE", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await expect(callMcpTool("delete_webhook", { workspace_slug: "acme", id: "6ZbFM6" }, client)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe("https://app.orbit.love/api/v1/acme/webhooks/6ZbFM6");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/")).toBe(true);
      expect(["GET", "POST", "PUT", "PATCH", "DELETE"]).toContain(ep.method);
    }
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(here.endsWith(path.join("packages", "apisguru-apis-orbit.love-v1-openapi", "test"))).toBe(true);
  });
});
