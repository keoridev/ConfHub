import { useRef, useState } from "react";
import { FileText, Sparkles, Upload } from "lucide-react";
import type { Talk } from "~entities/talk/model/types";
import { AiReport } from "~entities/talk/ui/AiReport";

interface FileStepProps {
  talk?: Talk;
  isUploading: boolean;
  isChecking: boolean;
  onPickFile: (file: File | null) => void;
  onCheck: () => void;
  onFinish: () => void;
  onEdit: () => void;
}

const isWord = (doc?: Talk["document"]) => Boolean(doc && (/\.docx?$/i.test(doc.originalName) || doc.mime.includes("word")));

/** The talk is already saved here; the file and the check only add to it */
export function FileStep({ talk, isUploading, isChecking, onPickFile, onCheck, onFinish, onEdit }: FileStepProps) {
  const input = useRef<HTMLInputElement>(null);
  const [isOver, setIsOver] = useState(false);
  const document = talk?.document;
  const report = talk?.aiResult?.result;
  const isChecked = Boolean(report) || (talk?.aiAttempts ?? 0) >= 1;

  return (
    <div className="space-y-5">
      <section className="bg-white rounded-2xl p-5 sm:p-8">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <h2 className="font-display font-semibold text-2xl tracking-tight">Файл работы</h2>
          <button type="button" onClick={onEdit} className="min-h-11 font-semibold underline underline-offset-4 cursor-pointer">
            Вернуться к описанию
          </button>
        </div>
        <p className="text-brand/85 leading-relaxed max-w-2xl">
          Описание сохранено. Приложите статью или презентацию: с файлом жюри легче оценить доклад. Если файла ещё нет,
          отправьте заявку без него.
        </p>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsOver(true);
          }}
          onDragLeave={() => setIsOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsOver(false);
            onPickFile(e.dataTransfer.files?.[0] ?? null);
          }}
          className={`mt-6 rounded-2xl border-2 border-dashed p-6 sm:p-10 flex flex-col items-center text-center transition-colors ${
            isOver ? "border-brand bg-gold/25" : document ? "border-brand/30 bg-brand/5" : "border-brand/35"
          }`}
        >
          {document ? (
            <FileText aria-hidden className="size-10" strokeWidth={1.5} />
          ) : (
            <Upload aria-hidden className="size-10" strokeWidth={1.5} />
          )}
          <p className="mt-3 font-bold text-lg break-all" role="status">
            {isUploading ? "Загружаем файл…" : document ? document.originalName : "Перетащите файл сюда"}
          </p>
          <p className="mt-1 text-brand/80">
            {document && !isUploading ? "Файл прикреплён к заявке" : "Word, PowerPoint или PDF, до 10 МБ"}
          </p>
          <button
            type="button"
            disabled={isUploading}
            onClick={() => input.current?.click()}
            className={`mt-5 ${document ? "btn-line" : "btn-brand"}`}
          >
            {document ? "Заменить файл" : "Выбрать файл"}
          </button>
          <input
            ref={input}
            type="file"
            accept=".docx,.doc,.pdf,.pptx,.ppt"
            aria-label="Файл работы"
            className="hidden"
            onChange={(e) => {
              onPickFile(e.target.files?.[0] ?? null);
              e.target.value = "";
            }}
          />
        </div>
      </section>

      <section className="bg-white rounded-2xl p-5 sm:p-8">
        <h2 className="font-display font-semibold text-2xl tracking-tight">Проверка перед отправкой</h2>
        <p className="mt-1 text-brand/85 leading-relaxed max-w-2xl">
          Программа прочитает работу и подскажет, что улучшить: подходит ли тема секции и совпадает ли текст с аннотацией. Это
          по желанию. Попытка одна, поэтому сначала загрузите готовый файл Word.
        </p>
        {report ? (
          <div className="mt-6">
            <AiReport report={report} />
          </div>
        ) : (
          <>
            <button
              type="button"
              onClick={onCheck}
              disabled={isChecked || isChecking || isUploading || !isWord(document)}
              className="btn-line mt-5"
            >
              <Sparkles aria-hidden className="size-5" />
              {isChecking ? "Читаем работу, это до минуты…" : isChecked ? "Проверка использована" : "Проверить работу"}
            </button>
            {!isChecked && !isWord(document) && (
              <p className="mt-2 text-sm text-brand/80">
                {document ? "Проверка читает только Word. Замените файл, если хотите её запустить." : "Станет доступна после загрузки файла Word."}
              </p>
            )}
          </>
        )}
      </section>

      <div className="flex flex-col sm:flex-row sm:items-center gap-4">
        <button type="button" onClick={onFinish} disabled={isUploading || isChecking} className="btn-gold">
          {document ? "Отправить жюри" : "Отправить жюри без файла"}
        </button>
        <p className="text-brand/85">Изменить заявку можно, пока жюри не приняло решение.</p>
      </div>
    </div>
  );
}
