import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  addAdminOrderShipmentEvent,
  cancelAdminOrder,
  confirmAdminOrderRefund,
  getAdminOrderDetail,
  getAdminOrders,
  transitionAdminOrder,
  upsertAdminOrderShipment,
} from "../../services/admin.service";
import type {
  AdminOrderQueryParams,
  OrderCancelPayload,
  OrderTransitionPayload,
  RefundConfirmPayload,
  ShipmentEventPayload,
  ShipmentUpsertPayload,
} from "../../types/admin.types";

export function useAdminOrders(params: AdminOrderQueryParams = {}) {
  return useQuery({
    queryKey: ["admin", "orders", params],
    queryFn: () => getAdminOrders(params),
  });
}

export function useAdminOrderDetail(orderNumber: string | null) {
  return useQuery({
    queryKey: ["admin", "orders", "detail", orderNumber],
    queryFn: () => getAdminOrderDetail(orderNumber as string),
    enabled: Boolean(orderNumber),
  });
}

export function useAdminOrderMutations() {
  const queryClient = useQueryClient();

  const invalidate = (orderNumber?: string) => {
    void queryClient.invalidateQueries({ queryKey: ["admin", "orders"] });
    void queryClient.invalidateQueries({ queryKey: ["admin", "dashboard"] });
    void queryClient.invalidateQueries({ queryKey: ["admin", "inventory"] });
    if (orderNumber) {
      void queryClient.invalidateQueries({
        queryKey: ["admin", "orders", "detail", orderNumber],
      });
    }
  };

  const transitionMutation = useMutation({
    mutationFn: ({
      orderNumber,
      payload,
    }: {
      orderNumber: string;
      payload: OrderTransitionPayload;
    }) => transitionAdminOrder(orderNumber, payload),
    onSuccess: (_, vars) => invalidate(vars.orderNumber),
  });

  const cancelMutation = useMutation({
    mutationFn: ({
      orderNumber,
      payload,
    }: {
      orderNumber: string;
      payload: OrderCancelPayload;
    }) => cancelAdminOrder(orderNumber, payload),
    onSuccess: (_, vars) => invalidate(vars.orderNumber),
  });

  const shipmentMutation = useMutation({
    mutationFn: ({
      orderNumber,
      payload,
    }: {
      orderNumber: string;
      payload: ShipmentUpsertPayload;
    }) => upsertAdminOrderShipment(orderNumber, payload),
    onSuccess: (_, vars) => invalidate(vars.orderNumber),
  });

  const shipmentEventMutation = useMutation({
    mutationFn: ({
      orderNumber,
      payload,
    }: {
      orderNumber: string;
      payload: ShipmentEventPayload;
    }) => addAdminOrderShipmentEvent(orderNumber, payload),
    onSuccess: (_, vars) => invalidate(vars.orderNumber),
  });

  const refundConfirmMutation = useMutation({
    mutationFn: ({
      orderNumber,
      payload,
    }: {
      orderNumber: string;
      payload: RefundConfirmPayload;
    }) => confirmAdminOrderRefund(orderNumber, payload),
    onSuccess: (_, vars) => invalidate(vars.orderNumber),
  });

  return {
    transitionMutation,
    cancelMutation,
    shipmentMutation,
    shipmentEventMutation,
    refundConfirmMutation,
  };
}
