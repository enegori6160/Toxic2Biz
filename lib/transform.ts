import type { Audience, ExtractedPayload, Tone, TransformResult, UseCase } from './types';

const BAN_WORDS = ['バカ', '死ね', 'クソ', '無能', '最悪'];

const unique = (items: string[]) => [...new Set(items.map((i) => i.trim()).filter(Boolean))];

// 口癖・つなぎ言葉（ビジネス文に不要なもの）
const FILLERS = ['マジで', 'まじで', 'ガチで', 'とりあえず', 'まあ', 'まぁ'];

const sanitize = (text: string) =>
  [...BAN_WORDS, ...FILLERS]
    .reduce((acc, word) => acc.replaceAll(word, ''), text)
    // 語尾の「〜わ」「〜じゃん」などを落とす
    .replace(/(わ|ぜ|よな|じゃん)(?=[。！!？?\n]|$)/gm, '')
    // 削除で生じた先頭・連続の読点を整理
    .replace(/^[\s、,]+/gm, '')
    .replace(/、{2,}/g, '、')
    .trim();

const parseDeadline = (text: string): string | null => {
  const hit = text.match(
    /(\d{1,2}月\d{1,2}日|\d{1,2}\/\d{1,2}|\d+\s*(?:日|時間|週間?|か月|ヶ月)(?:後|以内)?|明後日|明日|今日|本日|今週中?|来週|月末)/
  );
  return hit?.[0] ?? null;
};

export const basicExtract = (
  text: string,
  useCase: UseCase,
  audience: Audience,
  tone: Tone
): ExtractedPayload => {
  const cleaned = sanitize(text);
  const segments = cleaned
    .split(/[。\n]/)
    .map((v) => v.trim())
    .filter(Boolean);

  const deadline = parseDeadline(cleaned);
  const requests = segments.filter((s) => /(お願い|依頼|してほしい|して欲しい|してください|して下さい|ください|対応して|確認して)/.test(s));
  const risks = segments.filter((s) => /(遅れ|問題|懸念|間に合わ|厳しい|困)/.test(s));
  const questions = segments.filter((s) => /(でしょうか|ますか|確認して|教えて)/.test(s));

  return {
    goal:
      useCase === 'report_to_boss'
        ? '状況を報告し、必要な確認を得る'
        : useCase === 'instruct_junior'
          ? '作業指示を明確に伝える'
          : '行動改善のために注意点を伝える',
    audience,
    tone,
    facts: unique(segments.slice(0, 4)),
    requests: unique(requests),
    deadline,
    risks: unique(risks),
    questions: unique(questions),
    sentiment: unique(
      [
        /(怒|イライラ)/.test(text) ? '怒り' : '',
        /(不満|納得いか)/.test(text) ? '不満' : '',
        /(急ぎ|焦|やば)/.test(text) ? '焦り' : ''
      ].filter(Boolean)
    )
  };
};

const withToneEnding = (sentence: string, tone: Tone) => {
  if (!sentence) return sentence;
  if (tone === '硬い') return sentence;
  if (tone === '柔らかい') return sentence.replace(/。?$/, '。よろしくお願いします。');
  return sentence.replace(/。?$/, '。');
};

export const renderTemplate = (useCase: UseCase, extracted: ExtractedPayload): Omit<TransformResult, 'fallbackUsed'> => {
  const facts = extracted.facts.length ? extracted.facts.join('、') : '状況を確認中です';
  const deadline = extracted.deadline ? `期限は${extracted.deadline}です。` : '';
  const requestText = extracted.requests[0] ? `依頼事項は「${extracted.requests[0]}」です。` : '';
  const questionText = extracted.questions[0] ? `確認事項: ${extracted.questions[0]}。` : '';

  let message = '';
  if (useCase === 'report_to_boss') {
    message = `現在の進捗を報告します。${facts}。${deadline}${questionText}`;
  } else if (useCase === 'instruct_junior') {
    message = `以下の対応をお願いします。${requestText}${deadline}優先度を意識して進めてください。`;
  } else {
    const riskText = extracted.risks[0] ? `このままだと${extracted.risks[0]}。` : '';
    message = `事実として${facts}。${riskText}期待する行動は再発防止です。次アクションを共有してください。`;
  }

  message = withToneEnding(message, extracted.tone);

  const keyPoints = unique([
    ...extracted.facts.slice(0, 3),
    extracted.deadline ? `期限: ${extracted.deadline}` : '',
    extracted.requests[0] ? `依頼: ${extracted.requests[0]}` : '',
    extracted.questions[0] ? `確認: ${extracted.questions[0]}` : ''
  ]).slice(0, 6);

  return {
    message,
    keyPoints,
    extracted
  };
};
