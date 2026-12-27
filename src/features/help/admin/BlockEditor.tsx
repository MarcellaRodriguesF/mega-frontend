"use client";

import { useState } from "react";

import Button from "@/components/ui/Button/Button";
import CheckBoxInput from "@/components/ui/CheckBoxInput/CheckBoxInput";
import FileUpload from "@/components/ui/FileUpload/FileUpload.tsx";
import IconButton from "@/components/ui/IconButton/IconButton";
import Input from "@/components/ui/Input/Input";
import Select from "@/components/ui/Select/Select";
import Textarea from "@/components/ui/Textarea/Textarea";
import { useToast } from "@/contexts/ToastContext";
import { helpApi } from "@/services/api/help/help.api";
import type { HelpBlock } from "@/services/api/help/help.types";
import { HelpImage } from "../components/HelpContent";
import styles from "./admin.module.css";

type BlockType = HelpBlock["type"];

const BLOCK_LABEL: Record<BlockType, string> = {
  heading: "Subtítulo",
  paragraph: "Parágrafo",
  list: "Lista",
  steps: "Passo a passo",
  image: "Imagem / captura de tela",
  callout: "Destaque",
  flow: "Fluxo (diagrama)",
  faq: "Perguntas frequentes",
};

export function emptyBlock(type: BlockType): HelpBlock {
  switch (type) {
    case "heading":
      return { type, level: 2, text: "" };
    case "paragraph":
      return { type, text: "" };
    case "list":
      return { type, ordered: false, items: [""] };
    case "steps":
      return { type, items: [{ title: "" }] };
    case "image":
      return { type, imageId: "", alt: "" };
    case "callout":
      return { type, tone: "tip", text: "" };
    case "flow":
      return { type, items: ["", ""] };
    case "faq":
      return { type, items: [{ question: "", answer: "" }] };
  }
}

/** Envia a imagem assim que escolhida e mostra a miniatura. */
function ImagePicker({ imageId, alt, onChange }: { imageId?: string; alt: string; onChange: (id: string | undefined) => void }) {
  const toast = useToast();
  const [uploading, setUploading] = useState(false);
  return (
    <div className={styles.imagePicker}>
      {imageId ? (
        <div className={styles.thumb}>
          <HelpImage imageId={imageId} alt={alt || "Imagem do artigo"} className={styles.thumbImage} />
          <Button variant="outline" text="Remover imagem" onClick={() => onChange(undefined)} />
        </div>
      ) : (
        <FileUpload
          file={null}
          label={uploading ? "Enviando imagem…" : "Imagem (PNG ou JPEG)"}
          accept="image/png,image/jpeg"
          helperText="Prefira capturas reais da MEGA, com o ponto de clique destacado."
          disabled={uploading}
          onChange={async (file) => {
            if (!file) return;
            setUploading(true);
            try {
              const response = await helpApi.admin.uploadImage(file, alt || undefined);
              onChange(response.data.id);
            } catch (error) {
              toast.error(error instanceof Error ? error.message : "Não foi possível enviar a imagem.");
            } finally {
              setUploading(false);
            }
          }}
        />
      )}
    </div>
  );
}

function lines(value: string) {
  return value.split("\n").map((item) => item.trim()).filter(Boolean);
}

