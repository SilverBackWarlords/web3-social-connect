const axios = require('axios');
require('dotenv').config();

/**
 * Fetches the CJdropshipping Access Token using the API Key stored in .env
 */
async function getAccessToken() {
  try {
    const response = await axios.post(
      'https://developers.cjdropshipping.com/api2.0/v1/authentication/getAccessToken',
      { apiKey: process.env.CJ_API_KEY },
      { headers: { 'Content-Type': 'application/json' } }
    );

    if (response.data.code === 200) {
      return response.data.data.accessToken;
    } else {
      throw new Error(`CJ Auth Failed: ${response.data.message}`);
    }
  } catch (error) {
    console.error('Error fetching CJ Access Token:', error.message);
    throw error;
  }
}

module.exports = { getAccessToken };
