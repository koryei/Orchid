import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { NotifyApiError, NotifyClient, SDK_ENDPOINTS, buildUrl, toFormBody } from "../src/client";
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

const SERVICE_SID = `IS${"a".repeat(32)}`;
const BINDING_SID = `BS${"b".repeat(32)}`;
const CREDENTIAL_SID = `CR${"c".repeat(32)}`;

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: { maxRetries?: number; baseDelayMs?: number } = {}
): NotifyClient {
  return new NotifyClient({
    baseUrl: "https://notify.twilio.com",
    accountSid: `AC${"d".repeat(32)}`,
    authToken: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

describe("NotifyClient", () => {
  test("listCredentials issues a basic-authenticated GET with pagination query", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { credentials: [{ sid: CREDENTIAL_SID }], meta: { page: 0, page_size: 50 } })
    );
    const client = makeClient(fetch);
    const page = await client.listCredentials({ PageSize: 50, Page: 0, PageToken: "tok" });
    expect(page.credentials).toHaveLength(1);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://notify.twilio.com/v1/Credentials?PageSize=50&Page=0&PageToken=tok");
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa(`AC${"d".repeat(32)}:test-token`)}`);
  });

  test("createCredential posts a form-encoded body and returns the credential", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, { sid: CREDENTIAL_SID, type: "apn" }));
    const client = makeClient(fetch);
    const credential = await client.createCredential({ Type: "apn", FriendlyName: "apn-key", Sandbox: true });
    expect(credential.sid).toBe(CREDENTIAL_SID);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    const body = new URLSearchParams(String(calls[0]?.body));
    expect(body.get("Type")).toBe("apn");
    expect(body.get("FriendlyName")).toBe("apn-key");
    expect(body.get("Sandbox")).toBe("true");
  });

  test("deleteCredential accepts a 204 No Content response", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await expect(client.deleteCredential(CREDENTIAL_SID)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe(`https://notify.twilio.com/v1/Credentials/${CREDENTIAL_SID}`);
  });

  test("fetchCredential interpolates the Sid path parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { sid: CREDENTIAL_SID }));
    const client = makeClient(fetch);
    const credential = await client.fetchCredential(CREDENTIAL_SID);
    expect(credential.sid).toBe(CREDENTIAL_SID);
    expect(calls[0]?.url).toBe(`https://notify.twilio.com/v1/Credentials/${CREDENTIAL_SID}`);
  });

  test("updateCredential posts a form body to the instance path", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { sid: CREDENTIAL_SID, friendly_name: "new" }));
    const client = makeClient(fetch);
    const credential = await client.updateCredential(CREDENTIAL_SID, { FriendlyName: "new" });
    expect(credential.friendly_name).toBe("new");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`https://notify.twilio.com/v1/Credentials/${CREDENTIAL_SID}`);
    expect(String(calls[0]?.body)).toBe("FriendlyName=new");
  });

  test("listServices forwards the FriendlyName filter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { services: [{ sid: SERVICE_SID }], meta: {} }));
    const client = makeClient(fetch);
    const page = await client.listServices({ FriendlyName: "alerts" });
    expect(page.services).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://notify.twilio.com/v1/Services?FriendlyName=alerts");
  });

  test("createService serialises booleans and strings into the form body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, { sid: SERVICE_SID }));
    const client = makeClient(fetch);
    const service = await client.createService({ FriendlyName: "alerts", LogEnabled: false });
    expect(service.sid).toBe(SERVICE_SID);
    const body = new URLSearchParams(String(calls[0]?.body));
    expect(body.get("FriendlyName")).toBe("alerts");
    expect(body.get("LogEnabled")).toBe("false");
  });

  test("fetchService and deleteService target the service instance path", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(200, { sid: SERVICE_SID }) : new Response(null, { status: 204 })
    );
    const client = makeClient(fetch);
    await client.fetchService(SERVICE_SID);
    await client.deleteService(SERVICE_SID);
    expect(calls[0]?.url).toBe(`https://notify.twilio.com/v1/Services/${SERVICE_SID}`);
    expect(calls[1]?.method).toBe("DELETE");
    expect(calls[1]?.url).toBe(`https://notify.twilio.com/v1/Services/${SERVICE_SID}`);
  });

  test("updateService posts the form body to the service instance", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { sid: SERVICE_SID }));
    const client = makeClient(fetch);
    await client.updateService(SERVICE_SID, { DeliveryCallbackUrl: "https://example.com/cb" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`https://notify.twilio.com/v1/Services/${SERVICE_SID}`);
    expect(new URLSearchParams(String(calls[0]?.body)).get("DeliveryCallbackUrl")).toBe("https://example.com/cb");
  });

  test("listBindings repeats array query parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { bindings: [{ sid: BINDING_SID }], meta: {} }));
    const client = makeClient(fetch);
    const page = await client.listBindings(SERVICE_SID, {
      Identity: ["alice", "bob"],
      Tag: ["apn"],
      StartDate: "2024-01-01",
      PageSize: 20,
    });
    expect(page.bindings).toHaveLength(1);
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe(`/v1/Services/${SERVICE_SID}/Bindings`);
    expect(url.searchParams.getAll("Identity")).toEqual(["alice", "bob"]);
    expect(url.searchParams.getAll("Tag")).toEqual(["apn"]);
    expect(url.searchParams.get("StartDate")).toBe("2024-01-01");
    expect(url.searchParams.get("PageSize")).toBe("20");
  });

  test("createBinding posts the binding form to the collection path", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, { sid: BINDING_SID, binding_type: "apn" }));
    const client = makeClient(fetch);
    const binding = await client.createBinding(SERVICE_SID, {
      Identity: "alice",
      BindingType: "apn",
      Address: "device-token",
      Tag: ["beta", "ios"],
    });
    expect(binding.binding_type).toBe("apn");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`https://notify.twilio.com/v1/Services/${SERVICE_SID}/Bindings`);
    const body = new URLSearchParams(String(calls[0]?.body));
    expect(body.get("Identity")).toBe("alice");
    expect(body.get("BindingType")).toBe("apn");
    expect(body.getAll("Tag")).toEqual(["beta", "ios"]);
  });

  test("fetchBinding and deleteBinding interpolate both path parameters", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(200, { sid: BINDING_SID }) : new Response(null, { status: 204 })
    );
    const client = makeClient(fetch);
    await client.fetchBinding(SERVICE_SID, BINDING_SID);
    await client.deleteBinding(SERVICE_SID, BINDING_SID);
    expect(calls[0]?.url).toBe(`https://notify.twilio.com/v1/Services/${SERVICE_SID}/Bindings/${BINDING_SID}`);
    expect(calls[1]?.method).toBe("DELETE");
    expect(calls[1]?.url).toBe(`https://notify.twilio.com/v1/Services/${SERVICE_SID}/Bindings/${BINDING_SID}`);
  });

  test("createNotification JSON-encodes nested payload objects", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, { sid: `NT${"e".repeat(32)}` }));
    const client = makeClient(fetch);
    await client.createNotification(SERVICE_SID, {
      Title: "Hello",
      Body: "World",
      Apn: { aps: { alert: "hi" } },
      Ttl: 3600,
      Priority: "high",
      Identity: ["alice"],
    });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`https://notify.twilio.com/v1/Services/${SERVICE_SID}/Notifications`);
    const body = new URLSearchParams(String(calls[0]?.body));
    expect(body.get("Title")).toBe("Hello");
    expect(body.get("Ttl")).toBe("3600");
    expect(body.get("Priority")).toBe("high");
    expect(body.getAll("Identity")).toEqual(["alice"]);
    expect(JSON.parse(String(body.get("Apn")))).toEqual({ aps: { alert: "hi" } });
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { message: "unavailable" }) : jsonResponse(200, { services: [] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const page = await client.listServices();
    expect(page.services).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { message: "rate limited" }, { "Retry-After": "0" })
        : jsonResponse(200, { sid: SERVICE_SID })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const service = await client.fetchService(SERVICE_SID);
    expect(service.sid).toBe(SERVICE_SID);
    expect(calls).toHaveLength(2);
  });

  test("surfaces a NotifyApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { code: 20404, message: "The requested resource was not found", status: 404 })
    );
    const client = makeClient(fetch);
    const err = await client.fetchService(SERVICE_SID).catch((caught: unknown) => caught);
    expect(err instanceof NotifyApiError).toBe(true);
    const apiError = err as NotifyApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { message: string }).message).toBe("The requested resource was not found");
  });

  test("refreshes credentials through getCredentials for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { services: [] }));
    let counter = 0;
    const client = new NotifyClient({
      fetch,
      maxRetries: 0,
      getCredentials: () => {
        counter += 1;
        return { accountSid: `AC${"d".repeat(32)}`, authToken: `token-${counter}` };
      },
    });
    await client.listServices();
    await client.listServices();
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa(`AC${"d".repeat(32)}:token-1`)}`);
    expect(calls[1]?.headers.get("Authorization")).toBe(`Basic ${btoa(`AC${"d".repeat(32)}:token-2`)}`);
  });

  test("aborts a request that exceeds the configured timeout", async () => {
    const slowFetch = (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = new NotifyClient({
      fetch: slowFetch as typeof globalThis.fetch,
      maxRetries: 0,
      timeoutMs: 5,
    });
    const err = await client.listServices().catch((caught: unknown) => caught);
    expect(err instanceof Error).toBe(true);
    expect((err as Error).message).toBe("aborted");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl("https://notify.twilio.com", "/v1/Services/{ServiceSid}", { ServiceSid: "a b" }, { limit: 10, cursor: undefined });
    expect(url).toBe("https://notify.twilio.com/v1/Services/a%20b?limit=10");
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://notify.twilio.com", "/v1/Services/{Sid}", { Sid: "../admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1/Services")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://notify.twilio.com", "/v1/Services/{Sid}/Bindings")).toThrow(
      "Missing required path parameter: Sid"
    );
  });

  test("does not let CR/LF leak into the resolved URL", () => {
    const url = buildUrl("https://notify.twilio.com", "/v1/Services", undefined, { q: "a\r\nX-Injected: 1" });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });
});

describe("toFormBody", () => {
  test("serialises scalars, arrays and nested objects", () => {
    const body = new URLSearchParams(
      toFormBody({ Title: "hi", Ttl: 60, Flag: true, Tags: ["a", "b"], Payload: { k: 1 }, Skipped: undefined })
    );
    expect(body.get("Title")).toBe("hi");
    expect(body.get("Ttl")).toBe("60");
    expect(body.get("Flag")).toBe("true");
    expect(body.getAll("Tags")).toEqual(["a", "b"]);
    expect(body.get("Payload")).toBe('{"k":1}');
    expect(body.has("Skipped")).toBe(false);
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

  test("list_credentials handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { credentials: [{ sid: CREDENTIAL_SID }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("list_credentials", { PageSize: 10 }, client);
    expect(result).toEqual({ credentials: [{ sid: CREDENTIAL_SID }] });
    expect(calls[0]?.url).toBe("https://notify.twilio.com/v1/Credentials?PageSize=10");
  });

  test("create_binding handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, { sid: BINDING_SID }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "create_binding",
      { ServiceSid: SERVICE_SID, Identity: "alice", BindingType: "fcm", Address: "reg-token" },
      client
    );
    expect(result).toEqual({ sid: BINDING_SID });
    expect(calls[0]?.method).toBe("POST");
    const body = new URLSearchParams(String(calls[0]?.body));
    expect(body.get("Identity")).toBe("alice");
    expect(body.get("BindingType")).toBe("fcm");
    expect(body.get("Address")).toBe("reg-token");
  });

  test("create_notification handler forwards identity and payload", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, { sid: `NT${"e".repeat(32)}` }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "create_notification",
      { ServiceSid: SERVICE_SID, Title: "T", Body: "B", Identity: ["alice"], Priority: "low" },
      client
    );
    expect(result).toEqual({ sid: `NT${"e".repeat(32)}` });
    expect(calls[0]?.url).toBe(`https://notify.twilio.com/v1/Services/${SERVICE_SID}/Notifications`);
    const body = new URLSearchParams(String(calls[0]?.body));
    expect(body.get("Title")).toBe("T");
    expect(body.get("Priority")).toBe("low");
  });

  test("fetch_binding handler interpolates both path parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { sid: BINDING_SID, identity: "alice" }));
    const client = makeClient(fetch);
    const result = await callMcpTool("fetch_binding", { ServiceSid: SERVICE_SID, Sid: BINDING_SID }, client);
    expect(result).toEqual({ sid: BINDING_SID, identity: "alice" });
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(`https://notify.twilio.com/v1/Services/${SERVICE_SID}/Bindings/${BINDING_SID}`);
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("fetch_service");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ Sid: SERVICE_SID, extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ Sid: SERVICE_SID }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });

  test("delete_service handler is authenticated and targets the service path", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await expect(callMcpTool("delete_service", { Sid: SERVICE_SID }, client)).resolves.toBeUndefined();
    expect(calls[0]?.url).toBe(`https://notify.twilio.com/v1/Services/${SERVICE_SID}`);
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa(`AC${"d".repeat(32)}:test-token`)}`);
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/")).toBe(true);
      expect(["GET", "POST", "DELETE"]).toContain(ep.method);
    }
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(here.endsWith(path.join("packages", "apisguru-apis-twilio.com-twilio_notify_v1-1.55.0-openapi", "test"))).toBe(
      true
    );
  });
});
