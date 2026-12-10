import { describe, expect, test } from "bun:test";
import {
  OrchidClient,
  isUnsafeKey,
  redactSecrets,
  stripUnsafeKeys,
  type FetchLike,
} from "../src/client";
import { MAX_TOOL_INPUT_DEPTH, MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { PROJECT, PROJECT_RESOURCE, RESOURCE_GROUP, SUB_ID } from "./fixtures";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const PROJECT_PARAMS = { resourceGroupName: RESOURCE_GROUP, projectName: PROJECT } as const;

describe("redteam: SSRF and origin override", () => {
  test("blocks scheme-relative, absolute and traversal path templates", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("//evil.example/steal")).toThrow("same-origin");
    expect(() => client.buildUrl("https://evil.example/steal")).toThrow("same-origin");
    expect(() => client.buildUrl("/subscriptions/../../admin")).toThrow("traversal");
    expect(() => client.buildUrl("/operations", {}, {})).not.toThrow();
  });

  test("rejects host-override path values and non-http base URLs", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "a@evil.example" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "http://evil.example" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/operations")).toThrow(
      "Unsupported protocol"
    );
  });

  test("keeps every request on the configured origin", async () => {
    const { fetch, calls } = mockFetch(() => json(PROJECT_RESOURCE));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await client.getProject(PROJECT_PARAMS);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.host).toBe("management.azure.com");
  });
});

