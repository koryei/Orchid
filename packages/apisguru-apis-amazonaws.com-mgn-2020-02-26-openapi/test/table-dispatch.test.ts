import { describe, expect, test } from "bun:test";
import { MgnClient, SDK_ENDPOINTS, createClient, type EndpointSpec, type JsonObject } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";
import { TokenManager, bearerHeader } from "../src/auth";
import {
  DEFAULT_MAX_RETRIES,
  DEFAULT_TIMEOUT_MS,
  RETRYABLE_STATUS,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-mgn-2020-02-26-openapi/transport";
import { TokenManager as CoreTokenManager } from "@factory/core/kits/apisguru-apis-amazonaws.com-mgn-2020-02-26-openapi/auth";
import { assertBoundedInput } from "@factory/core/kits/apisguru-apis-amazonaws.com-mgn-2020-02-26-openapi/hardening";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

function recordingFetch(): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({
      url,
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return new Response("{}", { status: 200 });
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

const RESOURCE_ARN = "arn:aws:mgn:us-east-1:123456789012:source-server/s-1234567890abcdef0";

/** Positional arguments for one operation, inferred from its method and path. */
function argsFor(endpoint: EndpointSpec): unknown[] {
  if (endpoint.path.includes("#tagKeys")) {
    return [RESOURCE_ARN, ["env"], undefined];
  }
  if (endpoint.path.includes("{")) {
    return endpoint.method === "GET" ? [RESOURCE_ARN, undefined] : [RESOURCE_ARN, {}, undefined];
  }
  if (endpoint.operationId === "InitializeService") {
    return [undefined];
  }
  if (endpoint.method === "GET") {
    return [{ maxResults: 1 }, undefined];
  }
  return [{ sourceServerID: "s-1234567890abcdef0" }, undefined, undefined];
}

function methodOf(client: MgnClient, operationId: string): (...args: unknown[]) => Promise<unknown> {
  const name = operationId.charAt(0).toLowerCase() + operationId.slice(1);
  const fn = (client as unknown as Record<string, unknown>)[name];
  if (typeof fn !== "function") {
    throw new Error(`missing method ${name}`);
  }
  return (fn as (...args: unknown[]) => Promise<unknown>).bind(client);
}

describe("table-driven dispatch", () => {
  test("every SDK endpoint dispatches to its own method and path", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new MgnClient({ fetch, maxRetries: 0 });

    for (const endpoint of SDK_ENDPOINTS) {
      await methodOf(client, endpoint.operationId)(...argsFor(endpoint));
    }

    expect(calls).toHaveLength(SDK_ENDPOINTS.length);
    SDK_ENDPOINTS.forEach((endpoint, index) => {
      const call = calls[index];
      if (call === undefined) {
        throw new Error(`no call recorded for ${endpoint.operationId}`);
      }
      expect(call.method).toBe(endpoint.method);
      const url = new URL(call.url);
      const literal = endpoint.path.split("#")[0]?.split("{")[0] ?? "";
      expect(url.pathname.startsWith(literal)).toBe(true);
      expect(url.origin).toBe("https://mgn.us-east-1.amazonaws.com");
    });
  });

  test("path parameters are encoded into exactly one segment", async () => {
    const { fetch, calls } = recordingFetch();
    const client = createClient({ fetch });

    await client.listTagsForResource(RESOURCE_ARN);

    const call = calls[0];
    if (call === undefined) {
      throw new Error("no call recorded");
    }
    expect(new URL(call.url).pathname).toBe(`/tags/${encodeURIComponent(RESOURCE_ARN)}`);
    expect(call.body).toBeUndefined();
  });

  test("body operations send the payload and query operations do not", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new MgnClient({ fetch });

    await client.createApplication({ name: "app-1" }, { maxResults: 2 });
    await client.describeVcenterClients({ maxResults: 3 });

    const first = calls[0];
    const second = calls[1];
    if (first === undefined || second === undefined) {
      throw new Error("expected two calls");
    }
    expect(new URL(first.url).searchParams.get("maxResults")).toBe("2");
    expect((JSON.parse(first.body ?? "{}") as JsonObject).name).toBe("app-1");
    expect(second.body).toBeUndefined();
    expect(new URL(second.url).searchParams.get("maxResults")).toBe("3");
  });

  test("the transport retries only the transient statuses", async () => {
    for (const status of [429, 500, 502, 503, 504]) {
      expect(RETRYABLE_STATUS.has(status)).toBe(true);
    }
    for (const status of [400, 401, 403, 404, 409]) {
      expect(RETRYABLE_STATUS.has(status)).toBe(false);
    }
    expect(DEFAULT_MAX_RETRIES).toBe(2);
    expect(DEFAULT_TIMEOUT_MS).toBe(15_000);
  });
});

describe("shared kit identity", () => {
  test("the package re-exports the @factory/core implementation, not a copy", () => {
    expect(TokenManager).toBe(CoreTokenManager);
    expect(bearerHeader("abc")).toEqual({ Authorization: "Bearer abc" });
    const hostile = JSON.parse('{"__proto__": {"polluted": true}}') as unknown;
    expect(() => assertBoundedInput(hostile)).toThrow(/prototype-polluting/);
  });

  test("the MCP tool surface stays one tool per endpoint", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const names = new Set(MCP_TOOLS.map((tool) => tool.name));
    expect(names.size).toBe(MCP_TOOLS.length);
    expect(new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId))).toEqual(names);
  });
});
