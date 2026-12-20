import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { EventsGateway } from './events.gateway';
import { ConnectionManagerService } from './connection-manager.service';
import { UsersModule } from '../users/users.module';
import { AppConfigModule } from '../../common/config/app-config.module';

@Global()
@Module({
  imports: [AppConfigModule, UsersModule, JwtModule.register({})],
  providers: [EventsGateway, ConnectionManagerService],
  exports: [EventsGateway],
})
export class EventsModule {}
