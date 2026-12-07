import { GithubLogo } from "@phosphor-icons/react/dist/ssr";

type Mode = "login" | "signup";

/** Full-width GitHub OAuth entry; only rendered when credentials are configured. */
export default function GitHubAuthButton({
  mode,
  nextPath,
}: {
  mode: Mode;
  nextPath?: string;
}) {
  const params = new URLSearchParams();
  params.set("mode", mode);
  if (nextPath) params.set("next", nextPath);
  const href = `/v1/auth/github?${params.toString()}`;

  return (
    <a className="btn btn-ink auth-submit auth-github" href={href}>
      <GithubLogo size={18} weight="fill" aria-hidden="true" />
      Continue with GitHub
    </a>
  );
}
