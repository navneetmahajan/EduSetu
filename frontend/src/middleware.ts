import { NextRequest, NextResponse } from 'next/server';

const PUBLIC_PAGES = ['/login', '/register'];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isPublicPage = PUBLIC_PAGES.some((p) => pathname.startsWith(p));

  const hasAuthHint = request.cookies.get('edusetu-auth-hint')?.value;

  if (hasAuthHint && isPublicPage) {
    return NextResponse.redirect(new URL('/', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico|icons).*)'],
};
