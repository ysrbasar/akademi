import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { TeachersModule } from '../teachers/teachers.module';

@Module({ imports: [TeachersModule], controllers: [AuthController], providers: [AuthService], exports: [AuthService] })
export class AuthModule {}
