import { describe, expect, test } from "bun:test";
import { CloudDnsClient, SDK_ENDPOINTS, createClient, methodNameOf } from "../src/client";
import type { FetchLike } from "../src/client";

function okFetch(): FetchLike {
  return async () =>
    new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
}

describe("generated method names", () => {
  test("camelCase the operation id tail", () => {
    expect(methodNameOf("dns.projects.get")).toBe("projectsGet");
    expect(methodNameOf("dns.managedZones.list")).toBe("managedZonesList");
    expect(methodNameOf("dns.managedZoneOperations.get")).toBe("managedZoneOperationsGet");
    expect(methodNameOf("dns.resourceRecordSets.patch")).toBe("resourceRecordSetsPatch");
    expect(methodNameOf("dns.responsePolicyRules.testIamPermissions")).toBe(
      "responsePolicyRulesTestIamPermissions"
    );
  });

  test("every endpoint row yields a unique, callable method", () => {
    const client = createClient({ fetch: okFetch() });
    const names = SDK_ENDPOINTS.map((entry) => methodNameOf(entry.operationId));
    expect(new Set(names).size).toBe(names.length);
    for (const name of names) {
      expect(typeof client[name]).toBe("function");
    }
    expect(new CloudDnsClient({ fetch: okFetch() })).toBeTruthy();
  });
});
