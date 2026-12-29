import "server-only";

/**
 * Seam for lead alerts. No email service is connected yet, so staff find new requests
 * on the admin page. Connect a provider here; the lead is already saved at this point.
 */
export async function notifySales(lead: { reference: string; unitCode: string }) {
  console.info(`[leads] New visit request ${lead.reference}${lead.unitCode ? ` for flat ${lead.unitCode}` : ""}. No alert service is connected.`);
}
