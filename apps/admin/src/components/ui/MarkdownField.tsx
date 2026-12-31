import { Markdown } from '@tiptap/markdown';
import { type Editor, EditorContent, useEditor, useEditorState } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { Bold, Heading2, Heading3, Link, List, ListOrdered, type LucideIcon } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { toWebAddress } from '../../lib/web-address.ts';
import { Button } from './Button.tsx';
import { TextField } from './fields.tsx';
import { Actions, Form, Stack } from './layout.tsx';
import { Modal } from './Modal.tsx';

/** What a text can have. Markdown has no underline, so it would be lost when saving. */
export const MARKDOWN_EXTENSIONS = [
    StarterKit.configure({
        underline: false,
        // The first level is the title of the page. The toolbar offers only two.
        heading: { levels: [2, 3, 4, 5, 6] },
        link: { openOnClick: false }
    }),
    Markdown
];

/** Markdown of the editor, or `null` without text. */
export function readMarkdown({ editor }: { readonly editor: Editor }): string | null {
    const text = editor.getMarkdown().trim();
    return text === '' ? null : text;
}

/** Long text with format. It is written as in a word processor and saved as Markdown. */
export function MarkdownField({
    label,
    hint,
    error,
    value,
    isDisabled = false,
    onChange
}: {
    readonly label: string;
    readonly hint?: string;
    readonly error?: string;
    readonly value: string | null;
    readonly isDisabled?: boolean;
    readonly onChange: (value: string | null) => void;
}) {
    const id = useId();
    const description = error ?? hint;
    // Opening a text never changes it: only what somebody writes is reported.
    const reported = useRef(value);
    const editor = useEditor({
        extensions: MARKDOWN_EXTENSIONS,
        content: value ?? '',
        contentType: 'markdown',
        editable: !isDisabled,
        immediatelyRender: false,
        editorProps: {
            attributes: {
                role: 'textbox',
                'aria-multiline': 'true',
                'aria-labelledby': id,
                'aria-invalid': String(error !== undefined),
                'aria-readonly': String(isDisabled),
                ...(description === undefined ? {} : { 'aria-describedby': `${id}-text` }),
                class: 'rich-text min-h-40 rounded-control px-3 py-2'
            }
        },
        onUpdate: ({ editor: current }) => {
            reported.current = readMarkdown({ editor: current });
            onChange(reported.current);
        }
    });

    // The value also changes from outside, for example after saving.
    useEffect(() => {
        if (editor === null || value === reported.current) return;
        reported.current = value;
        editor.commands.setContent(value ?? '', { contentType: 'markdown', emitUpdate: false });
    }, [editor, value]);
    useEffect(() => {
        editor?.setEditable(!isDisabled, false);
    }, [editor, isDisabled]);

    return (
        <div className="flex flex-col gap-1.5">
            <p id={id} className="font-emphasis text-label">
                {label}
            </p>
            <div
                className={`rounded-control border ${isDisabled ? 'bg-canvas' : 'bg-surface'} ${error === undefined ? 'border-field' : 'border-danger'}`}
            >
                {editor !== null && !isDisabled && <Toolbar editor={editor} label={label} />}
                <EditorContent editor={editor} />
            </div>
            {description !== undefined && (
                <p
                    id={`${id}-text`}
                    className={`text-label ${error === undefined ? 'text-muted' : 'text-danger'}`}
                >
                    {description}
                </p>
            )}
        </div>
    );
}

