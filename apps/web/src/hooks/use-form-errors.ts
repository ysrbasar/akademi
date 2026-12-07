'use client';
import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import { toast } from 'sonner';
import { ApiError } from '@/lib/api';

/** API'den gelen alan hatalarını forma işler; genel hatayı bildirim olarak gösterir. */
export function applyApiError<T extends FieldValues>(err: unknown, setError?: UseFormSetError<T>): string {
  if (err instanceof ApiError) {
    if (err.fieldErrors && setError) {
      for (const [field, messages] of Object.entries(err.fieldErrors)) {
        if (messages[0]) setError(field as Path<T>, { type: 'server', message: messages[0] });
      }
    }
    toast.error(err.message);
    return err.message;
  }
  const msg = 'Beklenmeyen bir hata oluştu. Lütfen tekrar deneyin.';
  toast.error(msg);
  return msg;
}
