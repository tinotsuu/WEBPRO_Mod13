import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import './App.css';
import {
    ApiError,
    createTask,
    deleteTask,
    getMe,
    getTasks,
    login,
    normalizeUserFromMe,
    register,
    updateTask,
} from './api';
import { AiTaskComposer } from './components/AiTaskComposer';
import type { CreateTaskPayload, Task, TaskStatus, User } from './types';

const TOKEN_STORAGE_KEY = 'modul13_token';

function formatDate(dateStr?: string): string | null {
    if (!dateStr) return null;
    const isoPart = dateStr.slice(0, 10);
    const parsed = new Date(`${isoPart}T00:00:00`);
    if (Number.isNaN(parsed.getTime())) return dateStr;
    return new Intl.DateTimeFormat('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    }).format(parsed);
}

export function App() {
    const [token, setToken] = useState<string | null>(() =>
        localStorage.getItem(TOKEN_STORAGE_KEY),
    );
    const [user, setUser] = useState<User | null>(null);
    const [tasks, setTasks] = useState<Task[]>([]);
    const [isLoadingSession, setIsLoadingSession] = useState(Boolean(token));
    const [isLoadingTasks, setIsLoadingTasks] = useState(false);
    const [globalError, setGlobalError] = useState<string | null>(null);

    const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
    const [name, setName] = useState('');
    const [email, setEmail] = useState('demo@example.com');
    const [password, setPassword] = useState('123456');
    const [authError, setAuthError] = useState<string | null>(null);
    const [isSubmittingAuth, setIsSubmittingAuth] = useState(false);

    const handleLogout = useCallback((message?: string) => {
        localStorage.removeItem(TOKEN_STORAGE_KEY);
        setToken(null);
        setUser(null);
        setTasks([]);
        setGlobalError(null);
        setAuthError(message ?? null);
    }, []);

    const handleUnauthorized = useCallback(() => {
        handleLogout('Sesi login kamu sudah habis. Silakan login lagi.');
    }, [handleLogout]);

    const loadTasks = useCallback(
        async (activeToken: string) => {
            setIsLoadingTasks(true);
            setGlobalError(null);
            try {
                const list = await getTasks(activeToken);
                setTasks(list);
            } catch (err) {
                if (err instanceof ApiError && err.status === 401) {
                    handleUnauthorized();
                    return;
                }
                setGlobalError(
                    err instanceof Error ? err.message : 'Gagal memuat daftar tugas.',
                );
            } finally {
                setIsLoadingTasks(false);
            }
        },
        [handleUnauthorized],
    );

    useEffect(() => {
        if (!token) {
            setIsLoadingSession(false);
            return;
        }

        let isActive = true;
        setIsLoadingSession(true);

        Promise.all([getMe(token), getTasks(token)])
            .then(([meRes, taskList]) => {
                if (!isActive) return;
                setUser(normalizeUserFromMe(meRes.user));
                setTasks(taskList);
            })
            .catch((err) => {
                if (!isActive) return;
                if (err instanceof ApiError && err.status === 401) {
                    handleUnauthorized();
                    return;
                }
                setGlobalError(
                    err instanceof Error ? err.message : 'Gagal memuat sesi.',
                );
            })
            .finally(() => {
                if (isActive) {
                    setIsLoadingSession(false);
                }
            });

        return () => {
            isActive = false;
        };
    }, [token, handleUnauthorized]);

    async function handleAuthSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setAuthError(null);
        setIsSubmittingAuth(true);

        try {
            const response =
                authMode === 'login'
                    ? await login(email.trim(), password)
                    : await register(name.trim(), email.trim(), password);

            localStorage.setItem(TOKEN_STORAGE_KEY, response.access_token);
            setUser(response.user);
            setToken(response.access_token);
            setGlobalError(null);
        } catch (err) {
            setAuthError(
                err instanceof Error ? err.message : 'Gagal melakukan autentikasi.',
            );
        } finally {
            setIsSubmittingAuth(false);
        }
    }

    async function handleSaveTask(payload: CreateTaskPayload) {
        if (!token) return;
        const created = await createTask(token, payload);
        setTasks((prev) => [created, ...prev]);
    }

    async function handleStatusChange(taskId: string, status: TaskStatus) {
        if (!token) return;
        setGlobalError(null);
        try {
            const updated = await updateTask(token, taskId, { status });
            setTasks((prev) =>
                prev.map((item) => (item.id === taskId ? updated : item)),
            );
        } catch (err) {
            if (err instanceof ApiError && err.status === 401) {
                handleUnauthorized();
                return;
            }
            setGlobalError(
                err instanceof Error ? err.message : 'Gagal memperbarui status tugas.',
            );
        }
    }

    async function handleDeleteTask(taskId: string) {
        if (!token) return;
        setGlobalError(null);
        try {
            await deleteTask(token, taskId);
            setTasks((prev) => prev.filter((item) => item.id !== taskId));
        } catch (err) {
            if (err instanceof ApiError && err.status === 401) {
                handleUnauthorized();
                return;
            }
            setGlobalError(
                err instanceof Error ? err.message : 'Gagal menghapus tugas.',
            );
        }
    }

    if (isLoadingSession) {
        return (
            <main className="page page-center">
                <p className="muted">Memeriksa sesi login...</p>
            </main>
        );
    }

    if (!token || !user) {
        return (
            <main className="page page-center">
                <section className="card auth-card">
                    <div className="auth-header">
                        <span className="badge badge-ai">Modul 13</span>
                        <h1>Task Manager + AI</h1>
                        <p className="muted">
                            Masuk dulu untuk menggunakan AI Task Composer dan menyimpan tugas.
                        </p>
                    </div>

                    <div className="tab-row">
                        <button
                            type="button"
                            className={`tab-btn ${authMode === 'login' ? 'active' : ''}`}
                            onClick={() => {
                                setAuthMode('login');
                                setAuthError(null);
                            }}
                        >
                            Login
                        </button>
                        <button
                            type="button"
                            className={`tab-btn ${authMode === 'register' ? 'active' : ''}`}
                            onClick={() => {
                                setAuthMode('register');
                                setAuthError(null);
                            }}
                        >
                            Register
                        </button>
                    </div>

                    <form onSubmit={handleAuthSubmit} className="stack">
                        {authMode === 'register' && (
                            <label className="field">
                                <span>Nama Lengkap</span>
                                <input
                                    type="text"
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    placeholder="Nama kamu"
                                    required
                                    disabled={isSubmittingAuth}
                                />
                            </label>
                        )}

                        <label className="field">
                            <span>Email</span>
                            <input
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder="demo@example.com"
                                required
                                disabled={isSubmittingAuth}
                            />
                        </label>

                        <label className="field">
                            <span>Password</span>
                            <input
                                type="password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="Minimal 6 karakter"
                                required
                                minLength={6}
                                disabled={isSubmittingAuth}
                            />
                        </label>

                        {authError && <p className="alert alert-error">{authError}</p>}

                        <button
                            type="submit"
                            className="btn btn-primary"
                            disabled={isSubmittingAuth}
                        >
                            {isSubmittingAuth
                                ? 'Memproses...'
                                : authMode === 'login'
                                    ? 'Masuk'
                                    : 'Daftar & Masuk'}
                        </button>
                    </form>

                    <p className="hint">
                        Akun demo bawaan: <code>demo@example.com</code> /{' '}
                        <code>123456</code>
                    </p>
                </section>
            </main>
        );
    }

    return (
        <main className="page">
            <header className="topbar">
                <div>
                    <h1>Task Manager</h1>
                    <p className="muted">
                        Halo, <strong>{user.name}</strong> ({user.email})
                    </p>
                </div>
                <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => handleLogout()}
                >
                    Logout
                </button>
            </header>

            {globalError && <p className="alert alert-error">{globalError}</p>}

            <AiTaskComposer
                token={token}
                onSaveTask={handleSaveTask}
                onUnauthorized={handleUnauthorized}
            />

            <section className="card">
                <div className="section-header">
                    <div>
                        <h2>Daftar Tugas ({tasks.length})</h2>
                        <p className="muted">
                            Ubah status atau hapus tugas yang sudah tidak diperlukan.
                        </p>
                    </div>
                    <button
                        type="button"
                        className="btn btn-ghost"
                        onClick={() => loadTasks(token)}
                        disabled={isLoadingTasks}
                    >
                        {isLoadingTasks ? 'Memuat...' : 'Refresh'}
                    </button>
                </div>

                {tasks.length === 0 ? (
                    <p className="empty-state">
                        Belum ada tugas tersimpan. Coba tulis satu kalimat di AI Task
                        Composer di atas!
                    </p>
                ) : (
                    <ul className="task-list">
                        {tasks.map((task) => {
                            const formattedDueDate = formatDate(task.dueDate);
                            return (
                                <li
                                    key={task.id}
                                    className={`task-item ${task.status === 'DONE' ? 'is-done' : ''}`}
                                >
                                    <div className="task-body">
                                        <div className="task-title-row">
                                            <h3>{task.title}</h3>
                                            <span
                                                className={`badge priority-${task.priority.toLowerCase()}`}
                                            >
                                                {task.priority}
                                            </span>
                                        </div>

                                        {task.description && (
                                            <p className="task-desc">{task.description}</p>
                                        )}

                                        {formattedDueDate && (
                                            <p className="task-meta">Tenggat: {formattedDueDate}</p>
                                        )}
                                    </div>

                                    <div className="task-controls">
                                        <select
                                            aria-label={`Status tugas ${task.title}`}
                                            value={task.status}
                                            onChange={(e) =>
                                                handleStatusChange(
                                                    task.id,
                                                    e.target.value as TaskStatus,
                                                )
                                            }
                                        >
                                            <option value="TODO">TODO</option>
                                            <option value="IN_PROGRESS">IN_PROGRESS</option>
                                            <option value="DONE">DONE</option>
                                        </select>
                                        <button
                                            type="button"
                                            className="btn btn-danger"
                                            onClick={() => handleDeleteTask(task.id)}
                                        >
                                            Hapus
                                        </button>
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </section>
        </main>
    );
}

export default App;