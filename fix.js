const fs = require('fs');
let code = fs.readFileSync('server.mjs', 'utf8');

if (!code.includes('fileURLToPath')) {
  code = `import { fileURLToPath } from 'url';\nimport { dirname } from 'path';\nconst __filename = fileURLToPath(import.meta.url);\nconst __dirname = dirname(__filename);\n\n` + code;
}

const firstExport = code.indexOf('export default app;');
if (firstExport !== -1) {
  code = code.substring(0, firstExport + 'export default app;'.length);
} else {
  code += '\nexport default app;\n';
}

code += `\nif (process.argv[1] === __filename) {\n  const PORT = process.env.PORT || 3000;\n  app.listen(PORT, () => {\n    console.log(\`Sovereign backend active on port \${PORT}\`);\n  });\n}\n`;

fs.writeFileSync('server.mjs', code, 'utf8');
console.log('Successfully repaired server.mjs!');
