import {
  PromptInput,
  PromptInputFooter,
  PromptInputSubmit,
  PromptInputTextarea,
} from '@/components/ai-elements/prompt-input';
import { preloadMessageResponse } from '@/components/ai-elements/message';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { Icon } from './Icon';
import { type Chat, MAX_MESSAGE_CHARS } from './use-chat';

/** The text box, its send or stop button, and any notice about why a message did not send. */
export function ChatComposer({
  chat,
  placeholder,
  hint = true,
}: {
  chat: Chat;
  placeholder: string;
  /** Show the "Enter to send" line when there is room for it. */
  hint?: boolean;
}) {
  return (
    <>
      {(chat.notice || chat.full) && (
        <p
          className="mb-2 flex items-start gap-2 rounded-xl bg-secondary px-3.5 py-2.5 text-ink-dim text-sm"
          role="status"
        >
          <Icon className="mt-0.5 shrink-0 text-muted-foreground" name="warning" size={15} />
          {chat.notice ?? 'This conversation has reached its limit. Start a new chat to keep going.'}
        </p>
      )}

      <PromptInput onSubmit={() => chat.submit(chat.input)}>
        <PromptInputTextarea
          aria-label="Your question"
          disabled={chat.full}
          onChange={(event) => chat.setInput(event.target.value)}
          onFocus={preloadMessageResponse}
          placeholder={placeholder}
          ref={chat.textarea}
          value={chat.input}
        />
        <PromptInputFooter>
          <p
            className={cn(
              'pl-1 font-mono text-[0.6875rem] text-muted-foreground',
              chat.tooLong && 'text-destructive',
            )}
          >
            {chat.text.length > MAX_MESSAGE_CHARS * 0.8 ? (
              `${chat.text.length.toLocaleString()} / ${MAX_MESSAGE_CHARS.toLocaleString()}`
            ) : hint ? (
              <span className="hidden sm:inline">Enter to send · Shift + Enter for a new line</span>
            ) : null}
          </p>
          {chat.generating ? (
            <Button
              aria-label="Stop the answer"
              className="rounded-full"
              onClick={chat.stop}
              size="icon-sm"
              type="button"
            >
              <Icon name="stop" size={14} />
            </Button>
          ) : (
            <PromptInputSubmit aria-label="Send" disabled={!chat.canSend}>
              <Icon name="arrowUp" size={15} />
            </PromptInputSubmit>
          )}
        </PromptInputFooter>
      </PromptInput>
    </>
  );
}
