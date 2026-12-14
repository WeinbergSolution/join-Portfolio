import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { SupabaseService } from '@core/supabase/supabase.service';
import type { Contact } from '@features/contacts/contacts.service';
import { type Session, type User, type AuthError, type AuthTokenResponsePassword } from '@supabase/supabase-js';

@Injectable({ providedIn: 'root' })
export class AuthService {
    private supabase = inject(SupabaseService).client;
    private router = inject(Router);

    private session = signal<Session | null>(null);
    readonly user = computed<User | null>(() => this.session()?.user ?? null);
    readonly isLoggedIn = computed<boolean>(() => this.session() !== null);

    private readonly ready: Promise<void>;

    readonly displayName = computed<string>(() => {
        const user = this.user();

        if (!user || user.is_anonymous) {
            return 'Guest';
        }

        return user.user_metadata['name'] || user.email || 'User';
    });

    constructor() {
        this.ready = this.supabase.auth.getSession().then(({ data }) => {
            this.session.set(data.session);
        });
        this.supabase.auth.onAuthStateChange((_event, session) => this.session.set(session));
    }

    whenReady(): Promise<void> {
        return this.ready;
    }

    signIn(email: string, password: string): Promise<AuthTokenResponsePassword> {
        return this.supabase.auth.signInWithPassword({ email, password });
    }

    signInAsGuest() {
        return this.supabase.auth.signInAnonymously();
    }

    async signUp(email: string, password: string, name: string): Promise<Session | null> {
        const { data, error } = await this.supabase.auth.signUp({
            email,
            password,
            options: { data: { name }, emailRedirectTo: document.baseURI }
        });

        if (error) {
            throw error;
        }

        return data.session;
    }

    async signOut(): Promise<{ error: AuthError | null }> {
        const result = await this.supabase.auth.signOut();

        await this.router.navigateByUrl('/auth/sign-in');

        return result;
    }

    getUserContact(): Contact {
        const user = this.user();

        let contact: Contact;

        if (!user || user.is_anonymous) {
            contact = {
                name: 'Guest',
                mail: '',
                phone: ''
            };
            return contact;
        }
        contact = {
            name: this.displayName(),
            mail: String(user.email),
            phone: user.user_metadata['phone'] ?? ''
        };

        return contact;
    }

    async updateUserContact(payload: Contact): Promise<void> {
        const user = this.user();

        if (!user) {
            throw new Error('No user logged in');
        }

        const { error } = await this.supabase.auth.updateUser({
            email: payload.mail,
            data: { name: payload.name, phone: payload.phone }
        });

        if (error) {
            throw error;
        }
    }
}
