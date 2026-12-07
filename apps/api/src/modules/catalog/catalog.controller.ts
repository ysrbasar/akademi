import { Controller, Get, Header } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { EXAM_GOAL_LABELS, EXAM_GOALS } from '@odak/shared';
import { Public } from '../../common/decorators/auth.decorators';
import { PrismaService } from '../../infrastructure/database/prisma.service';

@ApiTags('catalog')
@Controller('catalog')
export class CatalogController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get()
  @Header('Cache-Control', 'public, max-age=300, stale-while-revalidate=600')
  async catalog() {
    const [categories, gradeLevels] = await Promise.all([
      this.prisma.category.findMany({
        where: { isActive: true },
        orderBy: { sortOrder: 'asc' },
        select: {
          id: true, slug: true, name: true,
          subjects: { where: { isActive: true }, orderBy: { sortOrder: 'asc' }, select: { id: true, slug: true, name: true } },
        },
      }),
      this.prisma.gradeLevel.findMany({ orderBy: { sortOrder: 'asc' } }),
    ]);
    return {
      categories,
      gradeLevels,
      examGoals: EXAM_GOALS.map((code) => ({ code, name: EXAM_GOAL_LABELS[code] })),
    };
  }
}
