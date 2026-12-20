import { IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';

export class ParseTaskDto {
    @IsString()
    @IsNotEmpty({ message: 'Teks tugas wajib diisi' })
    @MinLength(3, { message: 'Teks tugas minimal 3 karakter' })
    @MaxLength(500, { message: 'Teks tugas maksimal 500 karakter' })
    text!: string;
}