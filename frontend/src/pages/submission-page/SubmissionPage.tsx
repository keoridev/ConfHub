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
  useLogout,
  queryKeys,
} from "~entities/talk/api/queries";
import type { Talk, User } from "~entities/talk/model/types";
import { coAuthorLabels } from "~entities/talk/lib/coAuthors";
import { ConfirmLogoutModal } from "~shared/ui";

import {
  submissionSchema,
  parseKeywords,
  DRAFT_STORAGE_KEY,
  type CoAuthorItem,
  type SubmissionFormValues,
} from "./model/types";
import { SubmissionHeader } from "./ui/SubmissionHeader";
import { JuryWarningCard } from "./ui/JuryWarningCard";
import { SubmissionsClosed } from "./ui/SubmissionsClosed";
import { GuestAuthCard } from "./ui/GuestAuthCard";
import { DraftNotice } from "./ui/DraftNotice";
import { SubmissionForm } from "./ui/SubmissionForm";
import { MaterialsAndAiStep } from "./ui/MaterialsAndAiStep";
import { SubmittedSuccessView } from "./ui/SubmittedSuccessView";
import { MyActiveSubmissionsList } from "./ui/MyActiveSubmissionsList";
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
  const logout = useLogout();
  const submissions = useSubmissions();
  // Admins may add a late talk, everyone else only finishes what was sent in time
  const canSubmit = submissions.isOpen || user?.role === "admin";

  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  const [createdTalkId, setCreatedTalkId] = useState<number | null>(null);
  const [isSubmitted, setIsSubmitted] = useState(false);
  // Set while an existing talk is being edited: saving updates it instead of creating another
  const [editingTalkId, setEditingTalkId] = useState<number | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [coAuthorsList, setCoAuthorsList] = useState<CoAuthorItem[]>([]);
  const [hasRestoredDraft, setHasRestoredDraft] = useState(false);

  const { data: sections = [] } = useSectionsQuery();
  const { data: talk } = useTalkQuery(createdTalkId!);

  const createTalk = useCreateTalkMutation();
  const updateTalk = useUpdateTalkMutation();
  const uploadDoc = useUploadDocumentMutation();
  const validateTalk = useValidateTalkMutation();
  const { data: myTalks = [], refetch: refetchMyTalks } = useMyTalksQuery();
  const deleteTalkMutation = useDeleteMyTalkMutation();
  const [talkToDelete, setTalkToDelete] = useState<Talk | null>(null);

  const handleConfirmDelete = async () => {
    if (!talkToDelete) return;
    try {
      await deleteTalkMutation.mutateAsync(talkToDelete.id);
      toast.success(`Заявка «${talkToDelete.title}» успешно удалена`);
      if (createdTalkId === talkToDelete.id) {
        handleResetForm();
      }
      setTalkToDelete(null);
      refetchMyTalks();
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message || "Ошибка при удалении заявки");
    }
  };

  const handleSelectActiveTalk = (talkId: number) => {
    setCreatedTalkId(talkId);
    setIsSubmitted(true);
  };

  const hasWordDocument = Boolean(
    talk?.document &&
      (talk.document.originalName.toLowerCase().endsWith(".docx") ||
        talk.document.originalName.toLowerCase().endsWith(".doc") ||
        talk.document.mime.includes("word") ||
        talk.document.mime.includes("officedocument.wordprocessingml"))
  );

  const isWordFileSelected = Boolean(
    file &&
      (file.name.toLowerCase().endsWith(".docx") ||
        file.name.toLowerCase().endsWith(".doc"))
  );

  const isNonWordDocumentAttached = Boolean(talk?.document && !hasWordDocument);
  const isNonWordFileSelected = Boolean(file && !isWordFileSelected && !talk?.document);

  const aiAttemptsCount = talk?.aiAttempts || (talk?.aiResult ? 1 : 0);
  const isAiUsed = aiAttemptsCount >= 1;

  const {
    register,
    handleSubmit,
    formState: { errors },
    setValue,
    watch,
    reset,
  } = useForm<SubmissionFormValues>({
    resolver: zodResolver(submissionSchema),
    mode: "onChange",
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
      setHasRestoredDraft(true);
    } catch {}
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
      speakerNameValue ||
      universityValue ||
      gradeOrGroupValue ||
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
    toast.info("Черновик очищен");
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
        setFile(null);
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
      toast.success(
        "Заявка зарегистрирована! Вы можете прикрепить файл презентации или сразу отправить её жюри."
      );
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

  const handleLogoutConfirm = () => {
    setIsLogoutModalOpen(false);
    logout();
    toast.success("Вы успешно вышли из аккаунта");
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
    setFile(picked);
    try {
      await uploadDoc.mutateAsync({ talkId: createdTalkId, file: picked });
      queryClient.invalidateQueries({ queryKey: queryKeys.talks.detail(createdTalkId) });
      toast.success("Файл прикреплён к заявке");
    } catch (err: any) {
      setFile(null);
      toast.error(
        err.response?.data?.error?.message || "Файл не загрузился. Проверьте связь и попробуйте ещё раз."
      );
    }
  };

  const handleValidate = async () => {
    if (!createdTalkId) return;

    if (isAiUsed) {
      toast.error("AI-экспертизу доклада можно запустить только 1 раз. Попытка уже использована.");
      return;
    }

    // If file is selected in file input but not yet uploaded:
    if (!talk?.document && file) {
      if (!isWordFileSelected) {
        toast.error("Для AI-экспертизы требуется документ Word (.docx или .doc). Загрузите файл Word.");
        return;
      }
      try {
        toast.loading("Загрузка Word документа перед AI-анализом...", { id: "upload-before-ai" });
        await uploadDoc.mutateAsync({ talkId: createdTalkId, file });
        await queryClient.invalidateQueries({
          queryKey: queryKeys.talks.detail(createdTalkId),
        });
        toast.dismiss("upload-before-ai");
      } catch {
        toast.dismiss("upload-before-ai");
        toast.error("Не удалось прикрепить Word документ перед анализом");
        return;
      }
    } else if (!hasWordDocument) {
      if (talk?.document) {
        toast.error(`Для AI-экспертизы требуется документ Word (.docx или .doc). Текущий файл: ${talk.document.originalName}`);
      } else {
        toast.error("Для запуска AI-экспертизы необходимо сначала прикрепить документ Word (.docx или .doc).");
      }
      return;
    }

    try {
      await validateTalk.mutateAsync(createdTalkId);
      queryClient.invalidateQueries({
        queryKey: queryKeys.talks.detail(createdTalkId),
      });
      toast.success("AI-экспертиза успешно завершена!");
    } catch (err: any) {
      const msg = err.response?.data?.error?.message || "Ошибка при выполнении AI-проверки";
      toast.error(msg);
    }
  };

  const handleFinishSubmission = () => {
    setIsSubmitted(true);
    localStorage.removeItem(DRAFT_STORAGE_KEY);
    toast.success("Заявка у жюри");
  };

  const handleResetForm = () => {
    setCreatedTalkId(null);
    setFile(null);
    setIsSubmitted(false);
    setEditingTalkId(null);
    setCoAuthorsList([]);
    localStorage.removeItem(DRAFT_STORAGE_KEY);
    setHasRestoredDraft(false);
    reset(emptyForm(user));
  };

  const currentSection = sections.find((s) => s.id === talk?.sectionId);

  return (
    <div className="w-full max-w-6xl mx-auto px-3 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-6 sm:space-y-8">
      <SubmissionHeader
        user={user}
        createdTalkId={createdTalkId}
        isSubmitted={isSubmitted}
        canSubmit={canSubmit}
      />

      <div className="space-y-8">
        {user && user.role === "jury" && (
          <JuryWarningCard
            user={user}
            onOpenLogout={() => setIsLogoutModalOpen(true)}
          />
        )}

        {submissions.isLoading ? (
          <p role="status" className="text-[#1a4d3e]">Загрузка…</p>
        ) : !user && !canSubmit ? (
          <SubmissionsClosed until={submissions.until} isGuest hasTalks={false} />
        ) : !user ? (
          <GuestAuthCard />
        ) : !createdTalkId ? (
          <div className="space-y-6">
            {editingTalkId && (
              <p className="text-lg font-bold text-[#1a4d3e]" role="status">
                Вы меняете заявку №{editingTalkId}
              </p>
            )}
            {hasRestoredDraft && canSubmit && !editingTalkId && <DraftNotice onClear={handleClearDraft} />}

            {!canSubmit && !editingTalkId && (
              <SubmissionsClosed until={submissions.until} isGuest={false} hasTalks={myTalks.length > 0} />
            )}

            {!editingTalkId && myTalks.length > 0 && (
              <MyActiveSubmissionsList
                talks={myTalks}
                canSubmit={canSubmit}
                onSelectTalk={handleSelectActiveTalk}
                onDeleteClick={(t) => setTalkToDelete(t)}
              />
            )}

            {(canSubmit || editingTalkId) && (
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
                isEditing={Boolean(editingTalkId)}
                onCancelEdit={handleCancelEdit}
              />
            )}
          </div>
        ) : isSubmitted ? (
          <SubmittedSuccessView
            createdTalkId={createdTalkId}
            talk={talk}
            currentSection={currentSection}
            user={user}
            canSubmit={canSubmit}
            onReset={handleResetForm}
            onEditSubmission={handleEditSubmission}
            onDeleteSubmission={() => setTalkToDelete(talk || null)}
          />
        ) : (
          <MaterialsAndAiStep
            createdTalkId={createdTalkId}
            talk={talk}
            user={user}
            file={file}
            onPickFile={handlePickFile}
            isDragging={isDragging}
            setIsDragging={setIsDragging}
            hasWordDocument={hasWordDocument}
            isWordFileSelected={isWordFileSelected}
            isNonWordDocumentAttached={isNonWordDocumentAttached}
            isNonWordFileSelected={isNonWordFileSelected}
            isAiUsed={isAiUsed}
            uploadDocPending={uploadDoc.isPending}
            validateTalkPending={validateTalk.isPending}
            onValidate={handleValidate}
            onFinish={handleFinishSubmission}
            onEditSubmission={handleEditSubmission}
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

      <ConfirmLogoutModal
        isOpen={isLogoutModalOpen}
        onClose={() => setIsLogoutModalOpen(false)}
        onConfirm={handleLogoutConfirm}
        user={user}
      />
    </div>
  );
}

export const submissionPageRoute = { element: <SubmissionPage /> };