import re

print("🛠️ INITIALIZING PYTHON3 DEEP ENVIRONMENT REPAIR UTILITY...")

# 1. Read your hidden environmental file as a clean text string
try:
    with open(".env", "r", encoding="utf-8") as f:
        env_content = f.read()
except FileNotFoundError:
    print("❌ ERROR: Your .env file could not be found.")
    exit(1)

# 2. Extract and tightly flatten your multiline Coinbase Secret certificate block
secret_pattern = r'(COINBASE_CDP_API_KEY_SECRET\s*=\s*")(.*?)(")'
match = re.search(secret_pattern, env_content, re.DOTALL)

if match:
    opening, inner_key, closing = match.groups()
    
    # Strip carriage returns and replace real multi-line breaks with literal \n strings
    flattened_key = inner_key.replace("\r", "").replace("\n", "\\n")
    
    # Reassemble the file string cleanly with zero dangling white spaces
    reconstructed_line = f'COINBASE_CDP_API_KEY_SECRET="{flattened_key}"'
    env_content = re.sub(secret_pattern, reconstructed_line, env_content, flags=re.DOTALL)
    
    # 3. Save the repaired variables block cleanly back to your drive tracks
    with open(".env", "w", encoding="utf-8", newline="\n") as f:
        f.write(env_content)
        
    print("✅ SUCCESS: Your Coinbase Private Key has been successfully flattened into a single clean line!")
else:
    print("ℹ️ No multiline Coinbase secret key blocks were found or it is already flat.")
