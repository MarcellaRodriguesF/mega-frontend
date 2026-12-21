"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  ArrowsClockwise,
  CornersIn,
  CornersOut,
  FrameCorners,
  ListBullets,
  MapPinSimpleArea,
  Warning,
  X,
} from "@phosphor-icons/react";

import Button from "@/components/ui/Button/Button";
import FilterPanel from "@/components/ui/FilterPanel/FilterPanel";
import PageState from "@/components/ui/PageState/PageState";
import Select from "@/components/ui/Select/Select";
import { ACTIVITY_SITUATION_OPTIONS } from "@/constants/enums/activities/activity-deadline-status.enum";
import { operationalMapApi } from "@/services/api/operational-map/operational-map.api";
import type {
  MapActivityStatus,
  MapImplementationSituation,
  OperationalMapFilters,
} from "@/services/api/operational-map/operational-map.types";
import type { ActivitySituation } from "@/services/api/activities/activities.types";
import { ACTIVITY_ICON, IMPLEMENTATION_ICON, UNIT_ICON } from "./map-icons";
import { buildLocationGroups, unlocatedRecords, type LayerVisibility, type MapLayer } from "./map-model";
import MapDetailsPanel, { type PanelContent } from "./MapDetailsPanel";
import type { FocusRequest } from "./OperationalMapCanvas";
import styles from "./OperationalMap.module.css";

const OperationalMapCanvas = dynamic(() => import("./OperationalMapCanvas"), {
  ssr: false,
  loading: () => <div className={styles.canvasState}>Carregando mapa...</div>,
});

type Selection =
  | { kind: "location"; key: string }
  | { kind: "cluster"; keys: string[] }
  | { kind: "locations" }
  | { kind: "unlocated" }
  | null;

const LAYERS: { key: MapLayer; label: string; icon: string; tone: string }[] = [
  { key: "units", label: "Unidades", icon: UNIT_ICON, tone: styles.toneUnit },
  { key: "implementations", label: "Implantações", icon: IMPLEMENTATION_ICON, tone: styles.toneImplementation },
  { key: "activities", label: "Atividades", icon: ACTIVITY_ICON, tone: styles.toneActivity },
];

const IMPLEMENTATION_SITUATIONS: { value: MapImplementationSituation; label: string }[] = [
  { value: "WAITING_ASSIGNMENT", label: "Aguardando responsável" },
  { value: "WAITING_RECEIPT", label: "Aguardando recebimento" },
  { value: "IN_PROGRESS", label: "Em andamento" },
  { value: "OVERDUE", label: "Previsão vencida" },
];

/** Status e situações da Central de Atividades em um único seletor. */
const ACTIVITY_FILTERS: { value: string; label: string }[] = [
  { value: "status:NOT_STARTED", label: "Não iniciadas" },
  { value: "status:IN_PROGRESS", label: "Em andamento" },
  ...ACTIVITY_SITUATION_OPTIONS.map((option) => ({ value: `situation:${option.value}`, label: option.label })),
];

const ALL = "all";

const noSubscription = () => () => {};
function subscribeFullscreen(onChange: () => void) {
  document.addEventListener("fullscreenchange", onChange);
  return () => document.removeEventListener("fullscreenchange", onChange);
}

/** Select compartilhado com opção explícita "todos" (o placeholder é desabilitado). */
function FilterSelect({
  label,
  name,
  allLabel,
  value,
  options,
  onChange,
}: {
  label: string;
  name: string;
  allLabel: string;
  value: string | undefined;
  options: { value: string; label: string }[];
  onChange: (value: string | undefined) => void;
}) {
  return (
    <Select
      label={label}
      name={name}
      id={name}
      value={value || ALL}
      options={[{ value: ALL, label: allLabel }, ...options]}
      onChange={(event) => onChange(event.target.value === ALL ? undefined : event.target.value)}
    />
  );
}

function Icon({ svg, className }: { svg: string; className?: string }) {
  // SVG estático definido no código (map-icons.ts).
  return <span className={className} dangerouslySetInnerHTML={{ __html: svg }} />;
}

