import { GithubLogo, XLogo } from "@phosphor-icons/react/dist/ssr";

const AUTHOR = {
  name: "Ajain Vivek",
  role: "Co-founder and CTO, Brainfish",
  x: "https://x.com/ajainvivek",
  github: "https://github.com/ajainvivek",
  avatar: "https://avatars.githubusercontent.com/u/1182600?s=112",
} as const;

export default function AuthorCard() {
  const initials = AUTHOR.name
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2);

  return (
    <aside className="blog-author" aria-label="About the author">
      <div className="blog-author-avatar" aria-hidden="true">
        <span className="blog-author-initials">{initials}</span>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={AUTHOR.avatar} alt="" width={56} height={56} loading="lazy" decoding="async" />
      </div>
      <div className="blog-author-copy">
        <p className="blog-author-name">{AUTHOR.name}</p>
        <p className="blog-author-role">{AUTHOR.role}</p>
        <div className="blog-author-links">
          <a href={AUTHOR.x} target="_blank" rel="noopener noreferrer">
            <XLogo size={16} weight="fill" aria-hidden="true" />
            X
          </a>
          <a href={AUTHOR.github} target="_blank" rel="noopener noreferrer">
            <GithubLogo size={16} weight="fill" aria-hidden="true" />
            GitHub
          </a>
        </div>
      </div>
    </aside>
  );
}
