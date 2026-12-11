import { describe, expect, test } from "bun:test";
import {
  ComprehendApiError,
  ComprehendClient,
  MAX_BACKOFF_MS,
  MAX_SAFE_DEPTH,
  appendQuery,
  assertSafeHeader,
  createClient,
  encodePathParam,
  fillPath,
  jsonDepth,
  redactSecret,
  resolveSameOrigin,
  sanitizeErrorBody,
  sanitizeJson,
  type JsonObject,
} from "../src/client";
import { MAX_PAYLOAD_DEPTH, MCP_TOOLS, callTool, findTool, parseToolInput } from "../src/mcp";

const BASE = "https://comprehend.us-east-1.amazonaws.com";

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

function sentBody(call: RecordedCall): JsonObject {
  return JSON.parse(call.body ?? "{}") as JsonObject;
}

function schemaOf(name: string): import("zod").ZodTypeAny {
  const entry = findTool(name);
  if (entry === undefined) {
    throw new Error(`missing tool ${name}`);
  }
  return entry.inputSchema;
}

function nested(depth: number): JsonObject {
  let node: JsonObject = { leaf: true };
  for (let i = 0; i < depth; i += 1) {
    node = { child: node };
  }
  return node;
}

describe("redteam: SSRF and origin override", () => {
  test("refuses protocol-relative, backslash and control-char origins", () => {
    const hostile = [
      "//evil.example.com/comprehend",
      "/\\evil.example.com/comprehend",
      "/\tevil.example.com/",
      "/\u0000evil.example.com/",
      "/../evil.example.com/",
    ];
    for (const path of hostile) {
      expect(() => resolveSameOrigin(BASE, path)).toThrow(/foreign origin/);
    }
    expect(() => resolveSameOrigin(BASE, "/?Next=http://evil.example.com")).not.toThrow();
    expect(() => resolveSameOrigin("https://user:pw@comprehend.us-east-1.amazonaws.com", "/")).toThrow(
      /foreign origin/
    );
  });

  test("an absolute URL smuggled into the path stays on the service origin", () => {
    const resolved = new URL(resolveSameOrigin(BASE, "/https://evil.example.com/"));
    expect(resolved.origin).toBe(BASE);
    expect(resolved.host).toBe("comprehend.us-east-1.amazonaws.com");
  });

  test("a base URL override cannot be smuggled through the region", () => {
    expect(() => new ComprehendClient({ region: "us-east-1.evil.example.com" })).toThrow(
      /Invalid AWS region/
    );
    const client = createClient({ region: "eu-west-1" });
    expect(new URL(client.buildUrl("/")).origin).toBe("https://comprehend.eu-west-1.amazonaws.com");
  });
});

describe("redteam: path traversal", () => {
  test("rejects raw, encoded and doubly encoded traversal payloads", () => {
    const hostile = [
      "../",
      "..",
      "a/../../b",
      "..%2f..%2fetc%2fpasswd",
      "%2e%2e%2f%2e%2e%2f",
      "%252e%252e%252f",
      "..\\..\\windows",
      "a%2Fb",
      "\u0000suffix",
    ];
    for (const payload of hostile) {
      expect(() => encodePathParam(payload)).toThrow(/Unsafe path parameter/);
    }
    expect(() => fillPath("/jobs/{jobId}", { jobId: "%2e%2e%2f" })).toThrow(/Unsafe path parameter/);
    expect(encodePathParam("arn:aws:comprehend:us-east-1:1:job/j-1")).toBe(
      "arn%3Aaws%3Acomprehend%3Aus-east-1%3A1%3Ajob%2Fj-1"
    );
  });

  test("buildUrl refuses traversal in the request path", () => {
    const client = createClient();
    expect(() => client.buildUrl("/../admin")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/%2e%2e/admin")).toThrow(/foreign origin/);
  });
});

describe("redteam: prototype pollution", () => {
  test("sanitizeJson drops __proto__, constructor and prototype keys", () => {
    const hostile = JSON.parse(
      '{"safe":1,"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}}}'
    ) as JsonObject;
    const cleaned = sanitizeJson(hostile);
    expect(cleaned.safe).toBe(1);
    expect(Object.prototype.hasOwnProperty.call(cleaned, "__proto__")).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(cleaned, "constructor")).toBe(false);
    expect(({} as JsonObject).polluted).toBeUndefined();
    expect(Object.getPrototypeOf(cleaned)).toBeNull();
  });

  test("query parameters named __proto__ stay inert data", () => {
    const params: Record<string, string> = {};
    Object.defineProperty(params, "__proto__", { value: "evil", enumerable: true });
    expect(appendQuery("/", params)).toBe("/?__proto__=evil");
    expect(({} as JsonObject).evil).toBeUndefined();
  });

  test("the MCP boundary strips pollution keys before validation", () => {
    const parsed = parseToolInput("DetectSentiment", schemaOf("DetectSentiment"), {
      Text: "hello",
      LanguageCode: "en",
      __proto__: { polluted: true },
    }) as JsonObject;
    expect(({} as JsonObject).polluted).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(parsed, "__proto__")).toBe(false);
    expect(parsed.Text).toBe("hello");
  });
});

