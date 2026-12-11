/**
 * Real mock HTTP tests: a local Bun.serve instance on port 0 stands in for the
 * Amazon Pinpoint Email endpoint, so the SDK exercises real fetch calls.
 */
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { MCP_TOOLS, PinpointEmailClient, SDK_ENDPOINTS, getTool, pathParamNames } from "../src/index";

interface Recorded {
  method: string;
  path: string;
  query: string;
  body: string;
  authorization: string | null;
}

const recorded: Recorded[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";
let sendFailures = 0;

const failingFetch = (async () =>
  new Response(JSON.stringify({ message: "bad" }), {
    status: 400,
    headers: { "content-type": "application/json" },
  })) as unknown as typeof fetch;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = await request.text();
      recorded.push({
        method: request.method,
        path: url.pathname,
        query: url.search,
        body,
        authorization: request.headers.get("authorization"),
      });
      if (url.pathname === "/v1/email/outbound-emails" && sendFailures > 0) {
        sendFailures -= 1;
        return new Response(JSON.stringify({ message: "throttled" }), {
          status: 429,
          headers: { "content-type": "application/json", "retry-after": "0" },
        });
      }
      if (url.pathname === "/v1/email/tags" && request.method === "DELETE") {
        return new Response("", { status: 200 });
      }
      return new Response(JSON.stringify({ path: url.pathname, method: request.method, echo: body }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function client(): PinpointEmailClient {
  return new PinpointEmailClient({ baseUrl, headers: { authorization: "AWS4-HMAC-SHA256 test" }, maxRetries: 2 });
}

describe("Amazon Pinpoint Email SDK", () => {
  test("exposes every endpoint with method, path and operation id", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThanOrEqual(40);
    const create = SDK_ENDPOINTS.find((e) => e.operationId === "CreateConfigurationSet");
    expect(create?.method).toBe("POST");
    expect(create?.path).toBe("/v1/email/configuration-sets");
    const ids = new Set(SDK_ENDPOINTS.map((e) => e.operationId));
    expect(ids.has("SendEmail")).toBe(true);
    expect(ids.has("UntagResource")).toBe(true);
  });

  test("POST with a JSON body reaches the mock server", async () => {
    const res = await client().call("CreateEmailIdentity", { body: { EmailIdentity: "test@example.com" } });
    expect(res.status).toBe(200);
    const last = recorded.at(-1);
    expect(last?.method).toBe("POST");
    expect(last?.path).toBe("/v1/email/identities");
    expect(JSON.parse(last?.body ?? "{}")).toEqual({ EmailIdentity: "test@example.com" });
  });

  test("path parameters are URL encoded and substituted", async () => {
    const res = await client().call("GetConfigurationSet", { pathParams: { ConfigurationSetName: "my set/1" } });
    expect(res.status).toBe(200);
    expect(recorded.at(-1)?.path).toBe("/v1/email/configuration-sets/my%20set%2F1");
  });

  test("query parameters are serialized, including arrays", async () => {
    await client().call("ListConfigurationSets", { query: { NextToken: "abc", PageSize: 25 } });
    const last = recorded.at(-1);
    expect(last?.method).toBe("GET");
    expect(last?.query).toContain("NextToken=abc");
    expect(last?.query).toContain("PageSize=25");
  });

  test("retries on 429 and then succeeds", async () => {
    sendFailures = 1;
    const res = await client().call("SendEmail", { body: { Destination: {}, Content: {} } });
    expect(res.status).toBe(200);
    const sends = recorded.filter((r) => r.path === "/v1/email/outbound-emails");
    expect(sends.length).toBe(2);
  });

  test("throws a typed error on non-retryable failures", async () => {
    const failing = new PinpointEmailClient({ baseUrl, fetch: failingFetch });
    await expect(failing.call("GetAccount")).rejects.toThrow(/status 400/);
  });

  test("handles an empty response body", async () => {
    const res = await client().call("UntagResource", {
      query: { ResourceArn: "arn:aws:pinpoint:us-east-1:1:configuration-set/x", TagKeys: ["a", "b"] },
    });
    expect(res.status).toBe(200);
    expect(res.data).toBeUndefined();
    const last = recorded.at(-1);
    expect(last?.method).toBe("DELETE");
    expect(last?.query).toContain("TagKeys=a");
    expect(last?.query).toContain("TagKeys=b");
  });
});

describe("Amazon Pinpoint Email MCP tools", () => {
  test("every tool has a strict Zod schema with safeParse and a handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
  });

  test("schema requires path parameters and rejects unknown keys", () => {
    const tool = getTool("GetEmailIdentity");
    expect(tool).toBeDefined();
    expect(pathParamNames(tool?.path ?? "")).toEqual(["EmailIdentity"]);
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ EmailIdentity: "a@b.c", extra: 1 }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ EmailIdentity: "a@b.c" }).success).toBe(true);
  });

  test("handler executes the SDK call against the mock server", async () => {
    const tool = getTool("PutDedicatedIpWarmupAttributes");
    expect(tool).toBeDefined();
    const result = await tool?.handler({ IP: "10.0.0.1", body: { WarmupPercentage: 30 } }, { client: client() });
    expect(result?.status).toBe(200);
    expect(result?.operationId).toBe("PutDedicatedIpWarmupAttributes");
    const last = recorded.at(-1);
    expect(last?.method).toBe("PUT");
    expect(last?.path).toBe("/v1/email/dedicated-ips/10.0.0.1/warmup");
  });
});
