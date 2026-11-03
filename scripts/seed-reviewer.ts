// Create the app-directory reviewer account and give it sample monitors.
// Usage: DATABASE_URL=... REVIEWER_LOGIN_EMAIL=... npx tsx scripts/seed-reviewer.ts
// Safe to re-run: existing monitors (matched by URL) are skipped.
import { seedReviewerAccount } from "../src/auth/reviewer.js";

const result = await seedReviewerAccount();
console.log(`reviewer ${result.email} (${result.userId})`);
console.log(result.created.length ? `created: ${result.created.join(", ")}` : "monitors already present");
process.exit(0);
