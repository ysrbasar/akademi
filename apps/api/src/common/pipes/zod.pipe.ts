import { PipeTransform } from '@nestjs/common';
import type { ZodType } from 'zod';
import { Errors } from '../errors';

/** İstek gövdesini/sorgusunu Zod şemasıyla doğrular; hataları alan bazında Türkçe döner. */
export class ZodPipe<T> implements PipeTransform<unknown, T> {
  constructor(private readonly schema: ZodType<T>) {}

  transform(value: unknown): T {
    const result = this.schema.safeParse(value);
    if (result.success) return result.data;
    const fieldErrors: Record<string, string[]> = {};
    for (const issue of result.error.issues) {
      const key = issue.path.join('.') || '_';
      (fieldErrors[key] ??= []).push(issue.message);
    }
    throw Errors.validation('Lütfen işaretli alanları kontrol edin.', fieldErrors);
  }
}
