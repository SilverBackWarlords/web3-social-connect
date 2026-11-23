import re
from pathlib import Path

path = Path("src/App.jsx")
src = path.read_text()

start_marker = "{walletMenuOpen && ("
start_idx = src.find(start_marker)
assert start_idx != -1, "Could not find '{walletMenuOpen && (' in src/App.jsx"

# Walk braces starting from '(' right after '&& '
paren_start = src.find("(", start_idx + len(start_marker) - 1)
depth = 0
end_idx = -1
for i in range(paren_start, len(src)):
    ch = src[i]
    if ch == "(":
        depth += 1
    elif ch == ")":
        depth -= 1
        if depth == 0:
            end_idx = i + 1
            break

assert end_idx != -1, "Could not find matching closing ')' for walletMenuOpen block"
if src[end_idx : end_idx + 1] == "}":
    end_idx += 1

new_menu = """{walletMenuOpen && (
                    <div
                      style={{
                        position: "fixed",
                        left: "16px",
                        right: "16px",
                        top: "128px",
                        maxWidth: "420px",
                        marginLeft: "auto",
                        background: "#0f172a",
                        border: "1px solid rgba(56, 189, 248, 0.45)",
                        borderRadius: "12px",
                        padding: "12px",
                        boxShadow: "0 12px 32px rgba(0, 0, 0, 0.7)",
                        zIndex: 80,
                        boxSizing: "border-box",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          fontSize: "11px",
                          color: "#94a3b8",
                          marginBottom: "8px",
                          fontWeight: "600",
                        }}
                      >
                        <span>Select Wallet (Swipe Left / Right)</span>
                        <button
                          type="button"
                          onClick={() => setWalletMenuOpen(false)}
                          style={{
                            background: "transparent",
                            border: "none",
                            color: "#94a3b8",
                            cursor: "pointer",
                            fontSize: "13px",
                            padding: "0 4px",
                          }}
                        >
                          ✕
                        </button>
                      </div>
                      <div
                        style={{
                          display: "flex",
                          gap: "8px",
                          overflowX: "auto",
                          overflowY: "hidden",
                          WebkitOverflowScrolling: "touch",
                          overscrollBehaviorX: "contain",
                          paddingBottom: "6px",
                          maxWidth: "100%",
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
                  )}"""

updated_src = src[:start_idx] + new_menu + src[end_idx:]
path.write_text(updated_src)
print("Successfully updated walletMenuOpen block in src/App.jsx")
