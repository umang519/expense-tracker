// iPhones don't build a launch screen from the manifest as Android does. They
// need an image for each exact screen size, or show a blank screen instead.
// scripts/generate-icons.mjs draws one for every size here, so after adding a
// new iPhone's size, run it again.

/** Portrait size in CSS pixels, and how many real pixels each one is. */
const IPHONE_SCREENS = [
  { width: 375, height: 667, scale: 2 }, // SE (2nd and 3rd gen)
  { width: 375, height: 812, scale: 3 }, // X, XS, 11 Pro, 12 and 13 mini
  { width: 414, height: 896, scale: 2 }, // XR, 11
  { width: 414, height: 896, scale: 3 }, // XS Max, 11 Pro Max
  { width: 390, height: 844, scale: 3 }, // 12, 13, 14, 16e, 17e
  { width: 428, height: 926, scale: 3 }, // 12 and 13 Pro Max, 14 Plus
  { width: 393, height: 852, scale: 3 }, // 14 Pro, 15, 16
  { width: 430, height: 932, scale: 3 }, // 14 and 15 Pro Max, 15 and 16 Plus
  { width: 402, height: 874, scale: 3 }, // 16 Pro, 17, 17 Pro, 18 Pro
  { width: 440, height: 956, scale: 3 }, // 16, 17 and 18 Pro Max
  { width: 420, height: 912, scale: 3 }, // Air
];

export const LAUNCH_SCREENS = IPHONE_SCREENS.map(({ width, height, scale }) => {
  const pixelWidth = width * scale;
  const pixelHeight = height * scale;
  return {
    pixelWidth,
    pixelHeight,
    url: `/launch/${pixelWidth}x${pixelHeight}.png`,
    media: `(device-width: ${width}px) and (device-height: ${height}px) and (-webkit-device-pixel-ratio: ${scale}) and (orientation: portrait)`,
  };
});
