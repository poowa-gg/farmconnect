const { GoogleGenerativeAI } = require('@google/generative-ai');

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });

exports.getAdvice = async (question, sensorData, crop, language = 'english') => {
  const prompt = `
You are FarmConnect AI, an expert agricultural advisor for smallholder farmers in Nigeria.
Use simple and practical language.

Reply in this language: ${language}.
If the selected language is not possible, reply in simple English.

Current farm conditions:
- Soil moisture: ${sensorData.moisture}%
- Temperature: ${sensorData.temperature}°C
- Humidity: ${sensorData.humidity}%
- Crop: ${crop}

Farmer question: "${question}"

Give practical actionable advice. Keep it concise and under 160 characters when possible for SMS.
`;

  try {
    const result = await model.generateContent(prompt);
    return result.response.text();
  } catch (error) {
    console.error('Gemini API error:', error);
    return "Sorry, I'm unable to give advice right now. Please try again later.";
  }
};
