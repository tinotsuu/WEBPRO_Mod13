import {
    ConflictException,
    Injectable,
    UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'crypto';
import { LoginDto, RegisterDto } from './dto/auth.dto';
import type { JwtPayload } from './jwt-auth.guard';

interface UserRecord {
    id: string;
    name: string;
    email: string;
    passwordHash: string;
}

@Injectable()
export class AuthService {
    // Penyimpanan sementara di memori (data baru akan reset kalau server restart)
    private readonly users: UserRecord[] = [];

    constructor(private readonly jwtService: JwtService) {
        // Akun demo otomatis biar langsung bisa login tanpa daftar ulang
        this.users.push({
            id: randomUUID(),
            name: 'Mahasiswa Demo',
            email: 'demo@example.com',
            passwordHash: this.hashPassword('123456'),
        });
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
        const exists = this.users.some((u) => u.email === normalizedEmail);
        if (exists) {
            throw new ConflictException('Email sudah terdaftar');
        }

        const user: UserRecord = {
            id: randomUUID(),
            name: dto.name.trim(),
            email: normalizedEmail,
            passwordHash: this.hashPassword(dto.password),
        };

        this.users.push(user);
        return this.signUser(user);
    }

    async login(dto: LoginDto) {
        const normalizedEmail = dto.email.trim().toLowerCase();
        const user = this.users.find((u) => u.email === normalizedEmail);
        if (!user || !this.verifyPassword(dto.password, user.passwordHash)) {
            throw new UnauthorizedException('Email atau password salah');
        }

        return this.signUser(user);
    }
}