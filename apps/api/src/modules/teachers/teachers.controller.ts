import { Body, Controller, Get, Param, Put, Query, Req } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { EXAM_GOALS, GRADE_LEVEL_CODES, teacherBasicProfileSchema, teacherSearchSchema, type TeacherBasicProfileInput, type TeacherSearchInput } from '@odak/shared';
import { CurrentUser, Public, Roles } from '../../common/decorators/auth.decorators';
import { ZodPipe } from '../../common/pipes/zod.pipe';
import type { AppRequest, AuthUser } from '../../common/request-context';
import { TeachersService } from './teachers.service';

const teachingSchema = z.object({
  subjectIds: z.array(z.uuid()).max(15, 'En fazla 15 ders seçebilirsiniz.'),
  gradeLevels: z.array(z.enum(GRADE_LEVEL_CODES)).max(GRADE_LEVEL_CODES.length),
  examGoals: z.array(z.enum(EXAM_GOALS)).max(EXAM_GOALS.length),
});
const slugSchema = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(80);

@ApiTags('teachers')
@Controller('teachers')
export class TeachersController {
  constructor(private readonly teachers: TeachersService) {}

  @Public()
  @Get()
  search(@Query(new ZodPipe(teacherSearchSchema)) query: TeacherSearchInput) {
    return this.teachers.search(query);
  }

  @Roles('teacher')
  @Get('me/profile')
  me(@CurrentUser() user: AuthUser) {
    return this.teachers.getOwnProfile(user.id);
  }

  @Roles('teacher')
  @Put('me/profile')
  update(@CurrentUser() user: AuthUser, @Body(new ZodPipe(teacherBasicProfileSchema)) body: TeacherBasicProfileInput, @Req() req: AppRequest) {
    return this.teachers.updateOwnProfile(user.id, body, req);
  }

  @Roles('teacher')
  @Put('me/teaching')
  teaching(@CurrentUser() user: AuthUser, @Body(new ZodPipe(teachingSchema)) body: z.infer<typeof teachingSchema>, @Req() req: AppRequest) {
    return this.teachers.setOwnTeaching(user.id, body, req);
  }

  @Public()
  @Get(':slug')
  profile(@Param('slug', new ZodPipe(slugSchema)) slug: string) {
    return this.teachers.publicProfile(slug);
  }
}
