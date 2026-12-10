import { describe, expect, test } from "bun:test";
import {
  ApiError,
  EqivoClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : "",
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const callOk = {
  Message: "Call Request Executed",
  RequestUUID: "fc92f3f4-3777-43ed-b269-5b4a0d474b12",
  RestApiServer: "localhost",
  Success: true,
};

describe("SDK endpoint manifest", () => {
  test("covers all 29 POST operations of the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(29);
    expect(SDK_ENDPOINTS.every((entry) => entry.method === "POST")).toBe(true);
    expect(SDK_ENDPOINTS.every((entry) => entry.path.startsWith("/v0.1/"))).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(29);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.path)).size).toBe(29);
  });
});

describe("EqivoClient", () => {
  test("call posts form data to /v0.1/Call/ with basic auth", async () => {
    const { fetch, calls } = mockFetch(() => json(callOk));
    const client = new EqivoClient({
      fetch,
      baseUrl: "https://eqivo.test",
      auth: { username: "user", password: "secret" },
    });
    const response = await client.call({
      From: "15551234567",
      To: "15557654321",
      Gateways: "user/",
      AnswerUrl: "https://example.com/answer/",
      TimeLimit: 90,
    });
    expect(response.Message).toBe("Call Request Executed");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://eqivo.test/v0.1/Call/");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa("user:secret")}`);
    const body = new URLSearchParams(calls[0]?.body ?? "");
    expect(body.get("From")).toBe("15551234567");
    expect(body.get("To")).toBe("15557654321");
    expect(body.get("TimeLimit")).toBe("90");
    expect(body.get("Gateways")).toBe("user/");
  });

  test("bulkCall sends array-shaped response and repeated gateway params", async () => {
    const payload = {
      Message: "BulkCalls Request Executed",
      RequestUUID: ["a-uuid", "b-uuid"],
      RestApiServer: "localhost",
      Success: true,
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch, baseUrl: "https://eqivo.test/" });
    const result = await client.bulkCall({
      Delimiter: "<",
      From: "15551234567",
      To: "15557654321<15550000000",
      Gateways: "user/,sofia/gateway/pstn/",
      AnswerUrl: "https://example.com/answer/",
    });
    expect(result.RequestUUID).toEqual(["a-uuid", "b-uuid"]);
    expect(calls[0]?.url).toBe("https://eqivo.test/v0.1/BulkCall/");
    const body = new URLSearchParams(calls[0]?.body ?? "");
    expect(body.get("Delimiter")).toBe("<");
    expect(body.get("Gateways")).toBe("user/,sofia/gateway/pstn/");
  });

  test("conference helpers hit their own operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ Message: "ok", Success: true }));
    const client = new EqivoClient({ fetch, baseUrl: "https://eqivo.test" });
    await client.conferenceList({ MutedFilter: true });
    await client.conferenceListMembers({ ConferenceName: "Room402", MemberFilter: "13,42" });
    await client.conferenceMute({ ConferenceName: "Room402", MemberID: "all" });
    await client.conferenceRecordStart({ ConferenceName: "Room402", FileFormat: "wav" });
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/v0.1/ConferenceList/",
      "/v0.1/ConferenceListMembers/",
      "/v0.1/ConferenceMute/",
      "/v0.1/ConferenceRecordStart/",
    ]);
    const listBody = new URLSearchParams(calls[0]?.body ?? "");
    expect(listBody.get("MutedFilter")).toBe("true");
    const membersBody = new URLSearchParams(calls[1]?.body ?? "");
    expect(membersBody.get("ConferenceName")).toBe("Room402");
    expect(membersBody.get("MemberFilter")).toBe("13,42");
  });

  test("play, record and schedule helpers share the media parameter set", async () => {
    const { fetch, calls } = mockFetch(() => json({ Message: "ok", Success: true }));
    const client = new EqivoClient({ fetch, baseUrl: "https://eqivo.test" });
    await client.play({ CallUUID: "uuid-1", Sounds: "/tmp/prompt.wav", Loop: true, Length: 90 });
    await client.recordStart({ CallUUID: "uuid-1", FileFormat: "mp3", TimeLimit: 60 });
    await client.schedulePlay({ CallUUID: "uuid-1", Sounds: "/tmp/prompt.wav", Time: 29 });
    await client.playStop({ CallUUID: "uuid-1" });
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/v0.1/Play/",
      "/v0.1/RecordStart/",
      "/v0.1/SchedulePlay/",
      "/v0.1/PlayStop/",
    ]);
    const playBody = new URLSearchParams(calls[0]?.body ?? "");
    expect(playBody.get("Loop")).toBe("true");
    expect(playBody.get("Length")).toBe("90");
    const scheduleBody = new URLSearchParams(calls[2]?.body ?? "");
    expect(scheduleBody.get("Time")).toBe("29");
  });

  test("every SDK endpoint maps to a public typed client method", () => {
    const client = createClient({ fetch: mockFetch(() => json(callOk)).fetch });
    const exposed = new Set(
      Object.getOwnPropertyNames(EqivoClient.prototype).filter(
        (name) => name !== "constructor" && !name.startsWith("_")
      )
    );
    for (const endpoint of SDK_ENDPOINTS) {
      expect(exposed.has(endpoint.operationId)).toBe(true);
      const method = (client as unknown as Record<string, unknown>)[endpoint.operationId];
      expect(typeof method).toBe("function");
    }
  });

  test("hangupAllCalls posts an empty form body", async () => {
    const { fetch, calls } = mockFetch(() => json({ Message: "All Calls Hungup", Success: true }));
    const client = new EqivoClient({ fetch, baseUrl: "https://eqivo.test" });
    const result = await client.hangupAllCalls();
    expect(result.Message).toBe("All Calls Hungup");
    expect(calls[0]?.body).toBe("");
    expect(calls[0]?.url).toBe("https://eqivo.test/v0.1/HangupAllCalls/");
  });

  test("rejects unsupported protocols and foreign origins", () => {
    expect(() => new EqivoClient({ baseUrl: "ftp://example.test" }).buildUrl("/v0.1/Call/")).toThrow(
      "Unsupported protocol"
    );
    const client = new EqivoClient({ baseUrl: "https://example.test/api" });
    expect(client.buildUrl("/v0.1/Call/").toString()).toBe("https://example.test/api/v0.1/Call/");
    expect(client.buildUrl("v0.1/Call/").toString()).toBe("https://example.test/api/v0.1/Call/");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(callOk)
    );
    const client = new EqivoClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.hangupAllCalls()).resolves.toEqual(callOk);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new EqivoClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.hangupAllCalls().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new EqivoClient({ fetch, maxRetries: 3 });
    await expect(client.hangupAllCalls()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new EqivoClient({ fetch, maxRetries: 0 });
    await expect(client.hangupAllCalls()).rejects.toThrow("Malformed JSON response");
  });

  test("forwards custom headers and aborts via the caller signal", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new EqivoClient({
      fetch: fetchImpl,
      headers: { "X-Trace": "abc" },
      maxRetries: 0,
    });
    await expect(client.hangupAllCalls({ signal: controller.signal })).rejects.toThrow("aborted");
    expect(seen[0]?.get("X-Trace")).toBe("abc");
  });

  test("rejects CRLF header injection", async () => {
    const client = new EqivoClient({
      fetch: mockFetch(() => json(callOk)).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.hangupAllCalls()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((entry) => entry.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const entry of MCP_TOOLS) {
      expect(typeof entry.inputSchema.safeParse).toBe("function");
      expect(typeof entry.handler).toBe("function");
      expect(entry.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("call handler executes the SDK call and serialises the response", async () => {
    const { fetch, calls } = mockFetch(() => json(callOk));
    const tools = createMcpTools(new EqivoClient({ fetch, baseUrl: "https://eqivo.test" }));
    const entry = tools.find((candidate) => candidate.name === "call");
    if (!entry) {
      throw new Error("call tool missing");
    }
    const result = await entry.handler({
      From: "15551234567",
      To: "15557654321",
      Gateways: "user/",
      AnswerUrl: "https://example.com/answer/",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(callOk);
    expect(calls).toHaveLength(1);
  });

  test("validates input before hitting the network and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "nope" }, 401));
    const server = createMcpServer(new EqivoClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("transfer_call", { CallUUID: "uuid-1" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("transfer_call", {
      CallUUID: "uuid-1",
      Url: "https://example.org/restxml/endpoint/",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("conference member tools reject malformed identifiers", async () => {
    const server = createMcpServer(
      new EqivoClient({ fetch: mockFetch(() => json({ Message: "ok", Success: true })).fetch })
    );
    const missing = await server.callTool("conference_mute", { ConferenceName: "Room402" });
    expect(missing.isError).toBe(true);
    const ok = await server.callTool("conference_mute", {
      ConferenceName: "Room402",
      MemberID: "13,42",
    });
    expect(ok.isError).toBeUndefined();
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new EqivoClient({ fetch: mockFetch(() => json(callOk)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-github.com-v0.1-openapi");
    expect(server.version).toBe("v0.1");
  });
});
