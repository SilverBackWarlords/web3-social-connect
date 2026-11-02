import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '.env') });

async function testSubgraph() {
  const subgraphUrl = process.env.SUBGRAPH_URL;
  if (!subgraphUrl) {
    console.error("❌ Error: SUBGRAPH_URL is missing or empty in .env");
    process.exit(1);
  }

  console.log(`🔍 Querying Subgraph endpoint...`);

  try {
    const response = await fetch(subgraphUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: `{ _meta { block { number } } }`
      })
    });

    const result = await response.json();
    
    if (result.errors) {
      console.error("⚠️ Subgraph query returned errors:", JSON.stringify(result.errors, null, 2));
    } else if (result.data?._meta?.block?.number) {
      console.log(`✅ Subgraph connected successfully!`);
      console.log(`📦 Latest Indexed Block: ${result.data._meta.block.number}`);
    } else {
      console.log("ℹ️ Connected, but returned response:", JSON.stringify(result, null, 2));
    }
  } catch (err) {
    console.error(`❌ Network error reaching Subgraph: ${err.message}`);
  }
}

testSubgraph();
