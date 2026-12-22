import {
    ConflictException,
    Injectable,
    Logger,
    OnModuleInit,
    UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { randomBytes, scryptSync, timingSafeEqual } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { LoginDto, RegisterDto } from './dto/auth.dto';
import type { JwtPayload } from './jwt-auth.guard';

interface UserRecord {
    id: string;
    name: string;
    email: string;
    passwordHash: string;
}

@Injectable()
export class AuthService implements OnModuleInit {
    private readonly logger = new Logger(AuthService.name);

    constructor(
        private readonly jwtService: JwtService,
        private readonly prisma: PrismaService,
    ) {}

    async onModuleInit(): Promise<void> {
        // Akun demo otomatis (idempoten) biar langsung bisa login tanpa daftar ulang
        try {
            await this.prisma.user.upsert({
                where: { email: 'demo@example.com' },
                update: {},
                create: {
                    name: 'Mahasiswa Demo',
                    email: 'demo@example.com',
                    passwordHash: this.hashPassword('123456'),
                },
            });
        } catch (error) {
            this.logger.warn(
                `Lewati seeding akun demo saat startup: ${error instanceof Error ? error.message : String(error)}`,
            );
        }
    }

    private hashPassword(password: string): string {
        const salt = randomBytes(16).toString('hex');
        const derived = scryptSync(password, salt, 64).toString('hex');
        return `${salt}:${derived}`;
    }

    private verifyPassword(password: string, storedHash: string): boolean {
        const [salt, keyHex] = storedHash.split(':');
        if (!salt || !keyHex) return false;
        const keyBuffer = Buffer.from(keyHex, 'hex');
        const derivedBuffer = scryptSync(password, salt, 64);
        if (keyBuffer.length !== derivedBuffer.length) return false;
        return timingSafeEqual(keyBuffer, derivedBuffer);
    }

    private async signUser(user: UserRecord) {
        const payload: JwtPayload = {
            sub: user.id,
            email: user.email,
            name: user.name,
        };

        const access_token = await this.jwtService.signAsync(payload);
        return {
            access_token,
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
            },
        };
    }

    async register(dto: RegisterDto) {
        const normalizedEmail = dto.email.trim().toLowerCase();
        const exists = await this.prisma.user.findUnique({
            where: { email: normalizedEmail },
            select: { id: true },
        });
        if (exists) {
            throw new ConflictException('Email sudah terdaftar');
        }

        const user = await this.prisma.user.create({
            data: {
                name: dto.name.trim(),
                email: normalizedEmail,
                passwordHash: this.hashPassword(dto.password),
            },
        });

        return this.signUser(user);
    }

    async login(dto: LoginDto) {
        const normalizedEmail = dto.email.trim().toLowerCase();
        const user = await this.prisma.user.findUnique({
            where: { email: normalizedEmail },
        });
        if (!user || !this.verifyPassword(dto.password, user.passwordHash)) {
            throw new UnauthorizedException('Email atau password salah');
        }

        return this.signUser(user);
    }
}
