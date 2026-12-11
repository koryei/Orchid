import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  ProxyApiError,
  ProxyClient,
  ROUTES,
  SDK_ENDPOINTS,
  createClient,
  fillPath,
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

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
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

const BASE = "https://proxy.twilio.com";
const SERVICE_SID = "KS00000000000000000000000000000000";
const SESSION_SID = "KC00000000000000000000000000000000";
const PARTICIPANT_SID = "KP00000000000000000000000000000000";
const PHONE_SID = "PN00000000000000000000000000000000";

describe("ProxyClient", () => {
  test("defaults to the documented base URL and builds URLs with query params", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    const client = createClient();
    expect(client.buildUrl("/v1/Services")).toBe(`${BASE}/v1/Services`);
    expect(client.buildUrl("/v1/Services", { PageSize: 20, Page: 0 })).toBe(
      `${BASE}/v1/Services?PageSize=20&Page=0`
    );
  });

  test("fillPath encodes values and rejects missing placeholders", () => {
    expect(fillPath("/v1/Services/{Sid}", { Sid: "a/b c" })).toBe("/v1/Services/a%2Fb%20c");
    expect(() => fillPath("/v1/Services/{Sid}", {})).toThrow(/Missing path parameter: Sid/);
  });

  test("ListService GETs the Services collection with paging", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ services: [{ sid: SERVICE_SID, unique_name: "svc" }], meta: { page: 0 } })
    );
    const client = new ProxyClient({ fetch });

    const res = (await client.call("ListService", { pageSize: 20 })) as JsonObject;

    expect((res.services as JsonObject[])[0]?.unique_name).toBe("svc");
    expect(calls).toHaveLength(1);
    const call = calls[0] as RecordedCall;
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/v1/Services?PageSize=20`);
  });

  test("CreateService POSTs form-encoded fields", async () => {
    const { fetch, calls } = mockFetch(() => json({ sid: SERVICE_SID, unique_name: "my-svc" }, 201));
    const client = new ProxyClient({ fetch, headers: { "X-Test": "1" } });

    const res = (await client.call("CreateService", {
      UniqueName: "my-svc",
      DefaultTtl: 60,
    })) as JsonObject;

    expect(res.unique_name).toBe("my-svc");
    const call = calls[0] as RecordedCall;
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/v1/Services`);
    expect(call.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    expect(call.headers.get("X-Test")).toBe("1");
    const sent = new URLSearchParams(call.body ?? "");
    expect(sent.get("UniqueName")).toBe("my-svc");
    expect(sent.get("DefaultTtl")).toBe("60");
  });

  test("sends basic auth when credentials are configured", async () => {
    const { fetch, calls } = mockFetch(() => json({ sid: SERVICE_SID }));
    const client = new ProxyClient({ fetch, accountSid: "AC123", authToken: "secret" });

    await client.call("FetchService", SERVICE_SID);

    const call = calls[0] as RecordedCall;
    expect(call.headers.get("Authorization")).toBe(`Basic ${btoa("AC123:secret")}`);
    expect(call.url).toBe(`${BASE}/v1/Services/${SERVICE_SID}`);
  });

  test("encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ sid: SERVICE_SID }));
    const client = new ProxyClient({ fetch });

    await client.call("FetchSession", SERVICE_SID, "KC/odd value");

    expect((calls[0] as RecordedCall).url).toBe(
      `${BASE}/v1/Services/${SERVICE_SID}/Sessions/KC%2Fodd%20value`
    );
  });

  test("throws when a path parameter is missing", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ProxyClient({ fetch });
    const broken = client as unknown as {
      request: (method: string, path: string, params: { path: Record<string, string> }) => Promise<unknown>;
    };

    await expect(
      broken.request("GET", "/v1/Services/{ServiceSid}/Sessions/{Sid}", {
        path: { ServiceSid: SERVICE_SID },
      })
    ).rejects.toThrow(/Missing path parameter: Sid/);
    expect(calls).toHaveLength(0);
  });

  test("DeleteSession resolves an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new ProxyClient({ fetch });

    const res = await client.call("DeleteSession", SERVICE_SID, SESSION_SID);

    expect(res).toBeUndefined();
    expect((calls[0] as RecordedCall).method).toBe("DELETE");
  });

  test("CreateMessageInteraction serializes arrays and scalars", async () => {
    const { fetch, calls } = mockFetch(() => json({ sid: PARTICIPANT_SID }, 201));
    const client = new ProxyClient({ fetch });

    await client.call("CreateMessageInteraction", SERVICE_SID, SESSION_SID, PARTICIPANT_SID, {
      Body: "hello",
      MediaUrl: ["https://a.example/1.png", "https://a.example/2.png"],
    });

    const sent = new URLSearchParams((calls[0] as RecordedCall).body ?? "");
    expect(sent.get("Body")).toBe("hello");
    expect(sent.getAll("MediaUrl")).toEqual([
      "https://a.example/1.png",
      "https://a.example/2.png",
    ]);
    expect((calls[0] as RecordedCall).url).toBe(
      `${BASE}/v1/Services/${SERVICE_SID}/Sessions/${SESSION_SID}/Participants/${PARTICIPANT_SID}/MessageInteractions`
    );
  });

  test("retries on 429 honoring Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ sid: PHONE_SID });
    });
    const client = new ProxyClient({ fetch, maxRetries: 2 });

    const res = (await client.call("FetchPhoneNumber", SERVICE_SID, PHONE_SID)) as JsonObject;

    expect(res.sid).toBe(PHONE_SID);
    expect(calls).toHaveLength(2);
  });

  test("throws ProxyApiError with parsed body on 404", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ code: 20404, message: "not found", status: 404 }, 404)
    );
    const client = new ProxyClient({ fetch });

    let caught: unknown;
    try {
      await client.call("FetchShortCode", SERVICE_SID, "SC00000000000000000000000000000000");
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(ProxyApiError);
    const apiError = caught as ProxyApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as JsonObject).code).toBe(20404);
    expect(calls).toHaveLength(1);
  });

  test("does not retry a 502 beyond maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new ProxyClient({ fetch, maxRetries: 1 });

    await expect(client.call("ListShortCode", SERVICE_SID)).rejects.toBeInstanceOf(ProxyApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts the request when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () => new Promise<Response>((_resolve, reject) => setTimeout(() => reject(new Error("aborted")), 5))
    );
    const client = new ProxyClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.call("ListSession", SERVICE_SID)).rejects.toThrow();
  });

  test("rejects unknown operation ids", () => {
    const client = createClient();
    expect(() => client.call("NopeOperation")).toThrow(/Unknown operation/);
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 30 unique operations covering every verb", () => {
    expect(ROUTES).toHaveLength(30);
    expect(SDK_ENDPOINTS).toHaveLength(30);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(30);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.method))).toEqual(
      new Set(["GET", "POST", "DELETE"])
    );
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
      expect(typeof entry.inputSchema.safeParse).toBe("function");
    }
  });

  test("input schemas reject invalid payloads", () => {
    expect(findTool("FetchService")?.inputSchema.safeParse({ Sid: "short" }).success).toBe(false);
    expect(findTool("FetchService")?.inputSchema.safeParse({ Sid: SERVICE_SID }).success).toBe(true);
    expect(findTool("CreateService")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("CreateService")?.inputSchema.safeParse({ UniqueName: "svc", DefaultTtl: 5 }).success
    ).toBe(true);
    expect(findTool("ListService")?.inputSchema.safeParse({ pageSize: 0 }).success).toBe(false);
    expect(findTool("ListService")?.inputSchema.safeParse({ pageSize: 5 }).success).toBe(true);
    expect(findTool("missingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ sid: SERVICE_SID, unique_name: "renamed" }));
    const client = new ProxyClient({ fetch });

    const res = await callTool("UpdateService", { Sid: SERVICE_SID, UniqueName: "renamed" }, client);

    expect((res as JsonObject).unique_name).toBe("renamed");
    const call = calls[0] as RecordedCall;
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/v1/Services/${SERVICE_SID}`);
    expect(new URLSearchParams(call.body ?? "").get("UniqueName")).toBe("renamed");
  });

  test("handler for a nested path builds the full URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ participants: [], meta: {} }));
    const client = new ProxyClient({ fetch });

    await callTool("ListParticipant", { ServiceSid: SERVICE_SID, SessionSid: SESSION_SID }, client);

    expect((calls[0] as RecordedCall).url).toBe(
      `${BASE}/v1/Services/${SERVICE_SID}/Sessions/${SESSION_SID}/Participants`
    );
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ProxyClient({ fetch });

    await expect(callTool("CreateParticipant", { ServiceSid: SERVICE_SID }, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
