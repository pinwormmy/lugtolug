import { seedWatches } from "@/lib/seed";
import { buildPopularBrands, buildWatchDirectoryStats, type BrandSummary, type WatchDirectoryStats } from "@/lib/watchDiscovery";
import {
  LUG_TO_LUG_RANGES,
  WRIST_SIZES,
  classifyFit,
  getLugToLugLimitHref,
  getWristFitBands,
  getWristGuideHref,
  matchesLugToLug
} from "@/lib/wristGuide";

export interface HomeCollection {
  href: string;
  label: string;
  detail: string;
  count: number;
}

export interface HomeDirectory {
  popularBrands: BrandSummary[];
  directoryStats: WatchDirectoryStats;
  sizeCollections: HomeCollection[];
  wristCollections: HomeCollection[];
}

// Everything on the home page that depends only on the seed catalog. It used to
// be rebuilt on every request (a dozen passes over ~8k records), which pushed the
// home page past the Workers free-plan CPU limit; the seed cannot change within
// an isolate, so it is built once and reused.
let homeDirectory: HomeDirectory | null = null;

export function getHomeDirectory(): HomeDirectory {
  if (homeDirectory) return homeDirectory;

  const directoryStats = buildWatchDirectoryStats(seedWatches);
  homeDirectory = {
    popularBrands: buildPopularBrands(seedWatches, 12),
    directoryStats,
    sizeCollections: [
      ...LUG_TO_LUG_RANGES.map((range) => ({
        href: getLugToLugLimitHref(range),
        label: range.label,
        detail: range.wristHint,
        count: seedWatches.filter((watch) => matchesLugToLug(watch, range)).length
      })),
      {
        href: "/?thicknessMmMax=10&sort=lug-asc",
        label: "Thickness up to 10 mm",
        detail: "Low-profile watches with recorded thickness.",
        count: directoryStats.thicknessUnder10
      }
    ],
    wristCollections: WRIST_SIZES.map((size) => {
      const bands = getWristFitBands(size);
      return {
        href: getWristGuideHref(size),
        label: `${size.label} wrist`,
        detail: `Balanced from ${bands.compactMaxMm} to ${bands.balancedMaxMm} mm lug-to-lug.`,
        count: seedWatches.filter((watch) => classifyFit(watch.lugToLugMm, size) === "balanced").length
      };
    })
  };
  return homeDirectory;
}
