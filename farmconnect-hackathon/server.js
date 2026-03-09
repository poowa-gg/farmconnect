require('dotenv').config();
const express = require('express');
const bodyParser = require('body-parser');
const smsController = require('./controllers/smsController');
const iotController = require('./controllers/iotController');
const insightsController = require('./controllers/insightsController');
const fs = require('fs');
const path = require('path');

const app = express();
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use('/public', express.static(path.join(__dirname, 'public')));
const farmersDbPath = path.join(__dirname, 'data', 'farmers.json');

// ========== 1. Sensor Simulation Endpoint ==========
app.get('/api/sensor/:type', (req, res) => {
  const type = req.params.type;
  // Generate realistic random values
  let value;
  switch(type) {
    case 'moisture':
      value = Math.floor(Math.random() * (80 - 20) + 20); // 20-80%
      break;
    case 'temperature':
      value = Math.floor(Math.random() * (35 - 20) + 20); // 20-35°C
      break;
    case 'humidity':
      value = Math.floor(Math.random() * (90 - 40) + 40); // 40-90%
      break;
    default:
      return res.status(400).json({ error: 'Unknown sensor type' });
  }
  res.json({
    sensor: type,
    value: value,
    unit: type === 'temperature' ? '°C' : '%',
    timestamp: new Date().toISOString()
  });
});

function normalizePhone(phone) {
  return String(phone || '').replace(/\D/g, '');
}

function readFarmers() {
  const raw = fs.readFileSync(farmersDbPath, 'utf8').replace(/^\uFEFF/, '');
  return JSON.parse(raw);
}

function writeFarmers(farmers) {
  fs.writeFileSync(farmersDbPath, JSON.stringify(farmers, null, 2));
}

function getOrCreateFarmer(phoneNumber) {
  const farmers = readFarmers();
  const phone = normalizePhone(phoneNumber);
  if (!farmers[phone]) {
    farmers[phone] = {
      name: 'New Farmer',
      crop: 'maize',
      farmSize: 1.0,
      region: 'general',
      sensorData: { moisture: 45, temperature: 28, humidity: 60 },
      history: [],
      language: 'english'
    };
  }
  if (!farmers[phone].language) farmers[phone].language = 'english';
  return { farmers, phone, farmer: farmers[phone] };
}

