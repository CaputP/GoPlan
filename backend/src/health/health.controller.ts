import { Controller, Get } from '@nestjs/common';

@Controller('health')
export class HealthController {
  @Get()
  getHealth(): { status: 'ok'; service: 'goplan-api' } {
    return { status: 'ok', service: 'goplan-api' };
  }
}
