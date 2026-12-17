import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().email('Format email tidak valid'),
  password: z.string().min(1, 'Password wajib diisi'),
});

export type LoginFormValues = z.infer<typeof loginSchema>;

export const registerSchema = z.object({
  full_name: z.string().min(2, 'Nama lengkap minimal 2 karakter').max(150),
  email: z.string().email('Format email tidak valid').max(150),
  phone_number: z
    .string()
    .min(8, 'Nomor WhatsApp minimal 8 digit')
    .max(20, 'Nomor WhatsApp maksimal 20 digit'),
  target_exam: z.string().optional(),
  password: z.string().min(12, 'Password minimal 12 karakter').max(100),
});

export type RegisterFormValues = z.infer<typeof registerSchema>;

