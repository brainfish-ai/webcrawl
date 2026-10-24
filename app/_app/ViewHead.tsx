import type { ReactNode } from "react";
import { AppFigure, type AppFigName } from "./AppFigures";

/** Page header for every view: title, one plain line, optional pills, and the view's figure. */
export default function ViewHead({
  title,
  text,
  fig,
  meta,
}: {
  title: string;
  text: string;
  fig: AppFigName;
  meta?: ReactNode;
}) {
  return (
    <header className="head">
      <div>
        <h1>{title}</h1>
        <p>{text}</p>
        {meta && <div className="head-meta">{meta}</div>}
      </div>
      <div className="head-art">
        <AppFigure name={fig} />
      </div>
    </header>
  );
}
