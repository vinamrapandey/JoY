import { useEffect, useRef } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import TextAlign from "@tiptap/extension-text-align";
import FontFamily from "@tiptap/extension-font-family";
import { TextStyle } from "@tiptap/extension-text-style";
import Color from "@tiptap/extension-color";
import Underline from "@tiptap/extension-underline";
import Link from "@tiptap/extension-link";
import Image from "@tiptap/extension-image";

const MenuBar = ({ editor, onUploadImage, uploading }) => {
    const fileInputRef = useRef(null);
    if (!editor) return null;

    const handleFileSelect = async (e) => {
        const file = e.target.files?.[0];
        e.target.value = "";
        if (!file || !onUploadImage) return;
        await onUploadImage(file);
    };

    return (
        <div className="editor-toolbar">
            <button
                type="button"
                onClick={() => editor.chain().focus().undo().run()}
                disabled={!editor.can().chain().focus().undo().run()}
                className="toolbar-btn"
                title="Undo"
            >
                ↩
            </button>
            <button
                type="button"
                onClick={() => editor.chain().focus().redo().run()}
                disabled={!editor.can().chain().focus().redo().run()}
                className="toolbar-btn"
                title="Redo"
            >
                ↪
            </button>
            <div className="toolbar-divider" />

            <select
                className="toolbar-select"
                onChange={(e) => editor.chain().focus().setFontFamily(e.target.value).run()}
                value={editor.getAttributes("textStyle").fontFamily || "sans-serif"}
            >
                <option value="sans-serif">Sans Serif</option>
                <option value="serif">Serif</option>
                <option value="monospace">Monospace</option>
            </select>

            <div className="toolbar-divider" />

            <button
                type="button"
                onClick={() => {
                    const level = editor.isActive("heading", { level: 1 })
                        ? 2
                        : editor.isActive("heading", { level: 2 })
                        ? 3
                        : editor.isActive("heading", { level: 3 })
                        ? 0
                        : 1;
                    if (level === 0) editor.chain().focus().setParagraph().run();
                    else editor.chain().focus().toggleHeading({ level }).run();
                }}
                className={`toolbar-btn ${editor.isActive("heading") ? "is-active" : ""}`}
                title="Text Size"
                style={{ position: "relative" }}
            >
                T<span style={{ fontSize: 10, position: "absolute", top: 2, right: 2 }}>↑</span>
            </button>

            <div className="toolbar-divider" />

            <button
                type="button"
                onClick={() => editor.chain().focus().toggleBold().run()}
                className={`toolbar-btn ${editor.isActive("bold") ? "is-active" : ""}`}
                title="Bold"
                style={{ fontWeight: "bold" }}
            >
                B
            </button>
            <button
                type="button"
                onClick={() => editor.chain().focus().toggleItalic().run()}
                className={`toolbar-btn ${editor.isActive("italic") ? "is-active" : ""}`}
                title="Italic"
                style={{ fontStyle: "italic" }}
            >
                I
            </button>
            <button
                type="button"
                onClick={() => editor.chain().focus().toggleUnderline().run()}
                className={`toolbar-btn ${editor.isActive("underline") ? "is-active" : ""}`}
                title="Underline"
                style={{ textDecoration: "underline" }}
            >
                U
            </button>
            <label className="toolbar-color-label" title="Text Color">
                <input
                    type="color"
                    onInput={(event) => editor.chain().focus().setColor(event.target.value).run()}
                    value={editor.getAttributes("textStyle").color || "#000000"}
                    className="toolbar-color-picker"
                />
                <span className="toolbar-color-indicator">A</span>
            </label>

            <div className="toolbar-divider" />

            <button
                type="button"
                onClick={() => editor.chain().focus().toggleOrderedList().run()}
                className={`toolbar-btn ${editor.isActive("orderedList") ? "is-active" : ""}`}
                title="Ordered List"
            >
                1.
            </button>
            <button
                type="button"
                onClick={() => editor.chain().focus().toggleBulletList().run()}
                className={`toolbar-btn ${editor.isActive("bulletList") ? "is-active" : ""}`}
                title="Bullet List"
            >
                •
            </button>
            <button
                type="button"
                onClick={() => editor.chain().focus().toggleBlockquote().run()}
                className={`toolbar-btn ${editor.isActive("blockquote") ? "is-active" : ""}`}
                title="Quote"
            >
                “”
            </button>

            {onUploadImage && (
                <>
                    <div className="toolbar-divider" />
                    <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={handleFileSelect}
                        style={{ display: "none" }}
                    />
                    <button
                        type="button"
                        disabled={uploading}
                        onClick={() => fileInputRef.current?.click()}
                        className="toolbar-btn"
                        title="Attach Photo"
                    >
                        {uploading ? "…" : "🖼"}
                    </button>
                </>
            )}

            <div className="toolbar-divider" />

            <button
                type="button"
                onClick={() => editor.chain().focus().unsetAllMarks().run()}
                className="toolbar-btn"
                title="Clear Formatting"
            >
                <span style={{ textDecoration: "line-through" }}>X</span>
            </button>
        </div>
    );
};

export default function RichTextEditor({
    content,
    onChange,
    placeholder = "",
    onUploadImage = null,
    uploading = false,
}) {
    const editor = useEditor({
        extensions: [
            StarterKit,
            TextAlign.configure({ types: ["heading", "paragraph"] }),
            TextStyle,
            FontFamily,
            Color,
            Underline,
            Link.configure({ openOnClick: false }),
            Image,
        ],
        content,
        onUpdate: ({ editor: ed }) => {
            const html = ed.getHTML();
            onChange(html === "<p></p>" ? "" : html);
        },
        editable: true,
        editorProps: {
            attributes: { class: "tiptap" },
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
            <MenuBar editor={editor} onUploadImage={onUploadImage} uploading={uploading} />
            <div className="editor-content-wrap">
                <EditorContent editor={editor} />
                {editor && editor.isEmpty && placeholder && (
                    <div className="editor-placeholder">{placeholder}</div>
                )}
            </div>
        </div>
    );
}
