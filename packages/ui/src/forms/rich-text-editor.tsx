import { useTranslation } from "react-i18next";
import type { ReactNode } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { LinkSimple, ListBullets, ListNumbers, TextB, TextItalic } from "@phosphor-icons/react";
import { cn } from "@ozwals/utils";

export type RichTextEditorLabels = {
  bold?: string;
  italic?: string;
  bulletList?: string;
  numberedList?: string;
  link?: string;
  linkPrompt?: string;
};

function useDefaultLabels(): Required<RichTextEditorLabels> {
  const { t } = useTranslation("common");
  return {
    bold: t("ui.richText.bold"),
    italic: t("ui.richText.italic"),
    bulletList: t("ui.richText.bulletList"),
    numberedList: t("ui.richText.numberedList"),
    link: t("ui.richText.link"),
    linkPrompt: t("ui.richText.linkPrompt"),
  };
}

export type RichTextEditorProps = {
  /** HTML string. */
  value: string;
  onChange: (html: string) => void;
  disabled?: boolean;
  className?: string;
  labels?: RichTextEditorLabels;
};

function ToolbarButton({
  active,
  disabled,
  onClick,
  label,
  children,
}: {
  active: boolean;
  disabled?: boolean;
  onClick: () => void;
  label: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "flex size-8 items-center justify-center rounded-[var(--radius-input)] text-muted-foreground transition-colors hover:bg-interactive-hover hover:text-foreground disabled:pointer-events-none disabled:opacity-50",
        active && "bg-interactive-hover text-foreground",
      )}
    >
      {children}
    </button>
  );
}

/**
 * Rich text (bold, italic, lists, links) over Tiptap. Emits HTML — sanitise it
 * on the server (or with DOMPurify) before rendering it anywhere else.
 */
export function RichTextEditor({ value, onChange, disabled, className, labels }: RichTextEditorProps) {
  const l = { ...useDefaultLabels(), ...labels };
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: false,
        blockquote: false,
        codeBlock: false,
        horizontalRule: false,
        strike: false,
        code: false,
        link: { openOnClick: false, autolink: true },
      }),
    ],
    content: value,
    editable: !disabled,
    onUpdate: ({ editor }) => onChange(editor.getHTML()),
    editorProps: {
      attributes: {
        class:
          "min-h-32 px-3 py-2 text-sm text-foreground outline-none [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_a]:text-primary [&_a]:underline",
      },
    },
  });

  const setLink = () => {
    if (!editor) return;
    const previous = editor.getAttributes("link").href as string | undefined;
    const url = window.prompt(l.linkPrompt, previous ?? "");
    if (url === null) return;
    if (url === "") {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      return;
    }
    editor.chain().focus().extendMarkRange("link").setLink({ href: url }).run();
  };

  return (
    <div
      className={cn(
        "rounded-[var(--radius-input)] border border-border bg-surface focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20",
        className,
      )}
    >
      <div className="flex items-center gap-0.5 border-b border-border p-1">
        <ToolbarButton label={l.bold} active={!!editor?.isActive("bold")} disabled={disabled} onClick={() => editor?.chain().focus().toggleBold().run()}>
          <TextB className="size-4" />
        </ToolbarButton>
        <ToolbarButton label={l.italic} active={!!editor?.isActive("italic")} disabled={disabled} onClick={() => editor?.chain().focus().toggleItalic().run()}>
          <TextItalic className="size-4" />
        </ToolbarButton>
        <ToolbarButton label={l.bulletList} active={!!editor?.isActive("bulletList")} disabled={disabled} onClick={() => editor?.chain().focus().toggleBulletList().run()}>
          <ListBullets className="size-4" />
        </ToolbarButton>
        <ToolbarButton label={l.numberedList} active={!!editor?.isActive("orderedList")} disabled={disabled} onClick={() => editor?.chain().focus().toggleOrderedList().run()}>
          <ListNumbers className="size-4" />
        </ToolbarButton>
        <ToolbarButton label={l.link} active={!!editor?.isActive("link")} disabled={disabled} onClick={setLink}>
          <LinkSimple className="size-4" />
        </ToolbarButton>
      </div>
      <EditorContent editor={editor} />
    </div>
  );
}
