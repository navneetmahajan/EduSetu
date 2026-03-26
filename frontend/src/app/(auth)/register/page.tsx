'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2, Phone, Lock, Mail, UserIcon, GraduationCap } from 'lucide-react';
import { registerSchema, type RegisterFormData } from '@/lib/validators/auth';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';

export default function RegisterPage() {
  const { register: registerUser, isRegisterLoading } = useAuth();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema) as any,
    defaultValues: {
      first_name: '',
      last_name: '',
      email: '',
      country_code: '+91',
      mobile_number: '',
      password: '',
      confirm_password: '',
    },
  });

  return (
    <div className="flex min-h-screen items-center justify-center bg-es-neutral-50 px-4 py-8">
      <div className="w-full max-w-md">
        {/* Logo / Brand */}
        <div className="mb-8 flex flex-col items-center gap-3">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-es-primary-800">
            <GraduationCap className="h-8 w-8 text-white" />
          </div>
          <div className="text-center">
            <h1 className="text-2xl font-bold text-es-neutral-900">EduSetu</h1>
            <p className="mt-1 text-sm text-es-neutral-500">School Management Platform</p>
          </div>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Create your account</CardTitle>
            <CardDescription>Fill in your details to get started</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit((data) => registerUser(data))} className="space-y-4">
              {/* Name Row */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="first_name">First Name</Label>
                  <div className="relative">
                    <UserIcon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-es-neutral-400" />
                    <Input
                      id="first_name"
                      placeholder="First name"
                      {...register('first_name')}
                      className="h-10 pl-9"
                      aria-invalid={!!errors.first_name}
                    />
                  </div>
                  {errors.first_name && (
                    <p className="text-xs text-es-danger-700">{errors.first_name.message}</p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="last_name">Last Name</Label>
                  <Input
                    id="last_name"
                    placeholder="Last name"
                    {...register('last_name')}
                    className="h-10"
                  />
                </div>
              </div>

              {/* Email */}
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-es-neutral-400" />
                  <Input
                    id="email"
                    type="email"
                    placeholder="you@example.com"
                    {...register('email')}
                    className="h-10 pl-9"
                    aria-invalid={!!errors.email}
                  />
                </div>
                {errors.email && (
                  <p className="text-xs text-es-danger-700">{errors.email.message}</p>
                )}
              </div>

              {/* Mobile Number */}
              <div className="space-y-2">
                <Label htmlFor="mobile_number">Mobile Number</Label>
                <div className="flex gap-2">
                  <select
                    id="country_code"
                    {...register('country_code')}
                    className="h-10 w-28 rounded-lg border border-input bg-transparent px-2 text-sm"
                  >
                    <option value="+91">🇮🇳 +91</option>
                    <option value="+1">🇺🇸 +1</option>
                    <option value="+44">🇬🇧 +44</option>
                    <option value="+61">🇦🇺 +61</option>
                    <option value="+971">🇦🇪 +971</option>
                    <option value="+65">🇸🇬 +65</option>
                    <option value="+60">🇲🇾 +60</option>
                    <option value="+977">🇳🇵 +977</option>
                    <option value="+94">🇱🇰 +94</option>
                    <option value="+880">🇧🇩 +880</option>
                  </select>
                  <div className="relative flex-1">
                    <Phone className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-es-neutral-400" />
                    <Input
                      id="mobile_number"
                      type="tel"
                      placeholder="9876543210"
                      {...register('mobile_number')}
                      className="h-10 pl-9"
                      aria-invalid={!!errors.mobile_number}
                    />
                  </div>
                </div>
                {errors.mobile_number && (
                  <p className="text-xs text-es-danger-700">{errors.mobile_number.message}</p>
                )}
              </div>

              {/* Password */}
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-es-neutral-400" />
                  <Input
                    id="password"
                    type="password"
                    placeholder="Min. 8 characters"
                    {...register('password')}
                    className="h-10 pl-9"
                    aria-invalid={!!errors.password}
                  />
                </div>
                {errors.password && (
                  <p className="text-xs text-es-danger-700">{errors.password.message}</p>
                )}
              </div>

              {/* Confirm Password */}
              <div className="space-y-2">
                <Label htmlFor="confirm_password">Confirm Password</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-es-neutral-400" />
                  <Input
                    id="confirm_password"
                    type="password"
                    placeholder="Re-enter password"
                    {...register('confirm_password')}
                    className="h-10 pl-9"
                    aria-invalid={!!errors.confirm_password}
                  />
                </div>
                {errors.confirm_password && (
                  <p className="text-xs text-es-danger-700">{errors.confirm_password.message}</p>
                )}
              </div>

              <Button
                type="submit"
                disabled={isRegisterLoading}
                className="h-10 w-full bg-es-primary-800 text-white hover:bg-es-primary-700"
                size="lg"
              >
                {isRegisterLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Creating account...
                  </>
                ) : (
                  'Create account'
                )}
              </Button>
            </form>
          </CardContent>
        </Card>

        <p className="mt-6 text-center text-sm text-es-neutral-500">
          Already have an account?{' '}
          <a href="/login" className="font-medium text-es-primary-700 hover:text-es-primary-800">
            Sign in
          </a>
        </p>
      </div>
    </div>
  );
}
