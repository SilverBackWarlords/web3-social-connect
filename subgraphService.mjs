import dotenv from 'dotenv';
dotenv.config();

/**
 * Executes GraphQL queries against your Base Subgraph endpoint
 */
export async function querySubgraph(query, variables = {}) {
  const endpoint = process.env.SUBGRAPH_URL;
  if (!endpoint) {
    throw new Error('SUBGRAPH_URL is not configured in .env');
  }

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  });

  const result = await response.json();
  if (result.errors) {
    throw new Error(`Subgraph query error: ${JSON.stringify(result.errors)}`);
  }

  return result.data;
}

/**
 * Fetch current indexed block status
 */
export async function getLatestBlock() {
  const data = await querySubgraph(`{ _meta { block { number } } }`);
  return data?._meta?.block?.number;
}
