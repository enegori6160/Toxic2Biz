import Link from 'next/link';
import { AUDIENCE_OPTIONS, TONE_OPTIONS, USE_CASE_OPTIONS } from '@/lib/constants';

export default function HomePage() {
  return (
    <main className="mx-auto max-w-3xl p-6">
      <h1 className="mb-2 text-3xl font-bold">Toxic2Biz（MVP）</h1>
      <p className="mb-6 text-slate-600">感情的な発話を、要件中心のビジネス文に変換します。</p>

      <form action="/compose" className="space-y-5 rounded-xl bg-white p-6 shadow">
        <section>
          <label htmlFor="useCase" className="mb-2 block font-semibold">
            ユースケース
          </label>
          <select id="useCase" name="useCase" className="w-full rounded-md border p-2" defaultValue={USE_CASE_OPTIONS[0].value}>
            {USE_CASE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}（{opt.guide}）
              </option>
            ))}
          </select>
        </section>

        <section>
          <label htmlFor="audience" className="mb-2 block font-semibold">
            相手
          </label>
          <select id="audience" name="audience" className="w-full rounded-md border p-2" defaultValue={AUDIENCE_OPTIONS[0]}>
            {AUDIENCE_OPTIONS.map((opt) => (
              <option key={opt}>{opt}</option>
            ))}
          </select>
        </section>

        <section>
          <label htmlFor="tone" className="mb-2 block font-semibold">
            トーン
          </label>
          <select id="tone" name="tone" className="w-full rounded-md border p-2" defaultValue={TONE_OPTIONS[1]}>
            {TONE_OPTIONS.map((opt) => (
              <option key={opt}>{opt}</option>
            ))}
          </select>
        </section>

        <button className="rounded-md bg-slate-900 px-4 py-2 font-semibold text-white hover:bg-slate-700">入力画面へ進む</button>
      </form>

      <p className="mt-4 text-sm text-slate-500">
        Web Speech APIの対応ブラウザで音声入力できます。テキスト編集にも対応しています。
      </p>

      <Link href="/compose" className="mt-2 inline-block text-sm text-blue-700 underline">
        直接 /compose を開く
      </Link>
    </main>
  );
}
