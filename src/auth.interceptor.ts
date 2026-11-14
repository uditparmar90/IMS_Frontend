import { isPlatformBrowser } from '@angular/common';
import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject, PLATFORM_ID } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { AuthService } from './app/auth.service';

/** Login/registration must not trigger the "session expired" redirect on 401. */
const AUTH_ENDPOINT = /\/api\/Authorize\/(login|AddNewUser)(?:[/?]|$)/i;

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const platformId = inject(PLATFORM_ID);
  const auth = inject(AuthService);

  if (!isPlatformBrowser(platformId)) {
    return next(req);
  }

  const isAuthRequest = AUTH_ENDPOINT.test(req.url);
  const token = auth.getToken();

  if (!isAuthRequest && token !== null) {
    if (auth.isExpired(token)) {
      auth.expireSession();
      return throwError(
        () =>
          new HttpErrorResponse({
            status: 401,
            statusText: 'Session expired',
            url: req.url,
          }),
      );
    }

    req = req.clone({
      withCredentials: true,
      setHeaders: { Authorization: `Bearer ${token}` },
    });
  }

  return next(req).pipe(
    catchError((error: unknown) => {
      // The API rejected the token (expired/revoked) — end the session cleanly.
      if (error instanceof HttpErrorResponse && error.status === 401 && !isAuthRequest) {
        auth.expireSession();
      }
      return throwError(() => error);
    }),
  );
};
