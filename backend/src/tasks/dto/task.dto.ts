import {
    IsDateString,
    IsIn,
    IsNotEmpty,
    IsOptional,
    IsString,
} from 'class-validator';

export const TASK_PRIORITIES = ['LOW', 'MEDIUM', 'HIGH'] as const;
export type TaskPriority = (typeof TASK_PRIORITIES)[number];

export const TASK_STATUSES = ['TODO', 'IN_PROGRESS', 'DONE'] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export class CreateTaskDto {
    @IsString()
    @IsNotEmpty({ message: 'Judul tugas wajib diisi' })
    title!: string;

    @IsOptional()
    @IsString()
    description?: string;

    @IsOptional()
    @IsIn(TASK_PRIORITIES, {
        message: 'Priority harus LOW, MEDIUM, atau HIGH',
    })
    priority?: TaskPriority;

    @IsOptional()
    @IsIn(TASK_STATUSES, {
        message: 'Status harus TODO, IN_PROGRESS, atau DONE',
    })
    status?: TaskStatus;

    @IsOptional()
    @IsDateString(
        {},
        { message: 'Format dueDate tidak valid (contoh: 2026-12-25)' },
    )
    dueDate?: string;
}

export class UpdateTaskDto {
    @IsOptional()
    @IsString()
    @IsNotEmpty({ message: 'Judul tugas tidak boleh kosong' })
    title?: string;

    @IsOptional()
    @IsString()
    description?: string;

    @IsOptional()
    @IsIn(TASK_PRIORITIES, {
        message: 'Priority harus LOW, MEDIUM, atau HIGH',
    })
    priority?: TaskPriority;

    @IsOptional()
    @IsIn(TASK_STATUSES, {
        message: 'Status harus TODO, IN_PROGRESS, atau DONE',
    })
    status?: TaskStatus;

    @IsOptional()
    @IsDateString(
        {},
        { message: 'Format dueDate tidak valid (contoh: 2026-12-25)' },
    )
    dueDate?: string;
}