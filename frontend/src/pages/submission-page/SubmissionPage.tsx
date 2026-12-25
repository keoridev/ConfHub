import { useSubmissions } from "~entities/conference";
import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";

import {
  useCreateTalkMutation,
  useUpdateTalkMutation,
  useUploadDocumentMutation,
  useValidateTalkMutation,
  useSectionsQuery,
  useTalkQuery,
  useMyTalksQuery,
  useDeleteMyTalkMutation,
  useCurrentUserQuery,
  queryKeys,
} from "~entities/talk/api/queries";
import type { Talk, User } from "~entities/talk/model/types";
import { coAuthorLabels } from "~entities/talk/lib/coAuthors";

import {
  submissionSchema,
  parseKeywords,
  DRAFT_STORAGE_KEY,
  type CoAuthorItem,
  type SubmissionFormValues,
} from "./model/types";
import { FileStep } from "./ui/FileStep";
import { GuestAuthCard } from "./ui/GuestAuthCard";
import { MyTalks } from "./ui/MyTalks";
import { Steps } from "./ui/Steps";
import { SubmissionForm } from "./ui/SubmissionForm";
import { SubmissionsClosed } from "./ui/SubmissionsClosed";
import { TalkStatus } from "./ui/TalkStatus";
import { ConfirmDeleteTalkModal } from "./ui/ConfirmDeleteTalkModal";

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const FILE_PATTERN = /\.(docx?|pptx?|pdf)$/i;

const emptyForm = (user?: User | null): SubmissionFormValues => ({
  title: "",
  sectionId: "",
  format: "offline",
  meetingUrl: "",
  speakerName: user?.fullName || "",
  university: user?.university || "",
  gradeOrGroup: user?.groupName || user?.position || "",
  authorEmail: "",
  keywords: "",
  supervisor: "",
  abstract: "",
});