const ussdText = {
  english: {
    menu: 'CON Welcome to FarmConnect\n1. Check Soil Moisture\n2. Activate Irrigation\n3. Farm Summary\n4. Ask a Question\n5. Change Language\n6. Onboarding Guide',
    moisture: (m) => `END Soil moisture is ${m}%. ${m < 30 ? 'Needs watering!' : 'Optimal.'}`,
    irrigation: "END Irrigation activated for 30 minutes. You'll receive SMS confirmation.",
    summary: (f) => `END Farm Summary:\nCrop: ${f.crop}\nMoisture: ${f.sensorData.moisture}%\nTemp: ${f.sensorData.temperature}C\nHumidity: ${f.sensorData.humidity}%`,
    ask: 'CON Type your question and send. Example: My maize leaves are yellow',
    askThanks: "END Thank you. We'll send advice via SMS shortly.",
    langMenu: 'CON Choose language:\n1. English\n2. Yoruba\n3. Igbo\n4. Hausa\n5. French',
    onboard: 'END Guide:\n1=Moisture\n2=Irrigation\n3=Summary\n4=Ask question\nSMS HELP for full guide.',
    langSet: (lang) => `END Language changed to ${lang}.`
  },
  yoruba: {
    menu: 'CON E kaabo si FarmConnect\n1. Wo ipele omi ile\n2. Bere irigeson\n3. Akoko oko\n4. Beere ibeere\n5. Yi ede pada\n6. Itosona lilo',
    moisture: (m) => `END Ipele omi ile je ${m}%. ${m < 30 ? 'O nilo omi!' : 'O dara.'}`,
    irrigation: 'END A ti bere irigeson fun iseju 30.',
    summary: (f) => `END Akojo Oko:\nEru: ${f.crop}\nOmi: ${f.sensorData.moisture}%\nOtutu: ${f.sensorData.temperature}C\nHumidity: ${f.sensorData.humidity}%`,
    ask: 'CON Ko ibeere re ki o si fi ranse.',
    askThanks: 'END O seun. A o fi idahun ranse lori SMS laipe.',
    langMenu: 'CON Yan ede:\n1. English\n2. Yoruba\n3. Igbo\n4. Hausa\n5. French',
    onboard: 'END Itosona:\n1=Omi ile\n2=Irigeson\n3=Akoko oko\n4=Ibeere\nSMS HELP fun alaye kikun.',
    langSet: (lang) => `END A ti yi ede pada si ${lang}.`
  },
  igbo: {
    menu: 'CON Nnabo na FarmConnect\n1. Lelee mmiri ala\n2. Bido irrigation\n3. Nchikota ugbo\n4. Juo ajuju\n5. Gbanwee asusu\n6. Ntuziaka',
    moisture: (m) => `END Mmiri n'ala bu ${m}%. ${m < 30 ? 'Choro mmiri!' : 'O di mma.'}`,
    irrigation: 'END A malitela irrigation nkeji 30.',
    summary: (f) => `END Nchikota Ugbo:\nUbi: ${f.crop}\nMmiri: ${f.sensorData.moisture}%\nOkpomoku: ${f.sensorData.temperature}C\nHumidity: ${f.sensorData.humidity}%`,
    ask: 'CON Dee ajụjụ gi zipu.',
    askThanks: 'END Dalu. Anyi ga-eziga aziza site na SMS ugbu a.',
    langMenu: 'CON Horo asusu:\n1. English\n2. Yoruba\n3. Igbo\n4. Hausa\n5. French',
    onboard: 'END Ntuziaka:\n1=Mmiri ala\n2=Irrigation\n3=Nchikota\n4=Ajuju\nZipu SMS HELP maka nkowa zuru ezu.',
    langSet: (lang) => `END Asusu agbanweela gaa ${lang}.`
  },
  hausa: {
    menu: 'CON Barka da zuwa FarmConnect\n1. Duba danshin kasa\n2. Kunna ban ruwa\n3. Takaitaccen rahoto\n4. Yi tambaya\n5. Canza harshe\n6. Jagorar amfani',
    moisture: (m) => `END Danshin kasa ${m}%. ${m < 30 ? 'Ana bukatar ruwa!' : 'Yana da kyau.'}`,
    irrigation: 'END An kunna ban ruwa na minti 30.',
    summary: (f) => `END Rahoton Noma:\nShuka: ${f.crop}\nDanshi: ${f.sensorData.moisture}%\nZafi: ${f.sensorData.temperature}C\nHumidity: ${f.sensorData.humidity}%`,
    ask: 'CON Rubuta tambayarka ka tura.',
    askThanks: 'END Na gode. Za mu turo shawara ta SMS nan ba da jimawa ba.',
    langMenu: 'CON Zabi harshe:\n1. English\n2. Yoruba\n3. Igbo\n4. Hausa\n5. French',
    onboard: 'END Jagora:\n1=Danshin kasa\n2=Ban ruwa\n3=Rahoto\n4=Tambaya\nAika SMS HELP don cikakken jagora.',
    langSet: (lang) => `END An canza harshe zuwa ${lang}.`
  },
  french: {
    menu: 'CON Bienvenue sur FarmConnect\n1. Humidite du sol\n2. Activer irrigation\n3. Resume ferme\n4. Poser une question\n5. Changer de langue\n6. Guide de demarrage',
    moisture: (m) => `END Humidite du sol: ${m}%. ${m < 30 ? 'Arrosage necessaire!' : 'Niveau optimal.'}`,
    irrigation: 'END Irrigation activee pour 30 minutes.',
    summary: (f) => `END Resume Ferme:\nCulture: ${f.crop}\nHumidite: ${f.sensorData.moisture}%\nTemperature: ${f.sensorData.temperature}C\nAir: ${f.sensorData.humidity}%`,
    ask: 'CON Ecrivez votre question et envoyez.',
    askThanks: 'END Merci. Nous enverrons le conseil par SMS.',
    langMenu: 'CON Choisissez la langue:\n1. English\n2. Yoruba\n3. Igbo\n4. Hausa\n5. French',
    onboard: 'END Guide:\n1=Humidite\n2=Irrigation\n3=Resume\n4=Question\nEnvoyez SMS HELP pour guide complet.',
    langSet: (lang) => `END Langue changee en ${lang}.`
  }
};

