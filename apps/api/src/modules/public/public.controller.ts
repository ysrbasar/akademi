import { Controller, Get, Header } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/decorators/auth.decorators';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { TeachersService } from '../teachers/teachers.service';

@ApiTags('public')
@Controller('public')
export class PublicController {
  constructor(private readonly prisma: PrismaService, private readonly teachers: TeachersService) {}

  /** Ana sayfa verisi: öne çıkan öğretmenler (şeffaf sıralama puanına göre) ve popüler dersler. */
  @Public()
  @Get('home')
  @Header('Cache-Control', 'public, max-age=60, stale-while-revalidate=300')
  async home() {
    const [featured, publishedTeachers, popular] = await Promise.all([
      this.teachers.featured(6),
      this.prisma.teacherProfile.count({ where: { isPublished: true } }),
      this.prisma.subject.findMany({
        where: { isActive: true },
        select: { slug: true, name: true, _count: { select: { teachers: { where: { teacher: { isPublished: true } } } } } },
        orderBy: { sortOrder: 'asc' },
      }),
    ]);
    return {
      featuredTeachers: featured,
      stats: { publishedTeachers },
      popularSubjects: popular
        .map((s) => ({ slug: s.slug, name: s.name, teacherCount: s._count.teachers }))
        .sort((a, b) => b.teacherCount - a.teacherCount)
        .slice(0, 12),
    };
  }
}
