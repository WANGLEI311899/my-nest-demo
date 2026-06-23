import { Injectable } from '@nestjs/common';

@Injectable()
export class OrderService {
  Orderinform(): string {
    return '这是订单模块2345678';
  }
}
