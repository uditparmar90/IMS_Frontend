import { isPlatformBrowser } from '@angular/common';
import { inject, PLATFORM_ID } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

export const authGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const platformId = inject(PLATFORM_ID);

  // During SSR there is no localStorage; let the client decide after hydration.
  if (!isPlatformBrowser(platformId)) {
    return true;
  }

  if (auth.isAuthenticated()) {
    return true;
  }

  const hadSession = auth.hasToken();
  auth.clearSession();

  return router.createUrlTree(['/'], {
    queryParams: hadSession
      ? { reason: 'expired', returnUrl: state.url }
      : { returnUrl: state.url },
  });
};
