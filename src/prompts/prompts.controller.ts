// import { Controller, Post } from '@nestjs/common';
import { Body, Controller, Post } from '@nestjs/common';
import { PromptsService } from './prompts.service';
@Controller('prompts')
export class PromptsController {
  constructor(private readonly promptsService: PromptsService) {}
  @Post('translate')
  translateChat(@Body() body: { text: string; targetLanguage: string }) {
    return this.promptsService.translatebaseChat(
      body.text,
      body.targetLanguage,
    );
  }

  @Post('summary')
  summarizeText(@Body() body: { text: string; wordLimit: number }) {
    return this.promptsService.summarizeText(body.text, body.wordLimit);
  }
  @Post('classify')
  classifyText(@Body() body: { text: string}) {
    return this.promptsService.classifyText(body.text);
  }

  @Post('code-review')
  codeReview(@Body() body: { code: string,language:string}) {
    return this.promptsService.codeReview(body.code,body.language);
  }
}
