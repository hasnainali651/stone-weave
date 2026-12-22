import {
  Cormorant_Garamond,
  Crimson_Pro,
  DM_Sans,
  DM_Serif_Display,
  EB_Garamond,
  Fira_Code,
  Figtree,
  Fraunces,
  IBM_Plex_Mono,
  IBM_Plex_Sans,
  Inter,
  JetBrains_Mono,
  Karla,
  Lato,
  Libre_Baskerville,
  Lora,
  Manrope,
  Merriweather,
  Montserrat,
  Newsreader,
  Nunito,
  Open_Sans,
  Outfit,
  Playfair_Display,
  Plus_Jakarta_Sans,
  Poppins,
  Public_Sans,
  Roboto,
  Roboto_Mono,
  Rubik,
  Sora,
  Source_Code_Pro,
  Source_Sans_3,
  Source_Serif_4,
  Space_Grotesk,
  Space_Mono,
  Spectral,
  Work_Sans,
} from "next/font/google";

/**
 * Font previews for the ask_user card (design section 9).
 * The verified font families (worker VERIFIED_FONT_FAMILIES) are self-hosted
 * at build time with `next/font/google` (latin subset, display: swap). The
 * loaders run at module scope in this client module; the font files are
 * downloaded by the build and served from our own origin, so no request is
 * sent to Google by the browser.
 *
 * Each preview renders its sample in the real family via `style.fontFamily`.
 * The sample block reserves its height with a min-height so the card does
 * not jump when the font arrives. If a font fails to load, the browser
 * falls back to the system stack and FontFallbackNote explains it.
 */
// Module-level font loader assignments (required by Next.js font API).
// Turbopack requires every font option to be an inline literal, so the shared
// options are written out on each call instead of spread from a variable.
const InterFonts = Inter({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  preload: false,
});
const DM_SansFonts = DM_Sans({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  preload: false,
});
const DM_Serif_DisplayFonts = DM_Serif_Display({
  weight: "400",
  subsets: ["latin", "latin-ext"],
  display: "swap",
  preload: false,
});
const ManropeFonts = Manrope({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  preload: false,
});
const Plus_Jakarta_SansFonts = Plus_Jakarta_Sans({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  preload: false,
});
const Work_SansFonts = Work_Sans({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  preload: false,
});
const Public_SansFonts = Public_Sans({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  preload: false,
});
const FigtreeFonts = Figtree({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  preload: false,
});
const OutfitFonts = Outfit({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  preload: false,
});
const SoraFonts = Sora({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  preload: false,
});
const Space_GroteskFonts = Space_Grotesk({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  preload: false,
});
const MontserratFonts = Montserrat({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  preload: false,
});
const PoppinsFonts = Poppins({
  weight: ["400", "500", "600"] as const,
  subsets: ["latin", "latin-ext"],
  display: "swap",
  preload: false,
});
const NunitoFonts = Nunito({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  preload: false,
});
const RubikFonts = Rubik({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  preload: false,
});
const KarlaFonts = Karla({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  preload: false,
});
const LatoFonts = Lato({
  weight: ["400", "700"] as const,
  subsets: ["latin", "latin-ext"],
  display: "swap",
  preload: false,
});
const RobotoFonts = Roboto({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  preload: false,
});
const Open_SansFonts = Open_Sans({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  preload: false,
});
const Source_Sans_3Fonts = Source_Sans_3({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  preload: false,
});
const Source_Serif_4Fonts = Source_Serif_4({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  preload: false,
});
const IBM_Plex_SansFonts = IBM_Plex_Sans({
  weight: ["400", "500"] as const,
  subsets: ["latin", "latin-ext"],
  display: "swap",
  preload: false,
});
const IBM_Plex_MonoFonts = IBM_Plex_Mono({
  weight: "400" as const,
  subsets: ["latin", "latin-ext"],
  display: "swap",
  preload: false,
});
const JetBrains_MonoFonts = JetBrains_Mono({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  preload: false,
});
const Fira_CodeFonts = Fira_Code({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  preload: false,
});
const Space_MonoFonts = Space_Mono({
  weight: ["400", "700"] as const,
  subsets: ["latin", "latin-ext"],
  display: "swap",
  preload: false,
});
const Roboto_MonoFonts = Roboto_Mono({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  preload: false,
});
const Source_Code_ProFonts = Source_Code_Pro({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  preload: false,
});
const FrauncesFonts = Fraunces({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  preload: false,
});
const Playfair_DisplayFonts = Playfair_Display({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  preload: false,
});
const MerriweatherFonts = Merriweather({
  weight: "400" as const,
  subsets: ["latin", "latin-ext"],
  display: "swap",
  preload: false,
});
const LoraFonts = Lora({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  preload: false,
});
const Libre_BaskervilleFonts = Libre_Baskerville({
  weight: "400" as const,
  subsets: ["latin", "latin-ext"],
  display: "swap",
  preload: false,
});
const Cormorant_GaramondFonts = Cormorant_Garamond({
  weight: ["400", "500"] as const,
  subsets: ["latin", "latin-ext"],
  display: "swap",
  preload: false,
});
const EB_GaramondFonts = EB_Garamond({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  preload: false,
});
const Crimson_ProFonts = Crimson_Pro({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  preload: false,
});
const NewsreaderFonts = Newsreader({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  preload: false,
});
const SpectralFonts = Spectral({
  weight: ["400", "500"] as const,
  subsets: ["latin", "latin-ext"],
  display: "swap",
  preload: false,
});