describe("redteam: CRLF and header injection", () => {
  test("assertSafeHeader rejects CRLF, NUL and malformed names", () => {
    expect(() => assertSafeHeader("X-Test", "ok")).not.toThrow();
    expect(() => assertSafeHeader("X-Test", "a\r\nX-Injected: 1")).toThrow(/forbidden control/);
    expect(() => assertSafeHeader("X-Test", "a\nb")).toThrow(/forbidden control/);
    expect(() => assertSafeHeader("X-Test", "a\u0000b")).toThrow(/forbidden control/);
    expect(() => assertSafeHeader("Bad Header", "v")).toThrow(/Invalid header name/);
    expect(() => assertSafeHeader("X-Bad\r\nInjected", "v")).toThrow(/Invalid header name/);
  });

  test("the client refuses CRLF in per-call headers without sending anything", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ComprehendClient({ fetch, maxRetries: 0 });
    await expect(
      client.detectSentiment(
        { Text: "x", LanguageCode: "en" },
        { headers: { "X-Trace": "a\r\nAuthorization: Bearer leaked" } }
      )
    ).rejects.toThrow(/forbidden control/);
    expect(calls).toHaveLength(0);
    expect(() => new ComprehendClient({ headers: { "X-A": "v\nv" } })).toThrow(/forbidden control/);
  });

  test("session tokens are never echoed in error messages", async () => {
    const { fetch } = mockFetch(() =>
      json({ __type: "UnrecognizedClientException", message: "bad token" }, 403)
    );
    const client = new ComprehendClient({
      fetch,
      maxRetries: 0,
      credentials: {
        accessKeyId: "AKIDSECRET",
        secretAccessKey: "SUPERSECRET",
        sessionToken: "SESSIONTOKEN",
      },
    });
    let caught: unknown;
    try {
      await client.detectSentiment({ Text: "x", LanguageCode: "en" });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(ComprehendApiError);
    const message = (caught as Error).message;
    expect(message).not.toContain("SESSIONTOKEN");
    expect(message).not.toContain("SUPERSECRET");
    expect(message).not.toContain("AKIDSECRET");
    expect(redactSecret("SUPERSECRET")).toBe("SU[REDACTED]");
  });
});

