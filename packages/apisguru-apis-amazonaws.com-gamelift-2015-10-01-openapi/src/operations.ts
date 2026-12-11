/**
 * Operation inventory for the Amazon GameLift API (2015-10-01), generated from
 * `specs/valid/apisguru-apis-amazonaws.com-gamelift-2015-10-01-openapi.json`.
 *
 * Every operation is an AWS JSON 1.1 `POST` to `/#X-Amz-Target=GameLift.<Operation>`.
 */

/** JSON value accepted by the AWS JSON 1.1 protocol. */
export type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue };

/** Every operation exposed by the Amazon GameLift API. */
export const OPERATIONS = [
  "AcceptMatch",
  "ClaimGameServer",
  "CreateAlias",
  "CreateBuild",
  "CreateFleet",
  "CreateFleetLocations",
  "CreateGameServerGroup",
  "CreateGameSession",
  "CreateGameSessionQueue",
  "CreateLocation",
  "CreateMatchmakingConfiguration",
  "CreateMatchmakingRuleSet",
  "CreatePlayerSession",
  "CreatePlayerSessions",
  "CreateScript",
  "CreateVpcPeeringAuthorization",
  "CreateVpcPeeringConnection",
  "DeleteAlias",
  "DeleteBuild",
  "DeleteFleet",
  "DeleteFleetLocations",
  "DeleteGameServerGroup",
  "DeleteGameSessionQueue",
  "DeleteLocation",
  "DeleteMatchmakingConfiguration",
  "DeleteMatchmakingRuleSet",
  "DeleteScalingPolicy",
  "DeleteScript",
  "DeleteVpcPeeringAuthorization",
  "DeleteVpcPeeringConnection",
  "DeregisterCompute",
  "DeregisterGameServer",
  "DescribeAlias",
  "DescribeBuild",
  "DescribeCompute",
  "DescribeEC2InstanceLimits",
  "DescribeFleetAttributes",
  "DescribeFleetCapacity",
  "DescribeFleetEvents",
  "DescribeFleetLocationAttributes",
  "DescribeFleetLocationCapacity",
  "DescribeFleetLocationUtilization",
  "DescribeFleetPortSettings",
  "DescribeFleetUtilization",
  "DescribeGameServer",
  "DescribeGameServerGroup",
  "DescribeGameServerInstances",
  "DescribeGameSessionDetails",
  "DescribeGameSessionPlacement",
  "DescribeGameSessionQueues",
  "DescribeGameSessions",
  "DescribeInstances",
  "DescribeMatchmaking",
  "DescribeMatchmakingConfigurations",
  "DescribeMatchmakingRuleSets",
  "DescribePlayerSessions",
  "DescribeRuntimeConfiguration",
  "DescribeScalingPolicies",
  "DescribeScript",
  "DescribeVpcPeeringAuthorizations",
  "DescribeVpcPeeringConnections",
  "GetComputeAccess",
  "GetComputeAuthToken",
  "GetGameSessionLogUrl",
  "GetInstanceAccess",
  "ListAliases",
  "ListBuilds",
  "ListCompute",
  "ListFleets",
  "ListGameServerGroups",
  "ListGameServers",
  "ListLocations",
  "ListScripts",
  "ListTagsForResource",
  "PutScalingPolicy",
  "RegisterCompute",
  "RegisterGameServer",
  "RequestUploadCredentials",
  "ResolveAlias",
  "ResumeGameServerGroup",
  "SearchGameSessions",
  "StartFleetActions",
  "StartGameSessionPlacement",
  "StartMatchBackfill",
  "StartMatchmaking",
  "StopFleetActions",
  "StopGameSessionPlacement",
  "StopMatchmaking",
  "SuspendGameServerGroup",
  "TagResource",
  "UntagResource",
  "UpdateAlias",
  "UpdateBuild",
  "UpdateFleetAttributes",
  "UpdateFleetCapacity",
  "UpdateFleetPortSettings",
  "UpdateGameServer",
  "UpdateGameServerGroup",
  "UpdateGameSession",
  "UpdateGameSessionQueue",
  "UpdateMatchmakingConfiguration",
  "UpdateRuntimeConfiguration",
  "UpdateScript",
  "ValidateMatchmakingRuleSet",
] as const;

/** Union of every operation name. */
export type OperationName = (typeof OPERATIONS)[number];

