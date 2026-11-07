import fs from 'fs';

let content = fs.readFileSync('run-agent.js', 'utf8');

const updatedCallCloudAgent = `
async function callCloudAgent(prompt) {
  const modelsToTry = ['gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.5-flash-lite'];
  for (const model of modelsToTry) {
    try {
      const response = await ai.models.generateContent({
        model: model,
        contents: prompt,
        config: {
          systemInstruction: systemInstruction,
          temperature: 0.2
        }
      });
      return response.text;
    } catch (err) {
      if (err.status === 503 || err.message?.includes('503')) {
        console.log(\`[503 Busy] \${model} overloaded, falling back...\`);
        continue;
      }
      throw err;
    }
  }
  throw new Error("All model endpoints are currently overloaded. Please try again shortly.");
}
`;

content = content.replace(/async function callCloudAgent[\s\S]*?\n\}/, updatedCallCloudAgent.trim());
fs.writeFileSync('run-agent.js', content, 'utf8');
console.log("Added automatic 503 fallback handling to run-agent.js");
