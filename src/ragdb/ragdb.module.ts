import { Module } from '@nestjs/common';
import { RagdbController } from './ragdb.controller';
import { RagdbService } from './ragdb.service';

@Module({
  // 注册控制器后，@Controller('ragdb') 下的接口才会被 Nest 挂载。
  controllers: [RagdbController],
  providers: [RagdbService],
})
export class RagdbModule {}
