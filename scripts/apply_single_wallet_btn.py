import re
from pathlib import Path

path = Path("src/App.jsx")
src = path.read_text()

if "const [walletMenuOpen, setWalletMenuOpen] = useState(false);" not in src:
    src = src.replace(
        "  const { disconnect } = useDisconnect();\n",
        "  const { disconnect } = useDisconnect();\n  const [walletMenuOpen, setWalletMenuOpen] = useState(false);\n",
        1,
    )

if "useEffect(() => {\n    if (isConnected) setWalletMenuOpen(false);" not in src:
    src = src.replace(
        "  useEffect(() => {\n    if (hasIdentity) {",
        "  useEffect(() => {\n    if (isConnected) setWalletMenuOpen(false);\n  }, [isConnected]);\n\n  useEffect(() => {\n    if (hasIdentity) {",
        1,
    )

replacement = """<div style={{ position: "relative", flexShrink: 0, zIndex: 30 }}>
          {isConnected && address ? (
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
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
            </div>
          ) : (
            <>
              <button
                type="button"
                disabled={isConnecting}
                onClick={() => setWalletMenuOpen((prev) => !prev)}
                style={{
                  background: "linear-gradient(135deg, #0284c7, #2563eb)",
                  color: "#fff",
                  border: "1px solid #38bdf8",
                  padding: "8px 14px",
                  borderRadius: "8px",
                  fontSize: "12px",
                  fontWeight: "bold",
                  cursor: isConnecting ? "wait" : "pointer",
                  whiteSpace: "nowrap",
                }}
              >
                {isConnecting ? "Connecting..." : "Connect Wallet"}
              </button>

              {walletMenuOpen && (
                <div
                  style={{
                    position: "absolute",
                    right: 0,
                    top: "calc(100% + 8px)",
                    width: "min(320px, 85vw)",
                    background: "#0f172a",
                    border: "1px solid rgba(56, 189, 248, 0.45)",
                    borderRadius: "12px",
                    padding: "12px",
                    boxShadow: "0 12px 32px rgba(0, 0, 0, 0.65)",
                    zIndex: 50,
                  }}
                >
                  <div
                    style={{
                      fontSize: "11px",
                      color: "#94a3b8",
                      marginBottom: "8px",
                      fontWeight: "600",
                    }}
                  >
                    Select Wallet (Swipe / Scroll)
                  </div>
                  <div
                    style={{
                      display: "flex",
                      gap: "8px",
                      overflowX: "auto",
                      paddingBottom: "6px",
                    }}
                  >
                    {connectors.map((connector) => (
                      <button
                        key={connector.uid || connector.id || connector.name}
                        type="button"
                        disabled={isConnecting}
                        onClick={() => {
                          setWalletMenuOpen(false);
                          connect({ connector });
                        }}
                        style={{
                          background: "rgba(30, 41, 59, 0.95)",
                          color: "#f8fafc",
                          border: "1px solid rgba(56, 189, 248, 0.35)",
                          padding: "8px 12px",
                          borderRadius: "8px",
                          fontSize: "12px",
                          fontWeight: "600",
                          cursor: "pointer",
                          whiteSpace: "nowrap",
                          flexShrink: 0,
                        }}
                      >
                        {connector.name}
                      </button>
                    ))}
                    <a
                      href="https://keys.gemini.com"
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        background: "rgba(14, 165, 233, 0.15)",
                        color: "#7dd3fc",
                        border: "1px solid rgba(56, 189, 248, 0.45)",
                        padding: "8px 12px",
                        borderRadius: "8px",
                        fontSize: "12px",
                        fontWeight: "600",
                        textDecoration: "none",
                        whiteSpace: "nowrap",
                        flexShrink: 0,
                      }}
                    >
                      Gemini Wallet ↗
                    </a>
                  </div>
                </div>
              )}
            </>
          )}
        </div>"""

pattern = re.compile(
    r'<div\s+style=\{\{\s*display:\s*"flex",\s*alignItems:\s*"center",\s*gap:\s*"8px"[\s\S]*?connectors\.map\([\s\S]*?\)\s*\)\s*\}\s*</div>',
    re.M,
)
new_src, count = pattern.subn(replacement, src, count=1)
assert count == 1, f"Expected 1 match for wallet button container, got {count}"
path.write_text(new_src)
print("Patched src/App.jsx with single Connect Wallet picker")
