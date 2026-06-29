import { Body, Controller, Post } from '@nestjs/common';
import { ChainsService } from './chains.service';

@Controller('chains')
export class ChainsController {
  constructor(private readonly chainsService: ChainsService) {}

  /**
   * 文章润色接口
   * POST /chains/polish
   * @param body - { article: string } 待润色的文章内容
   * @returns { origin: string, polish: string } 原文与润色后的文章
   */
  @Post('polish')
  async polish(@Body() body: { article: string }) {
    // 调用 ChainsService 的 polish 方法进行润色
    // 注意：属性名是 chainsService（小写 c），与构造函数注入的名称一致
    return this.chainsService.polish(body.article);
  }

  @Post('blog')
  generateBlog(@Body() boby: { keyword: string; style: string }) {
    return this.chainsService.generateBlog(boby.keyword, boby.style);
  }
  @Post('Router')
  smartRouter(@Body() boby: { question: string }) {
    return this.chainsService.smartRouter(boby.question);
  }
}
