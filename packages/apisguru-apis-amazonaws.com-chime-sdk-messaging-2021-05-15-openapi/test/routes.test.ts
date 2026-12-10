import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  ChimeMessagingClient,
  SDK_ENDPOINTS,
  buildRequestPath,
  createClient,
  type EndpointSpec,
} from "../src/client";

const BASE = "https://messaging-chime.us-east-1.amazonaws.com";

const CHANNEL_ARN = "arn:aws:chime:us-east-1:123456789012:app-instance/abc/channel/xyz";

const PATH_VALUES: Record<string, string> = {
  channelArn: CHANNEL_ARN,
  memberArn: "arn:aws:chime:us-east-1:123456789012:app-instance/abc/user/u1",
  messageId: "msg-12345",
  channelFlowArn: "arn:aws:chime:us-east-1:123456789012:app-instance/abc/channel-flow/f1",
  channelModeratorArn: "arn:aws:chime:us-east-1:123456789012:app-instance/abc/user/mod1",
  appInstanceArn: "arn:aws:chime:us-east-1:123456789012:app-instance/abc",
};

/** Operation ids whose OpenAPI operation accepts a JSON request body. */
const BODY_OPERATIONS = new Set(
  readFileSync(join(import.meta.dir, "route-check.txt"), "utf8")
    .split(/\r?\n/)
    .map((line) => line.replace(/#.*$/, "").trim())
    .filter(Boolean)
);

interface Recorded {
  url: string;
  method: string;
}

function recordingFetch(calls: Recorded[]): typeof globalThis.fetch {
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url,
      method: init?.method ?? "GET",
    });
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return impl as typeof globalThis.fetch;
}

function methodName(operationId: string): string {
  return operationId.charAt(0).toLowerCase() + operationId.slice(1);
}

function templateNames(endpoint: EndpointSpec): string[] {
  const path = endpoint.path.split("#")[0] ?? "";
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
}

describe("route table", () => {
  test("every endpoint operation id maps to a same-named client method that hits its route", async () => {
    expect(SDK_ENDPOINTS).toHaveLength(51);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.operationId)).size).toBe(SDK_ENDPOINTS.length);
    expect(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).size).toBe(
      SDK_ENDPOINTS.length
    );

    for (const endpoint of SDK_ENDPOINTS) {
      const calls: Recorded[] = [];
      const client = new ChimeMessagingClient({ fetch: recordingFetch(calls) });
      const candidate = (client as unknown as Record<string, unknown>)[
        methodName(endpoint.operationId)
      ];
      if (typeof candidate !== "function") {
        throw new Error(`missing client method for ${endpoint.operationId}`);
      }
      const fn = (candidate as (...args: unknown[]) => Promise<unknown>).bind(client);

      const pathParams = templateNames(endpoint);
      const values = pathParams.map((param) => PATH_VALUES[param] ?? "");
      const args: unknown[] = [...values];
      const query: Record<string, string> =
        endpoint.operationId === "ListTagsForResource" ? { arn: CHANNEL_ARN } : {};
      if (endpoint.operationId === "ListTagsForResource") {
        args.push(CHANNEL_ARN);
      } else if (BODY_OPERATIONS.has(endpoint.operationId)) {
        args.push({});
      }
      args.push({});

      await fn(...args);

      expect(calls).toHaveLength(1);
      const call = calls[0]!;
      expect(call.method).toBe(endpoint.method);
      const params = Object.fromEntries(pathParams.map((p, i) => [p, values[i] ?? ""]));
      expect(call.url).toBe(`${BASE}${buildRequestPath(endpoint.path, params, query)}`);
    }
  });

  test("call resolves a route by index and fills placeholders in order", async () => {
    const calls: Recorded[] = [];
    const client = createClient({ fetch: recordingFetch(calls) });
    await client.call(12, {}, CHANNEL_ARN);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(`${BASE}/channels/${encodeURIComponent(CHANNEL_ARN)}`);
  });
});
