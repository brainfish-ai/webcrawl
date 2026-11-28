import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  parseAgentReadinessEmailBody,
  renderAgentReadinessEmail,
} from "../tools/agent-readiness-email.js";

const base = {
  email: "ajain@example.com",
  url: "https://webcrawl.app",
  score: 79,
  level: 2,
  levelName: "Bot-Aware",
  passed: 9,
  failed: 6,
  neutral: 3,
};

describe("agent readiness email", () => {
  it("accepts a valid body", () => {
    const r = parseAgentReadinessEmailBody(base);
    assert.ok(r.ok);
    if (r.ok) assert.equal(r.value.score, 79);
  });

  it("rejects invalid emails", () => {
    for (const email of ["", "nope", "a@b", "a b@c.com", "a@b.com, c@d.com", "<x>@y.com"]) {
      const r = parseAgentReadinessEmailBody({ ...base, email });
      assert.equal(r.ok, false, email);
    }
  });

  it("rejects non-http urls and clamps numbers", () => {
    assert.equal(parseAgentReadinessEmailBody({ ...base, url: "javascript:alert(1)" }).ok, false);
    const r = parseAgentReadinessEmailBody({ ...base, score: 999, levelName: "<script>x</script>" });
    assert.ok(r.ok);
    if (r.ok) {
      assert.equal(r.value.score, 100);
      assert.ok(!r.value.levelName.includes("<"));
    }
  });

  it("renders a report link on the given origin and escapes html", () => {
    const r = parseAgentReadinessEmailBody({ ...base, url: "https://ex.com/?q=<b>" });
    assert.ok(r.ok);
    if (!r.ok) return;
    const mail = renderAgentReadinessEmail(r.value, "https://webcrawl.app");
    assert.ok(mail.reportUrl.startsWith("https://webcrawl.app/tools/agent-readiness-checker?url="));
    assert.ok(!mail.html.includes("<b>"));
    assert.match(mail.subject, /ex\.com: 79\/100/);
    assert.ok(mail.text.includes(mail.reportUrl));
  });
});
