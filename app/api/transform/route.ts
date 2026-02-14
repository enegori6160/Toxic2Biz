import OpenAI from 'openai';
import { NextResponse } from 'next/server';
import { basicExtract, renderTemplate } from '@/lib/transform';
import type { Audience, ExtractedPayload, Tone, UseCase } from '@/lib/types';

const client = process.env.OPENAI_API_KEY ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY }) : null;

const extractPrompt = (inputText: string, useCase: UseCase, audience: Audience, tone: Tone) => `
あなたは感情的な文章から業務要件を抽出するアシスタントです。
必ずJSONのみを返してください。

制約:
- 誹謗中傷や攻撃語は除去する
- 推測で断定しない
- 期限/依頼/困りごとを優先して残す

入力:
- useCase: ${useCase}
- audience: ${audience}
- tone: ${tone}
- text: ${inputText}

返却JSON schema:
{
  "goal": "string",
  "audience": "上司|同僚|後輩",
  "tone": "硬い|普通|柔らかい",
  "facts": ["string"],
  "requests": ["string"],
  "deadline": "string or null",
  "risks": ["string"],
  "questions": ["string"],
  "sentiment": ["string"]
}
`;

const generationPrompt = (useCase: UseCase, extracted: ExtractedPayload) => `
あなたはビジネス文作成アシスタントです。
抽出JSONを使い、短く明確に出力してください。

ユースケース: ${useCase}
制約:
- 1〜5行
- 主語/目的/期限/次アクションを明確化
- 原因不明の断定をしない
- 期限・依頼・困りごとは必ず残す

JSON:
${JSON.stringify(extracted, null, 2)}

返却JSON:
{
  "message": "送信用文章",
  "keyPoints": ["要点1", "要点2", "要点3"]
}
`;

const safeJsonParse = <T,>(value: string): T | null => {
  try {
    return JSON.parse(value) as T;
  } catch {
    return null;
  }
};

export async function POST(req: Request) {
  const { inputText, useCase, audience, tone } = (await req.json()) as {
    inputText: string;
    useCase: UseCase;
    audience: Audience;
    tone: Tone;
  };

  if (!inputText?.trim()) {
    return NextResponse.json({ error: 'inputText is required' }, { status: 400 });
  }

  const fallbackExtracted = basicExtract(inputText, useCase, audience, tone);

  if (!client) {
    return NextResponse.json({ ...renderTemplate(useCase, fallbackExtracted), fallbackUsed: true });
  }

  try {
    const extraction = await client.chat.completions.create({
      model: 'gpt-4o-mini',
      temperature: 0.1,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: '与えられた文章から要件を抽出し、JSONのみ返してください。' },
        { role: 'user', content: extractPrompt(inputText, useCase, audience, tone) }
      ]
    });

    const extracted = safeJsonParse<ExtractedPayload>(extraction.choices[0]?.message?.content ?? '') ?? fallbackExtracted;

    const generation = await client.chat.completions.create({
      model: 'gpt-4o-mini',
      temperature: 0.2,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: '業務連絡文をJSONで返してください。' },
        { role: 'user', content: generationPrompt(useCase, extracted) }
      ]
    });

    const generated =
      safeJsonParse<{ message: string; keyPoints: string[] }>(generation.choices[0]?.message?.content ?? '') ?? null;

    if (!generated?.message) {
      return NextResponse.json({ ...renderTemplate(useCase, extracted), fallbackUsed: true });
    }

    return NextResponse.json({
      message: generated.message,
      keyPoints: Array.isArray(generated.keyPoints) ? generated.keyPoints.slice(0, 6) : [],
      extracted,
      fallbackUsed: false
    });
  } catch {
    return NextResponse.json({ ...renderTemplate(useCase, fallbackExtracted), fallbackUsed: true });
  }
}
