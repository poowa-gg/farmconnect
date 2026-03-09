const africastalking = require('africastalking')({
  apiKey: process.env.AT_API_KEY,
  username: process.env.AT_USERNAME
});
const sms = africastalking.SMS;
const aiController = require('./aiController');
const communityController = require('./communityController');
const fs = require('fs');
const path = require('path');

const farmersDbPath = path.join(__dirname, '../data/farmers.json');

const SUPPORTED_LANGUAGES = {
  english: 'English',
  yoruba: 'Yoruba',
  igbo: 'Igbo',
  hausa: 'Hausa',
  french: 'French'
};

const TRANSLATIONS = {
  english: {
    langSet: (lang) => `Language set to ${SUPPORTED_LANGUAGES[lang]}.`,
    langHelp: 'Use: LANG yoruba|igbo|hausa|french|english',
    moisture: (m) => `Soil moisture is ${m}%. ${m < 30 ? 'Needs watering!' : 'Optimal levels.'}`,
    irrigation: "Irrigation activated for 30 minutes. You'll be notified when done.",
    summary: (f) => `Farm: ${f.crop} | Moisture: ${f.sensorData.moisture}% | Temp: ${f.sensorData.temperature}C | Humidity: ${f.sensorData.humidity}%`,
    rateHelp: 'To rate expert advice, reply: RATE requestId phone 1 (helpful) or 2 (not helpful).',
    invalidRate: 'Invalid rating format. Use: RATE requestId phone 1 or RATE requestId phone 2',
    rateSaved: (phone, score) => `Rating saved for ${phone}: ${score === '1' ? 'helpful' : 'not helpful'}.`,
    thanksExpert: 'Thanks. Your advice was delivered to the farmer.',
    unknownExpertRequest: 'No active request found. Reply format: HELPANS requestId your advice.',
    onboarding: 'Welcome to FarmConnect. Send: 1) summary/status 2) moisture/water 3) irrigate/start 4) LANG yoruba|igbo|hausa|french|english 5) Ask any farming question.'
  },
  yoruba: {
    langSet: () => 'A ti yi ede pada si Yoruba.',
    langHelp: 'Lo: LANG yoruba|igbo|hausa|french|english',
    moisture: (m) => `Ipele omi ile je ${m}%. ${m < 30 ? 'O nilo omi!' : 'O dara.'}`,
    irrigation: 'A ti bere irigeson fun iseju 30.',
    summary: (f) => `Akojo: ${f.crop} | Omi: ${f.sensorData.moisture}% | Otutu: ${f.sensorData.temperature}C | Oorun omi: ${f.sensorData.humidity}%`,
    rateHelp: 'Fun atunyewo, da: RATE requestId phone 1 tabi 2.',
    invalidRate: 'Ko pe. Lo: RATE requestId phone 1 tabi 2',
    rateSaved: (phone, score) => `A ti fi atunyewo pamo fun ${phone}: ${score === '1' ? 'wulo' : 'ko wulo'}.`,
    thanksExpert: 'Ese. A ti fi idahun re ranse.',
    unknownExpertRequest: 'Ko si ibeere to n sise. Lo: HELPANS requestId advice.',
    onboarding: 'E kaabo si FarmConnect. Fi ranse: summary/status, moisture/water, irrigate/start, LANG yoruba|igbo|hausa|french|english, tabi beere ibeere ogbin kankan.'
  },
  igbo: {
    langSet: () => 'Asusu gbanwere na Igbo.',
    langHelp: 'Jiri: LANG yoruba|igbo|hausa|french|english',
    moisture: (m) => `Mmiri n\'ala bu ${m}%. ${m < 30 ? 'Choro mmiri!' : 'O di mma.'}`,
    irrigation: 'A malitela irrigation nkeji 30.',
    summary: (f) => `Ulo ugbo: ${f.crop} | Mmiri: ${f.sensorData.moisture}% | Okpomoku: ${f.sensorData.temperature}C | Humidity: ${f.sensorData.humidity}%`,
    rateHelp: 'Iji tuo, zaa: RATE requestId phone 1 ma obu 2.',
    invalidRate: 'Ezighi ezi. Jiri: RATE requestId phone 1 ma obu 2',
    rateSaved: (phone, score) => `Edebere ntule maka ${phone}: ${score === '1' ? 'bara uru' : 'adighi uru'}.`,
    thanksExpert: 'Dalu. Ezitere onye oru ugbo aziza gi.',
    unknownExpertRequest: 'Achotaghi request. Jiri: HELPANS requestId advice.',
    onboarding: 'Nnabo na FarmConnect. Zipu: summary/status, moisture/water, irrigate/start, LANG yoruba|igbo|hausa|french|english, ma obu jua ajụjụ ugbo.'
  },
  hausa: {
    langSet: () => 'An saita harshe zuwa Hausa.',
    langHelp: 'Yi amfani da: LANG yoruba|igbo|hausa|french|english',
    moisture: (m) => `Danshin kasa ${m}%. ${m < 30 ? 'Ana bukatar ruwa!' : 'Yana da kyau.'}`,
    irrigation: 'An kunna ban ruwa na minti 30.',
    summary: (f) => `Noma: ${f.crop} | Danshi: ${f.sensorData.moisture}% | Zafi: ${f.sensorData.temperature}C | Humidity: ${f.sensorData.humidity}%`,
    rateHelp: 'Don kimantawa, aika: RATE requestId phone 1 ko 2.',
    invalidRate: 'Ba daidai ba. Yi: RATE requestId phone 1 ko 2',
    rateSaved: (phone, score) => `An adana kimantawa ga ${phone}: ${score === '1' ? 'mai amfani' : 'ba mai amfani ba'}.`,
    thanksExpert: 'Mun gode. An tura shawararka.',
    unknownExpertRequest: 'Babu request mai aiki. Yi: HELPANS requestId advice.',
    onboarding: 'Barka da zuwa FarmConnect. Aika: summary/status, moisture/water, irrigate/start, LANG yoruba|igbo|hausa|french|english, ko ka yi tambayar noma.'
  },
  french: {
    langSet: () => 'Langue definie sur le francais.',
    langHelp: 'Utilisez: LANG yoruba|igbo|hausa|french|english',
    moisture: (m) => `Humidite du sol: ${m}%. ${m < 30 ? 'Arrosage necessaire!' : 'Niveau optimal.'}`,
    irrigation: 'Irrigation activee pour 30 minutes.',
    summary: (f) => `Ferme: ${f.crop} | Humidite: ${f.sensorData.moisture}% | Temperature: ${f.sensorData.temperature}C | Air: ${f.sensorData.humidity}%`,
    rateHelp: 'Pour noter, repondez: RATE requestId phone 1 ou 2.',
    invalidRate: 'Format invalide. Utilisez: RATE requestId phone 1 ou 2',
    rateSaved: (phone, score) => `Note enregistree pour ${phone}: ${score === '1' ? 'utile' : 'non utile'}.`,
    thanksExpert: 'Merci. Votre conseil a ete transmis.',
    unknownExpertRequest: 'Aucune demande active. Repondez: HELPANS requestId conseil.',
    onboarding: 'Bienvenue sur FarmConnect. Envoyez: summary/status, moisture/water, irrigate/start, LANG yoruba|igbo|hausa|french|english, ou toute question agricole.'
  }
};

