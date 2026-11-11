"use client";

import { useEffect, useState } from "react";

/** True when a `wc_session` cookie is present (client-only; invalid cookies still hit /login via /app). */
export function useSignedIn(): boolean {
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    const present = document.cookie.split(";").some((part) => part.trim().startsWith("wc_session="));
    setSignedIn(present);
  }, []);
  return signedIn;
}

type AuthCtaProps = {
  className?: string;
  signedOutHref?: string;
  signedInHref?: string;
  signedOutLabel?: string;
  signedInLabel?: string;
};

/** CTA that flips between signup and dashboard after mount, without forcing SSR dynamic. */
export function AuthCta({
  className,
  signedOutHref = "/signup",
  signedInHref = "/app",
  signedOutLabel = "Start for free",
  signedInLabel = "Dashboard",
}: AuthCtaProps) {
  const signedIn = useSignedIn();
  return (
    <a href={signedIn ? signedInHref : signedOutHref} className={className}>
      {signedIn ? signedInLabel : signedOutLabel}
    </a>
  );
}
