import { Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { CreateTaskDto, UpdateTaskDto } from './dto/task.dto';
import type { TaskPriority, TaskStatus } from './dto/task.dto';

export interface TaskRecord {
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

@Injectable()
export class TasksService {
    // Penyimpanan sementara di memori (reset kalau server restart)
    private readonly tasks: TaskRecord[] = [];

    findAll(userId: string): TaskRecord[] {
        return this.tasks
            .filter((task) => task.userId === userId)
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    }

    findOne(userId: string, id: string): TaskRecord {
        const task = this.tasks.find(
            (item) => item.id === id && item.userId === userId,
        );
        if (!task) {
            throw new NotFoundException('Tugas tidak ditemukan');
        }
        return task;
    }

    create(userId: string, dto: CreateTaskDto): TaskRecord {
        const now = new Date().toISOString();
        const task: TaskRecord = {
            id: randomUUID(),
            userId,
            title: dto.title.trim(),
            description: dto.description?.trim() || undefined,
            priority: dto.priority ?? 'MEDIUM',
            status: dto.status ?? 'TODO',
            dueDate: dto.dueDate,
            createdAt: now,
            updatedAt: now,
        };

        this.tasks.push(task);
        return task;
    }

    update(userId: string, id: string, dto: UpdateTaskDto): TaskRecord {
        const task = this.findOne(userId, id);

        if (dto.title !== undefined) {
            task.title = dto.title.trim();
        }
        if (dto.description !== undefined) {
            task.description = dto.description.trim() || undefined;
        }
        if (dto.priority !== undefined) {
            task.priority = dto.priority;
        }
        if (dto.status !== undefined) {
            task.status = dto.status;
        }
        if (dto.dueDate !== undefined) {
            task.dueDate = dto.dueDate;
        }

        task.updatedAt = new Date().toISOString();
        return task;
    }

    remove(userId: string, id: string): { deleted: true; id: string } {
        const index = this.tasks.findIndex(
            (item) => item.id === id && item.userId === userId,
        );
        if (index === -1) {
            throw new NotFoundException('Tugas tidak ditemukan');
        }

        this.tasks.splice(index, 1);
        return { deleted: true, id };
    }
}