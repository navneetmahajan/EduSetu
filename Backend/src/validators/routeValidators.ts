import { z } from 'zod';

export const createSchema = z.object({
    starting_point: z.string().min(1, "Starting point is required").trim(),
    ending_point: z.string().min(1, "Ending point is required").trim(),
    route_distance: z.coerce.number().positive("Distance must be positive"),
    route_distance_in: z.string().min(1, "Distance unit is required").trim(), // e.g. "km", "miles"
});

export const updateSchema = z.object({
    starting_point: z.string().min(1).trim().optional(),
    ending_point: z.string().min(1).trim().optional(),
    route_distance: z.coerce.number().positive().optional(),
    route_distance_in: z.string().min(1).trim().optional(),
});

export const listSchema = z.object({
    starting_point: z.string().optional(),
    ending_point: z.string().optional(),
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().optional(),
});

export type CreateRouteInput = z.infer<typeof createSchema>;
export type UpdateRouteInput = z.infer<typeof updateSchema>;
