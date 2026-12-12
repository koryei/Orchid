/**
 * Direct Connect operation table, part 3 of 3.
 *
 * One row per OpenAPI operation: the operation id followed by its request
 * fields as `name:kind`, a trailing `!` marking a required field.
 */
export const ENDPOINT_ROWS_PART_3: readonly string[] = [
  "DescribeInterconnectLoa interconnectId:interconnectId! providerName:provider loaContentType:loaType",
  "DescribeInterconnects interconnectId:interconnectId",
  "DescribeLags lagId:lagId",
  "DescribeLoa connectionId:id! providerName:provider loaContentType:loaType",
  "DescribeLocations ",
  "DescribeRouterConfiguration virtualInterfaceId:vifId! routerTypeIdentifier:routerType",
  "DescribeTags resourceArns:arnList!",
  "DescribeVirtualGateways ",
  "DescribeVirtualInterfaces connectionId:id virtualInterfaceId:vifId",
  "DisassociateConnectionFromLag connectionId:id! lagId:lagId!",
  "DisassociateMacSecKey connectionId:id! secretARN:secretArn!",
  "ListVirtualInterfaceTestHistory testId:peerId virtualInterfaceId:vifId bgpPeers:peerList status:str maxResults:max nextToken:token",
  "StartBgpFailoverTest virtualInterfaceId:vifId! bgpPeers:peerList testDurationInMinutes:duration",
  "StopBgpFailoverTest virtualInterfaceId:vifId!",
  "TagResource resourceArn:arn! tags:tags!",
  "UntagResource resourceArn:arn! tagKeys:tagKeys!",
  "UpdateConnection connectionId:id! connectionName:name encryptionMode:encryption",
  "UpdateDirectConnectGateway directConnectGatewayId:gwId! newDirectConnectGatewayName:name!",
  "UpdateDirectConnectGatewayAssociation associationId:assoc addAllowedPrefixesToDirectConnectGateway:prefixes removeAllowedPrefixesToDirectConnectGateway:prefixes",
  "UpdateLag lagId:lagId! lagName:name minimumLinks:count encryptionMode:encryption",
  "UpdateVirtualInterfaceAttributes virtualInterfaceId:vifId! mtu:mtu enableSiteLink:bool virtualInterfaceName:name",
];
