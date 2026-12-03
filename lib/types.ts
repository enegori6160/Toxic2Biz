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
  /** no_llm: LLM 未設定 / llm_error: LLM 呼び出し・解析に失敗 */
  fallbackReason?: 'no_llm' | 'llm_error';
  /** 生成に使ったモデル名（フォールバック時は null） */
  model?: string | null;
};
