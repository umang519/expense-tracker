import localFont from "next/font/local";

// The admin console's font. Its own file, so regular users never download it.
// See manrope.ts for why it's in the repo and split in two.
const plexLatin = localFont({
  src: "./ibm-plex-sans-latin.woff2",
  weight: "400 600",
  variable: "--font-plex",
  declarations: [
    { prop: "unicode-range", value: "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD" },
  ],
});
const plexLatinExt = localFont({
  src: "./ibm-plex-sans-latin-ext.woff2",
  weight: "400 600",
  variable: "--font-plex-ext",
  adjustFontFallback: false,
  // Only needed for names with rarer accents.
  preload: false,
  declarations: [
    { prop: "unicode-range", value: "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF" },
  ],
});

/** Defines the variables that `font-admin` (globals.css) uses. */
export const plexVariables = `${plexLatinExt.variable} ${plexLatin.variable}`;
