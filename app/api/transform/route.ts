import { NextResponse } from 'next/server';
import { llmClient, llmConfig } from '@/lib/llm';
import { basicExtract, renderTemplate } from '@/lib/transform';
import type { Audience, ExtractedPayload, Tone, TransformResult, UseCase } from '@/lib/types';

const USE_CASE_GUIDE: Record<UseCase, string> = {
  report_to_boss: '上司への報告（進捗 / 完了予定 / 相談）',
  instruct_junior: '後輩への指示（依頼 / 期限 / 優先度）',
  warn_junior: '後輩への注意（事実 → 影響 → 期待 → 次アクション）'
};

const buildPrompt = (inputText: string, useCase: UseCase, audience: Audience, tone: Tone) => `
次の「入力」は、感情的・口語的に話された社内連絡の下書きです。
これを${audience}へそのまま送れるビジネス文に書き換え、要件も抽出してください。

用途: ${USE_CASE_GUIDE[useCase]}
相手: ${audience}
トーン: ${tone}

制約:
- 罵倒語・攻撃的な表現・口癖（まあ、マジで、とりあえず 等）は取り除く
- 入力の意味を変えない。書かれていない事実・日付・理由・相談事項を足さない（推測で断定しない）
- 用途の観点は、入力に該当する内容があるものだけ使う
- 期限・依頼・困りごとは必ず残す
- message は1〜5行。同じ内容を繰り返さない。「依頼は」「困りごとは」のような見出し語を文中に書かず、自然な文章にする
- 件名・宛名・署名・「〇〇」のようなプレースホルダーは書かない
- 該当がない項目は空配列、期限がなければ null

入力:
${inputText}

次のJSONだけを返してください:
{
  "message": "送信用文章",
  "keyPoints": ["要点（3〜6個）"],
  "facts": ["事実"],
  "requests": ["依頼事項"],
  "deadline": "期限 または null",
  "risks": ["リスク・困りごと"],
  "questions": ["確認事項"],
  "sentiment": ["入力に含まれる感情"]
}
`;

type LlmOutput = Partial<Omit<ExtractedPayload, 'goal' | 'audience' | 'tone'>> & {
  message?: string;
  keyPoints?: string[];
};

const safeJsonParse = <T,>(value: string): T | null => {
  const body = value.replace(/^\s*```(?:json)?\s*/i, '').replace(/\s*```\s*$/, '');
  try {
    return JSON.parse(body) as T;
  } catch {
    const hit = body.match(/\{[\s\S]*\}/);
    if (!hit) return null;
    try {
      return JSON.parse(hit[0]) as T;
    } catch {
      return null;
    }
  }
};

// ローカルモデルは空配列の代わりに「特にありません」等を入れがちなので除外する
const EMPTY_ANSWER = /^(特に)?(なし|無し|ありません|ない|不明|null|none|-)[。.]?$/i;

const strings = (v: unknown): string[] =>
  Array.isArray(v)
    ? v.filter((x): x is string => typeof x === 'string' && x.trim() !== '' && !EMPTY_ANSWER.test(x.trim()))
    : [];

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
  const fallback = (reason: NonNullable<TransformResult['fallbackReason']>): TransformResult => ({
    ...renderTemplate(useCase, fallbackExtracted),
    fallbackUsed: true,
    fallbackReason: reason,
    model: null
  });

  if (!llmClient) {
    return NextResponse.json(fallback('no_llm'));
  }

  try {
    const completion = await llmClient.chat.completions.create({
      model: llmConfig.model,
      temperature: 0.2,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: 'あなたは日本語のビジネス文作成アシスタントです。指定されたJSONのみを返します。' },
        { role: 'user', content: buildPrompt(inputText, useCase, audience, tone) }
      ]
    });

    const out = safeJsonParse<LlmOutput>(completion.choices[0]?.message?.content ?? '');
    if (!out?.message?.trim()) {
      return NextResponse.json(fallback('llm_error'));
    }

    const extracted: ExtractedPayload = {
      goal: fallbackExtracted.goal,
      audience,
      tone,
      facts: strings(out.facts),
      requests: strings(out.requests),
      deadline: typeof out.deadline === 'string' && out.deadline.trim() && out.deadline !== 'null' ? out.deadline : null,
      risks: strings(out.risks),
      questions: strings(out.questions),
      sentiment: strings(out.sentiment)
    };

    const result: TransformResult = {
      message: out.message.trim(),
      keyPoints: strings(out.keyPoints).slice(0, 6),
      extracted,
      fallbackUsed: false,
      model: llmConfig.model
    };
    return NextResponse.json(result);
  } catch (e) {
    console.error(`[transform] LLM call failed (${llmConfig.provider}/${llmConfig.model}):`, e instanceof Error ? e.message : e);
    return NextResponse.json(fallback('llm_error'));
  }
}
