import {
    BadGatewayException,
    Injectable,
    Logger,
    ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TASK_PRIORITIES } from '../tasks/dto/task.dto';
import type { TaskPriority } from '../tasks/dto/task.dto';

export interface ParsedTask {
    title: string;
    description?: string;
    priority: TaskPriority;
    dueDate?: string;
}

interface GroqChatResponse {
    choices?: Array<{
        message?: {
            content?: string;
        };
    }>;
}

@Injectable()
export class AiService {
    private readonly logger = new Logger(AiService.name);
    private readonly groqUrl = 'https://api.groq.com/openai/v1/chat/completions';

    constructor(private readonly configService: ConfigService) { }

    async parseTask(text: string): Promise<ParsedTask> {
        const apiKey = this.configService.get<string>('GROQ_API_KEY')?.trim();
        const model =
            this.configService.get<string>('GROQ_MODEL')?.trim() ||
            'openai/gpt-oss-120b';

        if (
            !apiKey ||
            apiKey === 'tempel_api_key_groq_kamu_di_sini' ||
            apiKey === 'gsk_kunci_rahasia_kamu_di_sini'
        ) {
            throw new ServiceUnavailableException(
                'GROQ_API_KEY belum diisi di backend/.env',
            );
        }

        const now = new Date();
        const todayIso = new Intl.DateTimeFormat('en-CA', {
            timeZone: 'Asia/Jakarta',
        }).format(now);
        const todayLabel = new Intl.DateTimeFormat('id-ID', {
            timeZone: 'Asia/Jakarta',
            weekday: 'long',
            day: 'numeric',
            month: 'long',
            year: 'numeric',
        }).format(now);

        const systemPrompt = [
            'Kamu adalah asisten pengubah kalimat tugas bahasa Indonesia menjadi satu objek JSON valid.',
            `Hari ini adalah ${todayLabel} (${todayIso}, WIB).`,
            'Balas HANYA dengan satu objek JSON tanpa penjelasan tambahan dan tanpa markdown.',
            'Gunakan tepat 4 field berikut:',
            '- "title": string judul tugas yang singkat dan jelas (maksimal 100 karakter).',
            '- "description": string detail tambahan jika disebutkan, atau null jika tidak ada.',
            '- "priority": wajib salah satu dari "LOW", "MEDIUM", atau "HIGH" ("penting", "urgent", "segera" -> "HIGH"; santai/opsional -> "LOW"; selain itu -> "MEDIUM").',
            '- "dueDate": string format "YYYY-MM-DD" dihitung dari hari ini jika ada keterangan waktu/tenggat, atau null jika tidak ada.',
        ].join('\n');

        let response: Response;
        try {
            response = await fetch(this.groqUrl, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${apiKey}`,
                },
                body: JSON.stringify({
                    model,
                    temperature: 0.1,
                    response_format: { type: 'json_object' },
                    messages: [
                        { role: 'system', content: systemPrompt },
                        { role: 'user', content: text.trim() },
                    ],
                }),
            });
        } catch (error) {
            this.logger.error('Gagal menghubungi server Groq', error);
            throw new BadGatewayException(
                'Gagal terhubung ke layanan AI Groq. Cek koneksi internet kamu.',
            );
        }

        if (!response.ok) {
            const errorBody = await response.text();
            this.logger.error(
                `Groq API error (${response.status}): ${errorBody.slice(0, 300)}`,
            );
            throw new BadGatewayException(
                `Layanan AI Groq mengembalikan error (${response.status}).`,
            );
        }

        const data = (await response.json()) as GroqChatResponse;
        const rawContent = data.choices?.[0]?.message?.content?.trim();

        if (!rawContent) {
            throw new BadGatewayException('Respons dari AI Groq kosong.');
        }

        const cleaned = rawContent
            .replace(/^```(?:json)?\s*/i, '')
            .replace(/\s*```$/i, '')
            .trim();

        let parsedJson: unknown;
        try {
            parsedJson = JSON.parse(cleaned);
        } catch {
            this.logger.warn(`JSON AI tidak valid: ${cleaned.slice(0, 200)}`);
            throw new BadGatewayException(
                'Respons AI tidak berformat JSON yang valid.',
            );
        }

        return this.normalize(parsedJson, text);
    }

    private normalize(raw: unknown, fallbackText: string): ParsedTask {
        const obj =
            raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};

        const rawTitle = typeof obj.title === 'string' ? obj.title.trim() : '';
        const title = (rawTitle || fallbackText.trim()).slice(0, 120);

        const rawDesc =
            typeof obj.description === 'string' ? obj.description.trim() : '';
        const description = rawDesc ? rawDesc : undefined;

        const priority = this.normalizePriority(obj.priority);
        const dueDate = this.normalizeDate(obj.dueDate);

        return {
            title,
            description,
            priority,
            dueDate,
        };
    }

    private normalizePriority(value: unknown): TaskPriority {
        if (typeof value !== 'string') return 'MEDIUM';
        const upper = value.trim().toUpperCase();

        if (TASK_PRIORITIES.includes(upper as TaskPriority)) {
            return upper as TaskPriority;
        }
        if (upper === 'TINGGI' || upper === 'URGENT') return 'HIGH';
        if (upper === 'RENDAH') return 'LOW';
        return 'MEDIUM';
    }

    private normalizeDate(value: unknown): string | undefined {
        if (typeof value !== 'string') return undefined;
        const trimmed = value.trim();
        if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return undefined;

        const parsed = new Date(`${trimmed}T00:00:00Z`);
        if (Number.isNaN(parsed.getTime())) return undefined;
        return parsed.toISOString().slice(0, 10) === trimmed ? trimmed : undefined;
    }
}