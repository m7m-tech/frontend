import React, { useEffect, useState } from "react";
import { useDriverStatus, useDriverVehicle } from "../../hooks/useFleet";
import { Button, FormField, fieldClass } from "../ui/kit";
import Modal, { ConfirmDialog } from "../ui/Modal";
import { VEHICLE_TYPES, vehicleLabel } from "../../utils/roles";

// Quick reasons for a rejection; the owner can edit before sending. The
// driver sees the reason in the app (PATCH /owner/drivers/:id/status).
const REASONS = ["Vehicle not accepted", "Area not covered", "Fleet is full", "Documents incomplete"];

/** PATCH /owner/drivers/:id/status { status: "REJECTED", rejectionReason }. */
export const RejectDialog = ({ driver, onClose }) => {
  const [reason, setReason] = useState("");
  const { mutate, pending, error } = useDriverStatus();
  if (!driver) return null;
  return (
    <ConfirmDialog
      open
      onClose={onClose}
      title={`Reject ${driver.name}?`}
      cancelLabel="Keep request"
      confirmLabel="Reject"
      pending={pending || !reason.trim()}
      error={error}
      onConfirm={async () => {
        const res = await mutate({ driverId: driver.id, status: "REJECTED", rejectionReason: reason.trim() });
        if (res.ok) onClose();
      }}
    >
      <p>The driver sees this reason in the RouteX app and can apply again.</p>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {REASONS.map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => setReason(r)}
            className={`rounded-full border px-2.5 py-1 text-[11px] ${reason === r ? "border-black bg-black text-white" : "border-line text-black hover:bg-canvas"}`}
          >
            {r}
          </button>
        ))}
      </div>
      <textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why can't they join?" className={`${fieldClass} mt-3 h-auto py-2.5`} aria-label="Reason" />
    </ConfirmDialog>
  );
};

/** PATCH /owner/drivers/:id/vehicle { vehicleType, vehicleNumber }. */
export const VehicleModal = ({ driver, onClose }) => {
  const [form, setForm] = useState({ vehicleType: "CAR", vehicleNumber: "" });
  const { mutate, pending, error } = useDriverVehicle();
  useEffect(() => {
    if (driver) setForm({ vehicleType: driver.vehicleType || "CAR", vehicleNumber: driver.vehicleNumber || "" });
  }, [driver]);
  if (!driver) return null;
  return (
    <Modal
      open
      onClose={onClose}
      title={`Vehicle for ${driver.name}`}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="dark"
            disabled={pending || !form.vehicleNumber.trim()}
            onClick={async () => {
              const res = await mutate({ driverId: driver.id, vehicleType: form.vehicleType, vehicleNumber: form.vehicleNumber.trim() });
              if (res.ok) onClose();
            }}
          >
            {pending ? "Saving…" : "Save"}
          </Button>
        </>
      }
    >
      {error && <p role="alert" className="mb-3 rounded-xl bg-alert-soft px-3 py-2 text-sm text-alert">{error}</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField label="Vehicle type">
          <select className={fieldClass} value={form.vehicleType} onChange={(e) => setForm({ ...form, vehicleType: e.target.value })}>
            {VEHICLE_TYPES.map((v) => (
              <option key={v} value={v}>
                {vehicleLabel(v)}
              </option>
            ))}
          </select>
        </FormField>
        <FormField label="Plate number">
          <input className={fieldClass} value={form.vehicleNumber} onChange={(e) => setForm({ ...form, vehicleNumber: e.target.value })} placeholder="ABC-1234" />
        </FormField>
      </div>
    </Modal>
  );
};
