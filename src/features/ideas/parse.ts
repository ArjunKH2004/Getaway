export type IdeaType = 'place' | 'restaurant' | 'activity' | 'link' | 'text';

export interface IdeaInput {
  type: IdeaType;
  title: string;
  place?: { placeId: string | null; name: string; lat: number | null; lng: number | null } | null;
  url?: string | null;
  notes?: string | null;
  voteDeadline?: string | null;
}

/**
 * "Paste a list" (e.g. from ChatGPT or a WhatsApp message): one idea per line,
 * bullets / numbering / markdown stripped, links kept as link ideas.
 */
export function parseIdeaList(text: string): IdeaInput[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.replace(/^\s*(?:(?:[-*•·▪◦]|\d+[.)]|\[[ x]\])\s*)+/i, '').replace(/\*\*/g, '').trim())
    .filter((l) => l.length > 1)
    .slice(0, 50)
    .map((l) => {
      const url = /(https?:\/\/\S+)/.exec(l)?.[1] ?? null;
      const title = (url ? l.replace(url, '').replace(/[\s:–-]+$/, '').trim() : l).slice(0, 200) || url!;
      return { type: url ? 'link' : 'text', title, url } as IdeaInput;
    });
}