function Toolbar({ editor, label }: { readonly editor: Editor; readonly label: string }) {
    const [isLinking, setIsLinking] = useState(false);
    const active = useEditorState({
        editor,
        selector: ({ editor: current }) => ({
            bold: current.isActive('bold'),
            title: current.isActive('heading', { level: 2 }),
            subtitle: current.isActive('heading', { level: 3 }),
            bullets: current.isActive('bulletList'),
            numbers: current.isActive('orderedList'),
            link: current.isActive('link')
        })
    });
    const run = () => editor.chain().focus();
    return (
        // biome-ignore lint/a11y/useSemanticElements: there is no element for a toolbar
        <div
            role="group"
            aria-label={`Formato: ${label}`}
            className="flex flex-wrap gap-1 border-line border-b p-1"
        >
            <FormatButton
                label="Negrita"
                icon={Bold}
                isActive={active.bold}
                onClick={() => run().toggleBold().run()}
            />
            <FormatButton
                label="Título"
                icon={Heading2}
                isActive={active.title}
                onClick={() => run().toggleHeading({ level: 2 }).run()}
            />
            <FormatButton
                label="Subtítulo"
                icon={Heading3}
                isActive={active.subtitle}
                onClick={() => run().toggleHeading({ level: 3 }).run()}
            />
            <FormatButton
                label="Lista"
                icon={List}
                isActive={active.bullets}
                onClick={() => run().toggleBulletList().run()}
            />
            <FormatButton
                label="Lista numerada"
                icon={ListOrdered}
                isActive={active.numbers}
                onClick={() => run().toggleOrderedList().run()}
            />
            <FormatButton
                label="Enlace"
                icon={Link}
                isActive={active.link}
                onClick={() => setIsLinking(true)}
            />
            {isLinking && <LinkDialog editor={editor} onClose={() => setIsLinking(false)} />}
        </div>
    );
}

function FormatButton({
    label,
    icon: Icon,
    isActive,
    onClick
}: {
    readonly label: string;
    readonly icon: LucideIcon;
    readonly isActive: boolean;
    readonly onClick: () => void;
}) {
    return (
        <button
            type="button"
            aria-label={label}
            aria-pressed={isActive}
            title={label}
            // The text keeps the focus, so nothing typed right after the click is lost.
            onMouseDown={(event) => event.preventDefault()}
            onClick={onClick}
            className="flex min-h-control min-w-control items-center justify-center rounded-control hover:bg-hover aria-pressed:bg-primary-soft aria-pressed:text-primary"
        >
            <Icon aria-hidden size={18} />
        </button>
    );
}

/** Adds, changes or removes the link of the selected text. */
function LinkDialog({
    editor,
    onClose
}: {
    readonly editor: Editor;
    readonly onClose: () => void;
}) {
    const [current] = useState(() => String(editor.getAttributes('link').href ?? ''));
    const [needsText] = useState(() => editor.state.selection.empty && current === '');
    const [address, setAddress] = useState(current);
    const [text, setText] = useState('');
    const [isInvalid, setIsInvalid] = useState(false);
    const save = (): void => {
        const href = toWebAddress({ text: address });
        if (href === null) {
            setIsInvalid(true);
            return;
        }
        const chain = editor.chain().focus();
        if (needsText) {
            const content = { type: 'text', text: text.trim() || address.trim() };
            chain.insertContent({ ...content, marks: [{ type: 'link', attrs: { href } }] }).run();
        } else {
            chain.extendMarkRange('link').setLink({ href }).run();
        }
        onClose();
    };
    return (
        <Modal title="Enlace" onClose={onClose}>
            <Form onSubmit={save}>
                <Stack>
                    {needsText && (
                        <TextField
                            label="Texto"
                            value={text}
                            onChange={({ target }) => setText(target.value)}
                        />
                    )}
                    <TextField
                        label="Dirección"
                        hint="Por ejemplo https://ejemplo.com, o /contacto/ para una página del sitio."
                        error={
                            isInvalid
                                ? 'Escriba una dirección web, un correo o /pagina/.'
                                : undefined
                        }
                        value={address}
                        onChange={({ target }) => setAddress(target.value)}
                    />
                    <Actions>
                        {current !== '' && (
                            <Button
                                variant="secondary"
                                onClick={() => {
                                    editor
                                        .chain()
                                        .focus()
                                        .extendMarkRange('link')
                                        .unsetLink()
                                        .run();
                                    onClose();
                                }}
                            >
                                Quitar el enlace
                            </Button>
                        )}
                        <Button type="submit">Guardar el enlace</Button>
                    </Actions>
                </Stack>
            </Form>
        </Modal>
    );
}
