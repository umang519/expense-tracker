import localFont from "next/font/local";

// The app's font, kept in the repo so a build never depends on Google Fonts.
// The files are Google's own, split by character range. latin-ext carries the ₹
// glyph, which is on every screen; it needs its own call because the range
// applies to every file in one. Next names each font after its const, so those
// names must be unique across the app.
const manropeLatin = localFont({
  src: "./manrope-latin.woff2",
  weight: "200 800",
  variable: "--font-manrope",
  declarations: [
    { prop: "unicode-range", value: "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD" },
  ],
});
const manropeLatinExt = localFont({
  src: "./manrope-latin-ext.woff2",
  weight: "200 800",
  variable: "--font-manrope-ext",
  // Listed first in globals.css, so a fallback here would hide the main file.
  adjustFontFallback: false,
  declarations: [
    { prop: "unicode-range", value: "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF" },
  ],
});

/** Defines the variables that `font-app` (globals.css) uses. */
export const manropeVariables = `${manropeLatinExt.variable} ${manropeLatin.variable}`;
