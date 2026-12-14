import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { isAuthError, type AuthError, type Session } from '@supabase/supabase-js';
import { AuthService } from '@core/auth/auth.service';
import { CardDirective } from '@shared/directives/card.directive';
import { controlErrorMessage } from '@shared/forms/control-error-message';
import { ButtonComponent } from '@shared/ui/button/button.component';
import { InputComponent } from '@shared/ui/forms/input/input.component';
import { IconComponent } from '@shared/ui/icon/icon.component';

@Component({
    selector: 'auth-login',
    imports: [ReactiveFormsModule, CardDirective, InputComponent, ButtonComponent, IconComponent],
    templateUrl: './login.component.html',
    styleUrl: './login.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class LoginComponent {
    private fb = inject(FormBuilder);
    private auth = inject(AuthService);
    private router = inject(Router);

    loading = signal<boolean>(false);
    error = signal<string | null>(null);
    showPassword = signal<boolean>(false);

    logInForm = this.fb.group({
        email: ['', [Validators.required, Validators.email]],
        password: ['', [Validators.required, Validators.minLength(6)]]
    });

    protected emailError = controlErrorMessage(this.logInForm.controls.email, {
        required: 'Email is required',
        email: 'Please enter a valid email address'
    });

    protected passwordError = controlErrorMessage(this.logInForm.controls.password, {
        required: 'Password is required',
        minlength: 'Must be at least 6 characters'
    });

    async onSubmit(): Promise<void> {
        this.logInForm.markAllAsTouched();

        if (this.logInForm.invalid) {
            return;
        }

        const { email, password } = this.logInForm.getRawValue();
        await this.completeSignIn(() => this.auth.signIn(email!.trim(), password!), 'Login failed. Please try again.');
    }

    async continueAsGuest(): Promise<void> {
        await this.completeSignIn(() => this.auth.signInAsGuest(), 'Guest login is unavailable. Please try again.');
    }

    private async completeSignIn(
        signIn: () => Promise<{ data: { session: Session | null }; error: AuthError | null }>,
        fallbackMessage: string
    ): Promise<void> {
        if (this.loading()) {
            return;
        }

        this.loading.set(true);
        this.error.set(null);

        try {
            const { data, error } = await signIn();
            if (error || !data.session) {
                throw error;
            }

            await this.router.navigateByUrl('/summary');
        } catch (error) {
            const code = isAuthError(error) ? error.code : undefined;
            const messages: Record<string, string> = {
                invalid_credentials: 'Please check your email and password.',
                email_not_confirmed: 'Please confirm your email before logging in.'
            };
            this.error.set((code && messages[code]) || fallbackMessage);
        } finally {
            this.loading.set(false);
        }
    }

    togglePassword(): void {
        this.showPassword.set(!this.showPassword());
    }
}
