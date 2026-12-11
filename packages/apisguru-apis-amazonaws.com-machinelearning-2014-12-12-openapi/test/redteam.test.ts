import { describe, expect, test } from "bun:test";
import {
  MachineLearningApiError,
  MachineLearningClient,
  createClient,
  type GetMLModelInput,
  type JsonObject,
  type PredictInput,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool } from "../src/mcp";
import {
  MAX_JSON_DEPTH,
  MAX_STRING_LENGTH,
  SecurityError,
  SingleFlight,
  assertNoPrototypePollution,
  assertSafeHeader,
  assertSafePath,
  redactSecrets,
} from "../src/security";
import { resolveSameOrigin } from "../src/url";

const BASE = "https://machinelearning.us-east-1.amazonaws.com";
const MODEL_ID = "exampleModelId";
const SECRET = "wJalrXUtnFEMIK7MDENGbPxRfiCYEXAMPLEKEY";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(responder: () => Response | Promise<Response>): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return responder();
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function ok(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/x-amz-json-1.1" },
  });
}

/** Parses hostile JSON without ever naming an unsafe type in source. */
function hostileJson(text: string): JsonObject {
  return JSON.parse(text) as JsonObject;
}

async function caught(fn: () => Promise<unknown>): Promise<unknown> {
  try {
    await fn();
    return undefined;
  } catch (error) {
    return error;
  }
}

describe("redteam: SSRF and origin override", () => {
  test("absolute, protocol-relative and backslash paths cannot leave the origin", () => {
    const client = createClient();
    for (const path of [
      "//evil.example.com/steal",
      "https://evil.example.com/steal",
      "file:///etc/passwd",
      "/\\evil.example.com/steal",
      "/\t/evil.example.com",
    ]) {
      expect(() => client.buildUrl(path)).toThrow();
    }
    expect(new URL(client.buildUrl("/#X-Amz-Target=AmazonML_20141212.Predict")).origin).toBe(BASE);
  });

  test("credential-bearing or non-http base URLs are refused", () => {
    expect(() => createClient({ baseUrl: "https://user:pass@evil.example.com" })).toThrow(
      SecurityError
    );
    expect(() => createClient({ baseUrl: "file:///etc/passwd" })).toThrow(SecurityError);
    expect(() => createClient({ baseUrl: "https://machinelearning.us-east-1.amazonaws.com" })).not.toThrow();
  });

  test("percent-encoded traversal segments are refused after repeated decoding", () => {
    expect(() => assertSafePath("/%2e%2e/%2e%2e/etc/passwd")).toThrow(SecurityError);
    expect(() => assertSafePath("/%252e%252e/secret")).toThrow(SecurityError);
    expect(() => assertSafePath("/a%2fb")).toThrow(SecurityError);
    expect(() => assertSafePath("/a/./b")).toThrow(SecurityError);
    expect(() => assertSafePath("/ok/segment")).not.toThrow();
    expect(() => resolveSameOrigin(BASE, "/%2e%2e/%2e%2e/admin")).toThrow(/foreign origin/);
  });
});

describe("redteam: prototype pollution", () => {
  test("__proto__ and constructor.prototype keys are refused before serialisation", async () => {
    const { fetch, calls } = mockFetch(() => ok({}));
    const client = new MachineLearningClient({ fetch });
    const polluted = hostileJson('{"__proto__":{"polluted":true}}');
    const nested = hostileJson('{"Record":{"constructor":{"prototype":{"x":1}}}}');

    await expect(client.getMLModel(polluted as unknown as GetMLModelInput)).rejects.toBeInstanceOf(
      SecurityError
    );
    await expect(client.predict(nested as unknown as PredictInput)).rejects.toBeInstanceOf(
      SecurityError
    );
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("MCP tool handlers refuse polluting input before the Zod parse", async () => {
    const { fetch, calls } = mockFetch(() => ok({}));
    const client = new MachineLearningClient({ fetch });
    const polluted = hostileJson('{"MLModelId":"m-1","__proto__":{"admin":true}}');

    await expect(callTool("GetMLModel", polluted, client)).rejects.toBeInstanceOf(SecurityError);
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).admin).toBeUndefined();
    expect(findTool("GetMLModel")?.inputSchema.safeParse({ MLModelId: MODEL_ID }).success).toBe(true);
  });
});

