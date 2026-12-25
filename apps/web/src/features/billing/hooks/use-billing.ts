import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

/** Right after a payment Stripe needs a moment to tell our server. */
export const useBilling = (isWaiting: boolean) =>
  useQuery({
    queryKey: ['billing'],
    queryFn: api.billing.get,
    refetchInterval: ({ state }) => (isWaiting && state.data?.status !== 'active' ? 3000 : false),
  });

export const useInvoices = (isEnabled: boolean) =>
  useQuery({ queryKey: ['billing', 'invoices'], queryFn: api.billing.invoices, enabled: isEnabled });

export const usePreview = () => useMutation({ mutationFn: api.billing.preview });

const openPage = ({ url }: { url: string }) => window.location.assign(url);

export const useCheckout = () => useMutation({ mutationFn: api.billing.checkout, onSuccess: openPage });

export const usePortal = () => useMutation({ mutationFn: api.billing.portal, onSuccess: openPage });

export function useAddCoupon() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: api.billing.addCoupon,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['billing'] }),
  });
}