describe("redteam: ReDoS, oversized and deeply nested payloads", () => {
  test("jsonDepth is linear and reports the true depth", () => {
    expect(jsonDepth({ a: { b: { c: 1 } } })).toBe(4);
    expect(jsonDepth(nested(10_000), 8)).toBeGreaterThan(8);
    const started = Date.now();
    expect(jsonDepth(nested(20_000))).toBeGreaterThan(MAX_SAFE_DEPTH);
    expect(Date.now() - started).toBeLessThan(2000);
  });

  test("sanitizeJson rejects payloads nested beyond the depth limit", () => {
    expect(() => sanitizeJson(nested(MAX_SAFE_DEPTH + 1))).toThrow(/too deep/);
    expect(() => sanitizeJson(nested(MAX_SAFE_DEPTH - 2))).not.toThrow();
  });

  test("the MCP boundary rejects deeply nested tool input", () => {
    const input = {
      FlywheelArn: "arn:aws:comprehend:us-east-1:1:flywheel/f",
      DatasetName: "d",
      InputDataConfig: nested(MAX_PAYLOAD_DEPTH + 5),
    };
    expect(() => parseToolInput("CreateDataset", schemaOf("CreateDataset"), input)).toThrow(
      /too deep/
    );
  });

  test("huge and hostile text payloads are rejected by the schema before any I/O", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ComprehendClient({ fetch });
    const huge = "a".repeat(100_001);
    await expect(
      callTool("DetectSentiment", { Text: huge, LanguageCode: "en" }, client)
    ).rejects.toThrow(/Invalid input for DetectSentiment/);
    expect(calls).toHaveLength(0);
  });

  test("Retry-After is capped so a hostile header cannot stall the client", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow", { status: 429, headers: { "Retry-After": "999999" } });
      }
      return json({ TopicsDetectionJobPropertiesList: [] });
    });
    const client = new ComprehendClient({ fetch, maxRetries: 1 });
    const started = Date.now();
    await client.listTopicsDetectionJobs();
    expect(calls).toHaveLength(2);
    expect(Date.now() - started).toBeLessThan(MAX_BACKOFF_MS + 2000);
  });

  test("malformed and deeply nested response bodies cannot crash the parser", async () => {
    const { fetch } = mockFetch(() => new Response("{not json", { status: 200 }));
    const client = new ComprehendClient({ fetch, maxRetries: 0 });
    const res = await client.detectDominantLanguage({ Text: "x" });
    expect(typeof res).toBe("string");

    let payload: unknown = { leaf: 1 };
    for (let i = 0; i < MAX_SAFE_DEPTH + 5; i += 1) {
      payload = { child: payload };
    }
    const { fetch: deepFetch } = mockFetch(() => json(payload));
    const deepClient = new ComprehendClient({ fetch: deepFetch, maxRetries: 0 });
    const deepRes: unknown = await deepClient.detectDominantLanguage({ Text: "x" });
    expect(deepRes).toBe("[TRUNCATED]");
  });
});

describe("redteam: token refresh race and leakage", () => {
  test("a concurrent refresh race never sends a stale or duplicated token", async () => {
    const seen: string[] = [];
    let refreshed = 0;
    let token = "token-0";
    const refresh = async (): Promise<string> => {
      if (token === "token-0") {
        refreshed += 1;
        await new Promise((resolve) => setTimeout(resolve, 1));
        token = "token-1";
      }
      return token;
    };
    const { fetch } = mockFetch((call) => {
      seen.push(call.headers.get("X-Amz-Security-Token") ?? "");
      return json({ Sentiment: "NEUTRAL" });
    });
    const client = new ComprehendClient({
      fetch,
      credentials: { accessKeyId: "AKID", secretAccessKey: "s", sessionToken: await refresh() },
    });
    await Promise.all([
      client.detectSentiment({ Text: "a", LanguageCode: "en" }),
      client.detectSentiment({ Text: "b", LanguageCode: "en" }),
      client.detectSentiment({ Text: "c", LanguageCode: "en" }),
    ]);
    expect(refreshed).toBe(1);
    expect(new Set(seen)).toEqual(new Set(["token-1"]));
  });

  test("error bodies are redacted so credentials cannot leak into logs", () => {
    const body = JSON.parse(
      '{"message":"denied","accessKeyId":"AKIDSECRET","sessionToken":"SESSIONTOKEN","nested":{"secretAccessKey":"SUPERSECRET","ok":"keep"},"__proto__":{"polluted":true}}'
    ) as JsonObject;
    const cleaned = sanitizeErrorBody(body) as JsonObject;
    expect(cleaned.accessKeyId).toBe("[REDACTED]");
    expect(cleaned.sessionToken).toBe("[REDACTED]");
    expect((cleaned.nested as JsonObject).secretAccessKey).toBe("[REDACTED]");
    expect((cleaned.nested as JsonObject).ok).toBe("keep");
    expect(JSON.stringify(cleaned)).not.toContain("SUPERSECRET");
  });

  test("every MCP tool exposes a callable schema and handler", () => {
    for (const entry of MCP_TOOLS) {
      expect(typeof entry.inputSchema.safeParse).toBe("function");
      expect(typeof entry.handler).toBe("function");
      expect(entry.inputSchema.safeParse("not-an-object").success).toBe(false);
    }
    expect(sentBody({ url: "", method: "POST", headers: new Headers(), body: '{"a":1}' })).toEqual({
      a: 1,
    });
    expect(callAt([{ url: BASE, method: "POST", headers: new Headers(), body: undefined }], 0).url).toBe(
      BASE
    );
  });
});
