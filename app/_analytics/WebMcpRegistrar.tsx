"use client";

import { useEffect } from "react";
import { registerWebMcpTools, type NavigatorWithModelContext } from "../../src/webmcp";

export default function WebMcpRegistrar() {
  useEffect(() => {
    const nav = typeof navigator !== "undefined" ? (navigator as NavigatorWithModelContext) : undefined;
    return registerWebMcpTools(nav);
  }, []);

  return null;
}
