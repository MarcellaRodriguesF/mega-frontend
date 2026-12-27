export type HelpArticleKind = "GUIDE" | "TUTORIAL" | "FAQ" | "CONCEPT" | "FLOW";
export type HelpArticleStatus = "DRAFT" | "PUBLISHED" | "ARCHIVED";

/** Blocos de conteúdo (mesmo formato validado no backend). */
export type HelpBlock =
  | { type: "heading"; level: 2 | 3; text: string }
  | { type: "paragraph"; text: string }
  | { type: "list"; ordered: boolean; items: string[] }
  | { type: "steps"; items: { title: string; text?: string; imageId?: string }[] }
  | { type: "image"; imageId: string; alt: string; caption?: string }
  | { type: "callout"; tone: "info" | "tip" | "warning"; title?: string; text: string }
  | { type: "flow"; items: string[] }
  | { type: "faq"; items: { question: string; answer: string }[] };

export interface HelpArticleSummary {
  id: string;
  slug: string;
  title: string;
  summary: string;
  kind: HelpArticleKind;
  status: HelpArticleStatus;
  updatedAt: string;
  category: { slug: string; title: string };
}

export interface HelpCategorySummary {
  slug: string;
  title: string;
  description: string | null;
  icon: string;
  articleCount: number;
}

export interface HelpHome {
  canManage: boolean;
  categories: HelpCategorySummary[];
  quickStart: HelpArticleSummary[];
  flows: HelpArticleSummary[];
  faqs: HelpArticleSummary[];
  totalArticles: number;
}

export interface HelpCategoryPage {
  slug: string;
  title: string;
  description: string | null;
  icon: string;
  articles: HelpArticleSummary[];
}

export interface HelpArticle {
  id: string;
  slug: string;
  title: string;
  summary: string;
  kind: HelpArticleKind;
  status: HelpArticleStatus;
  keywords: string[];
  content: HelpBlock[];
  updatedAt: string;
  category: { slug: string; title: string };
  related: HelpArticleSummary[];
  recommended: HelpArticleSummary[];
  canManage: boolean;
}

export interface HelpContextResult {
  key: string;
  primary: HelpArticle | null;
  others: HelpArticleSummary[];
}

export interface HelpAdminArticleRow extends HelpArticleSummary {
  categoryId: string;
  updatedByName: string | null;
  publishedAt: string | null;
  contextKeys: string[];
}

export interface HelpArticleInput {
  categoryId: string;
  title: string;
  slug?: string;
  summary: string;
  kind: HelpArticleKind;
  keywords: string[];
  contextKeys: string[];
  content: HelpBlock[];
  requiredPermission: string | null;
  sortOrder: number;
  relatedArticleIds: string[];
}

export interface HelpAdminArticle extends HelpArticleInput {
  id: string;
  slug: string;
  status: HelpArticleStatus;
  publishedAt: string | null;
  updatedAt: string;
  updatedByName: string | null;
}

export interface HelpAdminCategory {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  icon: string;
  sortOrder: number;
  requiredPermission: string | null;
  isActive: boolean;
  published: number;
  drafts: number;
  archived: number;
}

export interface HelpCategoryInput {
  title: string;
  slug?: string;
  description: string | null;
  icon: string;
  requiredPermission: string | null;
  isActive: boolean;
}
