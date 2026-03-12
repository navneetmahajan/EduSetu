/**
 * Common type definitions used across the application
 */

// ============================================
// API Response Types
// ============================================

export interface ApiResponse<T = unknown> {
    success: boolean;
    status: number;
    message: string;
    data?: T;
}
// ============================================
// Query Parameter Types
// ============================================

/** Makes specified keys required */
export type RequireKeys<T, K extends keyof T> = T & Required<Pick<T, K>>;

/** Makes all properties optional recursively */
export type DeepPartial<T> = {
    [P in keyof T]?: T[P] extends object ? DeepPartial<T[P]> : T[P];
};

/** Extract the resolved type from a Promise */
export type Awaited<T> = T extends Promise<infer U> ? U : T;
