import type { ReactNode } from "react";
import {
  CalendarBlank,
  CheckCircle,
  FileText,
  ListChecks,
  PencilSimple,
  SealCheck,
  SquaresFour,
  UploadSimple,
  UserSwitch,
  XCircle,
} from "@phosphor-icons/react";

import type { HistoryTimelineItem, HistoryTone } from "@/components/ui/HistoryTimeline/HistoryTimeline";
import {
  eventChanges,
  implementationEventCategory,
  implementationEventLabel,
  type EventCategory,
} from "@/constants/enums/implementations/implementation-event";

const VISUALS: Record<EventCategory, { tone: HistoryTone; icon: ReactNode }> = {
  assignment: { tone: "info", icon: <UserSwitch size={14} /> },
  receipt: { tone: "primary", icon: <SealCheck size={14} /> },
  forecast: { tone: "warning", icon: <CalendarBlank size={14} /> },
  cancel: { tone: "danger", icon: <XCircle size={14} /> },
  complete: { tone: "primary", icon: <CheckCircle size={14} /> },
  document: { tone: "neutral", icon: <FileText size={14} /> },
  structure: { tone: "neutral", icon: <SquaresFour size={14} /> },
  activity: { tone: "neutral", icon: <ListChecks size={14} /> },
  import: { tone: "info", icon: <UploadSimple size={14} /> },
  update: { tone: "neutral", icon: <PencilSimple size={14} /> },
};

interface EventLike {
  id: string;
  eventType: string;
  description: string;
  actorName: string;
  reason: string | null;
  previousValues: unknown;
  newValues: unknown;
  createdAt: string;
}

/**
 * Evento de implantação (também usado no histórico da atividade) em item de
 * timeline: tipo traduzido como título, descrição gravada pelo backend e
 * alterações campo a campo, sem códigos nem JSON.
 */
export function implementationEventToTimelineItem(event: EventLike, extraDetails: string[] = []): HistoryTimelineItem {
  const visual = VISUALS[implementationEventCategory(event.eventType)];
  return {
    id: event.id,
    title: implementationEventLabel(event.eventType),
    date: event.createdAt,
    actor: event.actorName,
    description: event.description,
    reason: event.reason,
    changes: eventChanges(event.previousValues, event.newValues),
    details: extraDetails,
    tone: visual.tone,
    icon: visual.icon,
  };
}
