import React, { useState, useEffect } from 'react';
import { db } from '../index';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { useAddress } from '@thirdweb-dev/react';

const SupplyChainHub = ({ prefill }) => {
  const [status, setStatus] = useState('');
  const address = useAddress();

  // Only update if prefill actually changes and isn't empty
  useEffect(() => { 
    if (prefill) { setStatus(prefill); }
  }, [prefill]);

  const broadcastUpdate = async () => {
    if (!address) {
      alert("Error: Please connect your wallet to broadcast.");
      return;
    }

    if (!status.trim()) {
      alert("Error: Broadcast content cannot be empty.");
      return;
    }

    try {
      await addDoc(collection(db, "transmissions"), {
        content: status,
        sender: address,
        timestamp: serverTimestamp(),
      });
      setStatus('');
      alert("Broadcast Secured on Firestore.");
    } catch (e) { 
      console.error("Firestore Error:", e);
      alert("Transmission Failed."); 
    }
  };

  return (
    <div className='bg-slate-900/40 border border-cyan-900 p-4 rounded'>
      <h2 className="text-[10px] text-cyan-400 mb-2 font-bold uppercase">Broadcast Hub</h2>
      <textarea 
        className='w-full bg-black border border-cyan-900 p-2 text-cyan-100 text-[11px] focus:border-cyan-400 outline-none'
        rows='4'
        value={status}
        onChange={(e) => setStatus(e.target.value)}
        placeholder="ENTER TRANSMISSION DATA..."
      />
      <button 
        onClick={broadcastUpdate} 
        className='w-full bg-cyan-900 hover:bg-cyan-700 py-2 mt-2 font-bold uppercase text-[10px] transition-colors'
      >
        Transmit Broadcast
      </button>
    </div>
  );
};
export default SupplyChainHub;