function BlockFields({ block, onChange, index }: { block: HelpBlock; onChange: (block: HelpBlock) => void; index: number }) {
  const id = (name: string) => `block-${index}-${name}`;
  switch (block.type) {
    case "heading":
      return (
        <div className={styles.row}>
          <Select
            id={id("level")}
            label="Nível"
            placeholder={null}
            options={[
              { value: "2", label: "Subtítulo" },
              { value: "3", label: "Subtítulo menor" },
            ]}
            value={String(block.level)}
            onChange={(event) => onChange({ ...block, level: event.target.value === "3" ? 3 : 2 })}
          />
          <Input id={id("text")} label="Texto" value={block.text} maxLength={160} onChange={(event) => onChange({ ...block, text: event.target.value })} />
        </div>
      );
    case "paragraph":
      return (
        <Textarea
          id={id("text")}
          label="Texto"
          rows={4}
          value={block.text}
          onChange={(event) => onChange({ ...block, text: event.target.value })}
          placeholder="Use **texto** para negrito e [rótulo](/caminho) para links."
        />
      );
    case "list":
      return (
        <>
          <CheckBoxInput id={id("ordered")} label="Lista numerada" checked={block.ordered} onChange={(event) => onChange({ ...block, ordered: event.target.checked })} />
          <Textarea
            id={id("items")}
            label="Itens (um por linha)"
            rows={4}
            value={block.items.join("\n")}
            onChange={(event) => onChange({ ...block, items: event.target.value.split("\n") })}
          />
        </>
      );
    case "flow":
      return (
        <Textarea
          id={id("items")}
          label="Etapas do fluxo (uma por linha)"
          rows={4}
          value={block.items.join("\n")}
          onChange={(event) => onChange({ ...block, items: event.target.value.split("\n") })}
          placeholder={"Cadastro do cliente\nCadastro da unidade\nImplantação"}
        />
      );
    case "callout":
      return (
        <>
          <div className={styles.row}>
            <Select
              id={id("tone")}
              label="Tipo"
              placeholder={null}
              options={[
                { value: "tip", label: "Dica" },
                { value: "info", label: "Observação" },
                { value: "warning", label: "Atenção" },
              ]}
              value={block.tone}
              onChange={(event) => onChange({ ...block, tone: event.target.value as "tip" | "info" | "warning" })}
            />
            <Input id={id("title")} label="Título (opcional)" value={block.title ?? ""} maxLength={120} onChange={(event) => onChange({ ...block, title: event.target.value || undefined })} />
          </div>
          <Textarea id={id("text")} label="Texto" rows={3} value={block.text} onChange={(event) => onChange({ ...block, text: event.target.value })} />
        </>
      );
    case "image":
      return (
        <>
          <ImagePicker imageId={block.imageId || undefined} alt={block.alt} onChange={(imageId) => onChange({ ...block, imageId: imageId ?? "" })} />
          <div className={styles.row}>
            <Input id={id("alt")} label="Descrição da imagem (acessibilidade)" value={block.alt} maxLength={255} onChange={(event) => onChange({ ...block, alt: event.target.value })} />
            <Input id={id("caption")} label="Legenda (opcional)" value={block.caption ?? ""} maxLength={300} onChange={(event) => onChange({ ...block, caption: event.target.value || undefined })} />
          </div>
        </>
      );
    case "steps":
      return (
        <div className={styles.subList}>
          {block.items.map((step, stepIndex) => (
            <div key={stepIndex} className={styles.subItem}>
              <div className={styles.subHeader}>
                <strong>Etapa {stepIndex + 1}</strong>
                <IconButton
                  action="delete"
                  label={`Remover etapa ${stepIndex + 1}`}
                  disabled={block.items.length === 1}
                  onClick={() => onChange({ ...block, items: block.items.filter((_, itemIndex) => itemIndex !== stepIndex) })}
                />
              </div>
              <Input
                id={id(`step-${stepIndex}-title`)}
                label="Ação"
                placeholder="Ex.: Clique em Nova implantação."
                value={step.title}
                maxLength={200}
                onChange={(event) => onChange({ ...block, items: block.items.map((item, itemIndex) => (itemIndex === stepIndex ? { ...item, title: event.target.value } : item)) })}
              />
              <Textarea
                id={id(`step-${stepIndex}-text`)}
                label="Explicação (opcional)"
                rows={2}
                value={step.text ?? ""}
                onChange={(event) =>
                  onChange({ ...block, items: block.items.map((item, itemIndex) => (itemIndex === stepIndex ? { ...item, text: event.target.value || undefined } : item)) })
                }
              />
              <ImagePicker
                imageId={step.imageId}
                alt={step.title}
                onChange={(imageId) => onChange({ ...block, items: block.items.map((item, itemIndex) => (itemIndex === stepIndex ? { ...item, imageId } : item)) })}
              />
            </div>
          ))}
          <Button variant="outline" text="Adicionar etapa" onClick={() => onChange({ ...block, items: [...block.items, { title: "" }] })} />
        </div>
      );
    case "faq":
      return (
        <div className={styles.subList}>
          {block.items.map((item, itemIndex) => (
            <div key={itemIndex} className={styles.subItem}>
              <div className={styles.subHeader}>
                <strong>Pergunta {itemIndex + 1}</strong>
                <IconButton
                  action="delete"
                  label={`Remover pergunta ${itemIndex + 1}`}
                  disabled={block.items.length === 1}
                  onClick={() => onChange({ ...block, items: block.items.filter((_, index2) => index2 !== itemIndex) })}
                />
              </div>
              <Input
                id={id(`faq-${itemIndex}-q`)}
                label="Pergunta"
                value={item.question}
                maxLength={300}
                onChange={(event) => onChange({ ...block, items: block.items.map((entry, index2) => (index2 === itemIndex ? { ...entry, question: event.target.value } : entry)) })}
              />
              <Textarea
                id={id(`faq-${itemIndex}-a`)}
                label="Resposta"
                rows={3}
                value={item.answer}
                onChange={(event) => onChange({ ...block, items: block.items.map((entry, index2) => (index2 === itemIndex ? { ...entry, answer: event.target.value } : entry)) })}
              />
            </div>
          ))}
          <Button variant="outline" text="Adicionar pergunta" onClick={() => onChange({ ...block, items: [...block.items, { question: "", answer: "" }] })} />
        </div>
      );
  }
}

