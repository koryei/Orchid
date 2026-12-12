/**
 * Installs the generated operation methods on `TrainingClient`.
 *
 * The class keeps the transport concerns; every endpoint method is generated
 * from the operation table, and this module merges their signatures into the
 * class type and installs their implementations on its prototype.
 */
import { TrainingClient } from "./client";
import { installOperations } from "./operations";
import type { TrainingClientOperations } from "./operation-types";

declare module "./client" {
  interface TrainingClient extends TrainingClientOperations {}
}

installOperations(TrainingClient.prototype);

export { DEFAULT_BASE_URL, TrainingClient, createClient } from "./client";
export type { OperationQuery } from "./operation-types";
