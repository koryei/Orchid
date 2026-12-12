/**
 * Endpoint table of the AWS Directory Service API (2015-04-16).
 *
 * One compact row per operation: method, path template and operation id. The
 * SDK manifest, the SDK methods and the MCP tools are all derived from it.
 */
import type { EndpointSpec } from "./client";

/** `X-Amz-Target` prefix of the service. */
export const SERVICE_TARGET_PREFIX = "DirectoryService_20150416";

/** Path of one operation, including its `X-Amz-Target` selector. */
export function operationPath(operationId: string): string {
  return `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${operationId}`;
}

/** One compact endpoint row: method, path template and operation identifier. */
export type Route = readonly [method: string, path: string, operationId: string];

/** Every operation of the OpenAPI document, in specification order. */
export const ROUTES: readonly Route[] = [
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.AcceptSharedDirectory", "AcceptSharedDirectory"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.AddIpRoutes", "AddIpRoutes"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.AddRegion", "AddRegion"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.AddTagsToResource", "AddTagsToResource"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.CancelSchemaExtension", "CancelSchemaExtension"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.ConnectDirectory", "ConnectDirectory"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.CreateAlias", "CreateAlias"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.CreateComputer", "CreateComputer"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.CreateConditionalForwarder", "CreateConditionalForwarder"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.CreateDirectory", "CreateDirectory"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.CreateLogSubscription", "CreateLogSubscription"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.CreateMicrosoftAD", "CreateMicrosoftAD"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.CreateSnapshot", "CreateSnapshot"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.CreateTrust", "CreateTrust"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.DeleteConditionalForwarder", "DeleteConditionalForwarder"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.DeleteDirectory", "DeleteDirectory"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.DeleteLogSubscription", "DeleteLogSubscription"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.DeleteSnapshot", "DeleteSnapshot"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.DeleteTrust", "DeleteTrust"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.DeregisterCertificate", "DeregisterCertificate"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.DeregisterEventTopic", "DeregisterEventTopic"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.DescribeCertificate", "DescribeCertificate"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.DescribeClientAuthenticationSettings", "DescribeClientAuthenticationSettings"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.DescribeConditionalForwarders", "DescribeConditionalForwarders"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.DescribeDirectories", "DescribeDirectories"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.DescribeDomainControllers", "DescribeDomainControllers"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.DescribeEventTopics", "DescribeEventTopics"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.DescribeLDAPSSettings", "DescribeLDAPSSettings"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.DescribeRegions", "DescribeRegions"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.DescribeSettings", "DescribeSettings"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.DescribeSharedDirectories", "DescribeSharedDirectories"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.DescribeSnapshots", "DescribeSnapshots"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.DescribeTrusts", "DescribeTrusts"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.DescribeUpdateDirectory", "DescribeUpdateDirectory"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.DisableClientAuthentication", "DisableClientAuthentication"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.DisableLDAPS", "DisableLDAPS"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.DisableRadius", "DisableRadius"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.DisableSso", "DisableSso"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.EnableClientAuthentication", "EnableClientAuthentication"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.EnableLDAPS", "EnableLDAPS"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.EnableRadius", "EnableRadius"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.EnableSso", "EnableSso"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.GetDirectoryLimits", "GetDirectoryLimits"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.GetSnapshotLimits", "GetSnapshotLimits"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.ListCertificates", "ListCertificates"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.ListIpRoutes", "ListIpRoutes"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.ListLogSubscriptions", "ListLogSubscriptions"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.ListSchemaExtensions", "ListSchemaExtensions"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.ListTagsForResource", "ListTagsForResource"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.RegisterCertificate", "RegisterCertificate"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.RegisterEventTopic", "RegisterEventTopic"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.RejectSharedDirectory", "RejectSharedDirectory"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.RemoveIpRoutes", "RemoveIpRoutes"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.RemoveRegion", "RemoveRegion"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.RemoveTagsFromResource", "RemoveTagsFromResource"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.ResetUserPassword", "ResetUserPassword"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.RestoreFromSnapshot", "RestoreFromSnapshot"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.ShareDirectory", "ShareDirectory"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.StartSchemaExtension", "StartSchemaExtension"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.UnshareDirectory", "UnshareDirectory"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.UpdateConditionalForwarder", "UpdateConditionalForwarder"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.UpdateDirectorySetup", "UpdateDirectorySetup"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.UpdateNumberOfDomainControllers", "UpdateNumberOfDomainControllers"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.UpdateRadius", "UpdateRadius"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.UpdateSettings", "UpdateSettings"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.UpdateTrust", "UpdateTrust"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.VerifyTrust", "VerifyTrust"],
];

/** Operation identifiers in specification order. */
export const OPERATION_IDS: readonly string[] = ROUTES.map(([, , operationId]) => operationId);

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Operations whose request carries no parameters at all. */
export const BARE_OPERATIONS: ReadonlySet<string> = new Set(["GetDirectoryLimits"]);
