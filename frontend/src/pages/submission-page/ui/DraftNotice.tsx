/** Tells that the fields were filled from an earlier visit and lets the author start over */
export function DraftNotice({ onClear }: { onClear: () => void }) {
  return (
    <div className="px-4 py-3 rounded-xl bg-[#d4a84b]/15 border border-[#d4a84b]/50 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm text-[#1a4d3e]">
      <p>Мы восстановили ваш черновик. Он сохраняется сам, пока вы пишете.</p>
      <button
        type="button"
        onClick={onClear}
        className="font-bold underline underline-offset-4 cursor-pointer py-1"
      >
        Начать с чистой формы
      </button>
    </div>
  );
}
