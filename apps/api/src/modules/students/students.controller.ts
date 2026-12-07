import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Put, Req } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { passwordSchema, studentLoginSetupSchema, studentProfileSchema, studentProfileUpdateSchema, type StudentProfileInput } from '@odak/shared';
import { CurrentUser, Roles } from '../../common/decorators/auth.decorators';
import { ZodPipe } from '../../common/pipes/zod.pipe';
import type { AppRequest, AuthUser } from '../../common/request-context';
import { StudentsService } from './students.service';

@ApiTags('parents')
@Roles('parent')
@Controller('parents/me/students')
export class ParentStudentsController {
  constructor(private readonly students: StudentsService) {}

  @Get()
  async list(@CurrentUser() user: AuthUser) {
    return { items: await this.students.listForParent(user.id) };
  }

  @Post()
  create(@CurrentUser() user: AuthUser, @Body(new ZodPipe(studentProfileSchema)) body: StudentProfileInput, @Req() req: AppRequest) {
    return this.students.create(user, body, req);
  }

  @Get(':id')
  get(@CurrentUser() user: AuthUser, @Param('id', new ParseUUIDPipe()) id: string) {
    return this.students.get(user, id);
  }

  @Patch(':id')
  update(@CurrentUser() user: AuthUser, @Param('id', new ParseUUIDPipe()) id: string, @Body(new ZodPipe(studentProfileUpdateSchema)) body: Partial<StudentProfileInput>, @Req() req: AppRequest) {
    return this.students.update(user, id, body, req);
  }

  @Delete(':id')
  async remove(@CurrentUser() user: AuthUser, @Param('id', new ParseUUIDPipe()) id: string, @Req() req: AppRequest) {
    await this.students.remove(user, id, req);
    return { ok: true };
  }

  @Post(':id/login')
  createLogin(@CurrentUser() user: AuthUser, @Param('id', new ParseUUIDPipe()) id: string, @Body(new ZodPipe(studentLoginSetupSchema)) body: { username: string; password: string }, @Req() req: AppRequest) {
    return this.students.createLogin(user, id, body, req);
  }

  @Put(':id/login/password')
  async resetPassword(@CurrentUser() user: AuthUser, @Param('id', new ParseUUIDPipe()) id: string, @Body(new ZodPipe(z.object({ password: passwordSchema }))) body: { password: string }, @Req() req: AppRequest) {
    await this.students.resetLoginPassword(user, id, body.password, req);
    return { ok: true };
  }

  @HttpCode(200)
  @Post(':id/login/disable')
  async disableLogin(@CurrentUser() user: AuthUser, @Param('id', new ParseUUIDPipe()) id: string, @Req() req: AppRequest) {
    await this.students.disableLogin(user, id, req);
    return { ok: true };
  }
}

@ApiTags('students')
@Roles('student')
@Controller('students')
export class StudentsController {
  constructor(private readonly students: StudentsService) {}

  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return this.students.me(user.id);
  }
}
