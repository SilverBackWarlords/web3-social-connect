import React, { useState, useEffect } from "react";
import { db } from "../index";
import { collection, query, orderBy, onSnapshot } from "firebase/firestore";

const SovereignFeed = () => {
  const [posts, setPosts] = useState([]);
  const [status, setStatus] = useState("INITIALIZING...");

  useEffect(() => {
    setStatus("SCANNING SECURE NODE...");
    
    try {
      const q = query(collection(db, "transmissions"), orderBy("timestamp", "desc"));
      
      const unsubscribe = onSnapshot(q, (querySnapshot) => {
        const transmissions = [];
        querySnapshot.forEach((doc) => {
          transmissions.push({ id: doc.id, ...doc.data() });
        });
        setPosts(transmissions);
        setStatus("ONLINE");
      }, (e) => {
        console.error("Firestore Feed Sync Error:", e);
        setStatus("NODE_OFFLINE");
      });

      return () => unsubscribe();
    } catch (e) {
      console.error("Firestore Initialization Error:", e);
      setStatus("CONFIG_ERROR");
    }
  }, []);

  return (
    <div className="font-mono">
      <div className="text-[10px] mb-4 text-cyan-700 uppercase tracking-widest border-b border-cyan-900 pb-1">
        Status: <span className={status === "ONLINE" ? "text-green-500" : "text-red-500"}>{status}</span>
      </div>
      
      <div className="space-y-4">
        {posts && posts.length > 0 ? (
          posts.map((post) => (
            <div key={post.id} className="border-b border-cyan-900/30 pb-3">
              <div className="flex justify-between items-center mb-1">
                <p className="text-[9px] text-slate-500">
                  [{post.timestamp?.toDate ? new Date(post.timestamp.toDate()).toLocaleString() : 'PENDING_SYNC'}]
                </p>
                <p className="text-[8px] text-cyan-800">
                  SENDER: {post.sender?.substring(0, 6)}...{post.sender?.substring(38)}
                </p>
              </div>
              <div className="text-cyan-100 text-xs leading-relaxed overflow-hidden whitespace-pre-wrap">
                {post.content}
              </div>
            </div>
          ))
        ) : (
          <div className="text-slate-600 text-[10px] py-10 text-center border border-dashed border-slate-800">
            NO ACTIVE FIRESTORE TRANSMISSIONS FOUND
          </div>
        )}
      </div>
    </div>
  );
};

export default SovereignFeed;
