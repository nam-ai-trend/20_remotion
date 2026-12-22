import { ambientLoopTemplate } from "../templates/ambient-loop";
import { cartoonExplainerTemplate } from "../templates/cartoon-explainer";
import { kineticTypoTemplate } from "../templates/kinetic-typo";
import { mapAtlasTemplate } from "../templates/map-atlas";
import { penAndWashTemplate } from "../templates/pen-and-wash";
import { tabletSketchTemplate } from "../templates/tablet-sketch";
import { voxCollageTemplate } from "../templates/vox-collage";
import type { ResolveTemplateQuery, ResolveTemplateResult, TemplateEntry } from "./contract";

/**
 * Isolated Template Cartridge Registry (7 unified cartridges).
 * Note: `editorial-briefing` was merged into `kinetic-typo` v2.
 * Rule: Templates inside src/templates/<id>/ MUST NOT import each other.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const TEMPLATE_REGISTRY: Record<string, TemplateEntry<any>> = {
  [penAndWashTemplate.manifest.id]: penAndWashTemplate,
  [voxCollageTemplate.manifest.id]: voxCollageTemplate,
  [tabletSketchTemplate.manifest.id]: tabletSketchTemplate,
  [mapAtlasTemplate.manifest.id]: mapAtlasTemplate,
  [kineticTypoTemplate.manifest.id]: kineticTypoTemplate,
  [cartoonExplainerTemplate.manifest.id]: cartoonExplainerTemplate,
  [ambientLoopTemplate.manifest.id]: ambientLoopTemplate,
};

export const listTemplates = () => Object.values(TEMPLATE_REGISTRY).map((t) => t.manifest);

export const getTemplateById = (id: string): TemplateEntry | undefined => TEMPLATE_REGISTRY[id];

/**
 * Resolve a template either manually (explicit ID) or automatically by scoring
 * genre and keyword matches against each cartridge's manifest.json.
 */
export const resolveTemplate = (query: ResolveTemplateQuery): ResolveTemplateResult => {
  if (query.template !== "auto") {
    const manual = getTemplateById(query.template);
    if (!manual) {
      throw new Error(
        `Unknown template "${query.template}". Available: ${Object.keys(TEMPLATE_REGISTRY).join(", ")}`
      );
    }
    return {
      entry: manual,
      mode: "manual",
      score: 100,
      reason: `Manually locked to "${manual.manifest.id}".`,
    };
  }

  const genre = (query.genre ?? "").trim().toLowerCase();
  const keywords = (query.keywords ?? []).map((k) => k.trim().toLowerCase()).filter(Boolean);

  let best: ResolveTemplateResult | null = null;

  for (const entry of Object.values(TEMPLATE_REGISTRY)) {
    const { manifest } = entry;
    let score = 0;
    const reasons: string[] = [];

    if (genre && manifest.genres.some((g) => g.toLowerCase() === genre)) {
      score += 50;
      reasons.push(`primary genre match (${genre})`);
    } else if (genre && manifest.secondaryGenres?.some((g) => g.toLowerCase() === genre)) {
      score += 20;
      reasons.push(`secondary genre match (${genre})`);
    }

    const matchedKeywords = keywords.filter((kw) =>
      manifest.keywords.some((mk) => mk.toLowerCase().includes(kw) || kw.includes(mk.toLowerCase()))
    );
    if (matchedKeywords.length > 0) {
      score += matchedKeywords.length * 10;
      reasons.push(`keywords: ${matchedKeywords.join(", ")}`);
    }

    if (!best || score > best.score) {
      best = {
        entry,
        mode: "auto",
        score,
        reason: reasons.length > 0 ? reasons.join("; ") : "fallback default",
      };
    }
  }

  if (!best) {
    throw new Error("TEMPLATE_REGISTRY is empty.");
  }
  return best;
};