/** Prefix used for the `X-Amz-Target` header. */
export const TARGET_PREFIX = "GameLift.";

/** Typed request body of every operation. */
export interface OperationInputMap {
  AcceptMatch: { TicketId: string; PlayerIds: string[]; AcceptanceType: "ACCEPT" | "REJECT"; };
  ClaimGameServer: { GameServerGroupName: string; GameServerId?: string; GameServerData?: string; FilterOption?: Record<string, JsonValue>; };
  CreateAlias: { Name: string; Description?: string; RoutingStrategy: Record<string, JsonValue>; Tags?: JsonValue[]; };
  CreateBuild: { Name?: string; Version?: string; StorageLocation?: Record<string, JsonValue>; OperatingSystem?: "WINDOWS_2012" | "AMAZON_LINUX" | "AMAZON_LINUX_2" | "WINDOWS_2016" | "AMAZON_LINUX_2023"; Tags?: JsonValue[]; ServerSdkVersion?: string; };
  CreateFleet: { Name: string; Description?: string; BuildId?: string; ScriptId?: string; ServerLaunchPath?: string; ServerLaunchParameters?: string; LogPaths?: string[]; EC2InstanceType?: string; EC2InboundPermissions?: JsonValue[]; NewGameSessionProtectionPolicy?: "NoProtection" | "FullProtection"; RuntimeConfiguration?: Record<string, JsonValue>; ResourceCreationLimitPolicy?: Record<string, JsonValue>; MetricGroups?: string[]; PeerVpcAwsAccountId?: string; PeerVpcId?: string; FleetType?: "ON_DEMAND" | "SPOT"; InstanceRoleArn?: string; CertificateConfiguration?: Record<string, JsonValue>; Locations?: JsonValue[]; Tags?: JsonValue[]; ComputeType?: "EC2" | "ANYWHERE"; AnywhereConfiguration?: Record<string, JsonValue>; };
  CreateFleetLocations: { FleetId: string; Locations: JsonValue[]; };
  CreateGameServerGroup: { GameServerGroupName: string; RoleArn: string; MinSize: number; MaxSize: number; LaunchTemplate: Record<string, JsonValue>; InstanceDefinitions: JsonValue[]; AutoScalingPolicy?: Record<string, JsonValue>; BalancingStrategy?: "SPOT_ONLY" | "SPOT_PREFERRED" | "ON_DEMAND_ONLY"; GameServerProtectionPolicy?: "NO_PROTECTION" | "FULL_PROTECTION"; VpcSubnets?: string[]; Tags?: JsonValue[]; };
  CreateGameSession: { FleetId?: string; AliasId?: string; MaximumPlayerSessionCount: number; Name?: string; GameProperties?: JsonValue[]; CreatorId?: string; GameSessionId?: string; IdempotencyToken?: string; GameSessionData?: string; Location?: string; };
  CreateGameSessionQueue: { Name: string; TimeoutInSeconds?: number; PlayerLatencyPolicies?: JsonValue[]; Destinations?: JsonValue[]; FilterConfiguration?: Record<string, JsonValue>; PriorityConfiguration?: Record<string, JsonValue>; CustomEventData?: string; NotificationTarget?: string; Tags?: JsonValue[]; };
  CreateLocation: { LocationName: string; Tags?: JsonValue[]; };
  CreateMatchmakingConfiguration: { Name: string; Description?: string; GameSessionQueueArns?: string[]; RequestTimeoutSeconds: number; AcceptanceTimeoutSeconds?: number; AcceptanceRequired: boolean; RuleSetName: string; NotificationTarget?: string; AdditionalPlayerCount?: number; CustomEventData?: string; GameProperties?: JsonValue[]; GameSessionData?: string; BackfillMode?: "AUTOMATIC" | "MANUAL"; FlexMatchMode?: "STANDALONE" | "WITH_QUEUE"; Tags?: JsonValue[]; };
  CreateMatchmakingRuleSet: { Name: string; RuleSetBody: string; Tags?: JsonValue[]; };
  CreatePlayerSession: { GameSessionId: string; PlayerId: string; PlayerData?: string; };
  CreatePlayerSessions: { GameSessionId: string; PlayerIds: string[]; PlayerDataMap?: Record<string, JsonValue>; };
  CreateScript: { Name?: string; Version?: string; StorageLocation?: Record<string, JsonValue>; ZipFile?: string; Tags?: JsonValue[]; };
  CreateVpcPeeringAuthorization: { GameLiftAwsAccountId: string; PeerVpcId: string; };
  CreateVpcPeeringConnection: { FleetId: string; PeerVpcAwsAccountId: string; PeerVpcId: string; };
  DeleteAlias: { AliasId: string; };
  DeleteBuild: { BuildId: string; };
  DeleteFleet: { FleetId: string; };
  DeleteFleetLocations: { FleetId: string; Locations: string[]; };
  DeleteGameServerGroup: { GameServerGroupName: string; DeleteOption?: "SAFE_DELETE" | "FORCE_DELETE" | "RETAIN"; };
  DeleteGameSessionQueue: { Name: string; };
  DeleteLocation: { LocationName: string; };
  DeleteMatchmakingConfiguration: { Name: string; };
  DeleteMatchmakingRuleSet: { Name: string; };
  DeleteScalingPolicy: { Name: string; FleetId: string; };
  DeleteScript: { ScriptId: string; };
  DeleteVpcPeeringAuthorization: { GameLiftAwsAccountId: string; PeerVpcId: string; };
  DeleteVpcPeeringConnection: { FleetId: string; VpcPeeringConnectionId: string; };
  DeregisterCompute: { FleetId: string; ComputeName: string; };
  DeregisterGameServer: { GameServerGroupName: string; GameServerId: string; };
  DescribeAlias: { AliasId: string; };
  DescribeBuild: { BuildId: string; };
  DescribeCompute: { FleetId: string; ComputeName: string; };
  DescribeEC2InstanceLimits: { EC2InstanceType?: string; Location?: string; };
  DescribeFleetAttributes: { FleetIds?: string[]; Limit?: number; NextToken?: string; };
  DescribeFleetCapacity: { FleetIds?: string[]; Limit?: number; NextToken?: string; };
  DescribeFleetEvents: { FleetId: string; StartTime?: string; EndTime?: string; Limit?: number; NextToken?: string; };
  DescribeFleetLocationAttributes: { FleetId: string; Locations?: string[]; Limit?: number; NextToken?: string; };
  DescribeFleetLocationCapacity: { FleetId: string; Location: string; };
  DescribeFleetLocationUtilization: { FleetId: string; Location: string; };
  DescribeFleetPortSettings: { FleetId: string; Location?: string; };
  DescribeFleetUtilization: { FleetIds?: string[]; Limit?: number; NextToken?: string; };
  DescribeGameServer: { GameServerGroupName: string; GameServerId: string; };
  DescribeGameServerGroup: { GameServerGroupName: string; };
  DescribeGameServerInstances: { GameServerGroupName: string; InstanceIds?: string[]; Limit?: number; NextToken?: string; };
  DescribeGameSessionDetails: { FleetId?: string; GameSessionId?: string; AliasId?: string; Location?: string; StatusFilter?: string; Limit?: number; NextToken?: string; };
  DescribeGameSessionPlacement: { PlacementId: string; };
  DescribeGameSessionQueues: { Names?: string[]; Limit?: number; NextToken?: string; };
  DescribeGameSessions: { FleetId?: string; GameSessionId?: string; AliasId?: string; Location?: string; StatusFilter?: string; Limit?: number; NextToken?: string; };
  DescribeInstances: { FleetId: string; InstanceId?: string; Limit?: number; NextToken?: string; Location?: string; };
  DescribeMatchmaking: { TicketIds: string[]; };
  DescribeMatchmakingConfigurations: { Names?: string[]; RuleSetName?: string; Limit?: number; NextToken?: string; };
  DescribeMatchmakingRuleSets: { Names?: string[]; Limit?: number; NextToken?: string; };
  DescribePlayerSessions: { GameSessionId?: string; PlayerId?: string; PlayerSessionId?: string; PlayerSessionStatusFilter?: string; Limit?: number; NextToken?: string; };
  DescribeRuntimeConfiguration: { FleetId: string; };
  DescribeScalingPolicies: { FleetId: string; StatusFilter?: "ACTIVE" | "UPDATE_REQUESTED" | "UPDATING" | "DELETE_REQUESTED" | "DELETING" | "DELETED" | "ERROR"; Limit?: number; NextToken?: string; Location?: string; };
  DescribeScript: { ScriptId: string; };
  DescribeVpcPeeringAuthorizations: {  };
  DescribeVpcPeeringConnections: { FleetId?: string; };
  GetComputeAccess: { FleetId: string; ComputeName: string; };
  GetComputeAuthToken: { FleetId: string; ComputeName: string; };
  GetGameSessionLogUrl: { GameSessionId: string; };
  GetInstanceAccess: { FleetId: string; InstanceId: string; };
  ListAliases: { RoutingStrategyType?: "SIMPLE" | "TERMINAL"; Name?: string; Limit?: number; NextToken?: string; };
  ListBuilds: { Status?: "INITIALIZED" | "READY" | "FAILED"; Limit?: number; NextToken?: string; };
  ListCompute: { FleetId: string; Location?: string; Limit?: number; NextToken?: string; };
  ListFleets: { BuildId?: string; ScriptId?: string; Limit?: number; NextToken?: string; };
  ListGameServerGroups: { Limit?: number; NextToken?: string; };
  ListGameServers: { GameServerGroupName: string; SortOrder?: "ASCENDING" | "DESCENDING"; Limit?: number; NextToken?: string; };
  ListLocations: { Filters?: string[]; Limit?: number; NextToken?: string; };
  ListScripts: { Limit?: number; NextToken?: string; };
  ListTagsForResource: { ResourceARN: string; };
  PutScalingPolicy: { Name: string; FleetId: string; ScalingAdjustment?: number; ScalingAdjustmentType?: "ChangeInCapacity" | "ExactCapacity" | "PercentChangeInCapacity"; Threshold?: number; ComparisonOperator?: "GreaterThanOrEqualToThreshold" | "GreaterThanThreshold" | "LessThanThreshold" | "LessThanOrEqualToThreshold"; EvaluationPeriods?: number; MetricName: "ActivatingGameSessions" | "ActiveGameSessions" | "ActiveInstances" | "AvailableGameSessions" | "AvailablePlayerSessions" | "CurrentPlayerSessions" | "IdleInstances" | "PercentAvailableGameSessions" | "PercentIdleInstances" | "QueueDepth" | "WaitTime" | "ConcurrentActivatableGameSessions"; PolicyType?: "RuleBased" | "TargetBased"; TargetConfiguration?: Record<string, JsonValue>; };
  RegisterCompute: { FleetId: string; ComputeName: string; CertificatePath?: string; DnsName?: string; IpAddress?: string; Location?: string; };
  RegisterGameServer: { GameServerGroupName: string; GameServerId: string; InstanceId: string; ConnectionInfo?: string; GameServerData?: string; };
  RequestUploadCredentials: { BuildId: string; };
  ResolveAlias: { AliasId: string; };
  ResumeGameServerGroup: { GameServerGroupName: string; ResumeActions: string[]; };
  SearchGameSessions: { FleetId?: string; AliasId?: string; Location?: string; FilterExpression?: string; SortExpression?: string; Limit?: number; NextToken?: string; };
  StartFleetActions: { FleetId: string; Actions: string[]; Location?: string; };
  StartGameSessionPlacement: { PlacementId: string; GameSessionQueueName: string; GameProperties?: JsonValue[]; MaximumPlayerSessionCount: number; GameSessionName?: string; PlayerLatencies?: JsonValue[]; DesiredPlayerSessions?: JsonValue[]; GameSessionData?: string; };
  StartMatchBackfill: { TicketId?: string; ConfigurationName: string; GameSessionArn?: string; Players: JsonValue[]; };
  StartMatchmaking: { TicketId?: string; ConfigurationName: string; Players: JsonValue[]; };
  StopFleetActions: { FleetId: string; Actions: string[]; Location?: string; };
  StopGameSessionPlacement: { PlacementId: string; };
  StopMatchmaking: { TicketId: string; };
  SuspendGameServerGroup: { GameServerGroupName: string; SuspendActions: string[]; };
  TagResource: { ResourceARN: string; Tags: JsonValue[]; };
  UntagResource: { ResourceARN: string; TagKeys: string[]; };
  UpdateAlias: { AliasId: string; Name?: string; Description?: string; RoutingStrategy?: Record<string, JsonValue>; };
  UpdateBuild: { BuildId: string; Name?: string; Version?: string; };
  UpdateFleetAttributes: { FleetId: string; Name?: string; Description?: string; NewGameSessionProtectionPolicy?: "NoProtection" | "FullProtection"; ResourceCreationLimitPolicy?: Record<string, JsonValue>; MetricGroups?: string[]; AnywhereConfiguration?: Record<string, JsonValue>; };
  UpdateFleetCapacity: { FleetId: string; DesiredInstances?: number; MinSize?: number; MaxSize?: number; Location?: string; };
  UpdateFleetPortSettings: { FleetId: string; InboundPermissionAuthorizations?: JsonValue[]; InboundPermissionRevocations?: JsonValue[]; };
  UpdateGameServer: { GameServerGroupName: string; GameServerId: string; GameServerData?: string; UtilizationStatus?: "AVAILABLE" | "UTILIZED"; HealthCheck?: "HEALTHY"; };
  UpdateGameServerGroup: { GameServerGroupName: string; RoleArn?: string; InstanceDefinitions?: JsonValue[]; GameServerProtectionPolicy?: "NO_PROTECTION" | "FULL_PROTECTION"; BalancingStrategy?: "SPOT_ONLY" | "SPOT_PREFERRED" | "ON_DEMAND_ONLY"; };
  UpdateGameSession: { GameSessionId: string; MaximumPlayerSessionCount?: number; Name?: string; PlayerSessionCreationPolicy?: "ACCEPT_ALL" | "DENY_ALL"; ProtectionPolicy?: "NoProtection" | "FullProtection"; };
  UpdateGameSessionQueue: { Name: string; TimeoutInSeconds?: number; PlayerLatencyPolicies?: JsonValue[]; Destinations?: JsonValue[]; FilterConfiguration?: Record<string, JsonValue>; PriorityConfiguration?: Record<string, JsonValue>; CustomEventData?: string; NotificationTarget?: string; };
  UpdateMatchmakingConfiguration: { Name: string; Description?: string; GameSessionQueueArns?: string[]; RequestTimeoutSeconds?: number; AcceptanceTimeoutSeconds?: number; AcceptanceRequired?: boolean; RuleSetName?: string; NotificationTarget?: string; AdditionalPlayerCount?: number; CustomEventData?: string; GameProperties?: JsonValue[]; GameSessionData?: string; BackfillMode?: "AUTOMATIC" | "MANUAL"; FlexMatchMode?: "STANDALONE" | "WITH_QUEUE"; };
  UpdateRuntimeConfiguration: { FleetId: string; RuntimeConfiguration: Record<string, JsonValue>; };
  UpdateScript: { ScriptId: string; Name?: string; Version?: string; StorageLocation?: Record<string, JsonValue>; ZipFile?: string; };
  ValidateMatchmakingRuleSet: { RuleSetBody: string; };
}

