import type {
    AuthResponse,
    CreateTaskPayload,
    ParsedTaskDraft,
    Task,
    UpdateTaskPayload,
    User,
} from './types';

const API_BASE_URL = (
    import.meta.env.VITE_API_URL || 'http://localhost:3000'
).replace(/\/+$/, '');

export class ApiError extends Error {
    status: number;

    constructor(message: string, status: number) {
        super(message);
        this.status = status;
    }
}

async function request<T>(
    path: string,
    options: RequestInit = {},
    token?: string | null,
): Promise<T> {
    const headers = new Headers(options.headers);
    if (options.body && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
    }
    if (token) {
        headers.set('Authorization', `Bearer ${token}`);
    }

    let response: Response;
    try {
        response = await fetch(`${API_BASE_URL}${path}`, {
            ...options,
            headers,
        });
    } catch {
        throw new ApiError(
            'Tidak bisa terhubung ke backend. Pastikan server localhost:3000 sedang jalan.',
            0,
        );
    }

    const text = await response.text();
    let data: unknown = null;
    if (text) {
        try {
            data = JSON.parse(text);
        } catch {
            data = text;
        }
    }

    if (!response.ok) {
        let message = `Request gagal (${response.status})`;
        if (data && typeof data === 'object' && 'message' in data) {
            const rawMessage = (data as { message?: unknown }).message;
            if (Array.isArray(rawMessage)) {
                message = rawMessage.join(', ');
            } else if (typeof rawMessage === 'string') {
                message = rawMessage;
            }
        }
        throw new ApiError(message, response.status);
    }

    return data as T;
}

export function login(email: string, password: string): Promise<AuthResponse> {
    return request<AuthResponse>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
    });
}

export function register(
    name: string,
    email: string,
    password: string,
): Promise<AuthResponse> {
    return request<AuthResponse>('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ name, email, password }),
    });
}

export function getMe(token: string): Promise<{
    user: { sub: string; email: string; name: string };
}> {
    return request('/auth/me', { method: 'GET' }, token);
}

export function getTasks(token: string): Promise<Task[]> {
    return request<Task[]>('/tasks', { method: 'GET' }, token);
}

export function createTask(
    token: string,
    payload: CreateTaskPayload,
): Promise<Task> {
    return request<Task>(
        '/tasks',
        {
            method: 'POST',
            body: JSON.stringify(payload),
        },
        token,
    );
}

export function updateTask(
    token: string,
    id: string,
    payload: UpdateTaskPayload,
): Promise<Task> {
    return request<Task>(
        `/tasks/${id}`,
        {
            method: 'PATCH',
            body: JSON.stringify(payload),
        },
        token,
    );
}

export function deleteTask(
    token: string,
    id: string,
): Promise<{ deleted: true; id: string }> {
    return request<{ deleted: true; id: string }>(
        `/tasks/${id}`,
        { method: 'DELETE' },
        token,
    );
}

export function parseTaskWithAi(
    token: string,
    text: string,
): Promise<ParsedTaskDraft> {
    return request<ParsedTaskDraft>(
        '/ai/parse-task',
        {
            method: 'POST',
            body: JSON.stringify({ text }),
        },
        token,
    );
}

export function normalizeUserFromMe(raw: {
    sub: string;
    email: string;
    name: string;
}): User {
    return {
        id: raw.sub,
        name: raw.name,
        email: raw.email,
    };
}