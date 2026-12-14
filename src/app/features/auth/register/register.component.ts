import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { isAuthError } from '@supabase/supabase-js';
import { AuthService } from '@core/auth/auth.service';
import { CardDirective } from '@shared/directives/card.directive';
import { controlErrorMessage } from '@shared/forms/control-error-message';
import { passwordMatchValidator } from '@shared/forms/password-match.validator';
import { ToastService } from '@shared/services/toast.service';
import { ButtonComponent } from '@shared/ui/button/button.component';
import { InputComponent } from '@shared/ui/forms/input/input.component';
import { CheckboxComponent } from '@shared/ui/forms/checkbox/checkbox.component';
import { LinkComponent } from '@shared/ui/link/link.component';
import { IconComponent } from '@shared/ui/icon/icon.component';

@Component({
    selector: 'auth-register',
    imports: [
        CardDirective,
        InputComponent,
        ReactiveFormsModule,
        ButtonComponent,
        CheckboxComponent,
        LinkComponent,
        IconComponent
    ],
    templateUrl: './register.component.html',
    styleUrl: './register.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class RegisterComponent {
    private fb = inject(FormBuilder);
    private auth = inject(AuthService);
    private router = inject(Router);

    loading = signal<boolean>(false);
    error = signal<string | null>(null);
    toast = inject(ToastService);

    registerForm = this.fb.group(
        {
            name: ['', [Validators.required, Validators.minLength(4)]],
            email: ['', [Validators.required, Validators.email]],
            password: ['', [Validators.required, Validators.minLength(6)]],
            confirmPassword: ['', Validators.required],
            acceptTos: [false, Validators.requiredTrue]
        },
        { validators: passwordMatchValidator() }
    );

    protected nameError = controlErrorMessage(this.registerForm.controls.name, {
        required: 'Name is required',
        minlength: 'Must be at least 4 characters'
    });

    protected emailError = controlErrorMessage(this.registerForm.controls.email, {
        required: 'Email is required',
        email: 'Please enter a valid email address'
    });

    protected passwordError = controlErrorMessage(this.registerForm.controls.password, {
        required: 'Password is required',
        minlength: 'Must be at least 6 characters'
    });

    private confirmFieldError = controlErrorMessage(this.registerForm.controls.confirmPassword, {
        required: 'Please confirm your password'
    });

    protected acceptTosError = controlErrorMessage(this.registerForm.controls.acceptTos, {
        required: 'Please accept the Privacy Policy'
    });

    private formStatus = toSignal(this.registerForm.statusChanges, {
        initialValue: this.registerForm.status
    });

    protected passwordConfirmError = computed(() => {
        const fieldErr = this.confirmFieldError();

        if (fieldErr) {
            return fieldErr;
        }

        this.formStatus();

        if (this.registerForm.controls.confirmPassword.touched && this.registerForm.errors?.['passwordMismatch']) {
            return 'Passwords do not match';
        }

        return '';
    });

    async onSubmit(): Promise<void> {
        this.registerForm.markAllAsTouched();

        if (this.registerForm.invalid || this.loading()) {
            return;
        }

        this.loading.set(true);
        this.error.set(null);

        try {
            const { name, email, password } = this.registerForm.getRawValue();
            const session = await this.auth.signUp(email!.trim(), password!, name!.trim());
            if (session) {
                this.toast.show('You signed up successfully.');
                await this.router.navigateByUrl('/summary');
            } else {
                this.toast.show('Check your email to confirm your account.');
                await this.router.navigateByUrl('/auth/sign-in');
            }
        } catch (error) {
            const code = isAuthError(error) ? error.code : undefined;
            const messages: Record<string, string> = {
                email_address_not_authorized: 'The service cannot send a confirmation email to this address.',
                over_email_send_rate_limit: 'Too many confirmation emails sent. Please try again later.',
                user_already_exists: 'An account with this email already exists.',
                weak_password: 'Please choose a stronger password.'
            };
            this.error.set((code && messages[code]) || 'Registration failed. Please try again.');
        } finally {
            this.loading.set(false);
        }
    }
}
