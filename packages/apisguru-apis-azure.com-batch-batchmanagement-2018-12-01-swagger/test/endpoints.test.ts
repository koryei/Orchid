import { describe, expect, test } from "bun:test";
import { OrchidClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";

interface Call {
  method: string;
  pathname: string;
}

const PARAMS: Record<string, string> = {
  subscriptionId: "subid",
  resourceGroupName: "rg",
  accountName: "acct",
  applicationName: "app",
  versionName: "1.0",
  certificateName: "SHA1-abcde",
  poolName: "pool1",
  locationName: "japaneast",
};

/** `BatchAccount_GetKeys` becomes `batchAccountGetKeys`. */
function methodName(operationId: string): string {
  const [group = "", action = ""] = operationId.split("_");
  return `${group.charAt(0).toLowerCase()}${group.slice(1)}${action}`;
}

/** Expected on-the-wire path: every placeholder replaced by its encoded value. */
function expectedPath(template: string): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => encodeURIComponent(PARAMS[key] ?? ""));
}

function recorder(calls: Call[]): FetchLike {
  return async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ method: init?.method ?? "GET", pathname: url.pathname });
    return new Response(JSON.stringify({ ok: true }), { headers: { "Content-Type": "application/json" } });
  };
}

type Invoke = (params: Record<string, unknown>) => Promise<unknown>;

describe("every SDK method reaches its OpenAPI route", () => {
  for (const endpoint of SDK_ENDPOINTS) {
    test(`${endpoint.method} ${endpoint.operationId}`, async () => {
      const calls: Call[] = [];
      const client = new OrchidClient({ fetch: recorder(calls), subscriptionId: PARAMS["subscriptionId"] });
      const methods = client as unknown as Record<string, Invoke | undefined>;
      const name = methodName(endpoint.operationId);
      const invoke = methods[name];
      if (invoke === undefined) {
        throw new Error(`missing SDK method ${name} for ${endpoint.operationId}`);
      }
      await invoke.call(client, { ...PARAMS, body: { name: "x" } });
      expect(calls.map((call) => `${call.method} ${call.pathname}`)).toEqual([
        `${endpoint.method} ${expectedPath(endpoint.path)}`,
      ]);
    });
  }
});
