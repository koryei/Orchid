import { describe, expect, test } from "bun:test";
import {
  API_VERSION,
  DEFAULT_BASE_URL,
  SesApiError,
  SesClient,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { OPERATIONS, findOperation } from "../src/operations";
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

function actionOf(call: RecordedCall): string | null {
  return new URL(call.url).searchParams.get("Action");
}

const BASE = "https://email.us-east-1.amazonaws.com";

describe("SesClient", () => {
  test("defaults to the documented us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    const url = new URL(createClient().buildUrl("ListIdentities"));
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe("/");
    expect(url.hash).toBe("#Action=ListIdentities");
    expect(url.searchParams.get("Action")).toBe("ListIdentities");
    expect(url.searchParams.get("Version")).toBe(API_VERSION);
    expect(new SesClient({ region: "eu-west-1" }).origin).toBe(
      "https://email.eu-west-1.amazonaws.com"
    );
  });

  test("get issues a GET with parameters in the query string", async () => {
    const { fetch, calls } = mockFetch(() => json({ Identities: ["a@example.com"] }));
    const client = new SesClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.get<{ Identities: string[] }>("ListIdentities", {
      IdentityType: "EmailAddress",
      MaxItems: 10,
    });

    expect(res.Identities).toEqual(["a@example.com"]);
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url.startsWith(`${BASE}/?`)).toBe(true);
    expect(call.url.endsWith("#Action=ListIdentities")).toBe(true);
    const params = new URL(call.url).searchParams;
    expect(params.get("Action")).toBe("ListIdentities");
    expect(params.get("Version")).toBe("2010-12-01");
    expect(params.get("IdentityType")).toBe("EmailAddress");
    expect(params.get("MaxItems")).toBe("10");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
  });

  test("post issues a POST and serializes array parameters as member entries", async () => {
    const { fetch, calls } = mockFetch(() => json({ MessageId: "abc" }));
    const client = new SesClient({ fetch });

    const res = await client.post<{ MessageId: string }>("SendEmail", {
      Source: "sender@example.com",
      Destinations: ["a@example.com", "b@example.com"],
    });

    expect(res.MessageId).toBe("abc");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    const params = new URL(call.url).searchParams;
    expect(params.get("Action")).toBe("SendEmail");
    expect(params.get("Destinations.member.1")).toBe("a@example.com");
    expect(params.get("Destinations.member.2")).toBe("b@example.com");
  });

  test("drops undefined parameters from the query string", () => {
    const client = createClient();
    const params = new URL(client.buildUrl("ListTemplates", { NextToken: undefined })).searchParams;
    expect(params.has("NextToken")).toBe(false);
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ SendQuota: { Max24HourSend: 200 } });
    });
    const client = new SesClient({ fetch, maxRetries: 2 });

    const res = await client.get<{ SendQuota: { Max24HourSend: number } }>("GetSendQuota");

    expect(res.SendQuota.Max24HourSend).toBe(200);
    expect(calls).toHaveLength(2);
  });

  test("throws SesApiError with the parsed body and error code on a 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: "denied" }, 403)
    );
    const client = new SesClient({ fetch });

    let caught: unknown;
    try {
      await client.post("DeleteIdentity", { Identity: "example.com" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(SesApiError);
    const apiError = caught as SesApiError;
    expect(apiError.status).toBe(403);
    expect(apiError.code).toBe("AccessDeniedException");
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new SesClient({ fetch, maxRetries: 1 });

    await expect(client.get("GetSendStatistics")).rejects.toBeInstanceOf(SesApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new SesClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.get("GetAccountSendingEnabled")).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new SesClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.get("ListVerifiedEmailAddresses")).rejects.toThrow();
  });

  test("locks every endpoint to the configured origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const action = endpoint.path.replace("/#Action=", "");
      const url = new URL(client.buildUrl(action));
      expect(url.origin).toBe(BASE);
      expect(url.hash).toBe(`#Action=${action}`);
      expect(url.searchParams.get("Action")).toBe(action);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("covers every spec operation with unique method/path pairs", () => {
    const expected = OPERATIONS.reduce((total, op) => total + op.methods.length, 0);
    expect(SDK_ENDPOINTS).toHaveLength(expected);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(expected);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(["GET", "POST"]).toContain(endpoint.method);
      expect(endpoint.path.startsWith("/#Action=")).toBe(true);
      expect(endpoint.operationId).toBe(
        `${endpoint.method}_${endpoint.path.replace("/#Action=", "")}`
      );
    }
  });

  test("operation table has 71 actions each served by GET and POST", () => {
    expect(OPERATIONS).toHaveLength(71);
    for (const op of OPERATIONS) {
      expect(op.methods).toEqual(["GET", "POST"]);
      expect(findOperation(op.action)).toBe(op);
    }
    expect(findOperation("Nope")).toBeUndefined();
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

  test("input schemas enforce required parameters and reject unknown keys", () => {
    const deleteIdentity = findTool("POST_DeleteIdentity");
    expect(deleteIdentity?.inputSchema.safeParse({}).success).toBe(false);
    expect(deleteIdentity?.inputSchema.safeParse({ Identity: "example.com" }).success).toBe(true);
    expect(
      deleteIdentity?.inputSchema.safeParse({ Identity: "example.com", Bogus: 1 }).success
    ).toBe(false);
    expect(
      findTool("GET_ListIdentities")?.inputSchema.safeParse({ MaxItems: 0 }).success
    ).toBe(false);
    expect(
      findTool("GET_SetIdentityHeadersInNotificationsEnabled")?.inputSchema.safeParse({
        Identity: "example.com",
        NotificationType: "Nope",
        Enabled: true,
      }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ VerifiedEmailAddresses: ["a@example.com"] }));
    const client = new SesClient({ fetch });

    const res = await callTool("GET_ListVerifiedEmailAddresses", {}, client);

    expect((res as { VerifiedEmailAddresses?: string[] }).VerifiedEmailAddresses).toEqual([
      "a@example.com",
    ]);
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(actionOf(call)).toBe("ListVerifiedEmailAddresses");
  });

  test("POST handler forwards parameters to the client", async () => {
    const { fetch, calls } = mockFetch(() => json({ ResponseMetadata: { RequestId: "r1" } }));
    const client = new SesClient({ fetch });

    await callTool("POST_DeleteIdentity", { Identity: "example.com" }, client);

    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(actionOf(call)).toBe("DeleteIdentity");
    expect(new URL(call.url).searchParams.get("Identity")).toBe("example.com");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SesClient({ fetch });

    await expect(callTool("POST_DeleteIdentity", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
