import { HandshakeClaimed as HandshakeClaimedEvent } from "../generated/SovereignIndex/SovereignIndex"
import { HandshakeClaimed } from "../generated/schema"

export function handleHandshakeClaimed(event: HandshakeClaimedEvent): void {
  let entity = new HandshakeClaimed(
    event.transaction.hash.toHexString() + "-" + event.logIndex.toString()
  )
  entity.supporter = event.params.supporter
  entity.eventTimestamp = event.params.timestamp
  entity.blockTimestamp = event.block.timestamp
  entity.save()
}
