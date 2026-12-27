"use client";

import { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CaretLeft, CaretRight } from "@phosphor-icons/react";

import Button from "@/components/ui/Button/Button";
import IconButton from "@/components/ui/IconButton/IconButton";
import Input from "@/components/ui/Input/Input";
import Select from "@/components/ui/Select/Select";
import Modal from "@/components/ui/Modal/Modal";
import { useToast } from "@/contexts/ToastContext";
import { dailyReportsApi } from "@/services/api/daily-reports/daily-reports.api";
import type { DailyReportDetail, DailyReportPhoto } from "@/services/api/daily-reports/daily-reports.types";
import { dailyReportErrorMessage, formatDateTime } from "../daily-report-rules";
import type { PendingPhoto } from "../useDailyReportEditor";
import AuthedImage from "@/components/ui/AuthedImage/AuthedImage";
import styles from "./DailyReport.module.css";

interface PhotosSectionProps {
  detail: DailyReportDetail;
  /** Atividades do conteúdo atual (inclui as ainda não salvas). */
  activities: { id: string; code: string; name: string }[];
  editable: boolean;
  currentUserId: string | null;
  canManage: boolean;
  pending: PendingPhoto[];
  onAdd: (files: File[], meta: { caption: string | null; locationLabel: string | null; dailyReportActivityId: string | null }) => Promise<void>;
  onDiscardPending: (clientRequestId: string) => void;
  onRetry: () => void;
}

/** Legenda editável; `key` por foto reinicia o campo ao navegar. */
function CaptionEditor({ reportId, photo }: { reportId: string; photo: DailyReportPhoto }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [caption, setCaption] = useState(photo.caption ?? "");
  const save = useMutation({
    mutationFn: () => dailyReportsApi.updatePhoto(reportId, photo.id, { caption: caption.trim() || null }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["daily-report", reportId] }),
    onError: (error) => toast.error(dailyReportErrorMessage(error, "Não foi possível salvar a legenda.")),
  });
  return (
    <div className={styles.captionEditor}>
      <Input id="lightbox-caption" label="Legenda" value={caption} maxLength={500} onChange={(event) => setCaption(event.target.value)} onBlur={() => caption !== (photo.caption ?? "") && save.mutate()} />
    </div>
  );
}

function Lightbox({
  detail,
  photos,
  index,
  editable,
  onClose,
  onIndex,
}: {
  detail: DailyReportDetail;
  photos: DailyReportPhoto[];
  index: number;
  editable: boolean;
  onClose: () => void;
  onIndex: (index: number) => void;
}) {
  const photo = photos[index];

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowRight" && index < photos.length - 1) onIndex(index + 1);
      if (event.key === "ArrowLeft" && index > 0) onIndex(index - 1);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [index, photos.length, onClose, onIndex]);

  if (!photo) return null;
  return (
    <div className={styles.lightbox} role="dialog" aria-modal="true" aria-label="Fotografia ampliada">
      <div className={styles.lightboxBar}>
        <span>
          {index + 1} de {photos.length}
        </span>
        <IconButton action="close" label="Fechar fotografia" onClick={onClose} />
      </div>
      <div className={styles.lightboxStage}>
        <AuthedImage cacheKey={["daily-report-photo", detail.id, photo.id]} load={() => dailyReportsApi.photoBlob(detail.id, photo.id)} alt={photo.caption ?? "Fotografia do diário"} />
        {index > 0 ? (
          <button type="button" className={styles.lightboxNav} data-side="prev" aria-label="Foto anterior" onClick={() => onIndex(index - 1)}>
            <CaretLeft size={22} />
          </button>
        ) : null}
        {index < photos.length - 1 ? (
          <button type="button" className={styles.lightboxNav} data-side="next" aria-label="Próxima foto" onClick={() => onIndex(index + 1)}>
            <CaretRight size={22} />
          </button>
        ) : null}
      </div>
      <div className={styles.lightboxCaption}>
        {editable ? (
          <CaptionEditor key={photo.id} reportId={detail.id} photo={photo} />
        ) : (
          <p style={{ margin: 0 }}>{photo.caption}</p>
        )}
        <p style={{ margin: "0.4rem 0 0", opacity: 0.75, fontSize: "0.8rem" }}>
          {formatDateTime(photo.takenAt)} · enviada por {photo.uploaderName}
        </p>
      </div>
    </div>
  );
}

