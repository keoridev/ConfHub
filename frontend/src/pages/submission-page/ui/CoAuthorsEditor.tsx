import { Plus, X } from "lucide-react";
import type { CoAuthorItem } from "../model/types";

interface CoAuthorsEditorProps {
  coAuthorsList: CoAuthorItem[];
  onAdd: () => void;
  onRemove: (id: string) => void;
  onUpdate: (id: string, field: keyof CoAuthorItem, value: string) => void;
}

const FIELDS = [
  { name: "fullName", label: "Имя", placeholder: "Смирнов А.П." },
  { name: "university", label: "Учебное заведение", placeholder: "МУИТ" },
  { name: "groupName", label: "Группа", placeholder: "ИС-22" },
] as const;

export function CoAuthorsEditor({ coAuthorsList, onAdd, onRemove, onUpdate }: CoAuthorsEditorProps) {
  return (
    <div>
      {coAuthorsList.map((author, i) => (
        <fieldset key={author.id} className="mb-5 pt-5 border-t border-brand/15">
          <legend className="sr-only">Соавтор {i + 1}</legend>
          <div className="flex items-center justify-between">
            <p aria-hidden className="font-bold">
              Соавтор {i + 1}
            </p>
            <button
              type="button"
              onClick={() => onRemove(author.id)}
              aria-label={`Убрать соавтора ${i + 1}`}
              className="min-h-11 px-2 font-semibold flex items-center gap-1.5 cursor-pointer hover:underline underline-offset-4"
            >
              <X aria-hidden className="size-4" />
              Убрать
            </button>
          </div>
          <div className="mt-1 grid sm:grid-cols-3 gap-4">
            {FIELDS.map((f) => (
              <label key={f.name} className="block">
                <span className="block text-sm mb-1.5">{f.label}</span>
                <input
                  type="text"
                  value={author[f.name]}
                  onChange={(e) => onUpdate(author.id, f.name, e.target.value)}
                  placeholder={f.placeholder}
                  className="field"
                />
              </label>
            ))}
          </div>
        </fieldset>
      ))}
      <button type="button" onClick={onAdd} className="btn-line">
        <Plus aria-hidden className="size-5" />
        Добавить соавтора
      </button>
    </div>
  );
}
