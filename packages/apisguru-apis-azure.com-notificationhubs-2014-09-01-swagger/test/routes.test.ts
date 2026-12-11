import { describe, expect, test } from "bun:test";
import { OrchidClient, SDK_ENDPOINTS } from "../src/client";

describe("compact route table", () => {
  test("expands every template parameter in the manifest", () => {
    const templates = SDK_ENDPOINTS.map((endpoint) => endpoint.path).join(" ");
    expect(templates).toContain("{subscriptionId}");
    expect(templates).toContain("{resourceGroupName}");
    expect(templates).toContain("{namespaceName}");
    expect(templates).toContain("{notificationHubName}");
    expect(templates).toContain("{authorizationRuleName}");
  });

  test("expands a full namespace rule path", async () => {
    const seen: string[] = [];
    const client = new OrchidClient({
      fetch: async (input) => {
        seen.push(new URL(String(input)).pathname);
        return new Response(JSON.stringify({ value: [] }), { status: 200 });
      },
    });
    await client.namespacesListKeys({
      subscriptionId: "s",
      resourceGroupName: "rg",
      namespaceName: "ns",
      authorizationRuleName: "rule",
    });
    expect(seen[0]).toBe(
      "/subscriptions/s/resourceGroups/rg/providers/Microsoft.NotificationHubs/namespaces/ns" +
        "/AuthorizationRules/rule/listKeys"
    );
  });

  test("expands a full notification hub path", async () => {
    const seen: string[] = [];
    const client = new OrchidClient({
      fetch: async (input) => {
        seen.push(new URL(String(input)).pathname);
        return new Response(null, { status: 204 });
      },
    });
    await client.notificationHubsDelete({
      subscriptionId: "s",
      resourceGroupName: "rg",
      namespaceName: "ns",
      notificationHubName: "hub",
    });
    expect(seen[0]).toBe(
      "/subscriptions/s/resourceGroups/rg/providers/Microsoft.NotificationHubs/namespaces/ns" +
        "/notificationHubs/hub"
    );
  });
});
