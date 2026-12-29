import nextConfig from "eslint-config-next";

const config = [
  ...nextConfig,
  {
    rules: {
      "no-restricted-imports": [
        "error",
        {
          name: "next/font/google",
          message: "It downloads fonts during the build, which fails when Google Fonts can't be reached. Add the files to app/fonts instead.",
        },
      ],
    },
  },
];
export default config;
