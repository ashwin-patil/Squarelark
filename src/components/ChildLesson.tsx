import type { ComponentProps, ReactNode, Ref } from "react";
import { Icon, MeadowScene } from "./FieldGuide";

export function LessonAction(props: Omit<ComponentProps<"button">, "className" | "type">) {
  return <button {...props} type="button" className="primary lesson-action" />;
}

export function LessonProgress({ current, total }: { current: number; total: number }) {
  return <span>Example {current} of {total}</span>;
}

export function LessonPrompt({ title, children, notation }: {
  title: string; children: ReactNode; notation?: string;
}) {
  return <>
    <div className="coach-head">
      <h2>{title}</h2>
      <p className="instruction">{children}</p>
    </div>
    {notation && <p className="notation-prompt" aria-label="Notation to read">{notation}</p>}
  </>;
}

export type LessonMessage = { text: string; retry?: boolean };

export function LessonFeedback({ message, children }: { message: LessonMessage | null; children?: ReactNode }) {
  return <div className="feedback" aria-live="polite">
    {message && <p className={message.retry ? "feedback-error" : undefined}>
      {message.retry && <strong>Try again. </strong>}{message.text}
    </p>}
    {children}
  </div>;
}

export function LessonCompanion({ mood }: { mood: "calm" | "celebrate" | "error" }) {
  return <MeadowScene mood={mood} badge={mood === "celebrate" ? "Well done" : mood === "error" ? "Try again" : undefined} />;
}

export function LessonSuccess({ title, headingRef, headingDescription, children, ...props }: Omit<ComponentProps<"div">, "title" | "className"> & {
  title: string; headingRef: Ref<HTMLHeadingElement>; headingDescription?: string;
}) {
  return <div {...props} className="success lesson-success">
    <h3 ref={headingRef} tabIndex={-1} aria-describedby={headingDescription}><Icon name="check" size={18} /> {title}</h3>
    {children}
  </div>;
}

export function LessonSaveRetry({ onRetry }: { onRetry: () => void }) {
  return <div className="retry-note">
    <p role="alert">Your last action has not been saved. The board is waiting.</p>
    <LessonAction onClick={onRetry}>Retry saving this action</LessonAction>
  </div>;
}