export const PREVIEW_FONTS = {
  Inter: InterFonts,
  "DM Sans": DM_SansFonts,
  "DM Serif Display": DM_Serif_DisplayFonts,
  Manrope: ManropeFonts,
  "Plus Jakarta Sans": Plus_Jakarta_SansFonts,
  "Work Sans": Work_SansFonts,
  "Public Sans": Public_SansFonts,
  Figtree: FigtreeFonts,
  Outfit: OutfitFonts,
  Sora: SoraFonts,
  "Space Grotesk": Space_GroteskFonts,
  Montserrat: MontserratFonts,
  Poppins: PoppinsFonts,
  Nunito: NunitoFonts,
  Rubik: RubikFonts,
  Karla: KarlaFonts,
  Lato: LatoFonts,
  Roboto: RobotoFonts,
  Open_Sans: Open_SansFonts,
  "Source Sans 3": Source_Sans_3Fonts,
  "Source Serif 4": Source_Serif_4Fonts,
  "IBM Plex Sans": IBM_Plex_SansFonts,
  "IBM Plex Mono": IBM_Plex_MonoFonts,
  "JetBrains Mono": JetBrains_MonoFonts,
  "Fira Code": Fira_CodeFonts,
  "Space Mono": Space_MonoFonts,
  "Roboto Mono": Roboto_MonoFonts,
  "Source Code Pro": Source_Code_ProFonts,
  Fraunces: FrauncesFonts,
  "Playfair Display": Playfair_DisplayFonts,
  Merriweather: MerriweatherFonts,
  Lora: LoraFonts,
  "Libre Baskerville": Libre_BaskervilleFonts,
  "EB Garamond": EB_GaramondFonts,
  "Crimson Pro": Crimson_ProFonts,
  Newsreader: NewsreaderFonts,
  Spectral: SpectralFonts,
} as const;

export type PreviewFontName = keyof typeof PREVIEW_FONTS;

/**
 * Builds `style.fontFamily` for a verified family. Unknown names fall back
 * to the system stack — the worker never stores unverified names, this is a
 * belt-and-braces guard for the render path.
 */
export function fontFamilyFor(family: string): string {
  const font = PREVIEW_FONTS[family as PreviewFontName];
  return font ? font.style.fontFamily : "system-ui, sans-serif";
}

/**
 * True when every family the option references is one we ship. If false the
 * caller shows the fallback note next to the sample.
 */
export function isPreviewFont(family: string): family is PreviewFontName {
  return family in PREVIEW_FONTS;
}

/** Class names carrying the @font-face rules for the given families. */
export function fontClassNames(families: string[]): string[] {
  const classes: string[] = [];
  for (const family of families) {
    const font = PREVIEW_FONTS[family as PreviewFontName];
    if (font) classes.push(font.className);
  }
  return classes;
}
