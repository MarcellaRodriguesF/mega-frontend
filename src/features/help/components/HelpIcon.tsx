import { HELP_ICONS } from "../help-ui";

/** Ícone da categoria pela chave gravada no banco (desconhecida → livro). */
export default function HelpIcon({ name, size = 22, color }: { name: string; size?: number; color?: string }) {
  const entry = HELP_ICONS[name] ?? HELP_ICONS.book!;
  return <entry.Icon size={size} color={color} aria-hidden="true" />;
}
