const africastalking = require('africastalking')({
  apiKey: process.env.AT_API_KEY,
  username: process.env.AT_USERNAME
});

const airtime = africastalking.AIRTIME;

function ensureCommunityFields(farmer) {
  const updated = { ...farmer };
  if (typeof updated.reputation !== 'number') updated.reputation = 0;
  if (typeof updated.questionsAnswered !== 'number') updated.questionsAnswered = 0;
  if (!updated.specialty) updated.specialty = updated.crop || 'maize';
  if (typeof updated.verified !== 'boolean') updated.verified = updated.reputation >= 100;
  if (typeof updated.airtimeEarned !== 'number') updated.airtimeEarned = 0;
  if (!updated.region) updated.region = 'general';
  if (!updated.pendingRatings) updated.pendingRatings = {};
  if (!updated.activeAssignments) updated.activeAssignments = {};
  if (!updated.language) updated.language = 'english';
  return updated;
}

function findTopExperts(farmers, requesterPhone, crop, region) {
  const entries = Object.entries(farmers)
    .filter(([phone, data]) => phone !== requesterPhone)
    .map(([phone, data]) => ({ phone, farmer: ensureCommunityFields(data) }))
    .filter(({ farmer }) => {
      const matchesCrop = (farmer.specialty || '').toLowerCase() === (crop || '').toLowerCase();
      const fallbackCrop = (farmer.crop || '').toLowerCase() === (crop || '').toLowerCase();
      const matchesRegion = !region || region === 'general' || farmer.region === region;
      return (matchesCrop || fallbackCrop) && matchesRegion;
    })
    .sort((a, b) => b.farmer.reputation - a.farmer.reputation);

  return entries.slice(0, 3);
}

function shouldEscalateToCommunity(text, aiResponse) {
  const lower = (text || '').toLowerCase();
  const complexTerms = [
    'why', 'how', 'disease', 'pest', 'fungus', 'yellow', 'rot', 'wilting',
    'spot', 'stunted', '?', 'help', 'problem'
  ];

  return complexTerms.some((term) => lower.includes(term)) ||
    (aiResponse && aiResponse.toLowerCase().includes("i'm not sure"));
}

function createRequestId() {
  return `REQ${Date.now().toString(36)}${Math.floor(Math.random() * 999).toString().padStart(3, '0')}`;
}

function buildEscalationMessages(question, requestId) {
  return {
    expertPrompt: `Help farmer with ${requestId}: "${question}". Reply: HELPANS ${requestId} your-advice. Reward: +10 points and NGN50 airtime if helpful.`,
    askerNotice: `We asked 3 experienced farmers for help. You will receive replies soon. Rate each: RATE ${requestId} phone 1/2.`
  };
}

async function rewardExpertAirtime(phoneNumber, amountNaira = 50) {
  try {
    return await airtime.send({
      recipients: [
        {
          phoneNumber,
          currencyCode: 'NGN',
          amount: `NGN ${amountNaira}`
        }
      ]
    });
  } catch (error) {
    console.error('Airtime reward error:', error.message || error);
    return null;
  }
}

module.exports = {
  ensureCommunityFields,
  findTopExperts,
  shouldEscalateToCommunity,
  createRequestId,
  buildEscalationMessages,
  rewardExpertAirtime
};
