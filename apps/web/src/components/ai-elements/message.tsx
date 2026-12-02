// From AI Elements (https://ai-sdk.dev/elements), trimmed to what this chat
// uses: the message row, its content box, and the Markdown response.
import { cn } from "@/lib/utils";
import type { ComponentProps, HTMLAttributes } from "react";
import { Component, lazy, memo, type ReactNode, Suspense } from "react";
import type { Streamdown as StreamdownComponent } from "streamdown";
import { BasicMarkdown } from "./basic-markdown";

// Streamdown (the Markdown renderer) is most of the chat's JavaScript, and it
// is only needed once the agent has answered. Loading it on demand keeps the
// home page light; `preloadMessageResponse` starts the download early.
const loadStreamdown = () =>
  import("streamdown").then((module) => ({ default: module.Streamdown }));
const Streamdown = lazy(loadStreamdown);

export const preloadMessageResponse = () => void loadStreamdown();

export type MessageProps = HTMLAttributes<HTMLDivElement> & {
  from: "user" | "assistant";
};

export const Message = ({ className, from, ...props }: MessageProps) => (
  <div
    className={cn(
      "group flex w-full flex-col gap-2",
      from === "user" ? "is-user ml-auto max-w-[85%] items-end" : "is-assistant",
      className
    )}
    {...props}
  />
);

export type MessageContentProps = HTMLAttributes<HTMLDivElement>;

export const MessageContent = ({
  children,
  className,
  ...props
}: MessageContentProps) => (
  <div
    className={cn(
      "flex w-fit max-w-full min-w-0 flex-col gap-2 overflow-hidden text-[0.9375rem] leading-relaxed",
      "group-[.is-user]:rounded-2xl group-[.is-user]:rounded-br-md group-[.is-user]:bg-secondary group-[.is-user]:px-4 group-[.is-user]:py-2.5 group-[.is-user]:text-foreground",
      "group-[.is-assistant]:w-full group-[.is-assistant]:text-foreground",
      className
    )}
    {...props}
  >
    {children}
  </div>
);

export type MessageResponseProps = ComponentProps<typeof StreamdownComponent>;

/** If the Markdown renderer cannot be loaded (a dropped connection), the answer stays readable as plain text. */
class PlainTextOnError extends Component<
  { fallback: ReactNode; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export const MessageResponse = memo(
  ({ className, ...props }: MessageResponseProps) => {
    // Until the renderer arrives, or if it cannot be loaded (a tab opened
    // before a deploy asks for a file that is gone), a small built-in renderer
    // shows the answer, links and resume buttons included.
    const plain = (
      <BasicMarkdown
        className={cn(
          "size-full space-y-4 [&>*:first-child]:mt-0 [&>*:last-child]:mb-0",
          className
        )}
        link={props.components?.a as ComponentProps<typeof BasicMarkdown>["link"]}
        text={typeof props.children === "string" ? props.children : ""}
      />
    );
    return (
      <PlainTextOnError fallback={plain}>
        <Suspense fallback={plain}>
          <Streamdown
            className={cn(
              "size-full [&>*:first-child]:mt-0 [&>*:last-child]:mb-0",
              className
            )}
            {...props}
          />
        </Suspense>
      </PlainTextOnError>
    );
  },
  (prevProps, nextProps) => prevProps.children === nextProps.children
);

MessageResponse.displayName = "MessageResponse";
