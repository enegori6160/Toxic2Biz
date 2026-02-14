export type UseCase = 'report_to_boss' | 'instruct_junior' | 'warn_junior';
export type Audience = '上司' | '同僚' | '後輩';
export type Tone = '硬い' | '普通' | '柔らかい';

export type ExtractedPayload = {
  goal: string;
  audience: Audience;
  tone: Tone;
  facts: string[];
  requests: string[];
  deadline: string | null;
  risks: string[];
  questions: string[];
  sentiment: string[];
};

export type TransformResult = {
  message: string;
  keyPoints: string[];
  extracted: ExtractedPayload;
  fallbackUsed: boolean;
};
