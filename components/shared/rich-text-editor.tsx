"use client";

import { useEffect, useRef } from "react";
import {
  Bold,
  Italic,
  List,
  ListOrdered,
  Strikethrough,
  Underline,
} from "lucide-react";
import { Button } from "@/components/ui/button";

export interface RichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
}

/**
 * A minimal rich-text toolbar (bold/italic/underline/strikethrough, lists,
 * font size) over a contentEditable div, built with document.execCommand -
 * no editor library dependency, since the formatting surface this needs
 * (announcement descriptions) is small and fixed. Deliberately produces only
 * the handful of tags SafeHtml's allowlist expects (b/i/u/s, ul/ol/li,
 * font[size]) - don't add a toolbar control without also allowlisting
 * whatever tag/attribute it produces there.
 */
export function RichTextEditor({
  value,
  onChange,
  placeholder,
}: RichTextEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const initializedRef = useRef(false);

  // Set the initial HTML once instead of on every `value` change - this is
  // an uncontrolled-ish editable region on purpose, re-syncing innerHTML on
  // every keystroke would fight the browser's own cursor position.
  useEffect(() => {
    if (editorRef.current && !initializedRef.current) {
      editorRef.current.innerHTML = value || "";
      initializedRef.current = true;
    }
  }, [value]);

  function handleInput() {
    if (editorRef.current) {
      onChange(editorRef.current.innerHTML);
    }
  }

  function exec(command: string, arg?: string) {
    editorRef.current?.focus();
    document.execCommand(command, false, arg);
    handleInput();
  }

  return (
    <div className="overflow-hidden rounded-lg border border-input">
      <div className="flex flex-wrap items-center gap-1 border-b border-input bg-muted/40 p-1.5">
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="عريض"
          onClick={() => exec("bold")}
        >
          <Bold className="size-4" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="مائل"
          onClick={() => exec("italic")}
        >
          <Italic className="size-4" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="تسطير"
          onClick={() => exec("underline")}
        >
          <Underline className="size-4" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="يتوسطه خط"
          onClick={() => exec("strikeThrough")}
        >
          <Strikethrough className="size-4" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="قائمة نقطية"
          onClick={() => exec("insertUnorderedList")}
        >
          <List className="size-4" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="قائمة مرقّمة"
          onClick={() => exec("insertOrderedList")}
        >
          <ListOrdered className="size-4" />
        </Button>
        <select
          className="h-8 rounded-md border border-input bg-background px-2 text-xs text-foreground"
          defaultValue=""
          onChange={(e) => {
            if (e.target.value) {
              exec("fontSize", e.target.value);
            }
            e.target.value = "";
          }}
          aria-label="حجم الخط"
        >
          <option value="" disabled>
            حجم الخط
          </option>
          <option value="2">صغير</option>
          <option value="3">عادي</option>
          <option value="5">كبير</option>
          <option value="7">كبير جدًا</option>
        </select>
      </div>
      <div
        ref={editorRef}
        contentEditable
        onInput={handleInput}
        data-placeholder={placeholder}
        className="min-h-32 max-h-80 overflow-y-auto p-3 text-sm text-foreground outline-none empty:before:text-muted-foreground empty:before:content-[attr(data-placeholder)]"
      />
    </div>
  );
}
