export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH';
export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'DONE';

export interface User {
    id: string;
    name: string;
    email: string;
}

export interface AuthResponse {
    access_token: string;
    user: User;
}

export interface Task {
    id: string;
    userId: string;
    title: string;
    description?: string;
    priority: TaskPriority;
    status: TaskStatus;
    dueDate?: string;
    createdAt: string;
    updatedAt: string;
}

export interface ParsedTaskDraft {
    title: string;
    description?: string;
    priority: TaskPriority;
    dueDate?: string;
}

export interface CreateTaskPayload {
    title: string;
    description?: string;
    priority: TaskPriority;
    status?: TaskStatus;
    dueDate?: string;
}

export interface UpdateTaskPayload {
    title?: string;
    description?: string;
    priority?: TaskPriority;
    status?: TaskStatus;
    dueDate?: string;
}