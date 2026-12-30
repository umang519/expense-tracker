import { test, expect } from "@playwright/test";
import { SITE_URL } from "../../lib/siteLinks";

for (const path of ["/", "/login", "/privacy"]) {
  test(`a shared link to ${path} shows the preview picture`, async ({ page, request }) => {
    await page.goto(path);
    const content = (selector: string) => page.locator(selector).getAttribute("content");
    expect(await content('meta[name="twitter:card"]')).toBe("summary_large_image");
    expect(await content('meta[property="og:image:alt"]')).toBe("Outlay: know what you can spend today");

    for (const tag of ['meta[property="og:image"]', 'meta[name="twitter:image"]']) {
      const url = new URL((await content(tag))!);
      expect(url.origin).toBe(SITE_URL);
      // Retries only a dropped connection: the server can close an idle one just as it is reused.
      const image = await request.get(url.pathname + url.search, { maxRetries: 1 });
      expect(image.status()).toBe(200);
      expect(image.headers()["content-type"]).toBe("image/png");
    }
  });
}
