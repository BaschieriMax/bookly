import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiClient } from '@/services/apiClient'
import { useActiveTenantStore } from '@/stores/activeTenantStore'
import type { Closure, CreateClosureRequest, CreatedClosure } from '@/types/api'
import { calendarKeys } from './calendar/calendarApi'

/** Closures of the whole business (DEC-054), owner only. */
export const closureKeys = {
  list: (tenantId: string | null) => ['admin', tenantId, 'closures'] as const,
}

export function useClosures() {
  const tenantId = useActiveTenantStore((s) => s.tenantId)
  return useQuery({
    queryKey: closureKeys.list(tenantId),
    queryFn: async () => (await apiClient.get<Closure[]>('/admin/closures')).data,
    enabled: tenantId !== null,
  })
}

/** A closure changes the list and what the calendar shows as closed. */
function useInvalidateClosures() {
  const tenantId = useActiveTenantStore((s) => s.tenantId)
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: closureKeys.list(tenantId) }),
      queryClient.invalidateQueries({ queryKey: calendarKeys.all(tenantId) }),
    ])
}

export function useAddClosure() {
  const invalidate = useInvalidateClosures()
  return useMutation({
    mutationFn: async (body: CreateClosureRequest) =>
      (await apiClient.post<CreatedClosure>('/admin/closures', body)).data,
    onSettled: invalidate,
  })
}

export function useDeleteClosure() {
  const invalidate = useInvalidateClosures()
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/admin/closures/${id}`)
    },
    onSettled: invalidate,
  })
}
