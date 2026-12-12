/**
 * Direct Connect operation table, part 2 of 3.
 *
 * One row per OpenAPI operation: the operation id followed by its request
 * fields as `name:kind`, a trailing `!` marking a required field.
 */
export const ENDPOINT_ROWS_PART_2: readonly string[] = [
  "CreateLag numberOfConnections:count! location:location! connectionsBandwidth:bandwidth! lagName:name! connectionId:id tags:tags childConnectionTags:tags providerName:provider requestMACSec:bool",
  "CreatePrivateVirtualInterface connectionId:id! newPrivateVirtualInterface:privateVif!",
  "CreatePublicVirtualInterface connectionId:id! newPublicVirtualInterface:publicVif!",
  "CreateTransitVirtualInterface connectionId:id! newTransitVirtualInterface:transitVif!",
  "DeleteBGPPeer virtualInterfaceId:vifId asn:asn customerAddress:customerAddr bgpPeerId:peerId",
  "DeleteConnection connectionId:id!",
  "DeleteDirectConnectGateway directConnectGatewayId:gwId!",
  "DeleteDirectConnectGatewayAssociation associationId:assoc directConnectGatewayId:gwId virtualGatewayId:vgwId",
  "DeleteDirectConnectGatewayAssociationProposal proposalId:proposal!",
  "DeleteInterconnect interconnectId:interconnectId!",
  "DeleteLag lagId:lagId!",
  "DeleteVirtualInterface virtualInterfaceId:vifId!",
  "DescribeConnectionLoa connectionId:id! providerName:provider loaContentType:loaType",
  "DescribeConnections connectionId:id",
  "DescribeConnectionsOnInterconnect interconnectId:interconnectId!",
  "DescribeCustomerMetadata ",
  "DescribeDirectConnectGatewayAssociationProposals directConnectGatewayId:gwId proposalId:proposal associatedGatewayId:gwId2 maxResults:max nextToken:token",
  "DescribeDirectConnectGatewayAssociations associationId:assoc associatedGatewayId:gwId2 directConnectGatewayId:gwId maxResults:max nextToken:token virtualGatewayId:vgwId",
  "DescribeDirectConnectGatewayAttachments directConnectGatewayId:gwId virtualInterfaceId:vifId maxResults:max nextToken:token",
  "DescribeDirectConnectGateways directConnectGatewayId:gwId maxResults:max nextToken:token",
  "DescribeHostedConnections connectionId:id!",
];
