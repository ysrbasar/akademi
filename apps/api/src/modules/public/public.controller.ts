import { Controller, Get, Header } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/decorators/auth.decorators';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { TeachersService } from '../teachers/teachers.service';
import { publicDisplayName } from '../teachers/ranking';

@ApiTags('public')
@Controller('public')
export class PublicController {
  constructor(private readonly prisma: PrismaService, private readonly teachers: TeachersService) {}

  /** Ana sayfa verisi: öne çıkan öğretmenler (şeffaf sıralama puanına göre) ve popüler dersler. */
  @Public()
  @Get('home')
  @Header('Cache-Control', 'public, max-age=60, stale-while-revalidate=300')
  async home() {
    const [featured, publishedTeachers, popular, reviews] = await Promise.all([
      this.teachers.featured(6),
      this.prisma.teacherProfile.count({ where: { isPublished: true } }),
      this.prisma.subject.findMany({
        where: { isActive: true },
        select: { slug: true, name: true, _count: { select: { teachers: { where: { teacher: { isPublished: true } } } } } },
        orderBy: { sortOrder: 'asc' },
      }),
      // Yalnızca tamamlanmış derse bağlı, yayınlanmış gerçek değerlendirmeler.
      this.prisma.review.findMany({
        where: { status: 'published', rating: { gte: 4 }, comment: { not: null }, teacher: { isPublished: true } },
        orderBy: { createdAt: 'desc' },
        take: 6,
        select: {
          id: true, rating: true, comment: true, createdAt: true,
          teacher: { select: { slug: true, user: { select: { firstName: true, lastName: true } } } },
          student: { select: { gradeLevel: { select: { name: true } } } },
        },
      }),
    ]);
    return {
      featuredTeachers: featured,
      stats: { publishedTeachers },
      popularSubjects: popular
        .map((s) => ({ slug: s.slug, name: s.name, teacherCount: s._count.teachers }))
        .sort((a, b) => b.teacherCount - a.teacherCount)
        .slice(0, 12),
      latestReviews: reviews.map((r) => ({
        id: r.id,
        rating: r.rating,
        comment: r.comment!,
        createdAt: r.createdAt,
        teacherSlug: r.teacher.slug,
        teacherName: publicDisplayName(r.teacher.user.firstName, r.teacher.user.lastName),
        studentGrade: r.student.gradeLevel.name,
      })),
    };
  }
}
