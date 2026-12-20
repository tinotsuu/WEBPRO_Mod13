import { useState } from 'react';
import type { FormEvent } from 'react';
import { ApiError, parseTaskWithAi } from '../api';
import type { CreateTaskPayload, TaskPriority } from '../types';

interface AiTaskComposerProps {
    token: string;
    onSaveTask: (payload: CreateTaskPayload) => Promise<void>;
    onUnauthorized: () => void;
}

interface DraftFormState {
    title: string;
    description: string;
    priority: TaskPriority;
    dueDate: string;
}

const EXAMPLE_PROMPTS = [
    'besok kumpul laporan praktikum pengweb penting banget',
    'jumat depan presentasi proyek kelompok sama tim',
    'santai aja minggu ini rapikan catatan kuliah',
];

export function AiTaskComposer({
    token,
    onSaveTask,
    onUnauthorized,
}: AiTaskComposerProps) {
    const [promptText, setPromptText] = useState('');
    const [isParsing, setIsParsing] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [draft, setDraft] = useState<DraftFormState | null>(null);

    async function handleParse(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const cleaned = promptText.trim();
        if (cleaned.length < 3) {
            setError('Tulis kalimat tugas minimal 3 karakter dulu ya.');
            return;
        }

        setError(null);
        setIsParsing(true);
        try {
            const parsed = await parseTaskWithAi(token, cleaned);
            setDraft({
                title: parsed.title,
                description: parsed.description ?? '',
                priority: parsed.priority,
                dueDate: parsed.dueDate ?? '',
            });
        } catch (err) {
            if (err instanceof ApiError && err.status === 401) {
                onUnauthorized();
                return;
            }
            setError(
                err instanceof Error
                    ? err.message
                    : 'Gagal memproses kalimat dengan AI.',
            );
        } finally {
            setIsParsing(false);
        }
    }

    async function handleConfirmSave(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!draft) return;

        const cleanTitle = draft.title.trim();
        if (!cleanTitle) {
            setError('Judul tugas tidak boleh kosong.');
            return;
        }

        setError(null);
        setIsSaving(true);
        try {
            const payload: CreateTaskPayload = {
                title: cleanTitle,
                priority: draft.priority,
                ...(draft.description.trim()
                    ? { description: draft.description.trim() }
                    : {}),
                ...(draft.dueDate.trim() ? { dueDate: draft.dueDate.trim() } : {}),
            };

            await onSaveTask(payload);
            setDraft(null);
            setPromptText('');
        } catch (err) {
            if (err instanceof ApiError && err.status === 401) {
                onUnauthorized();
                return;
            }
            setError(err instanceof Error ? err.message : 'Gagal menyimpan tugas.');
        } finally {
            setIsSaving(false);
        }
    }

    return (
        <section className="card">
            <div className="section-header">
                <div>
                    <h2>AI Task Composer</h2>
                    <p className="muted">
                        Tulis tugas pakai bahasa santai. AI membuatkan draft untuk kamu cek
                        dulu sebelum disimpan.
                    </p>
                </div>
                <span className="badge badge-ai">Human-in-the-Loop</span>
            </div>

            <form onSubmit={handleParse} className="stack">
                <label className="field">
                    <span>Kalimat Tugas</span>
                    <textarea
                        rows={3}
                        value={promptText}
                        onChange={(e) => setPromptText(e.target.value)}
                        placeholder="Contoh: besok kumpul laporan praktikum pengweb penting banget"
                        maxLength={500}
                        disabled={isParsing || isSaving}
                    />
                </label>

                <div className="chip-row">
                    {EXAMPLE_PROMPTS.map((sample) => (
                        <button
                            key={sample}
                            type="button"
                            className="chip"
                            onClick={() => setPromptText(sample)}
                            disabled={isParsing || isSaving}
                        >
                            {sample}
                        </button>
                    ))}
                </div>

                <div className="actions">
                    <button
                        type="submit"
                        className="btn btn-primary"
                        disabled={isParsing || isSaving || promptText.trim().length < 3}
                    >
                        {isParsing ? 'Memproses AI...' : 'Buat Draft dengan AI'}
                    </button>
                </div>
            </form>

            {error && <p className="alert alert-error">{error}</p>}

            {draft && (
                <form onSubmit={handleConfirmSave} className="draft-box stack">
                    <div className="section-header">
                        <div>
                            <h3>Review Draft dari AI</h3>
                            <p className="muted">
                                Tugas belum tersimpan. Ubah kalau ada yang kurang pas, lalu klik{' '}
                                <strong>Simpan Tugas</strong>.
                            </p>
                        </div>
                    </div>

                    <label className="field">
                        <span>Judul Tugas</span>
                        <input
                            type="text"
                            value={draft.title}
                            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                            required
                            disabled={isSaving}
                        />
                    </label>

                    <label className="field">
                        <span>Deskripsi (opsional)</span>
                        <textarea
                            rows={2}
                            value={draft.description}
                            onChange={(e) =>
                                setDraft({ ...draft, description: e.target.value })
                            }
                            placeholder="Detail tambahan tugas..."
                            disabled={isSaving}
                        />
                    </label>

                    <div className="grid-2">
                        <label className="field">
                            <span>Prioritas</span>
                            <select
                                value={draft.priority}
                                onChange={(e) =>
                                    setDraft({
                                        ...draft,
                                        priority: e.target.value as TaskPriority,
                                    })
                                }
                                disabled={isSaving}
                            >
                                <option value="LOW">LOW (Rendah)</option>
                                <option value="MEDIUM">MEDIUM (Sedang)</option>
                                <option value="HIGH">HIGH (Tinggi)</option>
                            </select>
                        </label>

                        <label className="field">
                            <span>Tenggat (opsional)</span>
                            <input
                                type="date"
                                value={draft.dueDate}
                                onChange={(e) =>
                                    setDraft({ ...draft, dueDate: e.target.value })
                                }
                                disabled={isSaving}
                            />
                        </label>
                    </div>

                    <div className="actions">
                        <button
                            type="submit"
                            className="btn btn-success"
                            disabled={isSaving}
                        >
                            {isSaving ? 'Menyimpan...' : 'Simpan Tugas'}
                        </button>
                        <button
                            type="button"
                            className="btn btn-ghost"
                            onClick={() => {
                                setDraft(null);
                                setError(null);
                            }}
                            disabled={isSaving}
                        >
                            Buang Draft
                        </button>
                    </div>
                </form>
            )}
        </section>
    );
}