export function SubmissionPage() {
  const queryClient = useQueryClient();

  const { data: user } = useCurrentUserQuery();
  const submissions = useSubmissions();
  // Admins may add a late talk, everyone else only finishes what was sent in time
  const canSubmit = submissions.isOpen || user?.role === "admin";

  // With talks already sent, the list comes first and the form opens on request
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [createdTalkId, setCreatedTalkId] = useState<number | null>(null);
  const [isSubmitted, setIsSubmitted] = useState(false);
  // Set while an existing talk is being edited: saving updates it instead of creating another
  const [editingTalkId, setEditingTalkId] = useState<number | null>(null);
  const [coAuthorsList, setCoAuthorsList] = useState<CoAuthorItem[]>([]);
  const [hasRestoredDraft, setHasRestoredDraft] = useState(false);

  const { data: sections = [] } = useSectionsQuery();
  const { data: talk } = useTalkQuery(createdTalkId!);

  const createTalk = useCreateTalkMutation();
  const updateTalk = useUpdateTalkMutation();
  const uploadDoc = useUploadDocumentMutation();
  const validateTalk = useValidateTalkMutation();
  const { data: myTalks = [], isLoading: isLoadingMine, refetch: refetchMyTalks } = useMyTalksQuery();
  const deleteTalkMutation = useDeleteMyTalkMutation();
  const [talkToDelete, setTalkToDelete] = useState<Talk | null>(null);

  const handleConfirmDelete = async () => {
    if (!talkToDelete) return;
    try {
      await deleteTalkMutation.mutateAsync(talkToDelete.id);
      toast.success("Заявка удалена");
      if (createdTalkId === talkToDelete.id) {
        handleResetForm();
      }
      setTalkToDelete(null);
      refetchMyTalks();
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message || "Заявка не удалилась. Попробуйте ещё раз.");
    }
  };

  const handleSelectActiveTalk = (talkId: number) => {
    setCreatedTalkId(talkId);
    setIsSubmitted(true);
    window.scrollTo({ top: 0 });
  };

  const {
    register,
    handleSubmit,
    formState: { errors },
    setValue,
    watch,
    reset,
  } = useForm<SubmissionFormValues>({
    resolver: zodResolver(submissionSchema),
    mode: "onTouched",
    defaultValues: emptyForm(user),
  });

  const sectionId = watch("sectionId");
  const titleValue = watch("title") || "";
  const speakerNameValue = watch("speakerName") || "";
  const universityValue = watch("university") || "";
  const gradeOrGroupValue = watch("gradeOrGroup") || "";
  const authorEmailValue = watch("authorEmail") || "";
  const keywordsValue = watch("keywords") || "";
  const supervisorValue = watch("supervisor") || "";
  const abstractValue = watch("abstract") || "";
  const formatValue = watch("format");
  const meetingUrlValue = watch("meetingUrl") || "";

  // Restore draft from localStorage on initial render
  useEffect(() => {
    const saved = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!saved) return;
    try {
      const parsed = JSON.parse(saved);
      if (parsed.title) setValue("title", parsed.title);
      if (parsed.sectionId) setValue("sectionId", parsed.sectionId);
      if (parsed.speakerName) setValue("speakerName", parsed.speakerName);
      if (parsed.university) setValue("university", parsed.university);
      if (parsed.gradeOrGroup) setValue("gradeOrGroup", parsed.gradeOrGroup);
      if (parsed.authorEmail) setValue("authorEmail", parsed.authorEmail);
      if (parsed.supervisor) setValue("supervisor", parsed.supervisor);
      if (parsed.keywords) setValue("keywords", parsed.keywords);
      if (parsed.abstract) setValue("abstract", parsed.abstract);
      if (parsed.format === "online") setValue("format", "online");
      if (parsed.meetingUrl) setValue("meetingUrl", parsed.meetingUrl);
      if (Array.isArray(parsed.coAuthorsList)) {
        setCoAuthorsList(parsed.coAuthorsList);
      }
      if (parsed.createdTalkId) {
        setCreatedTalkId(parsed.createdTalkId);
      }
      // Name and group come from the profile, so by themselves they are not a draft
      const typed = [parsed.title, parsed.sectionId, parsed.keywords, parsed.abstract, parsed.supervisor];
      setHasRestoredDraft(typed.some(Boolean) || parsed.coAuthorsList?.length > 0);
    } catch {
      // A damaged draft is not worth an error: the form just starts empty
    }
  }, [setValue]);

  // Synchronize initial user fields if empty
  useEffect(() => {
    if (user && !editingTalkId) {
      if (user.fullName && !watch("speakerName")) {
        setValue("speakerName", user.fullName);
      }
      if (user.university && !watch("university")) {
        setValue("university", user.university);
      }
      const groupOrPosition = user.groupName || user.position;
      if (groupOrPosition && !watch("gradeOrGroup")) {
        setValue("gradeOrGroup", groupOrPosition);
      }
    }
  }, [user, editingTalkId, setValue, watch]);

  // Auto-save form draft to localStorage on any change
  useEffect(() => {
    // An edited talk is not a draft: restoring it as one would create a duplicate
    if (isSubmitted || editingTalkId) return;
    const hasAnyContent =
      titleValue ||
      sectionId ||
      authorEmailValue ||
      keywordsValue ||
      supervisorValue ||
      abstractValue ||
      coAuthorsList.length > 0 ||
      createdTalkId;

    if (hasAnyContent) {
      const draft = {
        title: titleValue,
        sectionId,
        speakerName: speakerNameValue,
        university: universityValue,
        gradeOrGroup: gradeOrGroupValue,
        authorEmail: authorEmailValue,
        supervisor: supervisorValue,
        keywords: keywordsValue,
        abstract: abstractValue,
        format: formatValue,
        meetingUrl: meetingUrlValue,
        coAuthorsList,
        createdTalkId,
      };
      localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
    }
  }, [
    titleValue,
    sectionId,
    speakerNameValue,
    universityValue,
    gradeOrGroupValue,
    authorEmailValue,
    supervisorValue,
    keywordsValue,
    abstractValue,
    formatValue,
    meetingUrlValue,
    coAuthorsList,
    createdTalkId,
    editingTalkId,
    isSubmitted,
  ]);

  const handleClearDraft = () => {
    localStorage.removeItem(DRAFT_STORAGE_KEY);
    setCoAuthorsList([]);
    setHasRestoredDraft(false);
    reset(emptyForm(user));
    toast.info("Форма очищена");
  };

  const handleAddCoAuthor = () => {
    setCoAuthorsList((prev) => [
      ...prev,
      {
        id: Math.random().toString(36).substring(2, 9),
        fullName: "",
        // Co-authors are usually from the same university
        university: universityValue,
        groupName: "",
      },
    ]);
  };

  const handleRemoveCoAuthor = (id: string) => {
    setCoAuthorsList((prev) => prev.filter((item) => item.id !== id));
  };

  const handleUpdateCoAuthor = (
    id: string,
    field: keyof CoAuthorItem,
    value: string
  ) => {
    setCoAuthorsList((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [field]: value } : item))
    );
  };

  const onSaveTalk = async (values: SubmissionFormValues) => {
    try {
      const formattedCoAuthors = coAuthorsList
        .filter((c) => c.fullName.trim())
        .map((c) => {
          const parts = [c.university.trim(), c.groupName.trim()]
            .filter(Boolean)
            .join(", ");
          return parts ? `${c.fullName.trim()} (${parts})` : c.fullName.trim();
        });

      const parsedKw = parseKeywords(values.keywords);

      const payload = {
        sectionId: Number(values.sectionId),
        format: values.format,
        meetingUrl: values.format === "online" ? values.meetingUrl?.trim() || "" : "",
        title: values.title,
        speakerName: values.speakerName?.trim() || user?.fullName || "",
        university: values.university?.trim() || "",
        gradeOrGroup: values.gradeOrGroup?.trim() || "",
        authorEmail: values.authorEmail?.trim() || "",
        coAuthors: formattedCoAuthors,
        keywords: parsedKw,
        supervisor: values.supervisor?.trim() || "",
        abstract: values.abstract,
        tags: parsedKw,
      };

      if (editingTalkId) {
        await updateTalk.mutateAsync({ id: editingTalkId, data: payload });
        refetchMyTalks();
        setCreatedTalkId(editingTalkId);
        setEditingTalkId(null);
        setIsSubmitted(false);
        window.scrollTo({ top: 0 });
        toast.success("Изменения сохранены");
        return;
      }

      const data = await createTalk.mutateAsync(payload);

      refetchMyTalks();
      window.scrollTo({ top: 0 });
      setCreatedTalkId(data.id);
      setIsSubmitted(false);
      localStorage.removeItem(DRAFT_STORAGE_KEY);
      setHasRestoredDraft(false);
      toast.success("Описание сохранено");
    } catch (err: any) {
      const msg =
        err.response?.data?.error?.message || "Не удалось сохранить заявку. Проверьте связь и попробуйте ещё раз.";
      toast.error(msg);
    }
  };

  const handleEditSubmission = () => {
    if (!talk) return;
    if (talk.status !== "pending_review" && talk.status !== "needs_revision") {
      toast.error("Жюри уже приняло решение по этой заявке, изменить её нельзя.");
      return;
    }
    const words = talk.tags?.length ? talk.tags : talk.keywords || [];
    reset({
      title: talk.title,
      sectionId: talk.sectionId ? String(talk.sectionId) : "",
      format: talk.format === "online" ? "online" : "offline",
      meetingUrl: talk.meetingUrl || "",
      speakerName: talk.speakerName || "",
      university: talk.university || "",
      gradeOrGroup: talk.gradeOrGroup || "",
      authorEmail: talk.authorEmail || "",
      supervisor: talk.supervisor || "",
      keywords: words.join(", "),
      abstract: talk.abstract || "",
    });
    setCoAuthorsList(
      coAuthorLabels(talk.coAuthors).map((ca): CoAuthorItem => {
        const match = ca.match(/^(.*?)\s*\((.*?)\)$/);
        if (match) {
          const name = match[1].trim();
          const details = match[2].split(",").map((s) => s.trim());
          return {
            id: Math.random().toString(36).substring(2, 9),
            fullName: name,
            university: details[0] || "",
            groupName: details[1] || "",
          };
        }
        return {
          id: Math.random().toString(36).substring(2, 9),
          fullName: ca,
          university: "",
          groupName: "",
        };
      })
    );
    localStorage.removeItem(DRAFT_STORAGE_KEY);
    setHasRestoredDraft(false);
    setEditingTalkId(talk.id);
    setCreatedTalkId(null);
    setIsSubmitted(false);
    window.scrollTo({ top: 0 });
  };

  const handleCancelEdit = () => {
    setCreatedTalkId(editingTalkId);
    setEditingTalkId(null);
    setIsSubmitted(true);
    setCoAuthorsList([]);
    reset(emptyForm(user));
    window.scrollTo({ top: 0 });
  };

  /** Uploads right after the file is picked, so nobody leaves with a file that was only selected */
  const handlePickFile = async (picked: File | null) => {
    if (!picked || !createdTalkId || uploadDoc.isPending) return;
    if (!FILE_PATTERN.test(picked.name)) {
      toast.error("Этот формат не подходит. Нужен файл Word, PowerPoint или PDF.");
      return;
    }
    if (picked.size > MAX_FILE_BYTES) {
      toast.error("Файл больше 10 МБ. Уменьшите его и загрузите снова.");
      return;
    }
    try {
      await uploadDoc.mutateAsync({ talkId: createdTalkId, file: picked });
      queryClient.invalidateQueries({ queryKey: queryKeys.talks.detail(createdTalkId) });
      toast.success("Файл прикреплён к заявке");
    } catch (err: any) {
        toast.error(
        err.response?.data?.error?.message || "Файл не загрузился. Проверьте связь и попробуйте ещё раз."
      );
    }
  };

  const handleValidate = async () => {
    if (!createdTalkId) return;
    try {
      await validateTalk.mutateAsync(createdTalkId);
      queryClient.invalidateQueries({ queryKey: queryKeys.talks.detail(createdTalkId) });
      toast.success("Проверка готова");
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message || "Проверка не получилась. Попробуйте позже.");
    }
  };

  const handleFinishSubmission = () => {
    setIsSubmitted(true);
    localStorage.removeItem(DRAFT_STORAGE_KEY);
    refetchMyTalks();
    window.scrollTo({ top: 0 });
    toast.success("Заявка отправлена жюри");
  };

  const handleResetForm = () => {
    setCreatedTalkId(null);
    setIsSubmitted(false);
    setEditingTalkId(null);
    setIsFormOpen(false);
    setCoAuthorsList([]);
    localStorage.removeItem(DRAFT_STORAGE_KEY);
    setHasRestoredDraft(false);
    reset(emptyForm(user));
    window.scrollTo({ top: 0 });
  };

  const isEditing = Boolean(editingTalkId);
  const showForm =
    isEditing || (canSubmit && !createdTalkId && (isFormOpen || hasRestoredDraft || myTalks.length === 0));
  const step = isSubmitted ? 2 : createdTalkId ? 1 : 0;
  const heading = isEditing
    ? "Изменить заявку"
    : createdTalkId && isSubmitted
    ? "Ваша заявка"
    : showForm || createdTalkId || (!user && canSubmit)
    ? "Подать заявку"
    : "Мои заявки";

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-12 pb-16 text-brand">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-display font-semibold text-4xl sm:text-5xl tracking-[-0.03em]">{heading}</h1>
        {user && createdTalkId && isSubmitted && (
          <button type="button" onClick={handleResetForm} className="btn-line">
            Все мои заявки
          </button>
        )}
        {user && !createdTalkId && !showForm && canSubmit && !isLoadingMine && (
          <button type="button" onClick={() => setIsFormOpen(true)} className="btn-gold">
            Подать ещё одну
          </button>
        )}
      </div>
      {user && canSubmit && !isEditing && (showForm || createdTalkId) && <Steps current={step} />}

      <div className="mt-8 space-y-6">
        {submissions.isLoading || (user && isLoadingMine) ? (
          <div role="status" aria-label="Загрузка" className="h-96 rounded-2xl bg-white animate-pulse" />
        ) : !user ? (
          canSubmit ? (
            <GuestAuthCard until={submissions.until} />
          ) : (
            <SubmissionsClosed until={submissions.until} isGuest hasTalks={false} />
          )
        ) : !createdTalkId ? (
          <>
            {hasRestoredDraft && canSubmit && !isEditing && (
              <p className="flex flex-wrap items-center gap-x-4 gap-y-1">
                Мы восстановили ваш черновик.
                <button
                  type="button"
                  onClick={handleClearDraft}
                  className="min-h-9 font-bold underline underline-offset-4 cursor-pointer"
                >
                  Начать заново
                </button>
              </p>
            )}
            {!canSubmit && !isEditing && (
              <SubmissionsClosed until={submissions.until} isGuest={false} hasTalks={myTalks.length > 0} />
            )}
            {showForm ? (
              <SubmissionForm
                register={register}
                handleSubmit={handleSubmit}
                setValue={setValue}
                watch={watch}
                errors={errors}
                sections={sections}
                coAuthorsList={coAuthorsList}
                onAddCoAuthor={handleAddCoAuthor}
                onRemoveCoAuthor={handleRemoveCoAuthor}
                onUpdateCoAuthor={handleUpdateCoAuthor}
                onSubmit={onSaveTalk}
                isPending={createTalk.isPending || updateTalk.isPending}
                isEditing={isEditing}
                onCancel={
                  isEditing
                    ? handleCancelEdit
                    : myTalks.length > 0
                    ? () => {
                        // The draft stays saved: «Подать ещё одну» opens it again
                        setIsFormOpen(false);
                        setHasRestoredDraft(false);
                        window.scrollTo({ top: 0 });
                      }
                    : undefined
                }
              />
            ) : (
              myTalks.length > 0 && (
                <MyTalks talks={myTalks} onOpen={handleSelectActiveTalk} onDelete={setTalkToDelete} />
              )
            )}
          </>
        ) : !talk ? (
          <div role="status" aria-label="Загрузка заявки" className="h-96 rounded-2xl bg-white animate-pulse" />
        ) : isSubmitted ? (
          <TalkStatus talk={talk} onEdit={handleEditSubmission} onDelete={() => setTalkToDelete(talk)} />
        ) : (
          <FileStep
            talk={talk}
            isUploading={uploadDoc.isPending}
            isChecking={validateTalk.isPending}
            onPickFile={handlePickFile}
            onCheck={handleValidate}
            onFinish={handleFinishSubmission}
            onEdit={handleEditSubmission}
          />
        )}
      </div>

      <ConfirmDeleteTalkModal
        isOpen={Boolean(talkToDelete)}
        talkTitle={talkToDelete?.title}
        isPending={deleteTalkMutation.isPending}
        onClose={() => setTalkToDelete(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}

export const submissionPageRoute = { element: <SubmissionPage /> };
