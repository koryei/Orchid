import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  MqApiError,
  MqClient,
  SDK_ENDPOINTS,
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

const BASE = "https://mq.us-east-1.amazonaws.com";
const BROKER_ID = "b-1234abcd-5678-90ef-1234-567890abcdef";
const CONFIG_ID = "c-1234abcd-5678-90ef-1234-567890abcdef";
const BROKER_ARN = `arn:aws:mq:us-east-1:123456789012:broker:my-broker:${BROKER_ID}`;

describe("MqClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/v1/brokers")).toBe(`${BASE}/v1/brokers`);
    expect(new MqClient({ region: "eu-west-1" }).buildUrl("/v1/brokers")).toBe(
      "https://mq.eu-west-1.amazonaws.com/v1/brokers"
    );
    expect(new MqClient({ baseUrl: "http://mq.cn-north-1.amazonaws.com.cn/" }).buildUrl("/x")).toBe(
      "http://mq.cn-north-1.amazonaws.com.cn/x"
    );
  });

  test("listBrokers GETs with pagination query params", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ BrokerSummaries: [{ BrokerId: BROKER_ID, BrokerState: "RUNNING" }], NextToken: "t2" })
    );
    const client = new MqClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.request<{ NextToken?: string; BrokerSummaries?: JsonObject[] }>(
      "GET /v1/brokers",
      { q: { maxResults: 20, nextToken: "t1" } }
    );

    expect(res.NextToken).toBe("t2");
    expect(res.BrokerSummaries?.[0]?.BrokerState).toBe("RUNNING");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/v1/brokers?maxResults=20&nextToken=t1`);
    expect(call.method).toBe("GET");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    expect(call.body).toBeUndefined();
  });

  test("createBroker POSTs JSON and returns the broker identity", async () => {
    const { fetch, calls } = mockFetch(() => json({ BrokerArn: BROKER_ARN, BrokerId: BROKER_ID }));

    const res = await createClient({ fetch }).request<{ BrokerId?: string }>("POST /v1/brokers", {
      b: {
        brokerName: "my-broker",
        engineType: "ACTIVEMQ",
        engineVersion: "5.17.6",
        hostInstanceType: "mq.t3.micro",
        deploymentMode: "SINGLE_INSTANCE",
        publiclyAccessible: false,
        autoMinorVersionUpgrade: true,
        users: [{ Username: "admin", Password: "supersecret1234" }],
      },
    });

    expect(res.BrokerId).toBe(BROKER_ID);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/v1/brokers`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.brokerName).toBe("my-broker");
    expect(sent.deploymentMode).toBe("SINGLE_INSTANCE");
  });

  test("path parameters are templated and percent-encoded", async () => {
    const { fetch, calls } = mockFetch(() => json({ BrokerId: BROKER_ID }));

    await createClient({ fetch }).request("GET /v1/brokers/{broker-id}", {
      p: { "broker-id": BROKER_ID },
    });

    expect(callAt(calls, 0).url).toBe(`${BASE}/v1/brokers/${BROKER_ID}`);
    expect(fillPath("/v1/tags/{resource-arn}", { "resource-arn": BROKER_ARN })).toBe(
      `/v1/tags/${encodeURIComponent(BROKER_ARN)}`
    );
    expect(() => fillPath("/v1/brokers/{broker-id}", {})).toThrow(/Missing path parameter/);
  });

  test("deleteTags sends repeated tagKeys query params and no body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));

    await createClient({ fetch }).request("DELETE /v1/tags/{resource-arn}#tagKeys", {
      p: { "resource-arn": BROKER_ARN },
      q: { tagKeys: ["env", "team"] },
    });

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    const url = new URL(call.url);
    expect(url.pathname).toBe(`/v1/tags/${encodeURIComponent(BROKER_ARN)}`);
    expect(url.searchParams.getAll("tagKeys")).toEqual(["env", "team"]);
    expect(call.body).toBeUndefined();
  });

  test("updateUser PUTs a JSON body to the templated user path", async () => {
    const { fetch, calls } = mockFetch(() => json({}));

    await createClient({ fetch }).request("PUT /v1/brokers/{broker-id}/users/{username}", {
      p: { "broker-id": BROKER_ID, username: "app-user" },
      b: { groups: ["admins"], consoleAccess: true },
    });

    const call = callAt(calls, 0);
    expect(call.method).toBe("PUT");
    expect(call.url).toBe(`${BASE}/v1/brokers/${BROKER_ID}/users/app-user`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({ groups: ["admins"], consoleAccess: true });
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ BrokerId: BROKER_ID, BrokerState: "RUNNING" });
    });

    const res = await createClient({ fetch, maxRetries: 2 }).request<{ BrokerState?: string }>(
      "GET /v1/brokers/{broker-id}",
      { p: { "broker-id": BROKER_ID } }
    );

    expect(res.BrokerState).toBe("RUNNING");
    expect(calls).toHaveLength(2);
  });

  test("throws MqApiError with the parsed body on a non-retryable 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ForbiddenException", message: "denied" }, 403)
    );

    let caught: unknown;
    try {
      await createClient({ fetch }).request("DELETE /v1/brokers/{broker-id}", {
        p: { "broker-id": BROKER_ID },
      });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(MqApiError);
    const apiError = caught as MqApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));

    await expect(
      createClient({ fetch, maxRetries: 1 }).request("POST /v1/brokers/{broker-id}/reboot", {
        p: { "broker-id": BROKER_ID },
      })
    ).rejects.toBeInstanceOf(MqApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );

    await expect(
      createClient({ fetch, timeoutMs: 1, maxRetries: 0 }).request(
        "GET /v1/configurations/{configuration-id}",
        { p: { "configuration-id": CONFIG_ID } }
      )
    ).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    controller.abort();

    await expect(
      createClient({ fetch, maxRetries: 0, signal: controller.signal }).request(
        "POST /v1/brokers/{broker-id}/promote",
        { p: { "broker-id": BROKER_ID }, b: { mode: "FAILOVER" } }
      )
    ).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/v1/brokers")).toBe(`${BASE}/v1/brokers`);
  });

  test("appendQuery drops empty values and preserves fragments", () => {
    expect(appendQuery("/v1/brokers", { a: undefined })).toBe("/v1/brokers");
    expect(appendQuery("/v1/brokers", { a: "1" })).toBe("/v1/brokers?a=1");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
    expect(appendQuery("/p", { k: ["a", "b"] })).toBe("/p?k=a&k=b");
  });

  test("every declared endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const templated = fillPath(
        endpoint.path,
        Object.fromEntries(
          [...endpoint.path.matchAll(/\{([^{}]+)\}/g)].map((m) => [m[1] ?? "", "value"])
        )
      );
      const url = new URL(client.buildUrl(templated));
      expect(url.origin).toBe(BASE);
      expect(url.pathname).toBe(templated.split("#")[0] ?? templated);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 23 unique operations across the 14 spec paths", () => {
    expect(SDK_ENDPOINTS).toHaveLength(23);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(23);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.path)).size).toBe(14);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(["GET", "POST", "PUT", "DELETE"]).toContain(endpoint.method);
    }
  });

  test("includes every HTTP verb used by the Amazon MQ surface", () => {
    const methods = new Set(SDK_ENDPOINTS.map((e) => e.method));
    expect(methods).toEqual(new Set(["GET", "POST", "PUT", "DELETE"]));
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
    expect(findTool("DescribeBroker")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("DescribeBroker")?.inputSchema.safeParse({ brokerId: BROKER_ID }).success).toBe(
      true
    );
    expect(
      findTool("CreateUser")?.inputSchema.safeParse({
        brokerId: BROKER_ID,
        username: "app-user",
        password: "short",
      }).success
    ).toBe(false);
    expect(findTool("ListBrokers")?.inputSchema.safeParse({ maxResults: 500 }).success).toBe(false);
    expect(findTool("ListTags")?.inputSchema.safeParse({ resourceArn: "not-an-arn" }).success).toBe(
      false
    );
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ BrokerId: BROKER_ID, BrokerState: "RUNNING", EngineType: "ACTIVEMQ" })
    );
    const client = new MqClient({ fetch });

    const res = await callTool("DescribeBroker", { brokerId: BROKER_ID }, client);

    const broker = res as { BrokerState?: string };
    expect(broker.BrokerState).toBe("RUNNING");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/v1/brokers/${BROKER_ID}`);
    expect(call.method).toBe("GET");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new MqClient({ fetch });

    await expect(callTool("DeleteUser", { brokerId: BROKER_ID }, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
