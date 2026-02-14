import type { Audience, Tone, UseCase } from './types';

export const USE_CASE_OPTIONS: { value: UseCase; label: string; guide: string }[] = [
  { value: 'report_to_boss', label: '上司に報告する', guide: '進捗 / 完了予定 / 相談' },
  { value: 'instruct_junior', label: '後輩に指示する', guide: '依頼 / 期限 / 優先度' },
  { value: 'warn_junior', label: '後輩を注意する', guide: '事実 → 影響 → 期待 → 次アクション' }
];

export const AUDIENCE_OPTIONS: Audience[] = ['上司', '同僚', '後輩'];
export const TONE_OPTIONS: Tone[] = ['硬い', '普通', '柔らかい'];
