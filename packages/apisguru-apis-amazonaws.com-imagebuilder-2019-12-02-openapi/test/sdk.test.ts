import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  ImageBuilderClient,
  MCP_TOOLS,
  SDK_ENDPOINTS,
  SDKError,
  createClient,
  createMcpTools,
} from "../src/index.js";

interface Recorded {
  method: string;
  path: string;
  query: string;
  body: string;
  authorization: string;
}

const calls: Recorded[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = request.method === "GET" || request.method === "DELETE" ? "" : await request.text();
      calls.push({
        method: request.method,
        path: url.pathname,
        query: url.search,
        body,
        authorization: request.headers.get("authorization") ?? "",
      });
      if (url.pathname.startsWith("/tags/")) {
        return Response.json({ tags: { team: "platform" }, arn: url.pathname.slice("/tags/".length) });
      }
      return Response.json({ requestId: "req-1", path: url.pathname, query: url.search });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

describe("SDK", () => {
  test("exposes 100% of the spec operations in SDK_ENDPOINTS", () => {
    expect(SDK_ENDPOINTS.length).toBe(56);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.has("PUT /CancelImageCreation")).toBe(true);
    expect(keys.has("POST /tags/{resourceArn}")).toBe(true);
    expect(keys.has("DELETE /tags/{resourceArn}#tagKeys")).toBe(true);
  });

  test("sends the JSON body and headers for a PUT operation", async () => {
    const client = createClient({ endpoint: baseUrl });
    const result = await client.request("CreateComponent", {
      body: { name: "demo", semanticVersion: "1.0.0" },
    });
    expect(result).toEqual({ requestId: "req-1", path: "/CreateComponent", query: "" });
    const call = calls.at(-1);
    expect(call?.method).toBe("PUT");
    expect(call?.body).toBe(JSON.stringify({ name: "demo", semanticVersion: "1.0.0" }));
  });

  test("encodes required query parameters for a DELETE operation", async () => {
    const client = createClient({ endpoint: baseUrl });
    await client.request("DeleteImage", {
      params: { imageBuildVersionArn: "arn:aws:imagebuilder:us-east-1:123456789012:image/demo/1.0.0/1" },
    });
    const call = calls.at(-1);
    expect(call?.method).toBe("DELETE");
    expect(call?.query).toContain("imageBuildVersionArn=");
    expect(call?.query).toContain("imagebuilder");
  });

  test("fills path parameters and returns parsed JSON", async () => {
    const client = new ImageBuilderClient({ endpoint: baseUrl });
    const result = await client.request("ListTagsForResource", {
      params: { resourceArn: "arn:aws:imagebuilder:us-east-1:123456789012:image/demo/1.0.0/1" },
    });
    expect(result).toMatchObject({ tags: { team: "platform" } });
    expect(calls.at(-1)?.path.startsWith("/tags/arn%3Aaws%3Aimagebuilder")).toBe(true);
  });

  test("applies the authorize hook to outgoing headers", async () => {
    const client = createClient({
      endpoint: baseUrl,
      region: "eu-west-1",
      authorize: (context) => {
        context.headers.set("authorization", `AWS4-HMAC-SHA256 ${context.url.hostname}`);
      },
    });
    await client.request("GetImage", { params: { imageBuildVersionArn: "arn:img" } });
    expect(calls.at(-1)?.authorization).toBe("AWS4-HMAC-SHA256 127.0.0.1");
  });

  test("rejects missing required parameters before sending", async () => {
    const client = createClient({ endpoint: baseUrl });
    await expect(client.request("GetImage", { params: {} })).rejects.toThrow(
      /missing required query parameter "imageBuildVersionArn"/,
    );
  });

  test("retries retryable responses honoring Retry-After", async () => {
    let attempts = 0;
    const retryingFetch = (() => {
      attempts += 1;
      if (attempts === 1) {
        return Promise.resolve(
          new Response(JSON.stringify({ message: "slow down" }), {
            status: 429,
            headers: { "content-type": "application/json", "retry-after": "0" },
          }),
        );
      }
      return Promise.resolve(Response.json({ ok: true, attempts }));
    }) as unknown as typeof fetch;
    const client = createClient({ endpoint: baseUrl, fetch: retryingFetch, maxRetries: 2 });
    const result = await client.request("GetComponent", {
      params: { componentBuildVersionArn: "arn:component" },
    });
    expect(result).toEqual({ ok: true, attempts: 2 });
    expect(attempts).toBe(2);
  });

  test("surfaces non-retryable failures as SDKError", async () => {
    const failingFetch = (() =>
      Promise.resolve(
        new Response(JSON.stringify({ message: "nope" }), {
          status: 404,
          headers: { "content-type": "application/json" },
        }),
      )) as unknown as typeof fetch;
    const failing = createClient({ endpoint: baseUrl, fetch: failingFetch });
    const error = await failing
      .request("GetImageRecipe", { params: { imageRecipeArn: "arn:missing" } })
      .catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(SDKError);
    expect((error as SDKError).status).toBe(404);
    expect((error as SDKError).operationId).toBe("GetImageRecipe");
  });
});

describe("MCP tools", () => {
  test("builds one tool per endpoint with a Zod schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
  });

  test("generates required path and query parameters from the OpenAPI row", () => {
    const tool = MCP_TOOLS.find((item) => item.name === "DeleteImage");
    expect(tool).toBeDefined();
    const schema = tool?.inputSchema;
    expect(schema?.safeParse({ params: {} }).success).toBe(false);
    expect(
      schema?.safeParse({ params: { imageBuildVersionArn: "arn:aws:imagebuilder:img" } }).success,
    ).toBe(true);
    expect(schema?.safeParse({ params: {}, extra: true }).success).toBe(false);
  });

  test("handler executes the request against a live mock server", async () => {
    const tools = createMcpTools({ endpoint: baseUrl });
    const tool = tools.find((item) => item.name === "ListTagsForResource");
    expect(tool).toBeDefined();
    const handler = tool?.handler;
    const result = await handler?.({ params: { resourceArn: "arn:aws:imagebuilder:resource" } });
    expect(result).toMatchObject({ tags: { team: "platform" } });
    expect(calls.at(-1)?.path).toBe("/tags/arn%3Aaws%3Aimagebuilder%3Aresource");
  });
});
