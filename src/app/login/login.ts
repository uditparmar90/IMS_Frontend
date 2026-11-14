import { afterNextRender, ChangeDetectorRef, Component, inject, OnInit } from '@angular/core';
import { FormBuilder, Validators, ReactiveFormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLinkWithHref, Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { AuthService } from '../auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLinkWithHref],
  templateUrl: './login.html',
  styleUrls: ['./login.css'],
})
export class LoginComponent implements OnInit {
  autoUsername: string | null = null;
  autoPassword: string | null = null;
  isLoading: boolean = false;
  errorMessage: string = '';
  sessionMessage: string = '';

  private returnUrl = '/ProductMapBtn';

  constructor() {
    afterNextRender(() => {
      this.autoUsername = window.localStorage.getItem('IMSUsername');
      this.autoPassword = window.localStorage.getItem('IMSPassword');
      if (this.autoUsername && this.autoPassword) {
        this.loginForm.patchValue({
          email: this.autoUsername,
          password: this.autoPassword,
        });
      }
    });
  }

  // 1. Dependency Injection
  private http = inject(HttpClient);
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private auth = inject(AuthService);
  private cd = inject(ChangeDetectorRef);

  // 2. API URL
  private apiUrl = '/api/Authorize/login';

  // 3. Login Function
  loginForm = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
  });

  ngOnInit(): void {
    const reason = this.route.snapshot.queryParamMap.get('reason');
    if (reason === 'expired') {
      this.sessionMessage = 'Your session has expired. Please sign in again.';
    }

    // Only allow in-app paths so the login page cannot be used as an open redirect.
    const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
    if (returnUrl && returnUrl.startsWith('/') && !returnUrl.startsWith('//')) {
      this.returnUrl = returnUrl;
    }
  }

  onSubmit() {
    if (!this.loginForm.valid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    this.isLoading = true;
    this.errorMessage = '';
    this.sessionMessage = '';

    const credentials = this.loginForm.value;
    localStorage.setItem('IMSUsername', credentials.email || '');
    localStorage.setItem('IMSPassword', credentials.password || '');

    //http call
    this.http.post<{ token?: string }>(this.apiUrl, credentials).subscribe({
      next: (response) => {
        this.isLoading = false;

        if (!response?.token) {
          this.errorMessage = 'The server did not return a session token. Please try again.';
          this.cd.detectChanges();
          return;
        }

        this.auth.setSession(response.token);
        void this.router.navigateByUrl(this.returnUrl);
      },
      error: (error) => {
        this.isLoading = false;
        this.errorMessage = 'Please check email and password and try again.';
        if (error.status === 401) {
          this.errorMessage = 'Unauthorized: Invalid email or password.';
        } else {
          this.errorMessage =
            'Sorry we are experiencing technical difficulties. Please try again later.';
        }
        this.cd.detectChanges();
      },
    });
  }
}
