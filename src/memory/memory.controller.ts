import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Delete,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { MemoryService } from './memory.service';

@Controller('memory')
export class MemoryController {
  constructor(private readonly memoryService: MemoryService) {}

  @Post('chat')
  chat(@Body() body: { sessionId: string; message: string }) {
    return this.memoryService.chat(body.sessionId, body.message);
  }

  @Get('history/:sessionId')
  getHistory(@Param('sessionId') sessionId: string) {
    return this.memoryService.getHistory(sessionId);
  }

  @Delete('sessionId/:sessionId')
  clearSession(@Param('sessionId') sessionId: string) {
    return this.memoryService.clearSession(sessionId);
  }
  @Get('session')
  listSessions() {
    return this.memoryService.listSessions();
  }
  @Post('chat-stream')
  chatStream(
    @Body() body: { sessionId: string; message: string },
    @Res() res: Response,
  ) {
    return this.memoryService.chatStream(body.sessionId, body.message, res);
  }
}
