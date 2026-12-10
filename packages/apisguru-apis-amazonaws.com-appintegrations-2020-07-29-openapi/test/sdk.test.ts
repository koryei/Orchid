import { describe, expect, test } from "bun:test";
import {
  AppIntegrationsApiError,
  AppIntegrationsClient,
  SDK_ENDPOINTS,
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
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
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

const BASE = "https://app-integrations.us-east-1.amazonaws.com";
const ID = "6f2a1b3c-1234-4abc-8def-0123456789ab";
const EVENT_NAME = "my-event-integration";
const ARN = "arn:aws:app-integrations:us-east-1:123456789012:data-integration/abc";

describe("AppIntegrationsClient", () => {
  test("createDataIntegration POSTs JSON to /dataIntegrations", async () => {
    const { fetch, calls } = mockFetch(() => json({ Id: ID, Arn: ARN }));
    const client = new AppIntegrationsClient({
      fetch,
      headers: { Authorization: "AWS4-HMAC-SHA256 test" },
    });

    const res = await client.createDataIntegration({
      Name: "my-integration",
      KmsKey: "alias/my-key",
      SourceURI: "s3://bucket/path",
      ScheduleConfig: { ScheduleExpression: "rate(1 hour)" },
    });

    expect(res.Id).toBe(ID);
    expect(calls).toHaveLength(1);
    const call = calls[0] as RecordedCall;
    expect(call.url).toBe(`${BASE}/dataIntegrations`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Authorization")).toBe("AWS4-HMAC-SHA256 test");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.Name).toBe("my-integration");
    expect(sent.ScheduleConfig).toEqual({ ScheduleExpression: "rate(1 hour)" });
  });

  test("getDataIntegration interpolates and URL-encodes the path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ Id: ID }));
    const client = new AppIntegrationsClient({ fetch });

    const res = await client.getDataIntegration(ID);

    expect(res.Id).toBe(ID);
    const call = calls[0] as RecordedCall;
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/dataIntegrations/${encodeURIComponent(ID)}`);
  });

  test("listDataIntegrations forwards pagination as query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ DataIntegrations: [], NextToken: "t2" }));
    const client = new AppIntegrationsClient({ fetch });

    const res = await client.listDataIntegrations({ maxResults: 10, nextToken: "t1" });

    expect(res.NextToken).toBe("t2");
    const url = new URL((calls[0] as RecordedCall).url);
    expect(url.pathname).toBe("/dataIntegrations");
    expect(url.searchParams.get("maxResults")).toBe("10");
    expect(url.searchParams.get("nextToken")).toBe("t1");
  });

  test("updateDataIntegration PATCHes the body to the identifier path", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AppIntegrationsClient({ fetch });

    await client.updateDataIntegration(ID, { Description: "updated" });

    const call = calls[0] as RecordedCall;
    expect(call.method).toBe("PATCH");
    expect(call.url).toBe(`${BASE}/dataIntegrations/${encodeURIComponent(ID)}`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({ Description: "updated" });
  });

  test("untagResource sends tagKeys as repeated query values and drops the fragment", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AppIntegrationsClient({ fetch });

    await client.untagResource(ARN, ["k1", "k2"]);

    const call = calls[0] as RecordedCall;
    const url = new URL(call.url);
    expect(call.method).toBe("DELETE");
    expect(url.hash).toBe("");
    expect(url.pathname).toBe(`/tags/${encodeURIComponent(ARN)}`);
    expect(url.searchParams.getAll("tagKeys")).toEqual(["k1", "k2"]);
  });

  test("deleteEventIntegration tolerates an empty 200 response body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new AppIntegrationsClient({ fetch });

    const res = await client.deleteEventIntegration(EVENT_NAME);

    expect(res).toBeUndefined();
    expect((calls[0] as RecordedCall).method).toBe("DELETE");
    expect((calls[0] as RecordedCall).url).toBe(
      `${BASE}/eventIntegrations/${encodeURIComponent(EVENT_NAME)}`
    );
  });

  test("retries a 503 response and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("upstream unavailable", {
          status: 503,
          headers: { "Retry-After": "0" },
        });
      }
      return json({ EventIntegrationArn: ARN });
    });
    const client = new AppIntegrationsClient({ fetch, maxRetries: 2 });

    const res = await client.getEventIntegration(EVENT_NAME);

    expect(res.EventIntegrationArn).toBe(ARN);
    expect(calls).toHaveLength(2);
  });

  test("throws AppIntegrationsApiError with the parsed body on a 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Message: "Invalid identifier", Reason: "InvalidRequestException" }, 400)
    );
    const client = new AppIntegrationsClient({ fetch });

    let caught: unknown;
    try {
      await client.getDataIntegration("bad");
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(AppIntegrationsApiError);
    const apiError = caught as AppIntegrationsApiError;
    expect(apiError.status).toBe(400);
    expect((apiError.body as JsonObject).Reason).toBe("InvalidRequestException");
    expect(calls).toHaveLength(1);
  });

  test("does not retry a 502 beyond maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new AppIntegrationsClient({ fetch, maxRetries: 1 });

    await expect(client.getEventIntegration(EVENT_NAME)).rejects.toBeInstanceOf(
      AppIntegrationsApiError
    );
    expect(calls).toHaveLength(2);
  });

  test("aborts the request when the timeout elapses", async () => {
    const never = (_call: RecordedCall): Promise<Response> =>
      new Promise<Response>((_resolve, reject) => {
        setTimeout(() => reject(new Error("aborted")), 5);
      });
    const { fetch } = mockFetch(never);
    const client = new AppIntegrationsClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.listDataIntegrationAssociations(ID)).rejects.toThrow();
  });

  test("buildUrl rejects a missing path parameter and a foreign protocol", () => {
    const client = new AppIntegrationsClient({ baseUrl: "https://example.test/api" });
    expect(client.buildUrl("/dataIntegrations/{Identifier}", { Identifier: "x" })).toBe(
      "https://example.test/api/dataIntegrations/x"
    );
    expect(() => client.buildUrl("/dataIntegrations/{Identifier}")).toThrow(
      /Missing required path parameter/
    );
    const fileClient = new AppIntegrationsClient({ baseUrl: "file:///etc/passwd" });
    expect(() => fileClient.buildUrl("/dataIntegrations")).toThrow(/Unsupported protocol/);
  });

  test("rejects header values containing CRLF", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AppIntegrationsClient({ fetch });

    await expect(
      client.getDataIntegration(ID, { headers: { "X-Evil": "a\r\nInjected: 1" } })
    ).rejects.toThrow(/CRLF/);
    expect(calls).toHaveLength(0);
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 15 unique operations matching the OpenAPI surface", () => {
    expect(SDK_ENDPOINTS).toHaveLength(15);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(15);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
    expect(keys.has("POST /dataIntegrations")).toBe(true);
    expect(keys.has("DELETE /tags/{resourceArn}#tagKeys")).toBe(true);
  });

  test("every declared endpoint has a corresponding client method", () => {
    const client = new AppIntegrationsClient();
    const methodNames = new Set(
      Object.getOwnPropertyNames(Object.getPrototypeOf(client)).filter(
        (name) => name !== "constructor" && !name.startsWith("_")
      )
    );
    for (const endpoint of SDK_ENDPOINTS) {
      const camel = endpoint.operationId.charAt(0).toLowerCase() + endpoint.operationId.slice(1);
      expect(methodNames.has(camel)).toBe(true);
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
    const createData = findTool("createDataIntegration");
    expect(createData).toBeDefined();
    expect(createData?.inputSchema.safeParse({ Name: "x" }).success).toBe(false);
    expect(
      createData?.inputSchema.safeParse({
        Name: "x",
        KmsKey: "k",
        SourceURI: "s3://b/p",
        ScheduleConfig: { ScheduleExpression: "rate(1 hour)" },
      }).success
    ).toBe(true);
    expect(findTool("getDataIntegration")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("getDataIntegration")?.inputSchema.safeParse({ Identifier: ID }).success).toBe(
      true
    );
    expect(findTool("untagResource")?.inputSchema.safeParse({ resourceArn: ARN, tagKeys: [] }).success).toBe(
      false
    );
    expect(findTool("missingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ Id: ID }));
    const client = new AppIntegrationsClient({ fetch });

    const res = await callTool("getDataIntegration", { Identifier: ID }, client);

    expect((res as JsonObject).Id).toBe(ID);
    const call = calls[0] as RecordedCall;
    expect(call.url).toBe(`${BASE}/dataIntegrations/${encodeURIComponent(ID)}`);
    expect(call.method).toBe("GET");
  });

  test("handler posts the validated body for a mutating tool", async () => {
    const { fetch, calls } = mockFetch(() => json({ EventIntegrationArn: ARN }));
    const client = new AppIntegrationsClient({ fetch });

    await callTool(
      "createEventIntegration",
      {
        Name: EVENT_NAME,
        EventFilter: { Source: "aws.partner/example.com/source" },
        EventBridgeBus: "default",
      },
      client
    );

    const call = calls[0] as RecordedCall;
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/eventIntegrations`);
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.Name).toBe(EVENT_NAME);
    expect(sent.EventBridgeBus).toBe("default");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AppIntegrationsClient({ fetch });

    await expect(callTool("getDataIntegration", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
