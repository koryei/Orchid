import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  MgnApiError,
  MgnClient,
  SDK_ENDPOINTS,
  buildRequestUrl,
  createClient,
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

const BASE = "https://mgn.us-east-1.amazonaws.com";
const SOURCE_SERVER_ID = "s-1234567890abcdef0";
const RESOURCE_ARN = "arn:aws:mgn:us-east-1:123456789012:source-server/s-1234567890abcdef0";

describe("MgnClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/")).toBe(`${BASE}/`);
    expect(new MgnClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://mgn.eu-west-1.amazonaws.com/"
    );
  });

  test("getLaunchConfiguration POSTs JSON to the operation path", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "lc-a", sourceServerID: SOURCE_SERVER_ID }));
    const client = new MgnClient({ fetch, headers: { "X-Amz-Security-Token": "sess" } });

    const res = await client.getLaunchConfiguration({ sourceServerID: SOURCE_SERVER_ID });

    expect(res.name).toBe("lc-a");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/GetLaunchConfiguration`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("sess");
    expect((JSON.parse(call.body ?? "{}") as JsonObject).sourceServerID).toBe(SOURCE_SERVER_ID);
  });

  test("describeSourceServers forwards pagination as query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ items: [], nextToken: "t2" }));
    const client = new MgnClient({ fetch });

    const res = await client.describeSourceServers({}, { maxResults: 10, nextToken: "t1" });

    expect((res as JsonObject).nextToken).toBe("t2");
    expect(callAt(calls, 0).url).toBe(`${BASE}/DescribeSourceServers?maxResults=10&nextToken=t1`);
  });

  test("describeVcenterClients issues a GET without a request body", async () => {
    const { fetch, calls } = mockFetch(() => json({ items: [] }));
    const client = new MgnClient({ fetch });

    await client.describeVcenterClients({ maxResults: 5 });

    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/DescribeVcenterClients?maxResults=5`);
    expect(call.body).toBeUndefined();
  });

  test("listTagsForResource GETs the templated path with an encoded ARN", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: { env: "prod" } }));
    const client = new MgnClient({ fetch });

    await client.listTagsForResource(RESOURCE_ARN);

    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(new URL(call.url).pathname).toBe(`/tags/${encodeURIComponent(RESOURCE_ARN)}`);
    expect(call.body).toBeUndefined();
  });

  test("untagResource DELETEs with repeated tagKeys query parameters", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new MgnClient({ fetch });

    await client.untagResource(RESOURCE_ARN, ["env", "owner"]);

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    const url = new URL(call.url);
    expect(url.pathname).toBe(`/tags/${encodeURIComponent(RESOURCE_ARN)}`);
    expect(url.searchParams.getAll("tagKeys")).toEqual(["env", "owner"]);
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("throttled", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ sourceServerID: SOURCE_SERVER_ID });
    });
    const client = new MgnClient({ fetch, maxRetries: 2 });

    const res = await client.startReplication({ sourceServerID: SOURCE_SERVER_ID });

    expect(res.sourceServerID).toBe(SOURCE_SERVER_ID);
    expect(calls).toHaveLength(2);
  });

  test("throws MgnApiError with the parsed body on a non-retryable 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: "denied" }, 403)
    );
    const client = new MgnClient({ fetch });

    let caught: unknown;
    try {
      await client.deleteJob({ jobID: "mgnjob-1234567890abcdef0" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(MgnApiError);
    const apiError = caught as MgnApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new MgnClient({ fetch, maxRetries: 1 });

    await expect(
      client.deleteVcenterClient({ vcenterClientID: "vcc-1234567890abcdef0" })
    ).rejects.toBeInstanceOf(MgnApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new MgnClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.initializeService()).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new MgnClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(
      callTool("GetLaunchConfiguration", { sourceServerID: SOURCE_SERVER_ID }, client)
    ).rejects.toThrow();
  });

  test("signer can add authentication headers to every request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const seen: string[] = [];
    const client = new MgnClient({
      fetch,
      signer: ({ method, url }) => {
        seen.push(`${method} ${url}`);
        return { Authorization: "AWS4-HMAC-SHA256 Credential=test" };
      },
    });

    await client.initializeService();

    expect(seen).toEqual([`POST ${BASE}/InitializeService`]);
    expect(callAt(calls, 0).headers.get("Authorization")).toBe("AWS4-HMAC-SHA256 Credential=test");
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(buildRequestUrl(BASE, "/tags/{resourceArn}", { resourceArn: "//evil.example.com" })).toBe(
      `${BASE}/tags/%2F%2Fevil.example.com`
    );
    expect(() => buildRequestUrl(BASE, "/tags/{resourceArn}", {})).toThrow(
      /Missing required path parameter/
    );
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path, { resourceArn: RESOURCE_ARN }));
      expect(url.origin).toBe(BASE);
      const literalPrefix = endpoint.path.split("#")[0]?.split("{")[0] ?? "";
      expect(url.pathname.startsWith(literalPrefix)).toBe(true);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 65 unique operations matching the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(65);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(65);
    expect(keys.has("GET /DescribeVcenterClients")).toBe(true);
    expect(keys.has("GET /tags/{resourceArn}")).toBe(true);
    expect(keys.has("POST /tags/{resourceArn}")).toBe(true);
    expect(keys.has("DELETE /tags/{resourceArn}#tagKeys")).toBe(true);
    expect(keys.has("POST /UpdateSourceServerReplicationType")).toBe(true);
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

  test("input schemas reject invalid payloads", () => {
    expect(findTool("GetLaunchConfiguration")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("GetLaunchConfiguration")?.inputSchema.safeParse({ sourceServerId: SOURCE_SERVER_ID })
        .success
    ).toBe(false);
    expect(
      findTool("GetLaunchConfiguration")?.inputSchema.safeParse({ sourceServerID: SOURCE_SERVER_ID })
        .success
    ).toBe(true);
    expect(findTool("DescribeJobs")?.inputSchema.safeParse({ maxResults: 0 }).success).toBe(false);
    expect(findTool("ListTagsForResource")?.inputSchema.safeParse({ resourceArn: "nope" }).success).toBe(
      false
    );
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ sourceServerID: SOURCE_SERVER_ID }));
    const client = new MgnClient({ fetch });

    const res = await callTool("PauseReplication", { sourceServerID: SOURCE_SERVER_ID }, client);

    expect((res as JsonObject).sourceServerID).toBe(SOURCE_SERVER_ID);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/PauseReplication`);
    expect(call.method).toBe("POST");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new MgnClient({ fetch });

    await expect(callTool("GetReplicationConfiguration", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });

  test("tag tool round-trips through the SDK path parameters", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new MgnClient({ fetch });

    await callTool("TagResource", { resourceArn: RESOURCE_ARN, tags: { env: "prod" } }, client);

    const call = callAt(calls, 0);
    const url = new URL(call.url);
    expect(url.pathname).toBe(`/tags/${encodeURIComponent(RESOURCE_ARN)}`);
    expect((JSON.parse(call.body ?? "{}") as JsonObject).tags).toEqual({ env: "prod" });
  });
});
