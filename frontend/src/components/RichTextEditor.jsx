import { useEffect } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";

/**
 * Distraction-free journal writing surface (no MS-Word formatting toolbar).
 */
export default function RichTextEditor({
    content,
    onChange,
    placeholder = "What's on your mind?",
    minimal = true,
}) {
    const editor = useEditor({
        extensions: [StarterKit, Image],
        content,
        onUpdate: ({ editor: ed }) => {
            const html = ed.getHTML();
            onChange(html === "<p></p>" ? "" : html);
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
        </div>
    );
}