function normalizePhone(phone) {
  return String(phone || '').replace(/\D/g, '');
}

function formatPhoneForSms(phone) {
  const clean = normalizePhone(phone);
  if (!clean) return phone;
  return clean.startsWith('0') ? clean : `+${clean}`;
}

function readFarmers() {
  const data = fs.readFileSync(farmersDbPath, 'utf8').replace(/^\uFEFF/, '');
  return JSON.parse(data);
}

function writeFarmers(farmers) {
  fs.writeFileSync(farmersDbPath, JSON.stringify(farmers, null, 2));
}

function ensureFarmerProfile(farmer) {
  const base = farmer || {
    name: 'New Farmer',
    crop: 'maize',
    farmSize: 1.0,
    sensorData: {
      moisture: Math.floor(Math.random() * 60) + 20,
      temperature: Math.floor(Math.random() * 15) + 20,
      humidity: Math.floor(Math.random() * 50) + 40
    },
    history: []
  };

  if (!base.sensorData) base.sensorData = { moisture: 45, temperature: 28, humidity: 60 };
  if (!Array.isArray(base.history)) base.history = [];

  return communityController.ensureCommunityFields(base);
}

function getLocale(farmer) {
  return TRANSLATIONS[farmer.language] ? farmer.language : 'english';
}

