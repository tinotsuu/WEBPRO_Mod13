import { IsEmail, IsNotEmpty, IsString, MinLength } from 'class-validator';

export class RegisterDto {
    @IsString()
    @IsNotEmpty({ message: 'Nama wajib diisi' })
    name!: string;

    @IsEmail({}, { message: 'Format email tidak valid' })
    email!: string;

    @IsString()
    @MinLength(6, { message: 'Password minimal 6 karakter' })
    password!: string;
}

export class LoginDto {
    @IsEmail({}, { message: 'Format email tidak valid' })
    email!: string;

    @IsString()
    @IsNotEmpty({ message: 'Password wajib diisi' })
    password!: string;
}