describe("redteam: header injection", () => {
  test("CRLF in a custom header is refused and no request is sent", async () => {
    const { fetch, calls } = mockFetch(() => ok({}));
    const client = new MachineLearningClient({ fetch });

    await expect(
      client.getMLModel({ MLModelId: MODEL_ID }, { headers: { "X-Trace": "a\r\nX-Injected: 1" } })
    ).rejects.toBeInstanceOf(SecurityError);
    expect(calls).toHaveLength(0);
  });

  test("CRLF in a constructor header or an invalid header name is refused", () => {
    expect(
      () => new MachineLearningClient({ headers: { Authorization: `Bearer ${SECRET}\r\nX: 1` } })
    ).toThrow(SecurityError);
    expect(() => assertSafeHeader("Bad Header", "value")).toThrow(SecurityError);
    expect(() => assertSafeHeader("X-Ok", "clean-value")).not.toThrow();
  });
});

describe("redteam: ReDoS and denial of service", () => {
  test("deeply nested payloads are refused without overflowing the stack", () => {
    let deep: unknown = "leaf";
    for (let i = 0; i < MAX_JSON_DEPTH + 8; i += 1) {
      deep = { child: deep };
    }
    expect(() => assertNoPrototypePollution(deep)).toThrow(/nested too deeply/);
    expect(() => assertNoPrototypePollution({ a: { b: { c: 1 } } })).not.toThrow();
  });

  test("node-count and oversized-string bombs are refused", () => {
    const wide = { items: new Array(30000).fill(1) };
    expect(() => assertNoPrototypePollution(wide)).toThrow(/too many values/);
    expect(() =>
      assertNoPrototypePollution({ blob: "x".repeat(MAX_STRING_LENGTH + 1) })
    ).toThrow(/oversized string/);
    expect(() => assertNoPrototypePollution({ blob: "x".repeat(1024) })).not.toThrow();
  });

  test("Zod schemas bound long input in linear time and cap free-form maps", () => {
    const tool = findTool("DescribeMLModels");
    const started = Date.now();
    const huge = "a".repeat(200000) + "!";
    expect(tool?.inputSchema.safeParse({ EQ: huge }).success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1000);

    const record = Object.fromEntries(Array.from({ length: 1001 }, (_v, i) => [`k${i}`, "v"]));
    expect(
      findTool("Predict")?.inputSchema.safeParse({
        MLModelId: MODEL_ID,
        Record: record,
        PredictEndpoint: "https://realtime.machinelearning.us-east-1.amazonaws.com",
      }).success
    ).toBe(false);
    expect(findTool("GetMLModel")?.inputSchema.safeParse({ MLModelId: "a; rm -rf /" }).success).toBe(
      false
    );
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("error messages and redaction never expose the credential", async () => {
    const { fetch } = mockFetch(
      () => new Response(JSON.stringify({ __type: "AuthException", message: "denied" }), { status: 403 })
    );
    const client = new MachineLearningClient({ fetch, headers: { Authorization: `Bearer ${SECRET}` } });

    const error = await caught(() => client.getMLModel({ MLModelId: MODEL_ID }));
    expect(error).toBeInstanceOf(MachineLearningApiError);
    expect((error as Error).message).not.toContain(SECRET);
    expect(redactSecrets(`Authorization: Bearer ${SECRET}`)).not.toContain(SECRET);
    expect(redactSecrets(`x-amz-security-token=${SECRET}`)).not.toContain(SECRET);
  });

  test("concurrent refreshes collapse into a single in-flight request", async () => {
    let runs = 0;
    const refresh = new SingleFlight<string>(async () => {
      runs += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `token-${runs}`;
    });

    const results = await Promise.all([refresh.run(), refresh.run(), refresh.run(), refresh.run()]);

    expect(runs).toBe(1);
    expect(new Set(results).size).toBe(1);
    expect(await refresh.run()).toBe("token-2");
    expect(MCP_TOOLS.length).toBeGreaterThan(0);
  });
});
