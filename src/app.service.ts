import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  getHello(): string {
    return '这是第一个接口 World!';
  }

  tHello1(): string {
    return '巴拉啦由于哇哈';
  }
}