/** Request body type for one operation. */
export type OperationInput<K extends OperationName> = OperationInputMap[K];

/** Field descriptors: `[operation, requiredFields, optionalFields]`. */
export const OPERATION_FIELDS: readonly (readonly [OperationName, string, string])[] = [
  ["AcceptMatch", "TicketId:s,PlayerIds:sa,AcceptanceType:e(ACCEPT|REJECT)", ""],
  ["ClaimGameServer", "GameServerGroupName:s", "GameServerId:s,GameServerData:s,FilterOption:o"],
  ["CreateAlias", "Name:s,RoutingStrategy:o", "Description:s,Tags:oa"],
  ["CreateBuild", "", "Name:s,Version:s,StorageLocation:o,OperatingSystem:e(WINDOWS_2012|AMAZON_LINUX|AMAZON_LINUX_2|WINDOWS_2016|AMAZON_LINUX_2023),Tags:oa,ServerSdkVersion:s"],
  ["CreateFleet", "Name:s", "Description:s,BuildId:s,ScriptId:s,ServerLaunchPath:s,ServerLaunchParameters:s,LogPaths:sa,EC2InstanceType:s,EC2InboundPermissions:oa,NewGameSessionProtectionPolicy:e(NoProtection|FullProtection),RuntimeConfiguration:o,ResourceCreationLimitPolicy:o,MetricGroups:sa,PeerVpcAwsAccountId:s,PeerVpcId:s,FleetType:e(ON_DEMAND|SPOT),InstanceRoleArn:s,CertificateConfiguration:o,Locations:oa,Tags:oa,ComputeType:e(EC2|ANYWHERE),AnywhereConfiguration:o"],
  ["CreateFleetLocations", "FleetId:s,Locations:oa", ""],
  ["CreateGameServerGroup", "GameServerGroupName:s,RoleArn:s,MinSize:n,MaxSize:n,LaunchTemplate:o,InstanceDefinitions:oa", "AutoScalingPolicy:o,BalancingStrategy:e(SPOT_ONLY|SPOT_PREFERRED|ON_DEMAND_ONLY),GameServerProtectionPolicy:e(NO_PROTECTION|FULL_PROTECTION),VpcSubnets:sa,Tags:oa"],
  ["CreateGameSession", "MaximumPlayerSessionCount:n", "FleetId:s,AliasId:s,Name:s,GameProperties:oa,CreatorId:s,GameSessionId:s,IdempotencyToken:s,GameSessionData:s,Location:s"],
  ["CreateGameSessionQueue", "Name:s", "TimeoutInSeconds:n,PlayerLatencyPolicies:oa,Destinations:oa,FilterConfiguration:o,PriorityConfiguration:o,CustomEventData:s,NotificationTarget:s,Tags:oa"],
  ["CreateLocation", "LocationName:s", "Tags:oa"],
  ["CreateMatchmakingConfiguration", "Name:s,RequestTimeoutSeconds:n,AcceptanceRequired:b,RuleSetName:s", "Description:s,GameSessionQueueArns:sa,AcceptanceTimeoutSeconds:n,NotificationTarget:s,AdditionalPlayerCount:n,CustomEventData:s,GameProperties:oa,GameSessionData:s,BackfillMode:e(AUTOMATIC|MANUAL),FlexMatchMode:e(STANDALONE|WITH_QUEUE),Tags:oa"],
  ["CreateMatchmakingRuleSet", "Name:s,RuleSetBody:s", "Tags:oa"],
  ["CreatePlayerSession", "GameSessionId:s,PlayerId:s", "PlayerData:s"],
  ["CreatePlayerSessions", "GameSessionId:s,PlayerIds:sa", "PlayerDataMap:o"],
  ["CreateScript", "", "Name:s,Version:s,StorageLocation:o,ZipFile:s,Tags:oa"],
  ["CreateVpcPeeringAuthorization", "GameLiftAwsAccountId:s,PeerVpcId:s", ""],
  ["CreateVpcPeeringConnection", "FleetId:s,PeerVpcAwsAccountId:s,PeerVpcId:s", ""],
  ["DeleteAlias", "AliasId:s", ""],
  ["DeleteBuild", "BuildId:s", ""],
  ["DeleteFleet", "FleetId:s", ""],
  ["DeleteFleetLocations", "FleetId:s,Locations:sa", ""],
  ["DeleteGameServerGroup", "GameServerGroupName:s", "DeleteOption:e(SAFE_DELETE|FORCE_DELETE|RETAIN)"],
  ["DeleteGameSessionQueue", "Name:s", ""],
  ["DeleteLocation", "LocationName:s", ""],
  ["DeleteMatchmakingConfiguration", "Name:s", ""],
  ["DeleteMatchmakingRuleSet", "Name:s", ""],
  ["DeleteScalingPolicy", "Name:s,FleetId:s", ""],
  ["DeleteScript", "ScriptId:s", ""],
  ["DeleteVpcPeeringAuthorization", "GameLiftAwsAccountId:s,PeerVpcId:s", ""],
  ["DeleteVpcPeeringConnection", "FleetId:s,VpcPeeringConnectionId:s", ""],
  ["DeregisterCompute", "FleetId:s,ComputeName:s", ""],
  ["DeregisterGameServer", "GameServerGroupName:s,GameServerId:s", ""],
  ["DescribeAlias", "AliasId:s", ""],
  ["DescribeBuild", "BuildId:s", ""],
  ["DescribeCompute", "FleetId:s,ComputeName:s", ""],
  ["DescribeEC2InstanceLimits", "", "EC2InstanceType:s,Location:s"],
  ["DescribeFleetAttributes", "", "FleetIds:sa,Limit:n,NextToken:s"],
  ["DescribeFleetCapacity", "", "FleetIds:sa,Limit:n,NextToken:s"],
  ["DescribeFleetEvents", "FleetId:s", "StartTime:s,EndTime:s,Limit:n,NextToken:s"],
  ["DescribeFleetLocationAttributes", "FleetId:s", "Locations:sa,Limit:n,NextToken:s"],
  ["DescribeFleetLocationCapacity", "FleetId:s,Location:s", ""],
  ["DescribeFleetLocationUtilization", "FleetId:s,Location:s", ""],
  ["DescribeFleetPortSettings", "FleetId:s", "Location:s"],
  ["DescribeFleetUtilization", "", "FleetIds:sa,Limit:n,NextToken:s"],
  ["DescribeGameServer", "GameServerGroupName:s,GameServerId:s", ""],
  ["DescribeGameServerGroup", "GameServerGroupName:s", ""],
  ["DescribeGameServerInstances", "GameServerGroupName:s", "InstanceIds:sa,Limit:n,NextToken:s"],
  ["DescribeGameSessionDetails", "", "FleetId:s,GameSessionId:s,AliasId:s,Location:s,StatusFilter:s,Limit:n,NextToken:s"],
  ["DescribeGameSessionPlacement", "PlacementId:s", ""],
  ["DescribeGameSessionQueues", "", "Names:sa,Limit:n,NextToken:s"],
  ["DescribeGameSessions", "", "FleetId:s,GameSessionId:s,AliasId:s,Location:s,StatusFilter:s,Limit:n,NextToken:s"],
  ["DescribeInstances", "FleetId:s", "InstanceId:s,Limit:n,NextToken:s,Location:s"],
  ["DescribeMatchmaking", "TicketIds:sa", ""],
  ["DescribeMatchmakingConfigurations", "", "Names:sa,RuleSetName:s,Limit:n,NextToken:s"],
  ["DescribeMatchmakingRuleSets", "", "Names:sa,Limit:n,NextToken:s"],
  ["DescribePlayerSessions", "", "GameSessionId:s,PlayerId:s,PlayerSessionId:s,PlayerSessionStatusFilter:s,Limit:n,NextToken:s"],
  ["DescribeRuntimeConfiguration", "FleetId:s", ""],
  ["DescribeScalingPolicies", "FleetId:s", "StatusFilter:e(ACTIVE|UPDATE_REQUESTED|UPDATING|DELETE_REQUESTED|DELETING|DELETED|ERROR),Limit:n,NextToken:s,Location:s"],
  ["DescribeScript", "ScriptId:s", ""],
  ["DescribeVpcPeeringAuthorizations", "", ""],
  ["DescribeVpcPeeringConnections", "", "FleetId:s"],
  ["GetComputeAccess", "FleetId:s,ComputeName:s", ""],
  ["GetComputeAuthToken", "FleetId:s,ComputeName:s", ""],
  ["GetGameSessionLogUrl", "GameSessionId:s", ""],
  ["GetInstanceAccess", "FleetId:s,InstanceId:s", ""],
  ["ListAliases", "", "RoutingStrategyType:e(SIMPLE|TERMINAL),Name:s,Limit:n,NextToken:s"],
  ["ListBuilds", "", "Status:e(INITIALIZED|READY|FAILED),Limit:n,NextToken:s"],
  ["ListCompute", "FleetId:s", "Location:s,Limit:n,NextToken:s"],
  ["ListFleets", "", "BuildId:s,ScriptId:s,Limit:n,NextToken:s"],
  ["ListGameServerGroups", "", "Limit:n,NextToken:s"],
  ["ListGameServers", "GameServerGroupName:s", "SortOrder:e(ASCENDING|DESCENDING),Limit:n,NextToken:s"],
  ["ListLocations", "", "Filters:sa,Limit:n,NextToken:s"],
  ["ListScripts", "", "Limit:n,NextToken:s"],
  ["ListTagsForResource", "ResourceARN:s", ""],
  ["PutScalingPolicy", "Name:s,FleetId:s,MetricName:e(ActivatingGameSessions|ActiveGameSessions|ActiveInstances|AvailableGameSessions|AvailablePlayerSessions|CurrentPlayerSessions|IdleInstances|PercentAvailableGameSessions|PercentIdleInstances|QueueDepth|WaitTime|ConcurrentActivatableGameSessions)", "ScalingAdjustment:n,ScalingAdjustmentType:e(ChangeInCapacity|ExactCapacity|PercentChangeInCapacity),Threshold:n,ComparisonOperator:e(GreaterThanOrEqualToThreshold|GreaterThanThreshold|LessThanThreshold|LessThanOrEqualToThreshold),EvaluationPeriods:n,PolicyType:e(RuleBased|TargetBased),TargetConfiguration:o"],
  ["RegisterCompute", "FleetId:s,ComputeName:s", "CertificatePath:s,DnsName:s,IpAddress:s,Location:s"],
  ["RegisterGameServer", "GameServerGroupName:s,GameServerId:s,InstanceId:s", "ConnectionInfo:s,GameServerData:s"],
  ["RequestUploadCredentials", "BuildId:s", ""],
  ["ResolveAlias", "AliasId:s", ""],
  ["ResumeGameServerGroup", "GameServerGroupName:s,ResumeActions:sa", ""],
  ["SearchGameSessions", "", "FleetId:s,AliasId:s,Location:s,FilterExpression:s,SortExpression:s,Limit:n,NextToken:s"],
  ["StartFleetActions", "FleetId:s,Actions:sa", "Location:s"],
  ["StartGameSessionPlacement", "PlacementId:s,GameSessionQueueName:s,MaximumPlayerSessionCount:n", "GameProperties:oa,GameSessionName:s,PlayerLatencies:oa,DesiredPlayerSessions:oa,GameSessionData:s"],
  ["StartMatchBackfill", "ConfigurationName:s,Players:oa", "TicketId:s,GameSessionArn:s"],
  ["StartMatchmaking", "ConfigurationName:s,Players:oa", "TicketId:s"],
  ["StopFleetActions", "FleetId:s,Actions:sa", "Location:s"],
  ["StopGameSessionPlacement", "PlacementId:s", ""],
  ["StopMatchmaking", "TicketId:s", ""],
  ["SuspendGameServerGroup", "GameServerGroupName:s,SuspendActions:sa", ""],
  ["TagResource", "ResourceARN:s,Tags:oa", ""],
  ["UntagResource", "ResourceARN:s,TagKeys:sa", ""],
  ["UpdateAlias", "AliasId:s", "Name:s,Description:s,RoutingStrategy:o"],
  ["UpdateBuild", "BuildId:s", "Name:s,Version:s"],
  ["UpdateFleetAttributes", "FleetId:s", "Name:s,Description:s,NewGameSessionProtectionPolicy:e(NoProtection|FullProtection),ResourceCreationLimitPolicy:o,MetricGroups:sa,AnywhereConfiguration:o"],
  ["UpdateFleetCapacity", "FleetId:s", "DesiredInstances:n,MinSize:n,MaxSize:n,Location:s"],
  ["UpdateFleetPortSettings", "FleetId:s", "InboundPermissionAuthorizations:oa,InboundPermissionRevocations:oa"],
  ["UpdateGameServer", "GameServerGroupName:s,GameServerId:s", "GameServerData:s,UtilizationStatus:e(AVAILABLE|UTILIZED),HealthCheck:e(HEALTHY)"],
  ["UpdateGameServerGroup", "GameServerGroupName:s", "RoleArn:s,InstanceDefinitions:oa,GameServerProtectionPolicy:e(NO_PROTECTION|FULL_PROTECTION),BalancingStrategy:e(SPOT_ONLY|SPOT_PREFERRED|ON_DEMAND_ONLY)"],
  ["UpdateGameSession", "GameSessionId:s", "MaximumPlayerSessionCount:n,Name:s,PlayerSessionCreationPolicy:e(ACCEPT_ALL|DENY_ALL),ProtectionPolicy:e(NoProtection|FullProtection)"],
  ["UpdateGameSessionQueue", "Name:s", "TimeoutInSeconds:n,PlayerLatencyPolicies:oa,Destinations:oa,FilterConfiguration:o,PriorityConfiguration:o,CustomEventData:s,NotificationTarget:s"],
  ["UpdateMatchmakingConfiguration", "Name:s", "Description:s,GameSessionQueueArns:sa,RequestTimeoutSeconds:n,AcceptanceTimeoutSeconds:n,AcceptanceRequired:b,RuleSetName:s,NotificationTarget:s,AdditionalPlayerCount:n,CustomEventData:s,GameProperties:oa,GameSessionData:s,BackfillMode:e(AUTOMATIC|MANUAL),FlexMatchMode:e(STANDALONE|WITH_QUEUE)"],
  ["UpdateRuntimeConfiguration", "FleetId:s,RuntimeConfiguration:o", ""],
  ["UpdateScript", "ScriptId:s", "Name:s,Version:s,StorageLocation:o,ZipFile:s"],
  ["ValidateMatchmakingRuleSet", "RuleSetBody:s", ""],
];
