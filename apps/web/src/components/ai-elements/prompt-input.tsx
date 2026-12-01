// From AI Elements (https://ai-sdk.dev/elements), trimmed to a text box and a
// send/stop button. The original also handles attachments, speech, and model
// pickers, none of which this chat has.
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type {
  ComponentProps,
  FormEvent,
  HTMLAttributes,
  KeyboardEventHandler,
} from "react";
import { useState } from "react";

export type PromptInputProps = Omit<HTMLAttributes<HTMLFormElement>, "onSubmit"> & {
  onSubmit: () => void;
};

export const PromptInput = ({ className, onSubmit, ...props }: PromptInputProps) => {
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSubmit();
  };

  return (
    <form
      className={cn(
        "flex w-full flex-col rounded-2xl border border-input bg-card shadow-xs transition-[border-color,box-shadow]",
        "focus-within:border-foreground/40 focus-within:ring-[3px] focus-within:ring-ring/15",
        className
      )}
      onSubmit={handleSubmit}
      {...props}
    />
  );
};

export type PromptInputTextareaProps = ComponentProps<typeof Textarea>;

export const PromptInputTextarea = ({
  className,
  onKeyDown,
  ...props
}: PromptInputTextareaProps) => {
  const [isComposing, setIsComposing] = useState(false);

  // Enter sends, Shift+Enter adds a line. While an IME is composing (Japanese,
  // Chinese, Korean input), Enter confirms the character instead.
  const handleKeyDown: KeyboardEventHandler<HTMLTextAreaElement> = (event) => {
    onKeyDown?.(event);
    if (event.key !== "Enter" || event.shiftKey) return;
    if (isComposing || event.nativeEvent.isComposing) return;
    event.preventDefault();
    const form = event.currentTarget.form;
    const submit = form?.querySelector<HTMLButtonElement>('button[type="submit"]');
    if (submit && !submit.disabled) form?.requestSubmit();
  };

  return (
    <Textarea
      className={cn(
        "max-h-48 min-h-12 resize-none rounded-none border-0 bg-transparent px-4 pt-3.5 pb-1 text-[0.9375rem] shadow-none md:text-[0.9375rem]",
        "focus-visible:border-0 focus-visible:ring-0",
        className
      )}
      name="message"
      onCompositionEnd={() => setIsComposing(false)}
      onCompositionStart={() => setIsComposing(true)}
      onKeyDown={handleKeyDown}
      rows={1}
      {...props}
    />
  );
};

export type PromptInputFooterProps = HTMLAttributes<HTMLDivElement>;

export const PromptInputFooter = ({ className, ...props }: PromptInputFooterProps) => (
  <div
    className={cn("flex items-center justify-between gap-3 px-3 pt-1 pb-2.5", className)}
    {...props}
  />
);

export type PromptInputSubmitProps = ComponentProps<typeof Button>;

export const PromptInputSubmit = ({
  className,
  size = "icon-sm",
  ...props
}: PromptInputSubmitProps) => (
  <Button
    className={cn("rounded-full", className)}
    size={size}
    type="submit"
    {...props}
  />
);
