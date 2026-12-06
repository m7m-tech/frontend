import React, { useEffect, useState } from "react";
import { Layers } from "lucide-react";
import useResource from "../../hooks/useResource";
import useMutation from "../../hooks/useMutation";
import { BATCH_OPEN, cancelBatch, getBatch, rememberedBatchFor } from "../../services/batchService";
import { Button, Card } from "../ui/kit";
import { ConfirmDialog } from "../ui/Modal";
import BatchRouteMap, { routeSummary } from "./BatchRouteMap";

const REFRESH_MS = 20000;

/**
 * The batch an order belongs to (GET /batches/:id), if any. The id comes
 * from the order itself when the API sends it, else from the batches this
 * browser created. Re-read every 20 s while the driver hasn't answered.
 */
export function useOrderBatch(order) {
  const remembered = order ? rememberedBatchFor(order.id) : null;
  const id = order?.batchId || remembered?.id || null;
  const res = useResource(id ? `batch:${id}` : null, () => getBatch(id), { staleTime: REFRESH_MS });
  const batch = res.data || null;
  const open = Boolean(batch && BATCH_OPEN.includes(batch.status));
  const { refetch } = res;
  useEffect(() => {
    if (!id || (batch && !BATCH_OPEN.includes(batch.status))) return undefined;
    const t = setInterval(() => document.visibilityState === "visible" && refetch(), REFRESH_MS);
    return () => clearInterval(t);
  }, [id, batch, refetch]);
  return { batch, open, driverName: remembered?.driverName || null, error: res.error };
}

const COPY = {
  OFFERED: (n, who) => ({ title: `Sent with ${n - 1} other order${n - 1 === 1 ? "" : "s"}`, text: `Waiting for ${who} to accept the whole batch. They accept or decline all ${n} orders together.` }),
  ACCEPTED: (n, who) => ({ title: `${who} accepted all ${n} orders`, text: "They'll pick them up together and start the run from your shop." }),
  STARTED: (n) => ({ title: `On the way with ${n} orders`, text: "The driver is delivering this batch now." }),
  REJECTED: (n, who, reason) => ({ title: "The driver declined the batch", text: `${who} didn't take these ${n} orders${reason ? ` (“${reason}”)` : ""}. They're waiting again, so you can pick another driver.` }),
};

const BatchCard = ({ order, info }) => {
  const { batch, driverName } = info;
  const [confirm, setConfirm] = useState(false);
  const cancel = useMutation(cancelBatch, { invalidates: ["batch:", "order"] });
  if (!batch || !COPY[batch.status]) return null;
  if (batch.status === "REJECTED" && order.status !== "PENDING") return null;

  const n = batch.orderIds.length || 1;
  const who = driverName && driverName !== "Driver" ? driverName : "the driver";
  const copy = COPY[batch.status](n, who.charAt(0).toUpperCase() + who.slice(1), batch.rejectReason);
  const canCancel = BATCH_OPEN.includes(batch.status);

  return (
    <Card className="p-4">
      <div className="flex items-start gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-soft">
          <Layers size={16} aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-semibold">{copy.title}</p>
          <p className="mt-0.5 text-xs text-gray">{copy.text}</p>
          {batch.route && batch.status !== "REJECTED" && <p className="mt-1 text-xs text-black/80">{routeSummary(batch.route, batch.route.stops.length || n)}</p>}
        </div>
      </div>
      {batch.route && batch.status !== "REJECTED" && batch.status !== "STARTED" && <BatchRouteMap route={batch.route} highlightOrderId={order.id} className="mt-3 h-[180px]" />}
      {canCancel && (
        <Button size="sm" variant="danger-outline" className="mt-3" onClick={() => setConfirm(true)}>
          Cancel batch
        </Button>
      )}
      <ConfirmDialog
        open={confirm}
        onClose={() => {
          cancel.resetError();
          setConfirm(false);
        }}
        onConfirm={async () => {
          const res = await cancel.mutate(batch.id);
          if (res.ok) setConfirm(false);
        }}
        title="Cancel this batch?"
        cancelLabel="Keep batch"
        confirmLabel="Cancel batch"
        pending={cancel.pending}
        error={cancel.error}
      >
        <p>
          All {n} orders go back to waiting and the offer is withdrawn from the driver. You can send them again to any driver.
        </p>
      </ConfirmDialog>
    </Card>
  );
};

export default BatchCard;
