"use client";

import { useState } from "react";
import { CaretDown, CaretRight, CheckSquare, Files } from "@phosphor-icons/react";

import PageState from "@/components/ui/PageState/PageState";
import { ActivityRequirementTypeLabel } from "@/constants/enums/templates/activity-requirement-type.enum";
import type { TemplatePreview as TemplatePreviewData } from "@/services/api/implementations/implementations.types";
import styles from "./TemplatePreview.module.css";

interface TemplatePreviewProps {
  preview: TemplatePreviewData | undefined;
  isLoading: boolean;
  isError: boolean;
}

/**
 * Estrutura do template escolhido, somente leitura: etapas recolhíveis com
 * suas atividades. Nada é copiado ou alterado aqui — a cópia acontece só ao
 * criar a implantação, e o template original segue independente.
 */
export default function TemplatePreview({ preview, isLoading, isError }: TemplatePreviewProps) {
  const [open, setOpen] = useState<Set<string>>(() => new Set());

  if (isLoading) return <PageState type="loading" title="Carregando estrutura do template" />;
  if (isError) return <PageState type="error" title="Não foi possível carregar a estrutura do template" />;
  if (!preview) return null;

  const stages = [...preview.stages].sort((left, right) => left.order - right.order);
  const activityCount = stages.reduce((sum, stage) => sum + stage.activities.length, 0);
  const allOpen = stages.length > 0 && stages.every((stage) => open.has(stage.id));

  function toggle(id: string) {
    setOpen((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <section className={styles.preview} aria-label={`Estrutura do template ${preview.name}`}>
      <header className={styles.header}>
        <div>
          <p className={styles.title}>
            <Files size={16} aria-hidden="true" /> Estrutura que será copiada
          </p>
          <p className={styles.meta}>
            {stages.length} {stages.length === 1 ? "etapa" : "etapas"} · {activityCount}{" "}
            {activityCount === 1 ? "atividade" : "atividades"}. O template original não é alterado.
          </p>
        </div>
        {stages.length > 1 ? (
          <button
            type="button"
            className={styles.linkButton}
            onClick={() => setOpen(allOpen ? new Set() : new Set(stages.map((stage) => stage.id)))}
          >
            {allOpen ? "Recolher todas" : "Expandir todas"}
          </button>
        ) : null}
      </header>

      <ol className={styles.stages}>
        {stages.map((stage, index) => {
          const isOpen = open.has(stage.id);
          const activities = [...stage.activities].sort((left, right) => left.order - right.order);
          return (
            <li key={stage.id} className={styles.stage}>
              <button
                type="button"
                className={styles.stageToggle}
                aria-expanded={isOpen}
                aria-controls={`template-stage-${stage.id}`}
                onClick={() => toggle(stage.id)}
              >
                {isOpen ? <CaretDown size={16} aria-hidden="true" /> : <CaretRight size={16} aria-hidden="true" />}
                <span className={styles.position}>{index + 1}</span>
                <span className={styles.stageName}>{stage.name}</span>
                <span className={styles.count}>
                  {activities.length} {activities.length === 1 ? "atividade" : "atividades"}
                </span>
              </button>
              {isOpen ? (
                <div id={`template-stage-${stage.id}`} className={styles.stageBody}>
                  {stage.description ? <p className={styles.description}>{stage.description}</p> : null}
                  {activities.length ? (
                    <ul className={styles.activities}>
                      {activities.map((activity) => (
                        <li key={activity.id}>
                          <CheckSquare size={16} aria-hidden="true" />
                          <span>
                            <strong>{activity.name}</strong>
                            {activity.requirements.length ? (
                              <small>
                                {[...new Set(activity.requirements.map((item) => ActivityRequirementTypeLabel(item.type)))].join(", ")}
                              </small>
                            ) : null}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className={styles.description}>Etapa sem atividades.</p>
                  )}
                </div>
              ) : null}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