export default function OperationalMap() {
  const [filters, setFilters] = useState<OperationalMapFilters>({});
  const [layers, setLayers] = useState<LayerVisibility>({ units: true, implementations: true, activities: true });
  const [selection, setSelection] = useState<Selection>(null);
  const [fitSeq, setFitSeq] = useState(0);
  const [focusRequest, setFocusRequest] = useState<FocusRequest | null>(null);
  const [mapError, setMapError] = useState<string | null>(null);
  const [mapErrorDismissed, setMapErrorDismissed] = useState(false);
  const legendRef = useRef<HTMLDetailsElement>(null);
  // Tela cheia do módulo inteiro: camadas, filtros, mapa, painel e legenda.
  const rootRef = useRef<HTMLDivElement>(null);
  // Tela cheia só onde o navegador permite em elementos (não no iPhone).
  const canFullscreen = useSyncExternalStore(noSubscription, () => Boolean(document.fullscreenEnabled), () => false);
  const isFullscreen = useSyncExternalStore(
    subscribeFullscreen,
    () => Boolean(rootRef.current) && document.fullscreenElement === rootRef.current,
    () => false,
  );

  // Legenda recolhida no celular para não cobrir o mapa (abre por toque).
  useEffect(() => {
    if (legendRef.current && window.matchMedia("(max-width: 640px)").matches) legendRef.current.open = false;
  }, []);

  const query = useQuery({
    queryKey: ["operational-map", filters],
    queryFn: () => operationalMapApi.load(filters),
    placeholderData: keepPreviousData,
  });
  const data = query.data?.data;

  const visible = useMemo<LayerVisibility>(
    () => ({
      units: layers.units && (data?.layers.units ?? true),
      implementations: layers.implementations && (data?.layers.implementations ?? true),
      activities: layers.activities && (data?.layers.activities ?? true),
    }),
    [layers, data],
  );
  const groups = useMemo(() => buildLocationGroups(data, visible), [data, visible]);
  const unlocated = useMemo(() => unlocatedRecords(data, visible), [data, visible]);

  // Reenquadra quando filtros/camadas mudam e os dados correspondentes chegam,
  // mas não em recargas silenciosas (foco da janela), para não mover a vista.
  const viewKey = JSON.stringify([filters, visible]);
  const fittedKey = useRef<string | null>(null);
  useEffect(() => {
    if (!data || query.isPlaceholderData || fittedKey.current === viewKey) return;
    fittedKey.current = viewKey;
    setFitSeq((value) => value + 1);
  }, [data, query.isPlaceholderData, viewKey]);

  // Seleção que deixou de existir (filtro/camada) fecha o painel.
  const groupByKey = useMemo(() => new Map(groups.map((group) => [group.key, group])), [groups]);
  let panel: PanelContent | null = null;
  if (selection?.kind === "location" && groupByKey.has(selection.key)) {
    panel = { kind: "location", group: groupByKey.get(selection.key)! };
  } else if (selection?.kind === "cluster") {
    const members = selection.keys.flatMap((key) => groupByKey.get(key) ?? []);
    if (members.length) panel = { kind: "locations", title: "Locais agrupados", groups: members };
  } else if (selection?.kind === "locations") {
    panel = { kind: "locations", title: "Locais no mapa", groups };
  } else if (selection?.kind === "unlocated") {
    panel = { kind: "unlocated", implementations: unlocated.implementations, activities: unlocated.activities };
  }

  const activityFilterValue = filters.activityStatus
    ? `status:${filters.activityStatus}`
    : filters.activitySituation
      ? `situation:${filters.activitySituation}`
      : "";
  const activeFilterCount = Object.values(filters).filter(Boolean).length;
  const unitOptions = (data?.options.units ?? []).filter((unit) => !filters.companyId || unit.companyId === filters.companyId);

  function changeFilter(changes: Partial<OperationalMapFilters>) {
    setFilters((current) => {
      const next = { ...current, ...changes };
      for (const key of Object.keys(next) as (keyof OperationalMapFilters)[]) {
        if (!next[key]) delete next[key];
      }
      return next;
    });
  }

  function pickLocation(key: string) {
    setSelection({ kind: "location", key });
    setFocusRequest((current) => ({ key, seq: (current?.seq ?? 0) + 1 }));
  }

  const counts: Record<MapLayer, number | null> = {
    units: data ? data.units.length : null,
    implementations: data?.layers.implementations ? data.implementations.length - (data.implementations.filter((item) => item.location.issue).length) : null,
    activities: data?.layers.activities ? data.activities.length - (data.activities.filter((item) => item.location.issue).length) : null,
  };

  if (query.isError && !data) {
    return (
      <PageState
        type="error"
        title="Não foi possível carregar o mapa operacional"
        description="Tente novamente em instantes."
        action={{ label: "Tentar novamente", onClick: () => void query.refetch() }}
      />
    );
  }

  return (
    <div ref={rootRef} className={styles.root}>
      <div className={styles.toolbar}>
        <div className={styles.layers} role="group" aria-label="Camadas do mapa">
          {LAYERS.map((layer) => {
            const allowed = data?.layers[layer.key] ?? true;
            if (!allowed) return null;
            return (
              <button
                key={layer.key}
                type="button"
                className={styles.layerToggle}
                aria-pressed={layers[layer.key]}
                onClick={() => setLayers((current) => ({ ...current, [layer.key]: !current[layer.key] }))}
              >
                <Icon svg={layer.icon} className={`${styles.layerSwatch} ${layer.tone}`} />
                <span>{layer.label}</span>
                <span className={styles.layerCount}>{counts[layer.key] ?? "—"}</span>
              </button>
            );
          })}
        </div>
        <div className={styles.toolbarActions}>
          {unlocated.total > 0 ? (
            <button
              type="button"
              className={styles.toolButton}
              aria-pressed={selection?.kind === "unlocated"}
              onClick={() => setSelection(selection?.kind === "unlocated" ? null : { kind: "unlocated" })}
            >
              <Warning size={16} aria-hidden="true" />
              Sem localização ({unlocated.total})
            </button>
          ) : null}
          <button
            type="button"
            className={styles.toolButton}
            aria-pressed={selection?.kind === "locations"}
            onClick={() => setSelection(selection?.kind === "locations" ? null : { kind: "locations" })}
          >
            <ListBullets size={16} aria-hidden="true" />
            Lista de locais ({groups.length})
          </button>
          <button
            type="button"
            className={styles.toolButton}
            aria-label="Atualizar dados do mapa"
            title="Atualizar"
            disabled={query.isFetching}
            onClick={() => void query.refetch()}
          >
            <ArrowsClockwise size={16} aria-hidden="true" className={query.isFetching ? styles.spin : undefined} />
          </button>
        </div>
      </div>

      <FilterPanel activeCount={activeFilterCount}>
        <div className={styles.filters}>
          <FilterSelect
            label="Cliente"
            name="map-company"
            allLabel="Todos os clientes"
            value={filters.companyId}
            options={(data?.options.companies ?? []).map((item) => ({ value: item.id, label: item.name }))}
            onChange={(value) => changeFilter({ companyId: value, unitId: undefined })}
          />
          <FilterSelect
            label="Unidade"
            name="map-unit"
            allLabel="Todas as unidades"
            value={filters.unitId}
            options={unitOptions.map((item) => ({ value: item.id, label: item.name }))}
            onChange={(value) => changeFilter({ unitId: value })}
          />
          {data?.layers.implementations !== false ? (
            <FilterSelect
              label="Situação da implantação"
              name="map-implementation-situation"
              allLabel="Todas as abertas"
              value={filters.implementationSituation}
              options={IMPLEMENTATION_SITUATIONS}
              onChange={(value) => changeFilter({ implementationSituation: value as MapImplementationSituation | undefined })}
            />
          ) : null}
          {data?.layers.activities !== false ? (
            <FilterSelect
              label="Situação da atividade"
              name="map-activity-situation"
              allLabel="Todas as pendentes"
              value={activityFilterValue || undefined}
              options={ACTIVITY_FILTERS}
              onChange={(value) => {
                const [kind, option] = (value ?? "").split(":");
                changeFilter({
                  activityStatus: kind === "status" ? (option as MapActivityStatus) : undefined,
                  activitySituation: kind === "situation" ? (option as ActivitySituation) : undefined,
                });
              }}
            />
          ) : null}
          {data?.layers.implementations !== false ? (
            <FilterSelect
              label="Responsável"
              name="map-responsible"
              allLabel="Todos os responsáveis"
              value={filters.responsibleId}
              options={(data?.options.responsibles ?? []).map((item) => ({ value: item.id, label: item.name }))}
              onChange={(value) => changeFilter({ responsibleId: value })}
            />
          ) : null}
          {data?.layers.activities !== false ? (
            <FilterSelect
              label="Executor"
              name="map-executor"
              allLabel="Todos os executores"
              value={filters.executorId}
              options={(data?.options.executors ?? []).map((item) => ({ value: item.id, label: item.name }))}
              onChange={(value) => changeFilter({ executorId: value })}
            />
          ) : null}
        </div>
        {activeFilterCount > 0 ? (
          <div className={styles.filterFooter}>
            <p className={styles.muted}>
              Filtros de implantação e de atividade se combinam: cada camada mostra apenas os registros relacionados ao recorte.
            </p>
            <Button variant="outline" text="Limpar filtros" onClick={() => setFilters({})} />
          </div>
        ) : null}
      </FilterPanel>

      {data && (data.truncated.implementations || data.truncated.activities) ? (
        <p className={styles.notice} role="status">
          Há mais registros do que o mapa exibe de uma vez. Use os filtros para refinar.
        </p>
      ) : null}

      {/* Fora do quadro: nunca cobre os controles do mapa nem o aviso do Google. */}
      {mapError && !mapErrorDismissed ? (
        <div className={styles.mapError} role="alert">
          <Warning size={18} aria-hidden="true" />
          <div>
            <strong>Google Maps com restrição</strong>
            <span>{mapError}</span>
            <span>Os registros continuam acessíveis em “Lista de locais”.</span>
          </div>
          <button
            type="button"
            className={styles.dismiss}
            aria-label="Ocultar aviso do mapa"
            onClick={() => setMapErrorDismissed(true)}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      ) : null}

      <div className={styles.frame} data-panel-open={panel ? "true" : "false"}>
        <OperationalMapCanvas
          groups={groups}
          selectedKey={selection?.kind === "location" ? selection.key : null}
          fitSeq={fitSeq}
          focusRequest={focusRequest}
          onSelectLocation={(key) => setSelection({ kind: "location", key })}
          onSelectCluster={(keys) => setSelection({ kind: "cluster", keys })}
          onMapError={setMapError}
        />

        {query.isFetching && data ? <div className={styles.fetching}>Atualizando…</div> : null}

        {data && groups.length === 0 ? (
          <div className={styles.emptyOverlay} role="status">
            <MapPinSimpleArea size={20} aria-hidden="true" />
            Nenhum local para os filtros e camadas selecionados.
          </div>
        ) : null}

        <div className={styles.mapControls}>
          <button
            type="button"
            className={styles.iconButton}
            aria-label="Enquadrar todos os locais"
            title="Enquadrar todos os locais"
            onClick={() => setFitSeq((value) => value + 1)}
          >
            <FrameCorners size={18} aria-hidden="true" />
          </button>
          {canFullscreen ? (
            <button
              type="button"
              className={styles.iconButton}
              aria-label={isFullscreen ? "Sair da tela cheia" : "Mapa em tela cheia"}
              aria-pressed={isFullscreen}
              title={isFullscreen ? "Sair da tela cheia" : "Tela cheia"}
              onClick={() => {
                if (document.fullscreenElement) void document.exitFullscreen();
                else void rootRef.current?.requestFullscreen();
              }}
            >
              {isFullscreen ? <CornersIn size={18} aria-hidden="true" /> : <CornersOut size={18} aria-hidden="true" />}
            </button>
          ) : null}
        </div>

        <details ref={legendRef} className={styles.legend} open>
          <summary>Legenda</summary>
          <ul>
            <li>
              <Icon svg={UNIT_ICON} className={`${styles.legendSwatch} ${styles.chipUnit}`} /> Unidade
            </li>
            <li>
              <Icon svg={IMPLEMENTATION_ICON} className={`${styles.legendSwatch} ${styles.chipImplementation}`} /> Implantações abertas
            </li>
            <li>
              <Icon svg={ACTIVITY_ICON} className={`${styles.legendSwatch} ${styles.chipActivity}`} /> Atividades pendentes
            </li>
            <li>
              <span className={`${styles.legendSwatch} ${styles.legendLate}`} aria-hidden="true" /> Atraso ou bloqueio
            </li>
            <li>
              <span className={`${styles.legendSwatch} ${styles.legendCluster}`} aria-hidden="true">3</span> Locais agrupados
            </li>
          </ul>
        </details>

        {panel ? (
          <MapDetailsPanel content={panel} onClose={() => setSelection(null)} onPickLocation={pickLocation} />
        ) : null}
      </div>
    </div>
  );
}
