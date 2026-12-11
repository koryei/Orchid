import { describe, expect, test } from "bun:test";
import {
  AutopilotClient,
  assertSafeHeaderName,
  assertSafeHeaderValue,
  assertSafeKey,
  fillPath,
  type FetchLike,
  type FormParams,
  type QueryParams,
} from "../src/client";
import {
  MAX_PAYLOAD_DEPTH,
  MAX_STRING_LENGTH,
  createMcpServer,
  createMcpTools,
  payloadDepth,
  redact,
  registerSecret,
} from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return new Response(JSON.stringify({ sid: "UA1" }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

const ASSISTANT_SID = "UA11111111111111111111111111111111";
const TASK_SID = "UD22222222222222222222222222222222";

describe("redteam: SSRF and origin override", () => {
  test("refuses base URLs that try to switch protocol or smuggle credentials", () => {
    expect(() => new AutopilotClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/v1/Assistants")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new AutopilotClient({ baseUrl: "gopher://evil.test" }).buildUrl("/v1/Assistants")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new AutopilotClient({ baseUrl: "https://user:pw@evil.test" })).toThrow(
      "must not embed credentials"
    );
  });

  test("keeps every built URL on the configured origin", () => {
    const client = new AutopilotClient({ baseUrl: "https://autopilot.twilio.com" });
    const url = client.buildUrl("/v1/Assistants", { PageToken: "https://evil.test/steal" });
    expect(url.origin).toBe("https://autopilot.twilio.com");
    expect(url.hostname).toBe("autopilot.twilio.com");
    expect(url.searchParams.get("PageToken")).toBe("https://evil.test/steal");
  });
});

describe("redteam: path traversal", () => {
  const attacks = ["..", "../etc/passwd", "..%2f..%2fadmin", "%2e%2e%2fadmin", "a/../../b", "..\\windows"];

  test("refuses encoded and raw traversal in path parameters", () => {
    for (const attack of attacks) {
      expect(() => fillPath("/v1/Assistants/{Sid}", { Sid: attack })).toThrow("Unsafe path parameter");
    }
  });

  test("refuses traversal reaching the SDK through a bound method", async () => {
    const { fetch, calls } = mockFetch();
    const client = new AutopilotClient({ fetch });
    await expect(client.fetchAssistant("%2e%2e%2f%2e%2e%2fadmin")).rejects.toThrow(
      "Unsafe path parameter"
    );
    expect(calls).toHaveLength(0);
  });

  test("still encodes a benign value with spaces and reserved characters", async () => {
    const { fetch, calls } = mockFetch();
    const client = new AutopilotClient({ fetch });
    await client.fetchAssistant("Bot Name?#");
    expect(calls[0]?.url).toBe("https://autopilot.twilio.com/v1/Assistants/Bot%20Name%3F%23");
  });
});

describe("redteam: prototype pollution", () => {
  const polluted = JSON.parse('{"__proto__":{"admin":true},"constructor":{"prototype":{"x":1}}}') as Record<
    string,
    unknown
  >;

  test("refuses prototype keys in query and form bags", async () => {
    const { fetch, calls } = mockFetch();
    const client = new AutopilotClient({ fetch });
    const query = polluted as unknown as QueryParams;
    const form = polluted as unknown as FormParams;
    await expect(client.listAssistant(query)).rejects.toThrow("Unsafe parameter name");
    await expect(client.createAssistant(form)).rejects.toThrow("Unsafe parameter name");
    expect(calls).toHaveLength(0);
  });

  test("rejects hostile header names and keeps the object prototype intact", () => {
    expect(() => assertSafeKey("__proto__")).toThrow("Unsafe parameter name");
    expect(() => assertSafeKey("constructor")).toThrow("Unsafe parameter name");
    expect(() => assertSafeKey("prototype")).toThrow("Unsafe parameter name");
    expect(assertSafeKey("PageToken")).toBe("PageToken");
    expect(({} as Record<string, unknown>).admin).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("refuses CRLF, NUL and malformed header names", () => {
    expect(() => assertSafeHeaderValue("ok\r\nX-Injected: 1")).toThrow("Invalid CRLF sequence");
    expect(() => assertSafeHeaderValue("ok\nX-Injected: 1")).toThrow("Invalid CRLF sequence");
    expect(() => assertSafeHeaderValue("ok\u0000")).toThrow("Invalid CRLF sequence");
    expect(() => assertSafeHeaderName("X-Bad: value")).toThrow("Invalid header name");
    expect(() => assertSafeHeaderName("X Space")).toThrow("Invalid header name");
    expect(assertSafeHeaderName("X-Trace-Id")).toBe("X-Trace-Id");
  });

  test("refuses CRLF smuggled through auth credentials before sending", async () => {
    const { fetch, calls } = mockFetch();
    expect(
      () =>
        new AutopilotClient({
          fetch,
          accountSid: "AC123",
          authToken: "secret\r\nX-Injected: 1",
        })
    ).toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("refuses deeply nested JSON payloads in MCP schemas", async () => {
    let nested: unknown = "leaf";
    for (let i = 0; i < MAX_PAYLOAD_DEPTH + 3; i += 1) {
      nested = { child: nested };
    }
    expect(payloadDepth(nested)).toBeGreaterThan(MAX_PAYLOAD_DEPTH);
    const server = createMcpServer(new AutopilotClient({ fetch: mockFetch().fetch }));
    const result = await server.callTool("update_task_actions", {
      AssistantSid: ASSISTANT_SID,
      TaskSid: TASK_SID,
      Actions: nested,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("depth");
  });

  test("refuses oversized strings quickly", async () => {
    const started = Date.now();
    const server = createMcpServer(new AutopilotClient({ fetch: mockFetch().fetch }));
    const huge = "a".repeat(MAX_STRING_LENGTH + 1);
    const result = await server.callTool("create_webhook", {
      AssistantSid: ASSISTANT_SID,
      Events: huge,
      UniqueName: "hook",
      WebhookUrl: "https://example.test/hook",
    });
    expect(result.isError).toBe(true);
    expect(Date.now() - started).toBeLessThan(500);
  });
});

describe("redteam: token leakage and refresh races", () => {
  const SECRET = "supersecrettokenvalue";

  test("never echoes the auth token in error text", async () => {
    registerSecret(SECRET);
    const failing: FetchLike = async () => {
      throw new Error(`connect failed for token=${SECRET}`);
    };
    const server = createMcpServer(new AutopilotClient({ fetch: failing }), { authToken: SECRET });
    const result = await server.callTool("fetch_assistant", { Sid: ASSISTANT_SID });
    expect(result.isError).toBe(true);
    const text = result.content[0]?.text ?? "";
    expect(text).not.toContain(SECRET);
    expect(text).toContain("[redacted]");
  });

  test("redacts basic auth blobs in arbitrary messages", () => {
    const message = redact(`Authorization: Basic ${btoa("AC123:secret")} rejected`);
    expect(message).toBe("Authorization: Basic [redacted] rejected");
  });

  test("a rejected credential does not leak into the MCP tool catalogue", async () => {
    const { fetch } = mockFetch();
    const tools = createMcpTools(new AutopilotClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "fetch_assistant");
    expect(tool).toBeDefined();
    const result = await tool?.handler({ Sid: ASSISTANT_SID });
    expect(result?.isError).toBeUndefined();
    expect(JSON.stringify(tools.map((entry) => entry.description))).not.toContain(SECRET);
  });
});
