/**
 * Skinote API - OCR 영수증 인식
 * Vercel Serverless Function
 * Gemini Vision API 사용
 */

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { imageBase64 } = req.body;

    if (!imageBase64) {
      return res.status(400).json({ error: '이미지 데이터가 필요합니다' });
    }

    // Gemini API 호출
    const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
    const GEMINI_ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${GEMINI_API_KEY}`;

    const prompt = `다음 이미지는 피부과 시술 영수증 또는 시술 내역서입니다.
이미지에서 다음 정보를 추출하여 JSON 형식으로 반환해주세요:

{
  "procedures": [
    {
      "name": "시술명 (예: 보톡스, 필러, 레이저토닝 등)",
      "detail": "상세정보 (예: 50유닛, 1cc, 600샷 등)",
      "bodyPart": "부위 (예: 이마, 팔자, 볼 등)",
      "cost": "금액 (숫자만, 예: 350000)"
    }
  ],
  "hospital": "병원명",
  "date": "날짜 (YYYY-MM-DD 형식)"
}

- procedures는 배열로, 여러 시술이 있으면 모두 추출
- 금액에서 쉼표(,)나 '원' 등은 제거하고 숫자만 추출
- 날짜가 없으면 오늘 날짜 사용
- 정보가 불명확하면 빈 문자열("")로 반환
- 반드시 유효한 JSON만 반환하고, 설명은 포함하지 마세요`;

    const response = await fetch(GEMINI_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: prompt },
              {
                inline_data: {
                  mime_type: 'image/jpeg',
                  data: imageBase64.replace(/^data:image\/\w+;base64,/, '')
                }
              }
            ]
          }
        ],
        generationConfig: {
          temperature: 0.1,
          topK: 32,
          topP: 1,
          maxOutputTokens: 1024
        }
      })
    });

    if (!response.ok) {
      throw new Error(`Gemini API error: ${response.statusText}`);
    }

    const result = await response.json();
    const text = result.candidates[0].content.parts[0].text;

    // JSON 추출 (```json ... ``` 제거)
    let jsonText = text.trim();
    if (jsonText.startsWith('```json')) {
      jsonText = jsonText.replace(/```json\n?/g, '').replace(/```\n?/g, '');
    }

    const parsed = JSON.parse(jsonText);

    // 날짜 처리
    if (!parsed.date) {
      const today = new Date();
      parsed.date = today.toISOString().split('T')[0];
    }

    return res.status(200).json({
      success: true,
      data: parsed
    });

  } catch (error) {
    console.error('OCR error:', error);
    return res.status(500).json({ 
      error: '이미지 분석에 실패했습니다. 다시 시도해주세요.',
      details: error.message 
    });
  }
}
