import re

print("🔍 RUNNING NATIVE ENVIRONMENT REPOSITORY PARSING AUDIT...")

try:
    with open(".env", "r", encoding="utf-8-sig") as f:
        lines = f.readlines()
except FileNotFoundError:
    print("❌ ERROR: Your .env file could not be found.")
    exit(1)

unclosed_quote = False
for idx, line in enumerate(lines, 1):
    cleaned = line.strip()
    if not cleaned or cleaned.startswith("#"):
        continue
        
    # Check if the line has mismatched quotation marks
    quotes = cleaned.count('"') + cleaned.count("'")
    if quotes % 2 != 0:
        print(f"⚠️ PARSING ALERT [Line {idx}]: Mismatched or unclosed quote found: {cleaned}")
        unclosed_quote = True

    # Validate standard key-value assignments
    if "=" not in cleaned:
        print(f"⚠️ PARSING ALERT [Line {idx}]: Line contains an invalid assignment format (missing '='): {cleaned}")

if not unclosed_quote:
    print("✅ File structure check complete. No mismatched quotes detected.")
