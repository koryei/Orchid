/** Subscription override helper for the MCP tools. */
import type { OrchidClient } from "./client";

/** Derive a client that targets a different Azure subscription while sharing transport. */
export function withSubscription(client: OrchidClient, subscriptionId: string | undefined): OrchidClient {
  if (subscriptionId === undefined || subscriptionId === client.subscriptionId) {
    return client;
  }
  return client.withSubscription(subscriptionId);
}
