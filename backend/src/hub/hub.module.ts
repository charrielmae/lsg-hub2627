import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { HubController, XenditWebhookController } from './hub.controller';
import { HubService } from './hub.service';

@Module({
  imports: [AuthModule],
  controllers: [HubController, XenditWebhookController],
  providers: [HubService],
})
export class HubModule {}
