const fs = require('fs');
let code = fs.readFileSync('src/App.js', 'utf8');
code = code.replace(/fetch\((['"])\/api\/create-checkout-session\1/g, 'fetch("https://web3-social-connect.onrender.com/api/create-checkout-session"');
code = code.replace(/fetch\(BACKEND_URL\s*\+\s*(['"])\/api\/create-checkout-session\1\)/g, 'fetch("https://web3-social-connect.onrender.com/api/create-checkout-session")');
fs.writeFileSync('src/App.js', code, 'utf8');
console.log("✅ Successfully patched src/App.js with absolute Render URL!");
