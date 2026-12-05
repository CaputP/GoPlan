import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { DatabaseService } from './database.service';

@Controller('ready')
export class ReadyController {
  constructor(private readonly database: DatabaseService) {}

  @Get()
  async getReadiness(): Promise<{ status: 'ready'; database: 'up' }> {
    if (!(await this.database.isReady())) {
      throw new ServiceUnavailableException({
        status: 'not_ready',
        database: 'down',
      });
    }

    return { status: 'ready', database: 'up' };
  }
}
