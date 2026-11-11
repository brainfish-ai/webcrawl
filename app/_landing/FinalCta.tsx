import { AuthCta } from "./authClient";
import FinalCtaScene from "./FinalCtaScene";

export default function FinalCta({
  href,
  label,
  title = "Give your agent the web.",
}: {
  href?: string;
  label?: string;
  title?: string;
}) {
  return (
    <section className="final-iso">
      <div className="frame center final-iso-copy">
        <p className="eyebrow">Every page, one tool</p>
        <h2>{title}</h2>
        {href && label ? (
          <a href={href} className="btn btn-violet">{label}</a>
        ) : (
          <AuthCta className="btn btn-violet" />
        )}
      </div>
      <FinalCtaScene />
    </section>
  );
}
