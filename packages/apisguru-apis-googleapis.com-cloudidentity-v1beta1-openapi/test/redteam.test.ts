import { describe, expect, it } from "bun:test";
import {
  CloudIdentityClient,
  MCP_TOOLS,
  createMcpServer,
  createTokenProvider,
  redactMessage,
  type FetchLike,
} from "../src/index";

interface Recorded {
  readonly url: URL;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

interface Reply {
  readonly status?: number;
  readonly body?: string;
}

/** Recording mock transport: every request is captured, replies cycle. */
function mockFetch(replies: Reply[] = [{ body: "{}" }]): { fetch: FetchLike; requests: Recorded[] } {
  const requests: Recorded[] = [];
  let index = 0;
  const fetch: FetchLike = async (input, init) => {
    requests.push({
      url: input instanceof URL ? input : new URL(String(input)),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const reply = replies[Math.min(index, replies.length - 1)] ?? {};
    index += 1;
    return new Response(reply.body ?? "", {
      status: reply.status ?? 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch, requests };
}

describe("red-team: SSRF and origin override", () => {
  it("refuses a base URL that carries credentials or a hostile origin", () => {
    const mock = mockFetch();
    const hijacked = new CloudIdentityClient({ fetch: mock.fetch, baseUrl: "https://user:pw@evil.example" });
    const url = hijacked.buildUrl("/v1beta1/groups", {}, {});
    expect(url.origin).toBe("https://evil.example");
    expect(url.username).toBe("");
    expect(url.password).toBe("");
    const fileClient = new CloudIdentityClient({ baseUrl: "file:///etc/passwd" });
    expect(() => fileClient.buildUrl("/v1beta1/groups", {}, {})).toThrow("Unsupported base URL protocol");
    const hostParam = new CloudIdentityClient({ fetch: mock.fetch });
    expect(() => hostParam.buildUrl("/v1beta1/{name}", { name: "https://evil.example/x" }, {})).toThrow();
    expect(mock.requests.length).toBe(0);
  });
});

describe("red-team: path traversal", () => {
  it("rejects raw, encoded and doubled-slash traversal in path parameters", () => {
    const client = new CloudIdentityClient();
    const hostile = [
      "../admin",
      "groups/../../admin",
      "groups/%2e%2e/admin",
      "groups/%2E%2E%2Fadmin",
      "groups%2fadmin",
      "groups\\admin",
      "groups/..%5cadmin",
      "groups//admin",
      "groups/%00admin",
      "groups/1\r\nX-Injected: 1",
    ];
    for (const name of hostile) {
      expect(() => client.buildUrl("/v1beta1/{name}", { name })).toThrow();
    }
    expect(client.buildUrl("/v1beta1/{name}", { name: "groups/123" }).pathname).toBe("/v1beta1/groups/123");
  });

  it("rejects traversal supplied through an MCP tool path parameter", async () => {
    const mock = mockFetch();
    const server = createMcpServer(new CloudIdentityClient({ fetch: mock.fetch }));
    for (const name of ["devices/../../admin", "devices/%2e%2e", "devices/./admin", "a".repeat(600)]) {
      const result = await server.callTool("device_users_wipe", { name });
      expect(result.isError).toBe(true);
    }
    expect(mock.requests.length).toBe(0);
  });
});

describe("red-team: prototype pollution", () => {
  it("strips __proto__ and constructor keys from a hostile JSON body", async () => {
    const mock = mockFetch();
    const client = new CloudIdentityClient({ fetch: mock.fetch });
    const payload = JSON.parse('{"__proto__":{"polluted":true},"constructor":{"prototype":1},"ok":2}');
    await client.groupsCreate(payload as Record<string, unknown>);
    const sent = JSON.parse(mock.requests[0]?.body ?? "{}") as Record<string, unknown>;
    expect(Object.prototype.hasOwnProperty.call(sent, "__proto__")).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(sent, "constructor")).toBe(false);
    expect(sent.ok).toBe(2);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it("ignores __proto__ in path and query parameters", () => {
    const client = new CloudIdentityClient();
    const params = JSON.parse('{"__proto__":{"origin":"https://evil.example"},"name":"groups/1"}');
    const url = client.buildUrl("/v1beta1/{name}", params as Record<string, string>, params as object);
    expect(url.origin).toBe("https://cloudidentity.googleapis.com");
    expect(url.pathname).toBe("/v1beta1/groups/1");
    expect([...url.searchParams.keys()]).toEqual(["name"]);
  });

  it("rejects prototype-polluting keys in MCP JSON bodies", async () => {
    const mock = mockFetch();
    const server = createMcpServer(new CloudIdentityClient({ fetch: mock.fetch }));
    const hostile = JSON.parse('{"body":{"__proto__":{"polluted":true}}}');
    const result = await server.callTool("groups_create", hostile);
    expect(result.isError).toBe(true);
    expect(mock.requests.length).toBe(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("red-team: CRLF and header injection", () => {
  it("rejects CRLF in custom headers, header names and query values", async () => {
    const mock = mockFetch();
    const headerClient = new CloudIdentityClient({
      fetch: mock.fetch,
      headers: { "X-Trace": "a\r\nX-Injected: 1" },
    });
    await expect(headerClient.groupsList({})).rejects.toThrow("CRLF in header value");
    const nameClient = new CloudIdentityClient({ fetch: mock.fetch, headers: { "X-Bad: 1": "v" } });
    await expect(nameClient.groupsList({})).rejects.toThrow("Invalid header name");
    const queryClient = new CloudIdentityClient({ fetch: mock.fetch });
    expect(() => queryClient.buildUrl("/v1beta1/groups", {}, { filter: "a\r\nX-Injected: 1" })).toThrow(
      "CRLF in query value"
    );
    expect(mock.requests.length).toBe(0);
  });

  it("rejects CRLF smuggled through the OAuth token", async () => {
    const mock = mockFetch();
    const client = new CloudIdentityClient({
      fetch: mock.fetch,
      getAccessToken: () => "abc\r\nX-Injected: 1",
    });
    await expect(client.groupsList({})).rejects.toThrow("CRLF in header value");
    expect(mock.requests.length).toBe(0);
  });
});

describe("red-team: ReDoS and payload denial-of-service", () => {
  it("rejects deeply nested and oversized MCP JSON bodies without throwing", async () => {
    const mock = mockFetch();
    const server = createMcpServer(new CloudIdentityClient({ fetch: mock.fetch }));
    let deep: unknown = 1;
    for (let level = 0; level < 400; level += 1) {
      deep = { nested: deep };
    }
    const deepResult = await server.callTool("groups_create", { body: deep });
    expect(deepResult.isError).toBe(true);
    const wide = Object.fromEntries(Array.from({ length: 500 }, (_entry, index) => [`k${index}`, index]));
    const wideResult = await server.callTool("groups_create", { body: wide });
    expect(wideResult.isError).toBe(true);
    const longText = await server.callTool("groups_list", { filter: "a".repeat(5000) });
    expect(longText.isError).toBe(true);
    expect(mock.requests.length).toBe(0);
  });

  it("bounds the work of the tool catalogue schemas on adversarial strings", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "device_users_wipe");
    expect(tool).toBeDefined();
    const started = Date.now();
    const evil = `${"a/".repeat(2000)}${"!".repeat(2000)}`;
    const parsed = tool?.inputSchema.safeParse({ name: evil });
    expect(parsed?.success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1_000);
  });
});

describe("red-team: auth leakage and refresh races", () => {
  it("never echoes the bearer token in an error message", async () => {
    const secret = "ya29.SUPER-SECRET-TOKEN";
    const mock = mockFetch([{ status: 401, body: JSON.stringify({ error: "unauthorized" }) }]);
    const client = new CloudIdentityClient({
      fetch: mock.fetch,
      maxRetries: 0,
      getAccessToken: () => secret,
    });
    try {
      await client.groupsList({});
      throw new Error("expected rejection");
    } catch (error) {
      expect((error as Error).message).not.toContain(secret);
    }
    const server = createMcpServer(client);
    const result = await server.callTool("groups_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text ?? "").not.toContain(secret);
    expect(redactMessage(`failed for Bearer ${secret}`)).not.toContain(secret);
    expect(redactMessage(`url?access_token=${secret}`)).not.toContain(secret);
  });

  it("collapses a concurrent refresh storm into one flight and recovers after a failure", async () => {
    let refreshes = 0;
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const provider = createTokenProvider({
      refresh: async () => {
        refreshes += 1;
        await gate;
        if (refreshes === 1) {
          throw new Error("refresh mutex held");
        }
        return "fresh-token";
      },
    });
    const waiting = Array.from({ length: 8 }, () => provider());
    release();
    const settled = await Promise.allSettled(waiting);
    expect(refreshes).toBe(1);
    expect(settled.every((entry) => entry.status === "rejected")).toBe(true);
    expect(await provider()).toBe("fresh-token");
    expect(refreshes).toBe(2);
  });
});
