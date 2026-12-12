/**
 * Direct Connect operation table, part 1 of 3.
 *
 * One row per OpenAPI operation: the operation id followed by its request
 * fields as `name:kind`, a trailing `!` marking a required field.
 */
export const ENDPOINT_ROWS_PART_1: readonly string[] = [
  "AcceptDirectConnectGatewayAssociationProposal directConnectGatewayId:gwId! proposalId:proposal! associatedGatewayOwnerAccount:owner! overrideAllowedPrefixesToDirectConnectGateway:prefixes",
  "AllocateConnectionOnInterconnect bandwidth:bandwidth! connectionName:name! ownerAccount:owner! interconnectId:interconnectId! vlan:vlan!",
  "AllocateHostedConnection connectionId:id! ownerAccount:owner! bandwidth:bandwidth! connectionName:name! vlan:vlan! tags:tags",
  "AllocatePrivateVirtualInterface connectionId:id! ownerAccount:owner! newPrivateVirtualInterfaceAllocation:privateVifAlloc!",
  "AllocatePublicVirtualInterface connectionId:id! ownerAccount:owner! newPublicVirtualInterfaceAllocation:publicVifAlloc!",
  "AllocateTransitVirtualInterface connectionId:id! ownerAccount:owner! newTransitVirtualInterfaceAllocation:transitVifAlloc!",
  "AssociateConnectionWithLag connectionId:id! lagId:lagId!",
  "AssociateHostedConnection connectionId:id! parentConnectionId:id!",
  "AssociateMacSecKey connectionId:id! secretARN:secretArn ckn:ckn cak:cak",
  "AssociateVirtualInterface virtualInterfaceId:vifId! connectionId:id!",
  "ConfirmConnection connectionId:id!",
  "ConfirmCustomerAgreement agreementName:agreement",
  "ConfirmPrivateVirtualInterface virtualInterfaceId:vifId! virtualGatewayId:vgwId directConnectGatewayId:gwId",
  "ConfirmPublicVirtualInterface virtualInterfaceId:vifId!",
  "ConfirmTransitVirtualInterface virtualInterfaceId:vifId! directConnectGatewayId:gwId!",
  "CreateBGPPeer virtualInterfaceId:vifId newBGPPeer:newBgpPeer",
  "CreateConnection location:location! bandwidth:bandwidth! connectionName:name! lagId:lagId tags:tags providerName:provider requestMACSec:bool",
  "CreateDirectConnectGateway directConnectGatewayName:name! amazonSideAsn:longAsn",
  "CreateDirectConnectGatewayAssociation directConnectGatewayId:gwId! gatewayId:gwId2 addAllowedPrefixesToDirectConnectGateway:prefixes virtualGatewayId:vgwId",
  "CreateDirectConnectGatewayAssociationProposal directConnectGatewayId:gwId! directConnectGatewayOwnerAccount:owner! gatewayId:gwId2! addAllowedPrefixesToDirectConnectGateway:prefixes removeAllowedPrefixesToDirectConnectGateway:prefixes",
  "CreateInterconnect interconnectName:name! bandwidth:bandwidth! location:location! lagId:lagId tags:tags providerName:provider",
];
