import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  PipesApiError,
  PipesClient,
  SDK_ENDPOINTS,
  buildQueryString,
  createClient,
  fillPathTemplate,
  resolveSameOrigin,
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
  const impl = async (
    input: string | URL | Request,
    init?: globalThis.RequestInit
  ): Promise<Response> => {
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

const BASE = "https://pipes.us-east-1.amazonaws.com";
const PIPE_ARN = "arn:aws:pipes:us-east-1:123456789012:pipe/orders-to-lambda";
const ENCODED_ARN = encodeURIComponent(PIPE_ARN);
const ROLE_ARN = "arn:aws:iam::123456789012:role/pipes-invoke";
const SOURCE_ARN = "arn:aws:sqs:us-east-1:123456789012:orders";
const TARGET_ARN = "arn:aws:lambda:us-east-1:123456789012:function:handle-order";

describe("PipesClient", () => {
  test("defaults to the us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().endpoint).toBe(BASE);
    expect(new PipesClient({ region: "eu-west-1" }).endpoint).toBe(
      "https://pipes.eu-west-1.amazonaws.com"
    );
    expect(createClient({ baseUrl: `${BASE}/` }).endpoint).toBe(BASE);
  });

  test("createPipe POSTs the body to /v1/pipes/{Name}", async () => {
    const { fetch, calls } = mockFetch(() => json({ Arn: PIPE_ARN, Name: "orders-to-lambda" }));
    const client = new PipesClient({ fetch, headers: { Authorization: "AWS4-HMAC-SHA256 sig" } });

    const res = await client.createPipe("orders-to-lambda", {
      RoleArn: ROLE_ARN,
      Source: SOURCE_ARN,
      Target: TARGET_ARN,
      DesiredState: "RUNNING",
    });

    expect(res.Arn).toBe(PIPE_ARN);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/v1/pipes/orders-to-lambda`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("Authorization")).toBe("AWS4-HMAC-SHA256 sig");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      RoleArn: ROLE_ARN,
      Source: SOURCE_ARN,
      Target: TARGET_ARN,
      DesiredState: "RUNNING",
    });
  });

  test("describePipe issues a GET with no body", async () => {
    const { fetch, calls } = mockFetch(() => json({ Arn: PIPE_ARN, CurrentState: "RUNNING" }));
    const client = new PipesClient({ fetch });

    const res = await client.describePipe("orders-to-lambda");

    expect(res.CurrentState).toBe("RUNNING");
    expect(callAt(calls, 0).url).toBe(`${BASE}/v1/pipes/orders-to-lambda`);
    expect(callAt(calls, 0).method).toBe("GET");
    expect(callAt(calls, 0).body).toBeUndefined();
  });

  test("updatePipe PUTs and deletePipe DELETEs the same path", async () => {
    const { fetch, calls } = mockFetch(() => json({ Arn: PIPE_ARN }));
    const client = new PipesClient({ fetch });

    await client.updatePipe("orders-to-lambda", { RoleArn: ROLE_ARN, DesiredState: "STOPPED" });
    await client.deletePipe("orders-to-lambda");

    expect(callAt(calls, 0).method).toBe("PUT");
    expect(callAt(calls, 0).url).toBe(`${BASE}/v1/pipes/orders-to-lambda`);
    expect(JSON.parse(callAt(calls, 0).body ?? "{}")).toEqual({
      RoleArn: ROLE_ARN,
      DesiredState: "STOPPED",
    });
    expect(callAt(calls, 1).method).toBe("DELETE");
    expect(callAt(calls, 1).url).toBe(`${BASE}/v1/pipes/orders-to-lambda`);
  });

  test("startPipe and stopPipe POST to the lifecycle sub-resources", async () => {
    const { fetch, calls } = mockFetch(() => json({ Arn: PIPE_ARN, DesiredState: "RUNNING" }));
    const client = new PipesClient({ fetch });

    await client.startPipe("orders-to-lambda");
    await client.stopPipe("orders-to-lambda");

    expect(callAt(calls, 0).url).toBe(`${BASE}/v1/pipes/orders-to-lambda/start`);
    expect(callAt(calls, 1).url).toBe(`${BASE}/v1/pipes/orders-to-lambda/stop`);
    expect(callAt(calls, 0).method).toBe("POST");
    expect(callAt(calls, 1).method).toBe("POST");
  });

  test("listPipes serializes every query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ Pipes: [{ Name: "a" }], NextToken: "n1" }));
    const client = new PipesClient({ fetch });

    const res = await client.listPipes({
      CurrentState: "RUNNING",
      Limit: 5,
      NamePrefix: "orders",
      NextToken: "prev",
    });

    expect(res.NextToken).toBe("n1");
    const url = new URL(callAt(calls, 0).url);
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe("/v1/pipes");
    expect(url.searchParams.get("CurrentState")).toBe("RUNNING");
    expect(url.searchParams.get("Limit")).toBe("5");
    expect(url.searchParams.get("NamePrefix")).toBe("orders");
    expect(url.searchParams.get("NextToken")).toBe("prev");
    expect(callAt(calls, 0).method).toBe("GET");
  });

  test("tag, list and untag resource round-trip on /tags/{resourceArn}", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: { team: "platform" } }));
    const client = new PipesClient({ fetch });

    await client.listTagsForResource(PIPE_ARN);
    await client.tagResource(PIPE_ARN, { team: "platform" });
    await client.untagResource(PIPE_ARN, ["team", "owner"]);

    expect(callAt(calls, 0).method).toBe("GET");
    expect(callAt(calls, 0).url).toBe(`${BASE}/tags/${ENCODED_ARN}`);
    expect(callAt(calls, 1).method).toBe("POST");
    expect(JSON.parse(callAt(calls, 1).body ?? "{}")).toEqual({ tags: { team: "platform" } });
    expect(callAt(calls, 2).method).toBe("DELETE");
    const untagUrl = new URL(callAt(calls, 2).url);
    expect(untagUrl.pathname).toBe(`/tags/${ENCODED_ARN}`);
    expect(untagUrl.searchParams.getAll("tagKeys")).toEqual(["team", "owner"]);
    expect(untagUrl.hash).toBe("");
  });

  test("retries a 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ Pipes: [{ Name: "orders-to-lambda" }] });
    });
    const client = new PipesClient({ fetch, maxRetries: 2 });

    const res = await client.listPipes();

    expect(res.Pipes?.[0]?.Name).toBe("orders-to-lambda");
    expect(calls).toHaveLength(2);
  });

  test("throws PipesApiError with the parsed body on a non-retryable 404", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "NotFoundException", message: "no such pipe" }, 404)
    );
    const client = new PipesClient({ fetch });

    let caught: unknown;
    try {
      await client.describePipe("missing");
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(PipesApiError);
    const apiError = caught as PipesApiError;
    expect(apiError.status).toBe(404);
    expect(apiError.code).toBe("NotFoundException");
    expect((apiError.body as JsonObject).message).toBe("no such pipe");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new PipesClient({ fetch, maxRetries: 1 });

    await expect(client.startPipe("orders-to-lambda")).rejects.toBeInstanceOf(PipesApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 10);
        })
    );
    const client = new PipesClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.stopPipe("orders-to-lambda")).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 10);
        })
    );
    const client = new PipesClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.listPipes({}, { signal: controller.signal })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/v1/pipes")).toBe(`${BASE}/v1/pipes`);
  });

  test("path template filling refuses missing parameters", () => {
    expect(fillPathTemplate("/v1/pipes/{Name}", { Name: "a b" })).toBe("/v1/pipes/a%20b");
    expect(fillPathTemplate("/tags/{resourceArn}#tagKeys", { resourceArn: PIPE_ARN })).toBe(
      `/tags/${ENCODED_ARN}`
    );
    expect(() => fillPathTemplate("/v1/pipes/{Name}", {})).toThrow(
      /Missing required path parameter/
    );
    expect(buildQueryString({ a: [1, 2], b: undefined, c: "x" })).toBe("?a=1&a=2&c=x");
    expect(buildQueryString()).toBe("");
  });

  test("every SDK endpoint is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const path = fillPathTemplate(endpoint.path, {
        Name: "orders-to-lambda",
        resourceArn: PIPE_ARN,
      });
      const url = new URL(client.buildUrl(path));
      expect(url.origin).toBe(BASE);
      expect(url.hash).toBe("");
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares the 10 operations of the specification exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(10);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(10);
    expect(keys).toEqual(
      new Set([
        "POST /v1/pipes/{Name}",
        "DELETE /v1/pipes/{Name}",
        "GET /v1/pipes/{Name}",
        "PUT /v1/pipes/{Name}",
        "GET /v1/pipes",
        "GET /tags/{resourceArn}",
        "POST /tags/{resourceArn}",
        "POST /v1/pipes/{Name}/start",
        "POST /v1/pipes/{Name}/stop",
        "DELETE /tags/{resourceArn}#tagKeys",
      ])
    );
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
    const createPipe = findTool("CreatePipe");
    expect(createPipe).toBeDefined();
    expect(createPipe?.inputSchema.safeParse({}).success).toBe(false);
    expect(createPipe?.inputSchema.safeParse({ Name: "bad name" }).success).toBe(false);
    expect(
      createPipe?.inputSchema.safeParse({
        Name: "p1",
        RoleArn: ROLE_ARN,
        Source: SOURCE_ARN,
        Target: TARGET_ARN,
      }).success
    ).toBe(true);
    expect(findTool("ListPipes")?.inputSchema.safeParse({ Limit: 5000 }).success).toBe(false);
    expect(findTool("DescribePipe")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("UntagResource")?.inputSchema.safeParse({ resourceArn: "nope" }).success).toBe(
      false
    );
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ Pipes: [{ Name: "orders-to-lambda" }] }));
    const client = new PipesClient({ fetch });

    const res = await callTool("ListPipes", { Limit: 2 }, client);

    const pipes = (res as { Pipes?: Array<{ Name?: string }> }).Pipes ?? [];
    expect(pipes[0]?.Name).toBe("orders-to-lambda");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/v1/pipes?Limit=2`);
  });

  test("handler routes path parameters for DescribePipe", async () => {
    const { fetch, calls } = mockFetch(() => json({ Arn: PIPE_ARN }));
    const client = new PipesClient({ fetch });

    await callTool("DescribePipe", { Name: "orders-to-lambda" }, client);

    expect(callAt(calls, 0).url).toBe(`${BASE}/v1/pipes/orders-to-lambda`);
    expect(callAt(calls, 0).method).toBe("GET");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new PipesClient({ fetch });

    await expect(callTool("CreatePipe", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
