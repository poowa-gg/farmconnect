const fs = require('fs');
const path = require('path');
const smsController = require('./smsController');

const farmersDbPath = path.join(__dirname, '../data/farmers.json');
const telemetryDbPath = path.join(__dirname, '../data/telemetry.json');

const THRESHOLDS = {
  moistureLow: 30,
  temperatureHigh: 35,
  humidityLow: 40
};

function normalizePhone(phone) {
  return String(phone || '').replace(/\D/g, '');
}

function readJson(filePath, fallback) {
  try {
    const raw = fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '');
    return JSON.parse(raw);
  } catch (_) {
    return fallback;
  }
}

function writeJson(filePath, data) {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
}

function ensureFarmer(farmers, phone) {
  if (!farmers[phone]) {
    farmers[phone] = {
      name: 'New Farmer',
      crop: 'maize',
      farmSize: 1.0,
      region: 'general',
      sensorData: { moisture: 45, temperature: 28, humidity: 60 },
      history: [],
      reputation: 0,
      questionsAnswered: 0,
      specialty: 'maize',
      verified: false,
      airtimeEarned: 0,
      language: 'english',
      pendingRatings: {},
      activeAssignments: {},
      alertState: {}
    };
  }

  if (!farmers[phone].alertState) {
    farmers[phone].alertState = {};
  }

  return farmers[phone];
}

function pushTelemetry(record) {
  const telemetry = readJson(telemetryDbPath, []);
  telemetry.push(record);

  // Keep recent entries only to avoid unbounded file growth.
  const capped = telemetry.slice(-2000);
  writeJson(telemetryDbPath, capped);
  return capped;
}

async function sendThresholdAlerts(farmerPhone, farmer, sensorData) {
  const alerts = [];
  const state = farmer.alertState || {};

  if (sensorData.moisture < THRESHOLDS.moistureLow && !state.moistureLowActive) {
    alerts.push(`Low soil moisture (${sensorData.moisture}%). Irrigation is recommended.`);
    state.moistureLowActive = true;
  }
  if (sensorData.moisture >= THRESHOLDS.moistureLow) {
    state.moistureLowActive = false;
  }

  if (sensorData.temperature > THRESHOLDS.temperatureHigh && !state.temperatureHighActive) {
    alerts.push(`High temperature (${sensorData.temperature}C). Reduce heat stress with evening watering.`);
    state.temperatureHighActive = true;
  }
  if (sensorData.temperature <= THRESHOLDS.temperatureHigh) {
    state.temperatureHighActive = false;
  }

  if (sensorData.humidity < THRESHOLDS.humidityLow && !state.humidityLowActive) {
    alerts.push(`Low humidity (${sensorData.humidity}%). Monitor for plant stress and pests.`);
    state.humidityLowActive = true;
  }
  if (sensorData.humidity >= THRESHOLDS.humidityLow) {
    state.humidityLowActive = false;
  }

  farmer.alertState = state;

  for (const message of alerts) {
    await smsController.sendAlert(farmerPhone, `FarmConnect alert: ${message}`);
  }

  return alerts;
}

exports.ingestTelemetry = async (req, res) => {
  const {
    phoneNumber,
    deviceId = 'sensor-1',
    moisture,
    temperature,
    humidity
  } = req.body || {};

  const normalizedPhone = normalizePhone(phoneNumber);
  const sensorData = {
    moisture: Number(moisture),
    temperature: Number(temperature),
    humidity: Number(humidity)
  };

  if (!normalizedPhone || Number.isNaN(sensorData.moisture) || Number.isNaN(sensorData.temperature) || Number.isNaN(sensorData.humidity)) {
    return res.status(400).json({ error: 'phoneNumber, moisture, temperature and humidity are required numeric fields.' });
  }

  const farmers = readJson(farmersDbPath, {});
  const farmer = ensureFarmer(farmers, normalizedPhone);
  farmer.sensorData = sensorData;
  farmer.lastDeviceId = deviceId;
  farmer.lastTelemetryAt = new Date().toISOString();

  const record = {
    phoneNumber: normalizedPhone,
    deviceId,
    sensorData,
    timestamp: new Date().toISOString()
  };

  pushTelemetry(record);
  const alertsSent = await sendThresholdAlerts(normalizedPhone, farmer, sensorData);

  farmers[normalizedPhone] = farmer;
  writeJson(farmersDbPath, farmers);

  return res.json({
    success: true,
    telemetry: record,
    alertsSent
  });
};

exports.getTelemetry = (req, res) => {
  const phone = normalizePhone(req.params.phoneNumber || req.query.phoneNumber);
  const telemetry = readJson(telemetryDbPath, []);
  const data = phone ? telemetry.filter((item) => item.phoneNumber === phone) : telemetry;
  return res.json({ count: data.length, data: data.slice(-200) });
};
