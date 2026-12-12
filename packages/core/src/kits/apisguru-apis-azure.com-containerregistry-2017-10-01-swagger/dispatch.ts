/**
 * SDK method surface of the Azure Container Registry client.
 *
 * One call is described by its table row plus positional arguments:
 * `rowArguments` splits them into path values, body, subscription id and
 * per-call options, and `renderPath` fills the path template from them. The
 * client class therefore stays a thin table loop instead of one hand-written
 * method per operation.
 */
import { segment, type RequestOptions } from "./transport";
import { pathArgs } from "./registry";
import type { Row } from "./rows";

/** Path parameter values, body and options taken from one call's arguments. */
export interface RowArguments {
  readonly values: Readonly<Record<string, string>>;
  readonly body: unknown;
  readonly subscriptionId: string | undefined;
  readonly options: RequestOptions;
}

/** Splits positional call arguments into path values, body, subscription and options. */
export function rowArguments(row: Row, args: readonly unknown[]): RowArguments {
  const { positional, hasSubscription } = pathArgs(row.path);
  const values: Record<string, string> = {};
  let cursor = 0;
  for (const name of positional) {
    const value = args[cursor++];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    values[name] = String(value);
  }
  const body = row.body === undefined || row.body.length === 0 ? undefined : args[cursor++];
  const subscriptionId = hasSubscription ? (args[cursor++] as string | undefined) : undefined;
  const options = (args[cursor] ?? {}) as RequestOptions;
  return { values, body, subscriptionId, options };
}

/** Fills a path template; the subscription placeholder is resolved by the caller. */
export function renderPath(
  template: string,
  subscription: string,
  values: Readonly<Record<string, string>>
): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) =>
    name === "subscriptionId" ? subscription : segment(values[name] ?? "")
  );
}
