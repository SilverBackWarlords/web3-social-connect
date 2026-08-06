const axios = require('axios');
const { getAccessToken } = require('./cjAuth');

/**
 * Sends a fulfillment order to CJdropshipping
 * @param {Object} customer Shipping information collected off-chain
 * @param {string} vid Exact CJ Variant ID
 */
async function createDropshipOrder(customer, vid) {
  try {
    const accessToken = await getAccessToken();

    const orderPayload = {
      orderNumber: `RCS-${Date.now()}`,
      fromCountryCode: customer.fromCountryCode || 'CN', // Origin warehouse (CN = China)
      logisticName: customer.logisticName || 'CJ Packet Ordinary', // Shipping method selection
      shippingCustomerName: customer.fullName,
      shippingAddress: customer.address,
      shippingCity: customer.city,
      shippingState: customer.state,
      shippingCountryCode: customer.countryCode || 'US',
      shippingCountry: customer.country || 'United States',
      shippingZip: customer.zip,
      shippingPhone: customer.phone || '3135550199',
      products: [
        {
          vid: vid,
          quantity: 1
        }
      ]
    };

    const response = await axios.post(
      'https://developers.cjdropshipping.com/api2.0/v1/shopping/order/createOrderV3',
      orderPayload,
      {
        headers: {
          'Content-Type': 'application/json',
          'CJ-Access-Token': accessToken
        }
      }
    );

    if (response.data.code === 200 || response.data.result === true) {
      console.log('✅ CJ Order Created Successfully:', response.data.data);
      return response.data.data;
    } else {
      console.error('❌ CJ Order Validation Failed:', response.data);
      throw new Error(response.data.message || 'CJ Order creation rejected');
    }
  } catch (error) {
    if (error.response) {
      console.error('❌ CJ API Return Error (Status ' + error.response.status + '):', JSON.stringify(error.response.data, null, 2));
    } else {
      console.error('❌ Error executing CJ Order:', error.message);
    }
    throw error;
  }
}

module.exports = { createDropshipOrder };
