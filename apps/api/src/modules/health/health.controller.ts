import { Controller, Get, NotFoundException } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { Public } from '../../common/decorators/auth.decorators';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { MailService } from '../../infrastructure/mail/mail.service';
import { env } from '../../config/env';

@ApiExcludeController()
@SkipThrottle()
@Controller()
export class HealthController {
  constructor(private readonly prisma: PrismaService, private readonly mail: MailService) {}

  @Public()
  @Get('health/live')
  live() {
    return { status: 'ok' };
  }

  @Public()
  @Get('health/ready')
  async ready() {
    await this.prisma.$queryRaw`SELECT 1`;
    return { status: 'ok', database: 'ok' };
  }

  /** YALNIZCA geliştirme: e-posta adaptörü "dev" modundayken gönderilmeyen e-postaları gösterir. */
  @Public()
  @Get('dev/outbox')
  outbox() {
    if (env().NODE_ENV === 'production' || this.mail.mode !== 'dev') throw new NotFoundException();
    return { notice: 'GELİŞTİRME MODU — bu e-postalar gerçekten gönderilmedi.', items: this.mail.outbox() };
  }
}