/** Limpa linhas vazias antes de salvar (listas e fluxos editados como texto). */
export function cleanBlocks(blocks: HelpBlock[]): HelpBlock[] {
  return blocks.map((block) => {
    if (block.type === "list" || block.type === "flow") return { ...block, items: lines(block.items.join("\n")) };
    return block;
  });
}

export default function BlockEditor({ blocks, onChange }: { blocks: HelpBlock[]; onChange: (blocks: HelpBlock[]) => void }) {
  const [newType, setNewType] = useState<BlockType>("paragraph");
  const update = (index: number, block: HelpBlock) => onChange(blocks.map((item, itemIndex) => (itemIndex === index ? block : item)));
  const move = (index: number, delta: number) => {
    const next = [...blocks];
    const [item] = next.splice(index, 1);
    next.splice(index + delta, 0, item!);
    onChange(next);
  };

  return (
    <div className={styles.blocks}>
      {blocks.length === 0 ? <p className={styles.muted}>O artigo ainda não tem conteúdo. Adicione o primeiro bloco abaixo.</p> : null}
      {blocks.map((block, index) => (
        <section key={index} className={styles.block} aria-label={`${BLOCK_LABEL[block.type]} (bloco ${index + 1})`}>
          <header className={styles.blockHeader}>
            <strong>
              {index + 1}. {BLOCK_LABEL[block.type]}
            </strong>
            <div className={styles.blockActions}>
              <IconButton action="moveUp" label="Mover bloco para cima" disabled={index === 0} onClick={() => move(index, -1)} />
              <IconButton action="moveDown" label="Mover bloco para baixo" disabled={index === blocks.length - 1} onClick={() => move(index, 1)} />
              <IconButton action="delete" label="Remover bloco" onClick={() => onChange(blocks.filter((_, itemIndex) => itemIndex !== index))} />
            </div>
          </header>
          <BlockFields block={block} index={index} onChange={(next) => update(index, next)} />
        </section>
      ))}
      <div className={styles.addBlock}>
        <Select
          id="new-block-type"
          label="Novo bloco"
          placeholder={null}
          options={(Object.keys(BLOCK_LABEL) as BlockType[]).map((type) => ({ value: type, label: BLOCK_LABEL[type] }))}
          value={newType}
          onChange={(event) => setNewType(event.target.value as BlockType)}
        />
        <Button variant="outline" text="Adicionar bloco" onClick={() => onChange([...blocks, emptyBlock(newType)])} />
      </div>
    </div>
  );
}
