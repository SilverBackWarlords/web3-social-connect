import React, { useState } from "react";
import { ConnectWallet } from "@thirdweb-dev/react";
import ClientOnly from "./components/ClientOnly";
import SovereignFeed from "./components/SovereignFeed";
import SovereignSettings from "./components/SovereignSettings";
import AssetTracker from "./components/AssetTracker";
import SupplyChainHub from "./components/SupplyChainHub";

function App() {
  const [intel, setIntel] = useState("");
  const goldContract = import.meta.env.VITE_GOLD_CONTRACT_ADDRESS || "0x9815Bf34061bd68f77fcf6E624F389b52DD30e7A";

  return (
    <div className="min-h-screen bg-black text-cyan-500 p-4 font-mono text-[12px]">
      <header className="border-b border-cyan-900 pb-4 mb-4 flex justify-between items-center">
        <div>
          <h1 className="font-bold text-xl uppercase text-cyan-400 tracking-tighter">RCS Sentinel v1.3</h1>
          <p className="text-[9px] text-slate-500 uppercase">Secure Logistics Node • Base Mainnet</p>
        </div>
        <div className="flex items-center space-x-2">
          <ClientOnly>
            <ConnectWallet 
              theme="dark" 
              btnTitle="CONNECT_UPLINK" 
              className="!bg-transparent !border !border-cyan-900 !text-cyan-500 !text-[10px] !rounded-none hover:!bg-cyan-900"
            />
          </ClientOnly>
        </div>
      </header>
      
      <main className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="lg:col-span-2 bg-slate-900/10 border border-cyan-900 p-4 space-y-4">
          <SovereignFeed />
          <div className="border-t border-cyan-900/50 pt-4">
            <SupplyChainHub prefill={intel} />
          </div>
        </section>
        
        <section className="space-y-4">
          <div className="bg-slate-900/30 border border-indigo-900 p-4">
            <h2 className="text-center text-indigo-400 mb-2 uppercase text-[10px] font-bold">Intelligence Node (MCP Sync)</h2>
            <AssetTracker onDataGenerated={(data) => setIntel(data)} />
          </div>

          <div className="bg-slate-900/20 border border-cyan-900 p-4 space-y-2">
            <h2 className="text-cyan-400 uppercase text-[10px] font-bold">Base Network Actions</h2>
            <div className="grid grid-cols-2 gap-3 pt-1">
               <a href={`https://basescan.org/address/${goldContract}`} target="_blank" rel="noreferrer" className="bg-indigo-900/50 border border-indigo-500 text-center py-2 px-1 text-[10px] font-bold hover:bg-indigo-600 transition-all text-white block truncate">VIEW CONTRACT</a>
               <a href={`https://basescan.org/address/${goldContract}#code`} target="_blank" rel="noreferrer" className="bg-slate-800 border border-slate-700 text-center py-2 px-1 text-[10px] font-bold uppercase hover:bg-slate-700 text-cyan-400 block truncate">Audit Code</a>
            </div>
          </div>

          <SovereignSettings />
        </section>
      </main>
    </div>
  );
}

export default App;
