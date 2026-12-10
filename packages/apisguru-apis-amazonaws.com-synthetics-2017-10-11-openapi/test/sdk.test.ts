import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  SyntheticsApiError,
  SyntheticsClient,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, fillPath, resolveSameOrigin } from "../src/url";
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

const BASE = "https://synthetics.us-east-1.amazonaws.com";
const CANARY_ARN = "arn:aws:synthetics:us-east-1:123456789012:canary:my-canary";
const GROUP_ARN = "arn:aws:synthetics:us-east-1:123456789012:group:my-group";

const canaryBody = {
  Name: "my-canary",
  Code: { Handler: "index.handler", S3Bucket: "scripts", S3Key: "canary.zip" },
  ArtifactS3Location: "s3://artifacts/canary",
  ExecutionRoleArn: "arn:aws:iam::123456789012:role/canary-role",
  Schedule: { Expression: "rate(5 minutes)" },
  RuntimeVersion: "syn-nodejs-puppeteer-3.9",
};

describe("SyntheticsClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/canaries")).toBe(`${BASE}/canaries`);
    expect(new SyntheticsClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://synthetics.eu-west-1.amazonaws.com/"
    );
  });

  test("createCanary POSTs JSON to /canary and returns the canary", async () => {
    const { fetch, calls } = mockFetch(() => json({ Canary: { Name: "my-canary" } }));
    const client = new SyntheticsClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.createCanary(canaryBody);

    expect(res.Canary?.Name).toBe("my-canary");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/canary`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    expect((JSON.parse(call.body ?? "{}") as JsonObject).RuntimeVersion).toBe(
      "syn-nodejs-puppeteer-3.9"
    );
  });

  test("getCanary interpolates the canary name into the path", async () => {
    const { fetch, calls } = mockFetch(() => json({ Canary: { Name: "my-canary", Id: "abc" } }));
    const client = new SyntheticsClient({ fetch });

    const res = await client.getCanary("my-canary");

    expect(res.Canary?.Id).toBe("abc");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/canary/my-canary`);
    expect(call.method).toBe("GET");
    expect(call.body).toBeUndefined();
  });

  test("deleteCanary sends DELETE with the deleteLambda query flag", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new SyntheticsClient({ fetch });

    const res = await client.deleteCanary("my-canary", { deleteLambda: true });

    expect(res).toBeUndefined();
    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(`${BASE}/canary/my-canary?deleteLambda=true`);
  });

  test("group association uses PATCH and the group identifier path", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SyntheticsClient({ fetch });

    await client.associateResource("my-group", { ResourceArn: CANARY_ARN });
    await client.disassociateResource("my-group", { ResourceArn: CANARY_ARN });

    expect(callAt(calls, 0).method).toBe("PATCH");
    expect(callAt(calls, 0).url).toBe(`${BASE}/group/my-group/associate`);
    expect(callAt(calls, 1).method).toBe("PATCH");
    expect(callAt(calls, 1).url).toBe(`${BASE}/group/my-group/disassociate`);
    expect((JSON.parse(callAt(calls, 0).body ?? "{}") as JsonObject).ResourceArn).toBe(CANARY_ARN);
  });

  test("describeCanaries POSTs a body and keeps pagination in the query string", async () => {
    const { fetch, calls } = mockFetch(() => json({ Canaries: [], NextToken: "n1" }));
    const client = new SyntheticsClient({ fetch });

    const res = await client.describeCanaries(
      { Names: ["my-canary"], MaxResults: 5 },
      { NextToken: "t1" }
    );

    expect(res.NextToken).toBe("n1");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/canaries?NextToken=t1`);
    expect((JSON.parse(call.body ?? "{}") as JsonObject).MaxResults).toBe(5);
  });

  test("listGroups posts to /groups and listTagsForResource reads /tags/{arn}", async () => {
    const { fetch, calls } = mockFetch(() => json({ Groups: [], Tags: { env: "prod" } }));
    const client = new SyntheticsClient({ fetch });

    const groups = await client.listGroups({ MaxResults: 3 });
    const tags = await client.listTagsForResource(GROUP_ARN);

    expect(groups.Groups).toEqual([]);
    expect(tags.Tags?.env).toBe("prod");
    expect(callAt(calls, 0).method).toBe("POST");
    expect(callAt(calls, 0).url).toBe(`${BASE}/groups`);
    expect(callAt(calls, 1).method).toBe("GET");
    expect(callAt(calls, 1).url).toBe(`${BASE}/tags/${encodeURIComponent(GROUP_ARN)}`);
  });

  test("untagResource repeats tagKeys query params and strips the fragment", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SyntheticsClient({ fetch });

    await client.untagResource(GROUP_ARN, ["env", "owner"]);

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(`${BASE}/tags/${encodeURIComponent(GROUP_ARN)}?tagKeys=env&tagKeys=owner`);
    expect(call.url.includes("#")).toBe(false);
  });

  test("startCanary and stopCanary hit the run control paths", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SyntheticsClient({ fetch });

    await client.startCanary("my-canary");
    await client.stopCanary("my-canary");

    expect(callAt(calls, 0).method).toBe("POST");
    expect(callAt(calls, 0).url).toBe(`${BASE}/canary/my-canary/start`);
    expect(callAt(calls, 1).url).toBe(`${BASE}/canary/my-canary/stop`);
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ Canary: { Name: "my-canary" } });
    });
    const client = new SyntheticsClient({ fetch, maxRetries: 2 });

    const res = await client.getCanary("my-canary");

    expect(res.Canary?.Name).toBe("my-canary");
    expect(calls).toHaveLength(2);
  });

  test("throws SyntheticsApiError with the parsed body on a non-retryable 404", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ResourceNotFoundException", message: "missing" }, 404)
    );
    const client = new SyntheticsClient({ fetch });

    let caught: unknown;
    try {
      await client.getCanary("my-canary");
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(SyntheticsApiError);
    const apiError = caught as SyntheticsApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as JsonObject).message).toBe("missing");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new SyntheticsClient({ fetch, maxRetries: 1 });

    await expect(client.listGroups()).rejects.toBeInstanceOf(SyntheticsApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 10);
        })
    );
    const client = new SyntheticsClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.getCanary("my-canary")).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 10);
        })
    );
    const client = new SyntheticsClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.createCanary(canaryBody)).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/canaries")).toBe(`${BASE}/canaries`);
  });

  test("path traversal in a path parameter stays on the service origin", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SyntheticsClient({ fetch });

    await client.getCanary("../../admin");

    const call = callAt(calls, 0);
    expect(new URL(call.url).origin).toBe(BASE);
    expect(call.url).toBe(`${BASE}/canary/..%2F..%2Fadmin`);
  });

  test("appendQuery handles arrays, fragments and empty params", () => {
    expect(appendQuery("/groups", { a: undefined })).toBe("/groups");
    expect(appendQuery("/groups", { a: "1" })).toBe("/groups?a=1");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
    expect(appendQuery("/p", { k: ["a", "b"] })).toBe("/p?k=a&k=b");
  });

  test("fillPath encodes values and rejects missing params", () => {
    expect(fillPath("/canary/{name}", { name: "a b" })).toBe("/canary/a%20b");
    expect(() => fillPath("/canary/{name}", {})).toThrow(/Missing path parameter/);
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    const pathnames = new Set<string>();
    for (const endpoint of SDK_ENDPOINTS) {
      const withoutFragment = endpoint.path.split("#")[0] ?? endpoint.path;
      const filled = fillPath(withoutFragment, {
        name: "my-canary",
        groupIdentifier: "my-group",
        resourceArn: CANARY_ARN,
      });
      const url = new URL(client.buildUrl(filled));
      expect(url.origin).toBe(BASE);
      expect(url.pathname.length).toBeGreaterThan(1);
      pathnames.add(`${endpoint.method} ${url.pathname}`);
    }
    expect(pathnames.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 21 unique operations matching the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(21);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(21);
    expect(keys.has("DELETE /tags/{resourceArn}#tagKeys")).toBe(true);
    expect(keys.has("PATCH /canary/{name}")).toBe(true);
    expect(keys.has("POST /canaries/last-run")).toBe(true);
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
      expect(entry.description.length).toBeGreaterThan(0);
      expect(typeof entry.inputSchema.safeParse).toBe("function");
    }
  });

  test("input schemas reject invalid payloads", () => {
    expect(findTool("GetCanary")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("GetCanary")?.inputSchema.safeParse({ name: "Bad Name!" }).success).toBe(false);
    expect(findTool("GetCanary")?.inputSchema.safeParse({ name: "my-canary" }).success).toBe(true);
    expect(findTool("ListGroups")?.inputSchema.safeParse({ MaxResults: 500 }).success).toBe(false);
    expect(findTool("ListGroups")?.inputSchema.safeParse({ MaxResults: 5 }).success).toBe(true);
    expect(findTool("CreateCanary")?.inputSchema.safeParse({ Name: "my-canary" }).success).toBe(
      false
    );
    expect(
      findTool("UntagResource")?.inputSchema.safeParse({ resourceArn: GROUP_ARN, tagKeys: [] })
        .success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ Canary: { Name: "my-canary", Id: "abc" } }));
    const client = new SyntheticsClient({ fetch });

    const res = await callTool("GetCanary", { name: "my-canary" }, client);

    expect((res as { Canary?: { Id?: string } }).Canary?.Id).toBe("abc");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/canary/my-canary`);
    expect(call.method).toBe("GET");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SyntheticsClient({ fetch });

    await expect(callTool("GetCanary", { name: "Bad Name!" }, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
