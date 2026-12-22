import { Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma, Task } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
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
    constructor(private readonly prisma: PrismaService) {}

    private toTaskRecord(task: Task): TaskRecord {
        return {
            id: task.id,
            userId: task.userId,
            title: task.title,
            description: task.description ?? undefined,
            priority: task.priority,
            status: task.status,
            dueDate: task.dueDate ?? undefined,
            createdAt: task.createdAt.toISOString(),
            updatedAt: task.updatedAt.toISOString(),
        };
    }

    async findAll(userId: string): Promise<TaskRecord[]> {
        const tasks = await this.prisma.task.findMany({
            where: { userId },
            orderBy: { createdAt: 'desc' },
        });
        return tasks.map((task) => this.toTaskRecord(task));
    }

    async findOne(userId: string, id: string): Promise<TaskRecord> {
        const task = await this.prisma.task.findFirst({
            where: { id, userId },
        });
        if (!task) {
            throw new NotFoundException('Tugas tidak ditemukan');
        }
        return this.toTaskRecord(task);
    }

    async create(userId: string, dto: CreateTaskDto): Promise<TaskRecord> {
        const task = await this.prisma.task.create({
            data: {
                userId,
                title: dto.title.trim(),
                description: dto.description?.trim() || null,
                priority: dto.priority ?? 'MEDIUM',
                status: dto.status ?? 'TODO',
                dueDate: dto.dueDate ?? null,
            },
        });
        return this.toTaskRecord(task);
    }

    async update(
        userId: string,
        id: string,
        dto: UpdateTaskDto,
    ): Promise<TaskRecord> {
        await this.findOne(userId, id);

        const data: Prisma.TaskUpdateInput = {};
        if (dto.title !== undefined) {
            data.title = dto.title.trim();
        }
        if (dto.description !== undefined) {
            data.description = dto.description.trim() || null;
        }
        if (dto.priority !== undefined) {
            data.priority = dto.priority;
        }
        if (dto.status !== undefined) {
            data.status = dto.status;
        }
        if (dto.dueDate !== undefined) {
            data.dueDate = dto.dueDate;
        }

        const updated = await this.prisma.task.update({
            where: { id },
            data,
        });
        return this.toTaskRecord(updated);
    }

    async remove(userId: string, id: string): Promise<{ deleted: true; id: string }> {
        const result = await this.prisma.task.deleteMany({
            where: { id, userId },
        });
        if (result.count === 0) {
            throw new NotFoundException('Tugas tidak ditemukan');
        }

        return { deleted: true, id };
    }
}
