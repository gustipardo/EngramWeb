import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";
import tailwind from "@astrojs/tailwind";

export default defineConfig({
  site: "https://engramcards.com",
  integrations: [
    // base styles come from src/styles/global.css (imported in Head.astro)
    tailwind({ applyBaseStyles: false }),
    sitemap({
      // /beta is the testers' download page, not for search.
      filter: (page) => !page.includes("/beta"),
      i18n: {
        defaultLocale: "es",
        locales: {
          es: "es",
          en: "en",
          pt: "pt-BR",
          ca: "ca",
          fr: "fr",
          de: "de",
          it: "it",
          nl: "nl",
          ru: "ru",
          ja: "ja",
          ko: "ko",
          zh: "zh-Hans",
        },
      },
    }),
  ],
  i18n: {
    defaultLocale: "es",
    // the app's twelve interface languages (src/i18n/index.ts)
    locales: ["es", "en", "pt", "ca", "fr", "de", "it", "nl", "ru", "ja", "ko", "zh"],
    routing: {
      prefixDefaultLocale: false,
    },
  },
});
