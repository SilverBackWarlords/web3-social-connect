import { ethers } from 'ethers';

export class FulfillmentManager {
  constructor(db, provider, wallet) {
    this.db = db;
    this.provider = provider;
    this.wallet = wallet;
    this.collection = 'fulfillments';
  }

  // 1. Create initial pending record
  async createPending(sessionId, recipientAddress, amountInEther) {
    const ref = this.db.collection(this.collection).doc(sessionId);
    await ref.set({
      sessionId,
      recipientAddress,
      amountInEther,
      status: 'pending',
      createdAt: Date.now(),
      updatedAt: Date.now()
    });
    return ref;
  }

  // 2. Transition to 'sent' (saves nonce & txHash before waiting)
  async markSent(sessionId, txHash, nonce) {
    const ref = this.db.collection(this.collection).doc(sessionId);
    await ref.update({
      status: 'sent',
      txHash,
      nonce,
      updatedAt: Date.now()
    });
  }

  // 3. Transition to 'confirmed' once receipt is verified
  async markConfirmed(sessionId, blockNumber) {
    const ref = this.db.collection(this.collection).doc(sessionId);
    await ref.update({
      status: 'confirmed',
      blockNumber,
      updatedAt: Date.now()
    });
  }

  // 4. Startup Reconciler: Checks all 'sent' records against the chain on boot
  async reconcileOnStartup(log = console) {
    log.info?.('[Reconciler] Scanning Firestore for unconfirmed "sent" fulfillments...');
    try {
      const snapshot = await this.db.collection(this.collection)
        .where('status', '==', 'sent')
        .get();

      if (snapshot.empty) {
        log.info?.('[Reconciler] All clear. No stuck fulfillments found.');
        return;
      }

      for (const doc of snapshot.docs) {
        const data = doc.data();
        const { sessionId, txHash, nonce } = data;

        log.info?.(`[Reconciler] Inspecting stuck fulfillment session ${sessionId} (Tx: ${txHash}, Nonce: ${nonce})`);

        try {
          const receipt = await this.provider.getTransactionReceipt(txHash);

          if (receipt) {
            if (receipt.status === 1) {
              log.info?.(`[Reconciler] Tx ${txHash} confirmed on-chain in block ${receipt.blockNumber}. Updating state to 'confirmed'.`);
              await doc.ref.update({ status: 'confirmed', blockNumber: receipt.blockNumber, updatedAt: Date.now() });
            } else {
              log.error?.(`[Reconciler] Tx ${txHash} reverted on-chain! Marking failed.`);
              await doc.ref.update({ status: 'failed', error: 'Reverted on-chain', updatedAt: Date.now() });
            }
          } else {
            // Transaction is still pending or dropped from mempool. 
            // If stuck for a long time, we check if we need to replace at the SAME nonce with higher gas.
            log.warn?.(`[Reconciler] Tx ${txHash} (Nonce ${nonce}) not yet mined. Verifying mempool status...`);
            
            const currentNonce = await this.provider.getTransactionCount(this.wallet.address);
            if (nonce < currentNonce) {
              // Nonce has already been passed by a later transaction, but receipt wasn't found? Mark confirmed or investigate.
              log.warn?.(`[Reconciler] Wallet nonce is now ${currentNonce}, which is past nonce ${nonce}. Checking transaction status again...`);
            }
          }
        } catch (err) {
          log.error?.(`[Reconciler] Error checking tx ${txHash}: ${err.message}`);
        }
      }
    } catch (err) {
      log.error?.(`[Reconciler] Failed to run startup reconciliation: ${err.message}`);
    }
  }
}

