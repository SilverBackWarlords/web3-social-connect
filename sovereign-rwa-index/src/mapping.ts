import { ethereum, crypto } from "@graphprotocol/graph-ts"; export function handleTransfer(event: ethereum.Event): void { }

import { OneInchSwapExecuted } from "../generated/schema"
import { Swap as SwapEvent } from "../generated/Contract/Contract" // Adjust "Contract" name based on your generated schema files

export function handleOneInchSwap(event: SwapEvent): void {
  let entity = new OneInchSwapExecuted(event.transaction.hash.toHex() + "-" + event.logIndex.toString());
  entity.userAddress = event.params.sender;
  entity.fromToken = event.params.fromToken;
  entity.toToken = event.params.toToken;
  entity.amountIn = event.params.amountIn.toBigDecimal();
  entity.amountOut = event.params.amountOut.toBigDecimal();
  entity.txHash = event.transaction.hash;
  entity.timestamp = event.block.timestamp;
  entity.save();
}