// ========== 2. USSD Endpoint ==========
app.get('/ussd', (req, res) => res.status(200).send('USSD callback live. Use POST.'));
app.post('/ussd', (req, res) => {
  const { phoneNumber, text = '' } = req.body;
  console.log(`USSD from ${phoneNumber}: ${text}`);
  const { farmers, phone, farmer } = getOrCreateFarmer(phoneNumber);
  const locale = ussdText[farmer.language] ? farmer.language : 'english';
  const ui = ussdText[locale];
  let response = '';

  if (text === '') {
    response = ui.menu;
  } else if (text === '1') {
    response = ui.moisture(farmer.sensorData.moisture);
  } else if (text === '2') {
    response = ui.irrigation;
    smsController.sendAlert(phone, 'Irrigation started on your farm.');
  } else if (text === '3') {
    response = ui.summary(farmer);
  } else if (text === '4') {
    response = ui.ask;
  } else if (text.startsWith('4*')) {
    response = ui.askThanks;
    (async () => {
      const advice = await require('./controllers/aiController').getAdvice(
        text.split('*').pop(),
        farmer.sensorData || { moisture: 45, temperature: 28, humidity: 60 },
        farmer.crop || 'maize',
        farmer.language || 'english'
      );
      await smsController.sendAlert(phone, advice);
    })();
  } else if (text === '5') {
    response = ui.langMenu;
  } else if (text.startsWith('5*')) {
    const choice = text.split('*')[1];
    const map = { '1': 'english', '2': 'yoruba', '3': 'igbo', '4': 'hausa', '5': 'french' };
    const newLang = map[choice];
    if (!newLang) {
      response = ui.langMenu;
    } else {
      farmer.language = newLang;
      farmers[phone] = farmer;
      writeFarmers(farmers);
      response = ussdText[newLang].langSet(newLang);
    }
  } else if (text === '6') {
    response = ui.onboard;
  } else {
    response = ui.onboard;
  }

  farmers[phone] = farmer;
  writeFarmers(farmers);

  res.set('Content-Type', 'text/plain');
  res.send(response);
});

// ========== 3. SMS Webhook (for incoming messages) ==========
app.get('/sms/incoming', (req, res) => res.status(200).send('SMS callback live. Use POST.'));
app.post('/sms/incoming', smsController.handleIncoming);

// ========== 4. Trigger Alert (for demo) ==========
app.post('/api/trigger-alert', async (req, res) => {
  const { phoneNumber, message } = req.body;
  if (!phoneNumber || !message) {
    return res.status(400).json({ error: 'Missing phoneNumber or message' });
  }
  await smsController.sendAlert(phoneNumber, message);
  res.json({ success: true });
});

// ========== 5. IoT Telemetry Endpoints ==========
app.post('/api/iot/telemetry', iotController.ingestTelemetry);
app.get('/api/iot/telemetry', iotController.getTelemetry);
app.get('/api/iot/telemetry/:phoneNumber', iotController.getTelemetry);

// ========== 6. Insights Endpoints ==========
app.get('/api/insights/summary', insightsController.getSummary);
app.get('/api/insights/trends', insightsController.getTrends);
app.post('/api/insights/sim-swap', insightsController.checkSimSwap);

// ========== 7. Health Check ==========
app.get('/', (req, res) => {
  res.send('FarmConnect 2.0 API is running ??');
});

app.get('/dashboard', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'dashboard.html'));
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});

