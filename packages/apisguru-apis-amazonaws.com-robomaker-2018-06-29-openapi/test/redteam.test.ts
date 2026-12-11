import { describe, expect, test } from "bun:test";
import { RoboMakerClient } from "../src/client";
import { callTool, findTool } from "../src/mcp";
import { createTokenSource } from "../src/security";
import { encodePathParam, resolveSameOrigin } from "../src/url";

const BASE = "https://robomaker.us-east-1.amazonaws.com";

type DescribeWorldBody = Parameters<RoboMakerClient["describeWorld"]>[0];

interface Recorded {
  url: string;
  headers: Headers;
}

function mockFetch(responder: (url: string) => Response | Promise<Response> = () => json({})): {
  fetch: typeof globalThis.fetch;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({ url, headers: new Headers(init?.headers) });
    return responder(url);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function isRefused(promise: Promise<unknown>): Promise<boolean> {
  return promise.then(
    () => false,
    () => true
  );
}

describe("redteam: SSRF and origin override", () => {
  test("protocol-relative, backslash and non-HTTP origins are refused", () => {
    const client = new RoboMakerClient({ fetch: mockFetch().fetch });
    expect(() => client.buildUrl("//evil.example.com/steal")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/steal")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin("javascript:alert(1)//", "/x")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin("file:///etc/passwd", "/x")).toThrow(/foreign origin/);
  });

  test("an absolute URL smuggled through a path parameter stays on the service origin", async () => {
    const { fetch, calls } = mockFetch();
    const client = new RoboMakerClient({ fetch });

    await client.listTagsForResource("https://evil.example.com/collect");

    expect(calls).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").origin).toBe(BASE);
  });
});

describe("redteam: path traversal", () => {
  test("dot-dot, encoded dots and encoded slashes are refused before any request", async () => {
    const { fetch, calls } = mockFetch();
    const client = new RoboMakerClient({ fetch });

    expect(() => encodePathParam("../../etc/passwd")).toThrow(/Unsafe/);
    expect(() => encodePathParam("%2e%2e%2fetc%2fpasswd")).toThrow(/Unsafe/);
    expect(() => encodePathParam("%2E%2E%5Cwindows")).toThrow(/Unsafe/);
    expect(await isRefused(client.listTagsForResource("arn:aws:x/%2e%2e/secret"))).toBe(true);
    expect(await isRefused(client.untagResource("%2f..%2fadmin", ["a"]))).toBe(true);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: prototype pollution", () => {
  test("hostile __proto__ and constructor keys are refused and never pollute", async () => {
    const { fetch, calls } = mockFetch();
    const client = new RoboMakerClient({ fetch });

    const viaProto = JSON.parse(
      '{"world":"arn:aws:robomaker:us-east-1:1:world/w","__proto__":{"polluted":"yes"}}'
    ) as unknown as DescribeWorldBody;
    const viaConstructor = JSON.parse(
      '{"job":"arn:aws:robomaker:us-east-1:1:job/j","constructor":{"prototype":{"polluted":"yes"}}}'
    ) as unknown as Parameters<RoboMakerClient["describeSimulationJob"]>[0];

    expect(await isRefused(client.describeWorld(viaProto))).toBe(true);
    expect(await isRefused(client.describeSimulationJob(viaConstructor))).toBe(true);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(calls).toHaveLength(0);

    const clean = await client.describeWorld({ world: "arn:aws:robomaker:us-east-1:1:world/w" });
    expect(clean).toEqual({});
    expect(calls).toHaveLength(1);
  });
});

describe("redteam: CRLF header injection", () => {
  test("CRLF in configured or per-call header values is refused", async () => {
    expect(() => new RoboMakerClient({ headers: { "X-Trace": "ok\r\nX-Injected: 1" } })).toThrow(
      /Unsafe header/
    );
    expect(() => new RoboMakerClient({ headers: { "Bad Name": "v" } })).toThrow(/Unsafe header/);

    const { fetch, calls } = mockFetch();
    const client = new RoboMakerClient({ fetch });
    const injected = await isRefused(
      client.describeWorld(
        { world: "arn:aws:robomaker:us-east-1:1:world/w" },
        { headers: { "X-Trace": "a\nSet-Cookie: session=1" } }
      )
    );
    expect(injected).toBe(true);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("oversized ARNs are rejected quickly by the MCP schema", () => {
    const schema = findTool("DescribeWorld")?.inputSchema;
    expect(schema).toBeDefined();
    const started = Date.now();
    const oversized = `arn:${"a".repeat(200_000)}`;
    expect(schema?.safeParse({ world: oversized }).success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("deeply nested input is refused instead of exhausting the stack", async () => {
    let nested: unknown = { leaf: true };
    for (let i = 0; i < 200; i += 1) {
      nested = { child: nested };
    }
    const deep = nested as unknown as DescribeWorldBody;
    const { fetch, calls } = mockFetch();
    const client = new RoboMakerClient({ fetch });

    expect(await isRefused(client.describeWorld(deep))).toBe(true);
    expect(calls).toHaveLength(0);

    const toolSchema = findTool("DescribeWorld")?.inputSchema;
    expect(() => toolSchema?.safeParse(nested)).not.toThrow();
  });
});

describe("redteam: credential leakage and refresh races", () => {
  const TOKEN = "supersecret-token-value-1234";

  test("error messages never echo the configured credential", async () => {
    const { fetch } = mockFetch(() => {
      throw new Error(`upstream rejected ${TOKEN} for host`);
    });
    const client = new RoboMakerClient({ fetch, headers: { "X-Api-Key": TOKEN }, maxRetries: 0 });

    let message = "";
    try {
      await client.describeWorld({ world: "arn:aws:robomaker:us-east-1:1:world/w" });
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }
    expect(message).toContain("[REDACTED]");
    expect(message.includes(TOKEN)).toBe(false);
  });

  test("concurrent refreshes share one in-flight request and retry after failure", async () => {
    let refreshes = 0;
    let release: (token: string) => void = () => {};
    const source = createTokenSource(() => {
      refreshes += 1;
      return new Promise<string>((resolve) => {
        release = resolve;
      });
    });

    const pending = [source.getToken(), source.getToken(), source.getToken()];
    expect(refreshes).toBe(1);
    release("token-a");
    expect(await Promise.all(pending)).toEqual(["token-a", "token-a", "token-a"]);
    expect(await source.getToken()).toBe("token-a");
    expect(refreshes).toBe(1);

    source.invalidate();
    const afterInvalidate = source.getToken();
    expect(refreshes).toBe(2);
    release("token-b");
    expect(await afterInvalidate).toBe("token-b");

    const failing = createTokenSource(() => Promise.reject(new Error("refresh denied")));
    expect(await isRefused(failing.getToken())).toBe(true);
    expect(await isRefused(failing.getToken())).toBe(true);
  });

  test("callTool refuses an unvalidated payload before touching the network", async () => {
    const { fetch, calls } = mockFetch();
    const client = new RoboMakerClient({ fetch });

    expect(await isRefused(callTool("DescribeWorld", {}, client))).toBe(true);
    expect(await isRefused(callTool("DescribeWorld", { world: "not-an-arn" }, client))).toBe(true);
    expect(calls).toHaveLength(0);
  });
});
