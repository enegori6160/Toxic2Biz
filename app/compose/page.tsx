'use client';

import { useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { AUDIENCE_OPTIONS, TONE_OPTIONS, USE_CASE_OPTIONS } from '@/lib/constants';
import type { Audience, Tone, TransformResult, UseCase } from '@/lib/types';

type RecognitionInstance = SpeechRecognition & {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
};

type SpeechRecognitionCtor = new () => RecognitionInstance;

const getSpeechRecognition = (): SpeechRecognitionCtor | null => {
  if (typeof window === 'undefined') return null;
  const w = window as Window & { webkitSpeechRecognition?: SpeechRecognitionCtor; SpeechRecognition?: SpeechRecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};

export default function ComposePage() {
  const params = useSearchParams();
  const [useCase, setUseCase] = useState<UseCase>((params.get('useCase') as UseCase) || 'report_to_boss');
  const [audience, setAudience] = useState<Audience>((params.get('audience') as Audience) || '上司');
  const [tone, setTone] = useState<Tone>((params.get('tone') as Tone) || '普通');
  const [input, setInput] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<TransformResult | null>(null);
  const recognitionRef = useRef<RecognitionInstance | null>(null);

  const canUseSpeech = useMemo(() => Boolean(getSpeechRecognition()), []);

  const startSpeech = () => {
    setError(null);
    const Ctor = getSpeechRecognition();
    if (!Ctor) {
      setError('このブラウザでは音声認識に対応していません。');
      return;
    }
    const recognition = new Ctor();
    recognition.lang = 'ja-JP';
    recognition.continuous = true;
    recognition.interimResults = true;

    recognition.onresult = (event) => {
      const transcript = Array.from(event.results)
        .map((r) => r[0]?.transcript ?? '')
        .join('');
      setInput(transcript);
    };
    recognition.onerror = () => {
      setError('音声認識に失敗しました。マイク権限や通信状態を確認してください。');
      setIsRecording(false);
    };
    recognition.onend = () => setIsRecording(false);

    recognition.start();
    recognitionRef.current = recognition;
    setIsRecording(true);
  };

  const stopSpeech = () => {
    recognitionRef.current?.stop();
    setIsRecording(false);
  };

  const handleConvert = async () => {
    setError(null);
    setLoading(true);
    setResult(null);
    try {
      const res = await fetch('/api/transform', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ inputText: input, useCase, audience, tone })
      });

      if (!res.ok) {
        throw new Error('変換に失敗しました。');
      }
      const data = (await res.json()) as TransformResult;
      setResult(data);
    } catch {
      setError('変換処理に失敗しました。入力内容を見直して再実行してください。');
    } finally {
      setLoading(false);
    }
  };

  const copy = async (text: string) => {
    await navigator.clipboard.writeText(text);
  };

  return (
    <main className="mx-auto max-w-4xl space-y-5 p-6">
      <h1 className="text-2xl font-bold">Compose</h1>

      <div className="grid gap-3 rounded-xl bg-white p-4 shadow md:grid-cols-3">
        <select className="rounded border p-2" value={useCase} onChange={(e) => setUseCase(e.target.value as UseCase)}>
          {USE_CASE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        <select className="rounded border p-2" value={audience} onChange={(e) => setAudience(e.target.value as Audience)}>
          {AUDIENCE_OPTIONS.map((opt) => (
            <option key={opt}>{opt}</option>
          ))}
        </select>
        <select className="rounded border p-2" value={tone} onChange={(e) => setTone(e.target.value as Tone)}>
          {TONE_OPTIONS.map((opt) => (
            <option key={opt}>{opt}</option>
          ))}
        </select>
      </div>

      <section className="rounded-xl bg-white p-4 shadow">
        <div className="mb-3 flex items-center gap-2">
          <button
            className="rounded bg-emerald-600 px-3 py-2 text-white disabled:opacity-50"
            onClick={startSpeech}
            disabled={!canUseSpeech || isRecording}
          >
            Start
          </button>
          <button className="rounded bg-rose-600 px-3 py-2 text-white disabled:opacity-50" onClick={stopSpeech} disabled={!isRecording}>
            Stop
          </button>
          <span className={`text-sm font-semibold ${isRecording ? 'text-emerald-700' : 'text-slate-500'}`}>
            {isRecording ? '認識中…' : '待機中'}
          </span>
        </div>

        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          className="min-h-40 w-full rounded border p-3"
          placeholder="音声認識結果をここで編集できます。"
        />

        <button className="mt-3 rounded bg-slate-900 px-4 py-2 font-semibold text-white disabled:opacity-50" onClick={handleConvert} disabled={loading || !input.trim()}>
          {loading ? '変換中...' : '変換'}
        </button>
      </section>

      {error && <p className="rounded bg-rose-100 p-3 text-rose-700">{error}</p>}

      {result && (
        <section className="grid gap-4 md:grid-cols-2">
          <article className="space-y-2 rounded-xl bg-white p-4 shadow md:col-span-2">
            <div className="flex items-center justify-between">
              <h2 className="font-bold">A) 送信用文章</h2>
              <button className="text-sm text-blue-700 underline" onClick={() => copy(result.message)}>
                コピー
              </button>
            </div>
            <p className="whitespace-pre-wrap">{result.message}</p>
          </article>

          <article className="space-y-2 rounded-xl bg-white p-4 shadow">
            <div className="flex items-center justify-between">
              <h2 className="font-bold">B) 要点</h2>
              <button className="text-sm text-blue-700 underline" onClick={() => copy(result.keyPoints.join('\n'))}>
                コピー
              </button>
            </div>
            <ul className="list-disc space-y-1 pl-5">
              {result.keyPoints.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </article>

          <article className="space-y-2 rounded-xl bg-white p-4 shadow">
            <div className="flex items-center justify-between">
              <h2 className="font-bold">C) 抽出フィールド</h2>
              <button
                className="text-sm text-blue-700 underline"
                onClick={() =>
                  copy(
                    JSON.stringify(
                      {
                        deadline: result.extracted.deadline,
                        requests: result.extracted.requests,
                        questions: result.extracted.questions,
                        risks: result.extracted.risks
                      },
                      null,
                      2
                    )
                  )
                }
              >
                コピー
              </button>
            </div>
            <dl className="space-y-2 text-sm">
              <div>
                <dt className="font-semibold">期限</dt>
                <dd>{result.extracted.deadline ?? '-'}</dd>
              </div>
              <div>
                <dt className="font-semibold">依頼</dt>
                <dd>{result.extracted.requests.join(' / ') || '-'}</dd>
              </div>
              <div>
                <dt className="font-semibold">確認事項</dt>
                <dd>{result.extracted.questions.join(' / ') || '-'}</dd>
              </div>
              <div>
                <dt className="font-semibold">リスク</dt>
                <dd>{result.extracted.risks.join(' / ') || '-'}</dd>
              </div>
            </dl>
          </article>
          {result.fallbackUsed ? (
            <p className="text-sm text-amber-700 md:col-span-2">
              {result.fallbackReason === 'no_llm'
                ? 'LLMが未設定のため、簡易テンプレートで整形しました（言い換えは行われません）。'
                : 'LLMの呼び出しに失敗したため、簡易テンプレートで整形しました。Ollama が起動しているか、モデルが取得済みか確認してください。'}
            </p>
          ) : (
            result.model && <p className="text-xs text-slate-500 md:col-span-2">生成モデル: {result.model}</p>
          )}
        </section>
      )}
    </main>
  );
}
