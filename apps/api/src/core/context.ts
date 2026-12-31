import type { Database } from '@repo/db';
import type { Logger } from '@repo/logger';
import type { UserRole } from '@repo/schemas';
import type { Auth } from '../auth/auth.ts';
import type { ApiConfig } from './config.ts';

/** Signed-in panel user. */
export interface Actor {
    readonly id: string;
    readonly name: string;
    readonly email: string;
    readonly role: UserRole;
}

/** Values attached to each request. `actor` exists only under `/admin`. */
export interface AppEnv {
    Variables: { requestId: string; clientIp: string; actor: Actor };
}

/** Services shared by every route. They are injected to keep the API testable. */
export interface AppServices {
    readonly db: Database;
    readonly auth: Auth;
    readonly logger: Logger;
    readonly config: ApiConfig;
}
