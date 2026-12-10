/**
 * Compatibility entry point re-exporting the subscription scoping helpers.
 *
 * `src/subscription.ts` owns the implementation; this module keeps the
 * historical import path working for consumers of the package.
 */
export { withSubscription } from "./subscription";
