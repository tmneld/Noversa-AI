import { useQuery } from "@tanstack/react-query";
import { getCurrentUser, type User } from "@/lib/auth";

export function useAuth() {
  const { data: user = null, isLoading } = useQuery<User | null>({
    queryKey: ["auth", "me"],
    queryFn: getCurrentUser,
    staleTime: 60_000,
    retry: false,
  });

  return { user, loading: isLoading };
}
