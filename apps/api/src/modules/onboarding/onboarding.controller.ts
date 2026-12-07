import { Body, Controller, Get, Param, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import type { Role } from '@odak/shared';
import { CurrentUser } from '../../common/decorators/auth.decorators';
import { ZodPipe } from '../../common/pipes/zod.pipe';
import type { AuthUser } from '../../common/request-context';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { Errors } from '../../common/errors';

const TOUR_ROLE: Record<'parent' | 'teacher' | 'student', Role> = { parent: 'parent', teacher: 'teacher', student: 'student' };
const tourKeySchema = z.enum(['parent', 'teacher', 'student']);
const progressSchema = z.object({
  stepIndex: z.number().int().min(0).max(50),
  status: z.enum(['in_progress', 'completed', 'skipped', 'not_started']),
});

/** Merkezi panel öğreticisi ilerlemesi: üç panel için tek uç nokta. */
@ApiTags('onboarding')
@Controller('onboarding')
export class OnboardingController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async list(@CurrentUser() user: AuthUser) {
    const rows = await this.prisma.onboardingProgress.findMany({ where: { userId: user.id } });
    const available = (Object.keys(TOUR_ROLE) as (keyof typeof TOUR_ROLE)[]).filter((k) => user.roles.includes(TOUR_ROLE[k]));
    return {
      items: available.map((tourKey) => {
        const r = rows.find((x) => x.tourKey === tourKey);
        return { tourKey, stepIndex: r?.stepIndex ?? 0, status: r?.status ?? 'not_started', completedSteps: r?.completedSteps ?? [] };
      }),
    };
  }

  @Put(':tourKey')
  async save(@CurrentUser() user: AuthUser, @Param('tourKey', new ZodPipe(tourKeySchema)) tourKey: z.infer<typeof tourKeySchema>, @Body(new ZodPipe(progressSchema)) body: z.infer<typeof progressSchema>) {
    if (!user.roles.includes(TOUR_ROLE[tourKey])) throw Errors.forbidden('Bu öğretici hesabınızın türüne uygun değil.');
    const existing = await this.prisma.onboardingProgress.findUnique({ where: { userId_tourKey: { userId: user.id, tourKey } } });
    const completed = new Set(existing?.completedSteps ?? []);
    for (let i = 0; i < body.stepIndex; i++) completed.add(i);
    if (body.status === 'completed') completed.add(body.stepIndex);
    if (body.status === 'not_started') completed.clear();
    const data = { stepIndex: body.stepIndex, status: body.status, completedSteps: [...completed].sort((a, b) => a - b) };
    const r = await this.prisma.onboardingProgress.upsert({
      where: { userId_tourKey: { userId: user.id, tourKey } },
      update: data,
      create: { userId: user.id, tourKey, ...data },
    });
    return { tourKey, stepIndex: r.stepIndex, status: r.status, completedSteps: r.completedSteps };
  }
}
