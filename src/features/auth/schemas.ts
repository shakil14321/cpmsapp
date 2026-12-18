import { z } from 'zod';

import i18n from '@/i18n';

/**
 * Client-side form schemas. These only guard obvious input problems — the
 * backend serializers remain the authority for validation. Messages resolve
 * through i18n at validation time, so they follow the active language.
 */
export const loginSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(1, i18n.t('validation:identifierRequired')),
  password: z.string().min(1, i18n.t('validation:passwordRequired')),
});

export const forgotPasswordSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, i18n.t('validation:emailRequired'))
    .email(i18n.t('validation:invalidEmail')),
});

export const resetPasswordSchema = z
  .object({
    token: z.string().trim().min(1, i18n.t('validation:resetTokenRequired')),
    password: z
      .string()
      .min(8, i18n.t('validation:atLeast8'))
      .regex(/[a-zA-Z]/, i18n.t('validation:includeLetter')),
    confirmPassword: z.string().min(1, i18n.t('validation:confirmNewPassword')),
  })
  .refine((value) => value.password === value.confirmPassword, {
    message: i18n.t('validation:passwordsDoNotMatch'),
    path: ['confirmPassword'],
  });

export const acceptInvitationSchema = z
  .object({
    password: z
      .string()
      .min(8, i18n.t('validation:atLeast8'))
      .regex(/[a-zA-Z]/, i18n.t('validation:includeLetter')),
    confirmPassword: z.string().min(1, i18n.t('validation:confirmPassword')),
  })
  .refine((value) => value.password === value.confirmPassword, {
    message: i18n.t('validation:passwordsDoNotMatch'),
    path: ['confirmPassword'],
  });

export const profileSchema = z.object({
  fullName: z.string().trim().min(1, i18n.t('validation:fullNameRequired')),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, i18n.t('validation:currentPasswordRequired')),
    password: z
      .string()
      .min(8, i18n.t('validation:atLeast8'))
      .regex(/[a-zA-Z]/, i18n.t('validation:includeLetter')),
    confirmPassword: z.string().min(1, i18n.t('validation:confirmNewPassword')),
  })
  .refine((value) => value.password === value.confirmPassword, {
    message: i18n.t('validation:passwordsDoNotMatch'),
    path: ['confirmPassword'],
  });

export type LoginInput = z.infer<typeof loginSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type AcceptInvitationInput = z.infer<typeof acceptInvitationSchema>;
export type ProfileInput = z.infer<typeof profileSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
