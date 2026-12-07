import { Module } from '@nestjs/common';
import { TeachersModule } from '../teachers/teachers.module';
import { PublicController } from './public.controller';

@Module({ imports: [TeachersModule], controllers: [PublicController] })
export class PublicModule {}
