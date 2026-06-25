import { Body, Controller, Post, Res } from '@nestjs/common';
import { ModelsService } from './models.service';
import type { Response } from 'express';

@Controller('models')
export class ModelsController {
  constructor(private readonly modelsService: ModelsService) {}
  @Post('chat')
  baseChat(@Body('message') message: string) {
    return this.modelsService.baseChat(message);
  }

  @Post('chatStream')
  baseChatStream(
    @Body() { system, message }: { system?: string; message: string },
  ) {
    return this.modelsService.baseChatStream({ system, message });
  }

  @Post('chatStream2')
  baseChatStream2(
    @Body() { message }: { message: string },
    @Res() res: Response,
  ) {
    return this.modelsService.baseChatStream2({ message }, res);
  }

  @Post('chat-parser')
  chatParser(@Body() { message }: { message: string }) {
    return this.modelsService.chatParser(message);
  }
}
