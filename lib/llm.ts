import OpenAI from 'openai';

export type LlmProvider = 'ollama' | 'openai';

// 日本語対応の Llama（ELYZA Llama-3-JP 8B）を Ollama 経由で使うのがデフォルト
const DEFAULTS: Record<LlmProvider, { baseURL?: string; model: string; apiKey: string }> = {
  ollama: {
    baseURL: 'http://localhost:11434/v1',
    model: 'hf.co/elyza/Llama-3-ELYZA-JP-8B-GGUF:Q4_K_M',
    apiKey: 'ollama'
  },
  openai: {
    model: 'gpt-4o-mini',
    apiKey: ''
  }
};

const provider: LlmProvider = process.env.LLM_PROVIDER === 'openai' ? 'openai' : 'ollama';
const defaults = DEFAULTS[provider];

const apiKey = provider === 'openai' ? process.env.OPENAI_API_KEY ?? '' : defaults.apiKey;

export const llmConfig = {
  provider,
  model: process.env.LLM_MODEL || defaults.model,
  baseURL: process.env.LLM_BASE_URL || defaults.baseURL,
  // ローカル CPU 推論は遅いので長めに待つ
  timeoutMs: Number(process.env.LLM_TIMEOUT_MS) || (provider === 'ollama' ? 180_000 : 60_000)
};

export const llmClient: OpenAI | null = apiKey
  ? new OpenAI({ apiKey, baseURL: llmConfig.baseURL, timeout: llmConfig.timeoutMs, maxRetries: 0 })
  : null;
