"use client";

import { ArrowRight, Info, Lightbulb, Warning } from "@phosphor-icons/react";

import AuthedImage from "@/components/ui/AuthedImage/AuthedImage";
import { helpApi } from "@/services/api/help/help.api";
import type { HelpBlock } from "@/services/api/help/help.types";
import styles from "../help.module.css";
import InlineText from "./InlineText";

export function headingId(text: string, index: number) {
  const slug = text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  return `secao-${index}-${slug}`;
}

export function HelpImage({ imageId, alt, className }: { imageId: string; alt: string; className?: string }) {
  return <AuthedImage cacheKey={["help-image", imageId]} load={() => helpApi.imageBlob(imageId)} alt={alt} className={className ?? styles.image} />;
}

const CALLOUT_ICON = { info: Info, tip: Lightbulb, warning: Warning } as const;
const CALLOUT_TITLE = { info: "Observação", tip: "Dica", warning: "Atenção" } as const;

/** Renderiza os blocos de um artigo com a identidade da MEGA. */
export default function HelpContent({ blocks }: { blocks: HelpBlock[] }) {
  return (
    <div className={styles.content}>
      {blocks.map((block, index) => {
        switch (block.type) {
          case "heading":
            return block.level === 3 ? (
              <h3 key={index} id={headingId(block.text, index)} className={styles.h3}>
                {block.text}
              </h3>
            ) : (
              <h2 key={index} id={headingId(block.text, index)} className={styles.h2}>
                {block.text}
              </h2>
            );
          case "paragraph":
            return (
              <p key={index} className={styles.paragraph}>
                <InlineText text={block.text} />
              </p>
            );
          case "list": {
            const List = block.ordered ? "ol" : "ul";
            return (
              <List key={index} className={styles.list}>
                {block.items.map((item, itemIndex) => (
                  <li key={itemIndex}>
                    <InlineText text={item} />
                  </li>
                ))}
              </List>
            );
          }
          case "steps":
            return (
              <ol key={index} className={styles.steps}>
                {block.items.map((step, stepIndex) => (
                  <li key={stepIndex} className={styles.step}>
                    <span className={styles.stepNumber} aria-hidden="true">
                      {stepIndex + 1}
                    </span>
                    <div className={styles.stepBody}>
                      <strong className={styles.stepTitle}>
                        <span className={styles.visuallyHidden}>Etapa {stepIndex + 1}: </span>
                        {step.title}
                      </strong>
                      {step.text ? (
                        <p className={styles.paragraph}>
                          <InlineText text={step.text} />
                        </p>
                      ) : null}
                      {step.imageId ? (
                        <figure className={styles.figure}>
                          <HelpImage imageId={step.imageId} alt={`Etapa ${stepIndex + 1}: ${step.title}`} />
                        </figure>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ol>
            );
          case "image":
            return (
              <figure key={index} className={styles.figure}>
                <HelpImage imageId={block.imageId} alt={block.alt} />
                {block.caption ? <figcaption>{block.caption}</figcaption> : null}
              </figure>
            );
          case "callout": {
            const Icon = CALLOUT_ICON[block.tone];
            return (
              <aside key={index} className={`${styles.callout} ${styles[`callout_${block.tone}`]}`}>
                <Icon size={20} aria-hidden="true" className={styles.calloutIcon} />
                <div>
                  <strong className={styles.calloutTitle}>{block.title || CALLOUT_TITLE[block.tone]}</strong>
                  <p className={styles.paragraph}>
                    <InlineText text={block.text} />
                  </p>
                </div>
              </aside>
            );
          }
          case "flow":
            return (
              <ol key={index} className={styles.flow} aria-label="Fluxo do processo">
                {block.items.map((item, itemIndex) => (
                  <li key={itemIndex}>
                    <span className={styles.flowItem}>{item}</span>
                    {itemIndex < block.items.length - 1 ? <ArrowRight size={16} aria-hidden="true" className={styles.flowArrow} /> : null}
                  </li>
                ))}
              </ol>
            );
          case "faq":
            return (
              <div key={index} className={styles.faq}>
                {block.items.map((item, itemIndex) => (
                  <details key={itemIndex} className={styles.faqItem}>
                    <summary>{item.question}</summary>
                    <p className={styles.paragraph}>
                      <InlineText text={item.answer} />
                    </p>
                  </details>
                ))}
              </div>
            );
          default:
            return null;
        }
      })}
    </div>
  );
}