export default function PhotosSection({ detail, activities, editable, currentUserId, canManage, pending, onAdd, onDiscardPending, onRetry }: PhotosSectionProps) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [activityId, setActivityId] = useState("");
  const [locationLabel, setLocationLabel] = useState("");
  const [caption, setCaption] = useState("");
  const [busy, setBusy] = useState(false);
  const [viewer, setViewer] = useState<number | null>(null);
  const [toDelete, setToDelete] = useState<DailyReportPhoto | null>(null);
  // O FileUpload da plataforma é de arquivo único, sem captura pela câmera:
  // aqui são dois inputs ocultos (câmera traseira e galeria múltipla) acionados por Button.
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);

  const byId = new Map(detail.photos.map((photo) => [photo.id, photo]));
  const ordered = detail.photoGroups.flatMap((group) => group.photoIds.map((id) => byId.get(id)).filter((photo): photo is DailyReportPhoto => Boolean(photo)));

  const deletePhoto = useMutation({
    mutationFn: (photo: DailyReportPhoto) => dailyReportsApi.deletePhoto(detail.id, photo.id),
    onSuccess: () => {
      toast.success("Fotografia removida.");
      setToDelete(null);
      void queryClient.invalidateQueries({ queryKey: ["daily-report", detail.id] });
    },
    onError: (error) => toast.error(dailyReportErrorMessage(error, "Não foi possível remover a fotografia.")),
  });

  async function handleFiles(list: FileList | null) {
    const files = [...(list ?? [])].filter((file) => file.type.startsWith("image/"));
    if (!files.length) return;
    setBusy(true);
    try {
      await onAdd(files, { caption: caption.trim() || null, locationLabel: activityId ? null : locationLabel.trim() || null, dailyReportActivityId: activityId || null });
      setCaption("");
    } catch (error) {
      toast.error(dailyReportErrorMessage(error, "Não foi possível preparar a fotografia."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.stack}>
      {editable ? (
        <div className={styles.stack}>
          <div className={styles.grid2}>
            <Select
              id="photo-activity"
              label="Vincular à atividade"
              placeholder={null}
              options={[{ value: "", label: "Sem atividade (usar local)" }, ...activities.filter((item) => item.name.trim()).map((item) => ({ value: item.id, label: `${item.code} ${item.name}` }))]}
              value={activityId}
              onChange={(event) => setActivityId(event.target.value)}
            />
            {!activityId ? (
              <Input id="photo-location" label="Local" placeholder="Ex.: Portaria, Inversor 3" value={locationLabel} maxLength={150} onChange={(event) => setLocationLabel(event.target.value)} />
            ) : null}
          </div>
          <Input id="photo-caption" label="Legenda (opcional)" placeholder="Aplicada às próximas fotos" value={caption} maxLength={500} onChange={(event) => setCaption(event.target.value)} />
          <div className={styles.captureButtons}>
            <Button text="Fotografar" loading={busy} textLoading="Preparando..." onClick={() => cameraRef.current?.click()} />
            <Button variant="outline" text="Escolher da galeria" disabled={busy} onClick={() => galleryRef.current?.click()} />
            <input ref={cameraRef} hidden type="file" accept="image/*" capture="environment" onChange={(event) => { void handleFiles(event.target.files); event.target.value = ""; }} />
            <input ref={galleryRef} hidden type="file" accept="image/*" multiple onChange={(event) => { void handleFiles(event.target.files); event.target.value = ""; }} />
          </div>
          <p className={styles.muted}>As fotos são reduzidas no aparelho e ficam guardadas aqui até o envio, mesmo sem internet.</p>
        </div>
      ) : null}

      {pending.length ? (
        <div className={styles.photoGroup}>
          <div className={styles.row} style={{ justifyContent: "space-between" }}>
            <h3 className={styles.photoGroupTitle} style={{ flex: 1 }}>Aguardando envio ({pending.length})</h3>
            <Button variant="outline" text="Tentar enviar agora" onClick={onRetry} />
          </div>
          <div className={styles.photoGrid}>
            {pending.map((item) => (
              <div className={styles.photoCard} key={item.clientRequestId}>
                <span className={styles.photoBadge} data-error={Boolean(item.lastError)}>{item.lastError ? "Recusada" : "Na fila"}</span>
                <div className={styles.photoThumb}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- prévia local (blob) */}
                  <img src={item.previewUrl} alt={item.caption ?? "Foto aguardando envio"} />
                </div>
                <div className={styles.photoMeta}>
                  {item.caption ? <span>{item.caption}</span> : null}
                  {item.lastError ? <span style={{ color: "var(--color-error)" }}>{item.lastError}</span> : null}
                </div>
                {item.lastError ? (
                  <Button variant="outline" text="Descartar" onClick={() => onDiscardPending(item.clientRequestId)} />
                ) : null}
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {detail.photoGroups.length === 0 && !pending.length ? <p className={styles.muted}>Nenhuma fotografia registrada.</p> : null}

      {detail.photoGroups.map((group) => (
        <div className={styles.photoGroup} key={group.key}>
          <h3 className={styles.photoGroupTitle}>{group.title}</h3>
          <div className={styles.photoGrid}>
            {group.photoIds.map((id) => {
              const photo = byId.get(id);
              if (!photo) return null;
              const canDelete = editable && (photo.uploadedById === currentUserId || canManage);
              return (
                <div className={styles.photoCard} key={photo.id}>
                  <button type="button" className={styles.photoThumb} aria-label={`Ampliar ${photo.caption ?? "fotografia"}`} onClick={() => setViewer(ordered.findIndex((item) => item.id === photo.id))}>
                    <AuthedImage cacheKey={["daily-report-photo", detail.id, photo.id]} load={() => dailyReportsApi.photoBlob(detail.id, photo.id)} alt={photo.caption ?? "Fotografia do diário"} />
                  </button>
                  <div className={styles.photoMeta}>
                    {photo.caption ? <span>{photo.caption}</span> : null}
                    <span className={styles.muted}>{formatDateTime(photo.takenAt)}</span>
                  </div>
                  {canDelete ? (
                    <IconButton action="delete" size="sm" label="Remover fotografia" className={styles.photoDelete} onClick={() => setToDelete(photo)} />
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      ))}

      {viewer !== null ? <Lightbox detail={detail} photos={ordered} index={viewer} editable={editable} onClose={() => setViewer(null)} onIndex={setViewer} /> : null}

      <Modal
        open={Boolean(toDelete)}
        title="Remover fotografia?"
        description="A foto deixa de aparecer no diário e no PDF. O registro fica preservado no histórico."
        confirmText="Remover"
        variant="danger"
        isLoading={deletePhoto.isPending}
        onConfirm={() => toDelete && deletePhoto.mutate(toDelete)}
        onClose={() => setToDelete(null)}
      />
    </div>
  );
}
