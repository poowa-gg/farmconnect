const fs = require('fs');
const path = require('path');
const africastalking = require('africastalking')({
  apiKey: process.env.AT_API_KEY,
  username: process.env.AT_USERNAME
});

const insights = africastalking.INSIGHTS;
const telemetryDbPath = path.join(__dirname, '../data/telemetry.json');

function normalizePhone(phone) {
  return String(phone || '').replace(/\D/g, '');
}

function readTelemetry() {
  try {
    return JSON.parse(fs.readFileSync(telemetryDbPath, 'utf8').replace(/^\uFEFF/, ''));
  } catch (_) {
    return [];
  }
}

function filterByWindow(items, hours) {
  const now = Date.now();
  const ms = Number(hours) * 60 * 60 * 1000;
  return items.filter((item) => (now - new Date(item.timestamp).getTime()) <= ms);
}

function summarize(items) {
  if (items.length === 0) {
    return {
      count: 0,
      averages: { moisture: null, temperature: null, humidity: null },
      min: { moisture: null, temperature: null, humidity: null },
      max: { moisture: null, temperature: null, humidity: null }
    };
  }

  const moisture = items.map((x) => x.sensorData.moisture);
  const temperature = items.map((x) => x.sensorData.temperature);
  const humidity = items.map((x) => x.sensorData.humidity);

  const avg = (arr) => arr.reduce((a, b) => a + b, 0) / arr.length;
  return {
    count: items.length,
    averages: {
      moisture: Number(avg(moisture).toFixed(2)),
      temperature: Number(avg(temperature).toFixed(2)),
      humidity: Number(avg(humidity).toFixed(2))
    },
    min: {
      moisture: Math.min(...moisture),
      temperature: Math.min(...temperature),
      humidity: Math.min(...humidity)
    },
    max: {
      moisture: Math.max(...moisture),
      temperature: Math.max(...temperature),
      humidity: Math.max(...humidity)
    }
  };
}

exports.getSummary = (req, res) => {
  const phone = normalizePhone(req.query.phoneNumber);
  const hours = Number(req.query.hours || 24);

  let telemetry = readTelemetry();
  if (phone) {
    telemetry = telemetry.filter((item) => item.phoneNumber === phone);
  }
  telemetry = filterByWindow(telemetry, hours);

  return res.json({
    phoneNumber: phone || null,
    hours,
    summary: summarize(telemetry)
  });
};

exports.getTrends = (req, res) => {
  const phone = normalizePhone(req.query.phoneNumber);
  const hours = Number(req.query.hours || 24);
  const points = Number(req.query.points || 50);

  let telemetry = readTelemetry();
  if (phone) {
    telemetry = telemetry.filter((item) => item.phoneNumber === phone);
  }
  telemetry = filterByWindow(telemetry, hours);

  const data = telemetry.slice(-points).map((item) => ({
    timestamp: item.timestamp,
    moisture: item.sensorData.moisture,
    temperature: item.sensorData.temperature,
    humidity: item.sensorData.humidity,
    deviceId: item.deviceId,
    phoneNumber: item.phoneNumber
  }));

  return res.json({ phoneNumber: phone || null, hours, count: data.length, data });
};

exports.checkSimSwap = async (req, res) => {
  try {
    const { phoneNumbers } = req.body || {};
    if (!phoneNumbers) {
      return res.status(400).json({ error: 'phoneNumbers is required (string or array).' });
    }

    const payload = Array.isArray(phoneNumbers)
      ? phoneNumbers.map((p) => `+${normalizePhone(p)}`)
      : `+${normalizePhone(phoneNumbers)}`;

    const response = await insights.checkSimSwapState(payload);
    return res.json({ success: true, response });
  } catch (error) {
    return res.status(500).json({
      success: false,
      error: error.message || 'Insights API request failed'
    });
  }
};
