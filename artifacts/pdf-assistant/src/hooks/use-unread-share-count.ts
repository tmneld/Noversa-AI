import { useGetSharedWithMe, getGetSharedWithMeQueryKey } from "@workspace/api-client-react";

export function useUnreadShareCount(): number {
  const { data } = useGetSharedWithMe({
    query: { queryKey: getGetSharedWithMeQueryKey(), refetchInterval: 30_000 },
  });
  return data?.newCount ?? 0;
}
