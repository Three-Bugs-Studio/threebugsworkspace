import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PlanChoice } from '@threebugs/types';
import { api } from '@/lib/api';

/** Right after a payment Paddle needs a moment to tell our server. */
export const useBilling = (isWaiting: boolean) =>
  useQuery({
    queryKey: ['billing'],
    queryFn: api.billing.get,
    refetchInterval: ({ state }) => (isWaiting && state.data?.status !== 'active' ? 3000 : false),
  });

export const useInvoices = () => useQuery({ queryKey: ['billing', 'invoices'], queryFn: api.billing.invoices });

/** What a plan costs. The amount depends on the day, so it is never taken from an earlier visit. */
export const usePreview = (choice: PlanChoice) =>
  useQuery({
    queryKey: ['billing', 'preview', choice],
    queryFn: () => api.billing.preview(choice),
    gcTime: 0,
    placeholderData: keepPreviousData,
  });

const openPage = ({ url }: { url: string }) => window.location.assign(url);

export const useCheckout = () => useMutation({ mutationFn: api.billing.checkout, onSuccess: openPage });

export const usePortal = () => useMutation({ mutationFn: api.billing.portal, onSuccess: openPage });

/** The browser saves the file and stays on the page. */
export const useInvoicePdf = () => useMutation({ mutationFn: api.billing.invoicePdf, onSuccess: openPage });

/** Another plan opens or closes pages everywhere, so everything is loaded again. */
export function useChangePlan() {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: api.billing.changePlan, onSuccess: () => queryClient.invalidateQueries() });
}

export function useAddCoupon() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: api.billing.addCoupon,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['billing'] }),
  });
}
