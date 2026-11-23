from pathlib import Path

path = Path("src/App.jsx")
src = path.read_text()

src = src.replace(
    'import { ConnectButton } from "@rainbow-me/rainbowkit";\n',
    '',
    1
)
src = src.replace(
    'import { useAccount } from "wagmi";\n',
    'import { useAccount, useConnect, useDisconnect } from "wagmi";\n',
    1
)
src = src.replace(
    '  const { address } = useAccount();\n',
    '  const { address, isConnected } = useAccount();\n  const { connect, connectors, isPending: isConnecting } = useConnect();\n  const { disconnect } = useDisconnect();\n',
    1
)

old_btn_block = """            <div style={{ flexShrink: 0, position: "relative", zIndex: 30 }}>
              <ConnectButton showBalance={false} chainStatus="icon" accountStatus="address" />
            </div>"""

new_btn_block = """            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", flexShrink: 0, position: "relative", zIndex: 30 }}>
              {isConnected && address ? (
                <>
                  <span
                    style={{
                      background: "rgba(15, 23, 42, 0.9)",
                      color: "#7dd3fc",
                      border: "1px solid rgba(56, 189, 248, 0.45)",
                      padding: "8px 12px",
                      borderRadius: "8px",
                      fontSize: "12px",
                      fontWeight: "bold",
                      fontFamily: "monospace",
                    }}
                  >
                    {`${address.slice(0, 6)}...${address.slice(-4)}`}
                  </span>
                  <button
                    type="button"
                    onClick={() => disconnect()}
                    style={{
                      background: "rgba(30, 41, 59, 0.9)",
                      color: "#e2e8f0",
                      border: "1px solid #475569",
                      padding: "8px 12px",
                      borderRadius: "8px",
                      fontSize: "12px",
                      fontWeight: "600",
                      cursor: "pointer",
                    }}
                  >
                    Disconnect
                  </button>
                </>
              ) : (
                connectors.map((connector) => (
                  <button
                    key={connector.uid || connector.id || connector.name}
                    type="button"
                    disabled={isConnecting}
                    onClick={() => connect({ connector })}
                    style={{
                      background: "linear-gradient(135deg, #0284c7, #2563eb)",
                      color: "#fff",
                      border: "1px solid #38bdf8",
                      padding: "8px 12px",
                      borderRadius: "8px",
                      fontSize: "12px",
                      fontWeight: "bold",
                      cursor: isConnecting ? "wait" : "pointer",
                    }}
                  >
                    {connector.name}
                  </button>
                ))
              )}
            </div>"""

assert old_btn_block in src, "Expected ConnectButton block not found in src/App.jsx"
src = src.replace(old_btn_block, new_btn_block, 1)

path.write_text(src)
print("Successfully patched src/App.jsx")
