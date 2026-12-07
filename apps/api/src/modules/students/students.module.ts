import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ParentStudentsController, StudentsController } from './students.controller';
import { StudentsService } from './students.service';

@Module({ imports: [AuthModule], controllers: [ParentStudentsController, StudentsController], providers: [StudentsService] })
export class StudentsModule {}
