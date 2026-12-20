import {
    Body,
    Controller,
    HttpCode,
    HttpStatus,
    Post,
    UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AiService } from './ai.service';
import { ParseTaskDto } from './dto/parse-task.dto';

@UseGuards(JwtAuthGuard)
@Controller('ai')
export class AiController {
    constructor(private readonly aiService: AiService) { }

    @Post('parse-task')
    @HttpCode(HttpStatus.OK)
    parseTask(@Body() dto: ParseTaskDto) {
        return this.aiService.parseTask(dto.text);
    }
}