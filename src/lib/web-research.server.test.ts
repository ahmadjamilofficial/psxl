import { describe, expect, it } from "vitest";
import { __webResearchTestUtils, isPublicWebUrl } from "./web-research.server";

describe("PSXL public web research safety", () => {
  it("accepts ordinary public HTTP and HTTPS pages", () => {
    expect(isPublicWebUrl("https://www.example.com/article")).toBe(true);
    expect(isPublicWebUrl("http://example.org")).toBe(true);
  });
  it("rejects local, private-address-shaped, credentialed and non-web URLs", () => {
    expect(isPublicWebUrl("http://localhost/admin")).toBe(false);
    expect(isPublicWebUrl("http://127.0.0.1/")).toBe(false);
    expect(isPublicWebUrl("http://192.168.1.1/")).toBe(false);
    expect(isPublicWebUrl("http://service.internal/")).toBe(false);
    expect(isPublicWebUrl("https://user:pass@example.com/")).toBe(false);
    expect(isPublicWebUrl("http://127.0.0.1.nip.io/")).toBe(false);
    expect(isPublicWebUrl("http://192.168.1.5.sslip.io/")).toBe(false);
    expect(isPublicWebUrl("file:///etc/passwd")).toBe(false);
    expect(isPublicWebUrl("javascript:alert(1)")).toBe(false);
  });
  it("strips executable markup and decodes common entities", () => {
    const text = __webResearchTestUtils.stripMarkup("<h1>Market &amp; News</h1><script>alert(1)</script><p>Verified&nbsp;report</p>");
    expect(text).toContain("Market & News");
    expect(text).toContain("Verified report");
    expect(text).not.toContain("alert(1)");
  });
  it("extracts public search result titles and links", () => {
    const html = '<a class="result__a" href="https://example.com/story">Example Story</a><a class="result__snippet">A useful summary.</a>';
    const results = __webResearchTestUtils.parseDuckDuckGo(html, 5);
    expect(results).toHaveLength(1);
    expect(results[0]?.title).toBe("Example Story");
    expect(results[0]?.url).toBe("https://example.com/story");
  });
});
