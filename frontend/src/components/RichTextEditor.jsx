import { useEffect, useState } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import Image from "@tiptap/extension-image";

/**
 * Hygge-inspired distraction-free journal editor:
 * Zero permanent toolbar; shows a subtle floating B / I / U pill only when text is selected.
 */
export default function RichTextEditor({
    content,
    onChange,
    placeholder = "Keep your story unfolding. Just tap to continue!",
    minimal = true,
}) {
    const [hasSelection, setHasSelection] = useState(false);

    const editor = useEditor({
        extensions: [StarterKit, Underline, Image],
        content,
        onUpdate: ({ editor: ed }) => {
            const html = ed.getHTML();
            onChange(html === "<p></p>" ? "" : html);
        },
        onSelectionUpdate: ({ editor: ed }) => {
            const { from, to } = ed.state.selection;
            setHasSelection(to - from > 0);
        },
        onBlur: () => {
            setTimeout(() => setHasSelection(false), 180);
        },
        editable: true,
        editorProps: {
            attributes: {
                class: minimal ? "tiptap tiptap-minimal" : "tiptap",
            },
        },
    });

    useEffect(() => {
        if (editor && content !== undefined && content !== editor.getHTML()) {
            if (!(content === "" && editor.isEmpty)) {
                editor.commands.setContent(content || "", false);
            }
        }
    }, [content, editor]);

    return (
        <div className="editor-container">
            <div className="editor-content-wrap">
                <EditorContent editor={editor} />
                {editor && editor.isEmpty && placeholder && (
                    <div className={`editor-placeholder ${minimal ? "editor-placeholder-minimal" : ""}`}>
                        {placeholder}
                    </div>
                )}
            </div>

            {editor && hasSelection && (
                <div
                    role="toolbar"
                    aria-label="Text formatting"
                    style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 4,
                        padding: "5px 10px",
                        marginTop: 8,
                        borderRadius: 999,
                        background: "#FFFFFF",
                        border: "1px solid var(--border)",
                        boxShadow: "var(--shadow-md)",
                    }}
                >
                    <button
                        type="button"
                        onMouseDown={(e) => {
                            e.preventDefault();
                            editor.chain().focus().toggleBold().run();
                        }}
                        style={{
                            width: 32,
                            height: 32,
                            borderRadius: "50%",
                            border: "none",
                            background: editor.isActive("bold") ? "var(--hover-fill)" : "transparent",
                            fontWeight: 700,
                            cursor: "pointer",
                        }}
                        title="Bold"
                    >
                        B
                    </button>
                    <button
                        type="button"
                        onMouseDown={(e) => {
                            e.preventDefault();
                            editor.chain().focus().toggleItalic().run();
                        }}
                        style={{
                            width: 32,
                            height: 32,
                            borderRadius: "50%",
                            border: "none",
                            background: editor.isActive("italic") ? "var(--hover-fill)" : "transparent",
                            fontStyle: "italic",
                            fontFamily: "var(--font-serif)",
                            cursor: "pointer",
                        }}
                        title="Italic"
                    >
                        I
                    </button>
                    <button
                        type="button"
                        onMouseDown={(e) => {
                            e.preventDefault();
                            editor.chain().focus().toggleUnderline().run();
                        }}
                        style={{
                            width: 32,
                            height: 32,
                            borderRadius: "50%",
                            border: "none",
                            background: editor.isActive("underline") ? "var(--hover-fill)" : "transparent",
                            textDecoration: "underline",
                            cursor: "pointer",
                        }}
                        title="Underline"
                    >
                        U
                    </button>
                </div>
            )}
        </div>
    );
}
