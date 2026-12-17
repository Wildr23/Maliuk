import type { AiClothingRecognition, WardrobeCategory } from '../types';

const VALID_CATEGORIES: WardrobeCategory[] = [
  'outerwear',
  'midlayer',
  'footwear',
  'headwear',
];

export async function analyzeClothingPhoto(
  dataUrl: string,
  apiKey: string,
): Promise<AiClothingRecognition> {
  const cleanKey = apiKey.trim();
  if (!cleanKey) {
    throw new Error('Додайте Gemini API ключ у Налаштуваннях');
  }

  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
  if (!match) {
    throw new Error('Некоректний формат зображення');
  }

  const mimeType = match[1];
  const base64Data = match[2];

  const prompt =
    'Ти — помічник для дитячого гардеробу. Проаналізуй фото дитячого одягу або взуття та поверни JSON українською мовою. ' +
    'Поля JSON: ' +
    '{"name": "коротка назва українською", ' +
    '"category": "outerwear" | "midlayer" | "footwear" | "headwear", ' +
    '"minTemp": число від -20 до 30, ' +
    '"maxTemp": число від -20 до 30, ' +
    '"waterproof": boolean, ' +
    '"windproof": boolean, ' +
    '"puddles": boolean}. ' +
    'Категорії: outerwear (куртка, комбінезон, вітровка), midlayer (фліска, светр, жилет), footwear (взуття), headwear (шапка, снуд, панама, рукавиці).';

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(cleanKey)}`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [
        {
          parts: [
            { text: prompt },
            {
              inlineData: {
                mimeType,
                data: base64Data,
              },
            },
          ],
        },
      ],
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0.2,
      },
    }),
  });

  if (!response.ok) {
    if (response.status === 400 || response.status === 401 || response.status === 403) {
      throw new Error('Недійсний Gemini API ключ або немає доступу.');
    }
    throw new Error(`Помилка Gemini API (${response.status})`);
  }

  const json = (await response.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  };

  const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) {
    throw new Error('ШІ не повернув опис речі');
  }

  let parsed: Partial<AiClothingRecognition>;
  try {
    parsed = JSON.parse(rawText) as Partial<AiClothingRecognition>;
  } catch {
    throw new Error('Не вдалося розпізнати відповідь ШІ');
  }

  const category = VALID_CATEGORIES.includes(parsed.category as WardrobeCategory)
    ? (parsed.category as WardrobeCategory)
    : 'outerwear';

  const minTemp =
    typeof parsed.minTemp === 'number'
      ? Math.max(-20, Math.min(30, Math.round(parsed.minTemp)))
      : 5;
  const maxTemp =
    typeof parsed.maxTemp === 'number'
      ? Math.max(minTemp, Math.min(30, Math.round(parsed.maxTemp)))
      : Math.max(minTemp, 15);

  return {
    name: typeof parsed.name === 'string' && parsed.name.trim() ? parsed.name.trim() : 'Дитяча річ',
    category,
    minTemp,
    maxTemp,
    waterproof: Boolean(parsed.waterproof),
    windproof: Boolean(parsed.windproof),
    puddles: Boolean(parsed.puddles),
  };
}
