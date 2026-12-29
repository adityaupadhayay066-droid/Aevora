const axios = require('axios');
const {
  STRICT_GROUNDING_POLICY,
  retrieveGroundedRoutes,
  buildGroundedPromptContext,
} = require('./travelGroundingService');

const GEMINI_MODELS = ['gemini-3.5-flash-lite', 'gemini-2.5-flash'];

function sanitizeText(val, maxLen = 120) {
  return String(val || '').trim().slice(0, maxLen);
}

function validateAndNormalizeItinerary(raw, fallbackDays = 3, destination = '') {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Invalid JSON structure returned by Gemini.');
  }

  const daysRaw = Array.isArray(raw.days) ? raw.days : [];
  if (daysRaw.length === 0) {
    throw new Error('Gemini response did not contain any itinerary days.');
  }

  const days = daysRaw.slice(0, 14).map((d, idx) => ({
    day: Number(d?.day) || idx + 1,
    title: sanitizeText(d?.title || `Day ${idx + 1} in ${destination}`, 140),
    activities: (Array.isArray(d?.activities) ? d.activities : []).slice(0, 8).map((act) => ({
      timeSlot: sanitizeText(act?.timeSlot || act?.time_slot || 'Flexible', 40),
      title: sanitizeText(act?.title || 'Local Exploration', 140),
      description: sanitizeText(act?.description || '', 400),
      category: sanitizeText(act?.category || 'Sightseeing', 60),
      estimatedCostInr: Math.max(0, Math.round(Number(act?.estimatedCostInr ?? act?.estimated_cost_inr ?? 0) || 0)),
    })),
  }));

  const toStringList = (arr, limit = 8) =>
    (Array.isArray(arr) ? arr : [])
      .map((item) => sanitizeText(typeof item === 'string' ? item : item?.name || item?.title || '', 200))
      .filter(Boolean)
      .slice(0, limit);

  return {
    destination: sanitizeText(raw.destination || destination, 120),
    bestSeason: sanitizeText(raw.bestSeason || raw.best_season || 'October to March', 120),
    weatherConsiderations: sanitizeText(
      raw.weatherConsiderations || raw.weather_considerations || 'Check local forecast before departure.',
      300
    ),
    estimatedTotalActivityCostInr: Math.max(
      0,
      Math.round(
        Number(raw.estimatedTotalActivityCostInr ?? raw.estimated_total_activity_cost_inr ?? 0) ||
          days.reduce(
            (sum, day) => sum + day.activities.reduce((s, a) => s + a.estimatedCostInr, 0),
            0
          )
      )
    ),
    highlights: toStringList(raw.highlights, 6),
    localFoodExperiences: toStringList(raw.localFoodExperiences || raw.local_food_experiences, 6),
    culturalExperiences: toStringList(raw.culturalExperiences || raw.cultural_experiences, 6),
    travelTips: toStringList(raw.travelTips || raw.travel_tips, 6),
    days: days.slice(0, Math.max(1, fallbackDays)),
  };
}

async function generateTravelItinerary({
  destination,
  origin = '',
  startDate = '',
  endDate = '',
  durationDays = 3,
  budget = 15000,
  travelers = 1,
  preferences = [],
}) {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    const err = new Error('GEMINI_API_KEY is not configured on the backend.');
    err.statusCode = 503;
    throw err;
  }

  const cleanDest = sanitizeText(destination, 100);
  if (!cleanDest) {
    const err = new Error('Destination is required.');
    err.statusCode = 400;
    throw err;
  }

  const daysCount = Math.min(10, Math.max(1, parseInt(durationDays, 10) || 3));
  const cleanBudget = Math.max(500, parseInt(budget, 10) || 15000);
  const cleanTravelers = Math.min(20, Math.max(1, parseInt(travelers, 10) || 1));
  const prefList = Array.isArray(preferences)
    ? preferences.map((p) => sanitizeText(p, 50)).filter(Boolean)
    : [];

  let retrievalResult = null;
  try {
    retrievalResult = await retrieveGroundedRoutes({
      origin: origin ? sanitizeText(origin, 80) : null,
      destination: cleanDest,
      includeConflicting: false,
    });
  } catch {
    retrievalResult = null;
  }
  const groundedContext = buildGroundedPromptContext(retrievalResult);

  const prompt = `You are Aveora, a luxury and practical Indian & global travel architect.
${STRICT_GROUNDING_POLICY}

${groundedContext}

Create a realistic, structured ${daysCount}-day travel itinerary for:
- Destination: ${cleanDest}
${origin ? `- Departure City: ${sanitizeText(origin, 80)}` : ''}
${startDate ? `- Trip Dates: ${sanitizeText(startDate, 20)}${endDate ? ` to ${sanitizeText(endDate, 20)}` : ''}` : ''}
- Travelers: ${cleanTravelers}
- Total Budget: INR ${cleanBudget}
${prefList.length > 0 ? `- Preferences: ${prefList.join(', ')}` : ''}

Return ONLY valid JSON matching this exact schema:
{
  "destination": "${cleanDest}",
  "bestSeason": "Best month/season to visit",
  "weatherConsiderations": "Weather & seasonal packing advice",
  "estimatedTotalActivityCostInr": 4500,
  "highlights": ["Top attraction 1", "Top attraction 2", "Top attraction 3", "Top attraction 4"],
  "localFoodExperiences": ["Dish or food market 1", "Dish or food market 2", "Dish or food market 3"],
  "culturalExperiences": ["Cultural experience 1", "Cultural experience 2", "Cultural experience 3"],
  "travelTips": ["Practical tip 1", "Practical tip 2", "Practical tip 3", "Practical tip 4"],
  "days": [
    {
      "day": 1,
      "title": "Theme for Day 1",
      "activities": [
        {
          "timeSlot": "09:00 AM - 11:30 AM",
          "title": "Activity or attraction name",
          "description": "Concise practical description",
          "category": "Sightseeing | Culture | Food | Nature | Adventure",
          "estimatedCostInr": 500
        }
      ]
    }
  ]
}

Rules:
- Generate exactly ${daysCount} day(s) in "days", each with 3 to 4 realistic activities and time slots.
- Use realistic INR cost estimates aligned with the INR ${cleanBudget} budget.
- Do not include markdown fences or any text outside the JSON object.`;

  let lastError = null;
  for (const model of GEMINI_MODELS) {
    try {
      const response = await axios.post(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.5,
            responseMimeType: 'application/json',
          },
        },
        {
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey,
          },
          timeout: 22000,
        }
      );

      const text =
        response?.data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      const cleaned = text.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
      const parsed = JSON.parse(cleaned);
      const validated = validateAndNormalizeItinerary(parsed, daysCount, cleanDest);
      return {
        success: true,
        provider: 'gemini',
        model,
        grounding: {
          dataType: 'REFERENCE_ESTIMATE',
          routesMatched: retrievalResult?.routes?.length || 0,
          freshness: retrievalResult?.freshness || null,
        },
        itinerary: validated,
      };
    } catch (err) {
      lastError = err;
      const status = err?.response?.status;
      if (status === 401 || status === 403) {
        break; // Invalid key, don't retry other models
      }
    }
  }

  const safeMsg =
    lastError?.response?.status === 429
      ? 'AI itinerary service is temporarily rate-limited. Please try again in a moment.'
      : 'Unable to generate AI itinerary right now. Please try again.';
  const error = new Error(safeMsg);
  error.statusCode = lastError?.response?.status === 429 ? 429 : 502;
  throw error;
}

module.exports = { generateTravelItinerary };
