/**
 * Zero-dependency TypeScript SDK for the Azure Migrate V2 API.
 *
 * The request pipeline, the operation table and the hardening helpers live in
 * `@factory/core`; this module re-exports them and declares the typed method
 * surface generated from the table.
 */
import {
  OrchidClient as CoreOrchidClient,
  createClient as createCoreClient,
} from "@factory/core/kits/apisguru-apis-azure.com-migrate-2019-10-01-swagger/client";
import type {
  AssessmentParams,
  ClientOptions,
  GroupParams,
  HyperVCollectorParams,
  ProjectParams,
  RequestOptions,
  VMwareCollectorParams,
} from "@factory/core/kits/apisguru-apis-azure.com-migrate-2019-10-01-swagger/options";
import type {
  Assessment,
  AssessmentOptions,
  AssessmentOptionsResultList,
  AssessmentResultList,
  AssessedMachine,
  AssessedMachineResultList,
  DownloadUrl,
  Group,
  GroupResultList,
  HyperVCollector,
  HyperVCollectorList,
  Machine,
  MachineResultList,
  OperationResultList,
  Project,
  ProjectResultList,
  UpdateGroupBody,
  VMwareCollector,
  VMwareCollectorList,
} from "@factory/core/kits/apisguru-apis-azure.com-migrate-2019-10-01-swagger/models-all";

/** Typed surface of the generated methods (one per OpenAPI operation). */
export interface OrchidMethods {
  listOperations(options?: RequestOptions): Promise<OperationResultList>;
  listProjectsBySubscription(options?: RequestOptions): Promise<ProjectResultList>;
  listAssessmentsByProject(params: ProjectParams, options?: RequestOptions): Promise<AssessmentResultList>;
  listGroups(params: ProjectParams, options?: RequestOptions): Promise<GroupResultList>;
  deleteGroup(params: GroupParams, options?: RequestOptions): Promise<void>;
  getGroup(params: GroupParams, options?: RequestOptions): Promise<Group>;
  createGroup(params: GroupParams, body: Group, options?: RequestOptions): Promise<Group>;
  listAssessmentsByGroup(params: GroupParams, options?: RequestOptions): Promise<AssessmentResultList>;
  deleteAssessment(params: AssessmentParams, options?: RequestOptions): Promise<void>;
  getAssessment(params: AssessmentParams, options?: RequestOptions): Promise<Assessment>;
  createAssessment(params: AssessmentParams, body: Assessment, options?: RequestOptions): Promise<Assessment>;
  listAssessedMachines(params: AssessmentParams, options?: RequestOptions): Promise<AssessedMachineResultList>;
  getAssessedMachine(
    params: AssessmentParams & { readonly assessedMachineName: string },
    options?: RequestOptions
  ): Promise<AssessedMachine>;
  getAssessmentReportDownloadUrl(params: AssessmentParams, options?: RequestOptions): Promise<DownloadUrl>;
  updateGroupMachines(params: GroupParams, body: UpdateGroupBody, options?: RequestOptions): Promise<Group>;
  listHyperVCollectors(params: ProjectParams, options?: RequestOptions): Promise<HyperVCollectorList>;
  deleteHyperVCollector(params: HyperVCollectorParams, options?: RequestOptions): Promise<void>;
  getHyperVCollector(params: HyperVCollectorParams, options?: RequestOptions): Promise<HyperVCollector>;
  createHyperVCollector(
    params: HyperVCollectorParams,
    body: HyperVCollector,
    options?: RequestOptions
  ): Promise<HyperVCollector>;
  listMachines(params: ProjectParams, options?: RequestOptions): Promise<MachineResultList>;
  getMachine(params: ProjectParams & { readonly machineName: string }, options?: RequestOptions): Promise<Machine>;
  listVMwareCollectors(params: ProjectParams, options?: RequestOptions): Promise<VMwareCollectorList>;
  deleteVMwareCollector(params: VMwareCollectorParams, options?: RequestOptions): Promise<void>;
  getVMwareCollector(params: VMwareCollectorParams, options?: RequestOptions): Promise<VMwareCollector>;
  createVMwareCollector(
    params: VMwareCollectorParams,
    body: VMwareCollector,
    options?: RequestOptions
  ): Promise<VMwareCollector>;
  listProjects(params: { readonly resourceGroupName: string }, options?: RequestOptions): Promise<ProjectResultList>;
  deleteProject(params: ProjectParams, options?: RequestOptions): Promise<void>;
  getProject(params: ProjectParams, options?: RequestOptions): Promise<Project>;
  updateProject(params: ProjectParams, body: Project, options?: RequestOptions): Promise<Project>;
  createProject(params: ProjectParams, body: Project, options?: RequestOptions): Promise<Project>;
  listAssessmentOptions(params: ProjectParams, options?: RequestOptions): Promise<AssessmentOptionsResultList>;
  getAssessmentOptions(
    params: ProjectParams & { readonly assessmentOptionsName: string },
    options?: RequestOptions
  ): Promise<AssessmentOptions>;
}

/** Client type: the shared table-driven client plus the generated methods. */
export type OrchidClient = CoreOrchidClient & OrchidMethods;

/** Constructor of the table-driven client, typed with the generated surface. */
export const OrchidClient = CoreOrchidClient as unknown as new (options?: ClientOptions) => OrchidClient;

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return createCoreClient(options) as OrchidClient;
}

export {
  ApiError,
  isUnsafeKey,
  redactSecrets,
  stripUnsafeKeys,
} from "@factory/core/kits/apisguru-apis-azure.com-migrate-2019-10-01-swagger/security";
export { SDK_ENDPOINTS } from "@factory/core/kits/apisguru-apis-azure.com-migrate-2019-10-01-swagger/table";
export type {
  Assessment,
  AssessmentOptions,
  AssessmentOptionsProperties,
  AssessmentOptionsResultList,
  AssessmentProperties,
  AssessmentResultList,
  AssessedDisk,
  AssessedMachine,
  AssessedMachineProperties,
  AssessedMachineResultList,
  AssessedNetworkAdapter,
  CloudError,
  CloudErrorBody,
  CollectorAgentProperties,
  CollectorBodyAgentSpnProperties,
  CollectorProperties,
  Disk,
  DownloadUrl,
  Group,
  GroupBodyProperties,
  GroupProperties,
  GroupResultList,
  HyperVCollector,
  HyperVCollectorList,
  Machine,
  MachineProperties,
  MachineResultList,
  NetworkAdapter,
  Operation,
  OperationDisplay,
  OperationResultList,
  Project,
  ProjectProperties,
  ProjectResultList,
  UpdateGroupBody,
  VMwareCollector,
  VMwareCollectorList,
  VmFamily,
  VmUptime,
} from "@factory/core/kits/apisguru-apis-azure.com-migrate-2019-10-01-swagger/models-all";
export type {
  AssessmentParams,
  ClientOptions,
  EndpointSpec,
  FetchLike,
  GroupParams,
  HyperVCollectorParams,
  PathValue,
  ProjectParams,
  QueryValue,
  RequestOptions,
  VMwareCollectorParams,
} from "@factory/core/kits/apisguru-apis-azure.com-migrate-2019-10-01-swagger/options";
