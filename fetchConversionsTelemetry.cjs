const { BetaAnalyticsDataClient } = require('@google-analytics/data');

const analyticsDataClient = new BetaAnalyticsDataClient();
const propertyId = '546574823';

async function runConversionsReport() {
  console.log('🛍️ === FETCHING GA4 CONVERSION & E-COMMERCE TELEMETRY ===\n');

  try {
    const [response] = await analyticsDataClient.runReport({
      property: `properties/${propertyId}`,
      dateRanges: [
        {
          startDate: '7daysAgo',
          endDate: 'today',
        },
      ],
      dimensions: [
        { name: 'eventName' },
      ],
      metrics: [
        { name: 'eventCount' },
        { name: 'totalUsers' },
      ],
      orderBys: [
        {
          metric: { metricName: 'eventCount' },
          desc: true,
        },
      ],
      limit: 10,
    });

    console.log(`📊 Top Events for Property ${propertyId} (Last 7 Days):\n`);

    if (!response.rows || response.rows.length === 0) {
      console.log('ℹ️ No event telemetry recorded yet.');
      return;
    }

    response.rows.forEach((row, index) => {
      const eventName = row.dimensionValues[0].value;
      const eventCount = row.metricValues[0].value;
      const totalUsers = row.metricValues[1].value;
      console.log(`  ${index + 1}. Event: [${eventName}] -> Count: ${eventCount} | Unique Users: ${totalUsers}`);
    });

  } catch (error) {
    console.error('❌ Error fetching conversion telemetry:', error.message);
  }
}

runConversionsReport();
