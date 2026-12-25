export interface AiReportData {
  sectionFit?: { score: number; comment: string };
  annotationMatch?: { score: number; comment: string } | null;
  issues?: Array<{ description: string }>;
  suggestions?: string[];
}

/** Result of the automatic check, the same for the author and the jury */
export function AiReport({ report }: { report: AiReportData }) {
  const lists: [string, string[]][] = [
    ["Замечания", report.issues?.map((i) => i.description) ?? []],
    ["Советы", report.suggestions ?? []],
  ];
  return (
    <div className="space-y-5 text-brand">
      <div className="grid sm:grid-cols-2 gap-x-8 gap-y-5">
        <Score name="Тема подходит секции" value={report.sectionFit?.score} comment={report.sectionFit?.comment} />
        <Score
          name="Работа соответствует аннотации"
          value={report.annotationMatch?.score}
          comment={report.annotationMatch?.comment ?? "Не проверялось: программа не получила текст работы."}
        />
      </div>
      {lists.map(
        ([name, items]) =>
          items.length > 0 && (
            <div key={name}>
              <p className="font-semibold">{name}</p>
              <ul className="mt-1 list-disc pl-5 space-y-1 text-brand/90 leading-relaxed">
                {items.map((text) => (
                  <li key={text}>{text}</li>
                ))}
              </ul>
            </div>
          )
      )}
    </div>
  );
}

function Score({ name, value, comment }: { name: string; value?: number; comment?: string }) {
  const ink = value === undefined ? "" : value >= 70 ? "bg-emerald-700" : value >= 50 ? "bg-amber-500" : "bg-red-700";
  return (
    <div>
      <p className="flex justify-between gap-3 font-semibold">
        {name}
        <span className="tabular-nums whitespace-nowrap">{value === undefined ? "нет данных" : `${value} из 100`}</span>
      </p>
      {value !== undefined && (
        <div aria-hidden className="mt-2 h-2 rounded-full bg-brand/12 overflow-hidden">
          <div className={`h-full rounded-full ${ink}`} style={{ width: `${value}%` }} />
        </div>
      )}
      {comment && <p className="mt-2 text-sm text-brand/85 leading-relaxed">{comment}</p>}
    </div>
  );
}
