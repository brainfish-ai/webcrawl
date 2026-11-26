import type { Metadata } from "next";
import { DEFAULT_PRIVACY_URL } from "../../src/site/legal.js";
import "../landing.css";

export const metadata: Metadata = {
  title: "Privacy | Webcrawl",
  robots: { index: false, follow: false },
};

export default function PrivacyPage() {
  return (
    <div className="lp">
      <main style={{ maxWidth: "48rem", margin: "0 auto", padding: "2rem 1rem" }}>
        <h1>Privacy</h1>
        
        <p>
          Webcrawl is published by Brainfish Pty Ltd. Our full privacy policy is available at{" "}
          <a href={DEFAULT_PRIVACY_URL} target="_blank" rel="noopener noreferrer">
            brainfishai.com/privacy-policy
          </a>
          .
        </p>

        <h2>Bot Detection</h2>
        
        <p>
          To help distinguish human visitors from automated traffic, we analyze anonymized 
          interaction patterns in your browser, including mouse movement, keyboard timing, 
          and scrolling behavior. This analysis happens entirely in your browser using a 
          small on-device model. Raw interaction data never leaves your browser and is not 
          transmitted to our servers. Only a summary score and classification (human or bot) 
          are recorded for analytics purposes.
        </p>

        <p>
          This helps us understand how people use Webcrawl and protect our service from abuse, 
          but does not affect your ability to use the site.
        </p>

        <p>
          <a href="/">Back to Webcrawl</a>
        </p>
      </main>
    </div>
  );
}