function parseLanguageCommand(text) {
  const cleaned = (text || '').trim().toLowerCase();
  if (!cleaned.startsWith('lang ') && !cleaned.startsWith('language ')) return null;
  const parts = cleaned.split(/\s+/);
  const lang = parts[1];
  return SUPPORTED_LANGUAGES[lang] ? lang : 'invalid';
}

function parseExpertAnswer(text) {
  const match = (text || '').trim().match(/^helpans\s+(\S+)\s+(.+)/i);
  if (!match) return null;
  return { requestId: match[1], advice: match[2] };
}

function parseRating(text) {
  const match = (text || '').trim().match(/^rate\s+(\S+)\s+(\+?\d{10,15})\s+([12])$/i);
  if (!match) return null;
  return {
    requestId: match[1],
    expertPhone: normalizePhone(match[2]),
    score: match[3]
  };
}

async function sendSms(phone, message) {
  return sms.send({
    to: [formatPhoneForSms(phone)],
    message,
    from: 'FarmConnect'
  });
}

exports.sendAlert = async (phoneNumber, message) => {
  try {
    const response = await sendSms(phoneNumber, message);
    console.log('Alert sent:', response);
    return response;
  } catch (error) {
    console.error('SMS error:', error);
    return null;
  }
};

exports.handleIncoming = async (req, res) => {
  const from = normalizePhone(req.body.from);
  const text = req.body.text || '';
  console.log(`SMS from ${from}: ${text}`);

  const farmers = readFarmers();
  farmers[from] = ensureFarmerProfile(farmers[from]);
  const farmer = farmers[from];
  const t = TRANSLATIONS[getLocale(farmer)];

  farmer.history.push({ type: 'question', text, timestamp: new Date().toISOString() });

  const langCommand = parseLanguageCommand(text);
  if (langCommand) {
    const langReply = langCommand === 'invalid'
      ? t.langHelp
      : (() => {
          farmer.language = langCommand;
          return TRANSLATIONS[langCommand].langSet(langCommand);
        })();

    farmer.history.push({ type: 'response', text: langReply, timestamp: new Date().toISOString() });
    farmers[from] = farmer;
    writeFarmers(farmers);
    await sendSms(from, langReply);
    return res.sendStatus(200);
  }

  const expertAnswer = parseExpertAnswer(text);
  if (expertAnswer) {
    const assignment = farmer.activeAssignments?.[expertAnswer.requestId];
    if (!assignment) {
      await sendSms(from, t.unknownExpertRequest);
      return res.sendStatus(200);
    }

    const askerPhone = normalizePhone(assignment.askerPhone);
    const asker = ensureFarmerProfile(farmers[askerPhone]);
    const askerT = TRANSLATIONS[getLocale(asker)];

    if (!asker.pendingRatings[expertAnswer.requestId]) {
      asker.pendingRatings[expertAnswer.requestId] = {
        question: assignment.question,
        crop: assignment.crop,
        responses: {}
      };
    }

    const responseCount = Object.keys(asker.pendingRatings[expertAnswer.requestId].responses).length + 1;
    asker.pendingRatings[expertAnswer.requestId].responses[from] = {
      advice: expertAnswer.advice,
      score: null,
      rewarded: false,
      createdAt: new Date().toISOString()
    };

    delete farmer.activeAssignments[expertAnswer.requestId];

    farmers[from] = farmer;
    farmers[askerPhone] = asker;
    writeFarmers(farmers);

    const forwarded = `Expert ${responseCount} (${from}): ${expertAnswer.advice}\n${askerT.rateHelp}\nExample: RATE ${expertAnswer.requestId} ${from} 1`;
    await sendSms(askerPhone, forwarded);
    await sendSms(from, t.thanksExpert);
    return res.sendStatus(200);
  }

  const rating = parseRating(text);
  if (rating) {
    const ratingRequest = farmer.pendingRatings?.[rating.requestId];
    if (!ratingRequest || !ratingRequest.responses?.[rating.expertPhone]) {
      await sendSms(from, t.invalidRate);
      return res.sendStatus(200);
    }

    ratingRequest.responses[rating.expertPhone].score = rating.score;
    const expert = ensureFarmerProfile(farmers[rating.expertPhone]);

    if (rating.score === '1') {
      expert.reputation += 10;
      expert.questionsAnswered += 1;
      expert.verified = expert.reputation >= 100;
      expert.airtimeEarned += 50;

      if (!ratingRequest.responses[rating.expertPhone].rewarded) {
        await communityController.rewardExpertAirtime(rating.expertPhone, 50);
        ratingRequest.responses[rating.expertPhone].rewarded = true;
      }
    } else {
      expert.reputation = Math.max(0, expert.reputation - 2);
    }

    farmers[rating.expertPhone] = expert;
    farmers[from] = farmer;
    writeFarmers(farmers);

    await sendSms(from, t.rateSaved(rating.expertPhone, rating.score));
    return res.sendStatus(200);
  }

  let reply = '';
  const lowerText = text.toLowerCase();

  if (['help', 'onboard', 'onboarding', 'start', 'menu'].includes(lowerText.trim())) {
    reply = t.onboarding;
  } else if (lowerText.includes('moisture') || lowerText.includes('water')) {
    reply = t.moisture(farmer.sensorData.moisture);
  } else if (lowerText.includes('irrigate') || lowerText.includes('start')) {
    reply = t.irrigation;
    farmer.sensorData.moisture = Math.min(80, farmer.sensorData.moisture + 20);
  } else if (lowerText.includes('summary') || lowerText.includes('status')) {
    reply = t.summary(farmer);
  } else {
    const aiResponse = await aiController.getAdvice(text, farmer.sensorData, farmer.crop, farmer.language);

    if (communityController.shouldEscalateToCommunity(text, aiResponse)) {
      const experts = communityController.findTopExperts(farmers, from, farmer.crop, farmer.region);

      if (experts.length > 0) {
        const requestId = communityController.createRequestId();
        const messages = communityController.buildEscalationMessages(text, requestId);

        farmer.pendingRatings[requestId] = {
          question: text,
          crop: farmer.crop,
          responses: {},
          createdAt: new Date().toISOString()
        };

        for (const expert of experts) {
          const expertPhone = normalizePhone(expert.phone);
          const expertFarmer = ensureFarmerProfile(farmers[expertPhone]);
          expertFarmer.activeAssignments[requestId] = {
            askerPhone: from,
            question: text,
            crop: farmer.crop,
            createdAt: new Date().toISOString()
          };
          farmers[expertPhone] = expertFarmer;
          await sendSms(expertPhone, messages.expertPrompt);
        }

        reply = messages.askerNotice;
      } else {
        reply = aiResponse;
      }
    } else {
      reply = aiResponse;
    }
  }

  farmer.history.push({ type: 'response', text: reply, timestamp: new Date().toISOString() });
  farmers[from] = farmer;
  writeFarmers(farmers);

  try {
    await sendSms(from, reply);
    return res.sendStatus(200);
  } catch (error) {
    console.error('Reply error:', error);
    return res.sendStatus(500);
  }
};