describe("redteam: path traversal in path parameters", () => {
  test("rejects raw, encoded and backslash traversal sequences", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    const hostile = ["../secrets", "..%2fsecrets", "%2e%2e%2fsecrets", "a\\b", "%2e%2e", ".hidden", "a/b"];
    for (const value of hostile) {
      expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: value })).toThrow(
        "Unsafe path parameter"
      );
    }
  });

  test("rejects control characters and oversized path parameters", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "a\nb" })).toThrow(
      "control character"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "a".repeat(5_000) })).toThrow(
      "maximum length"
    );
  });

  test("encodes benign values so they cannot escape their path segment", async () => {
    const { fetch, calls } = mockFetch(() => json(PROJECT_RESOURCE));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await client.getProject({ resourceGroupName: "rg(1)", projectName: "proj.name" });
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourcegroups/rg(1)/providers/Microsoft.Migrate/assessmentProjects/proj.name`
    );
    expect(calls[0]?.url.pathname.includes("..")).toBe(false);
  });
});

describe("redteam: prototype pollution", () => {
  test("stripUnsafeKeys removes __proto__, constructor and prototype", () => {
    const hostile = JSON.parse('{"__proto__":{"polluted":true},"constructor":{"x":1},"safe":2}');
    const cleaned = stripUnsafeKeys(hostile) as Record<string, unknown>;
    expect(Object.prototype.hasOwnProperty.call(cleaned, "__proto__")).toBe(false);
    expect(Object.keys(cleaned)).toEqual(["safe"]);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(isUnsafeKey("__PROTO__")).toBe(true);
    expect(isUnsafeKey("name")).toBe(false);
  });

  test("never writes prototype keys into a request body", async () => {
    const { fetch, calls } = mockFetch(() => json(PROJECT_RESOURCE));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const body = JSON.parse('{"location":"westeurope","__proto__":{"polluted":true}}');
    await client.createProject(PROJECT_PARAMS, body);
    expect(calls[0]?.body).toBe('{"location":"westeurope"}');
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("rejects prototype-polluting query parameter names", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    const hostileQuery = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    expect(() => client.buildUrl("/operations", {}, hostileQuery)).toThrow("Unsafe query parameter");
  });

  test("MCP tools ignore __proto__ payloads instead of mutating prototypes", async () => {
    const { fetch } = mockFetch(() => json(PROJECT_RESOURCE));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const payload = JSON.parse(
      `{"subscriptionId":"${SUB_ID}","resourceGroupName":"${RESOURCE_GROUP}","projectName":"${PROJECT}","__proto__":{"polluted":true}}`
    );
    const result = await server.callTool("projects_get", payload);
    expect(result.isError).toBeUndefined();
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF sequences in custom headers and auth tokens", async () => {
    const { fetch } = mockFetch(() => json(PROJECT_RESOURCE));
    const headerClient = new OrchidClient({
      fetch,
      subscriptionId: SUB_ID,
      headers: { "X-Trace": "ok\r\nX-Injected: 1" },
    });
    await expect(headerClient.getProject(PROJECT_PARAMS)).rejects.toThrow("Invalid CRLF");
    const tokenClient = new OrchidClient({ fetch, subscriptionId: SUB_ID, accessToken: "t\r\nX-Injected: 1" });
    await expect(tokenClient.getProject(PROJECT_PARAMS)).rejects.toThrow("Invalid CRLF");
  });

  test("rejects CRLF in Accept-Language", async () => {
    const { fetch } = mockFetch(() => json(PROJECT_RESOURCE));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await expect(client.getProject(PROJECT_PARAMS, { acceptLanguage: "en-US\r\nX-Injected: 1" })).rejects.toThrow(
      "Invalid CRLF"
    );
  });

  test("MCP schemas refuse header-injection payloads", async () => {
    const { fetch } = mockFetch(() => json(PROJECT_RESOURCE));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const result = await server.callTool("projects_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      projectName: PROJECT,
      acceptLanguage: "en-US\r\nX-Injected: 1",
    });
    expect(result.isError).toBe(true);
  });
});

describe("redteam: ReDoS and denial of service", () => {
  test("rejects oversized tool input", async () => {
    const { fetch } = mockFetch(() => json(PROJECT_RESOURCE));
    const tool = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID })).find(
      (entry) => entry.name === "projects_create"
    );
    if (!tool) {
      throw new Error("projects_create tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      projectName: PROJECT,
      project: { location: "westeurope", tags: { blob: "a".repeat(1_100_000) } },
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("maximum size");
  });

  test("rejects deeply nested tool input", async () => {
    const { fetch } = mockFetch(() => json(PROJECT_RESOURCE));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    let nested: Record<string, unknown> = { leaf: true };
    for (let level = 0; level < MAX_TOOL_INPUT_DEPTH + 8; level += 1) {
      nested = { child: nested };
    }
    const result = await server.callTool("projects_create", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      projectName: PROJECT,
      project: { location: "westeurope", tags: nested },
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("nesting depth");
  });

  test("path-parameter schema rejects adversarial input in linear time", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "projects_get");
    if (!tool) {
      throw new Error("projects_get tool missing");
    }
    const adversarial = `${"a".repeat(50_000)}!`;
    const started = Date.now();
    const parsed = tool.inputSchema.safeParse({
      subscriptionId: SUB_ID,
      resourceGroupName: adversarial,
      projectName: adversarial,
    });
    expect(parsed.success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1_000);
  });
});

describe("redteam: auth leakage and refresh race", () => {
  test("redacts bearer tokens, JWTs and key=value secrets", () => {
    expect(redactSecrets("Authorization: Bearer abc.def.ghi")).toBe("Authorization: [REDACTED]");
    expect(redactSecrets("token=super-secret-value")).toBe("[REDACTED]");
    expect(redactSecrets("client_secret=abcdef123456")).toBe("[REDACTED]");
    expect(redactSecrets("nothing to hide")).toBe("nothing to hide");
  });

  test("tool errors never echo the access token", async () => {
    const secret = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.signature";
    const { fetch } = mockFetch(() => json({ error: { message: `bad token ${secret}` } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID, accessToken: secret }));
    const result = await server.callTool("projects_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      projectName: PROJECT,
    });
    const text = result.content[0]?.text ?? "";
    expect(result.isError).toBe(true);
    expect(text.startsWith("401:")).toBe(true);
    expect(text).not.toContain(secret);
  });

  test("concurrent requests share exactly one token refresh", async () => {
    const { fetch, calls } = mockFetch(() => json(PROJECT_RESOURCE));
    let refreshes = 0;
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${refreshes}`;
      },
    });
    await Promise.all([
      client.getProject(PROJECT_PARAMS),
      client.getProject(PROJECT_PARAMS),
      client.getProject(PROJECT_PARAMS),
    ]);
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(3);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer token-1");
    }
  });

  test("a failed refresh is not cached and the next request retries it", async () => {
    const { fetch } = mockFetch(() => json(PROJECT_RESOURCE));
    let attempts = 0;
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUB_ID,
      maxRetries: 0,
      accessToken: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("refresh failed");
        }
        return "token-ok";
      },
    });
    await expect(client.getProject(PROJECT_PARAMS)).rejects.toThrow("refresh failed");
    await expect(client.getProject(PROJECT_PARAMS)).resolves.toEqual(PROJECT_RESOURCE);
    expect(attempts).toBe(2);
  });
});
