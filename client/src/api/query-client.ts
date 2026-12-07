import { QueryClient } from "@tanstack/react-query";

/**
 * Shared client. Fridge data stays stale immediately so an invalidate after upload shows up.
 * Catalog overrides `staleTime` in its hook. No persistence.
 *
 * @returns A client with one retry on queries. Mutations are not retried
 */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: import.meta.env.MODE === "test" ? false : 1,
        staleTime: 0,
      },
    },
  });
}
