export const STORE_STATE = "Karnataka";

export interface GstSplit {
  taxablePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  totalGstPaise: number;
  totalPaise: number;
}

/**
 * Extracts GST split from a GST-inclusive amount in integer paise.
 * Intra-state (Karnataka) splits equally into CGST + SGST; inter-state uses IGST.
 */
export function computeInclusiveGstSplit(
  inclusivePaise: number,
  gstRateBps: number,
  customerState: string
): GstSplit {
  const safeTotal = Math.max(0, Math.round(inclusivePaise));
  const totalGstPaise = Math.round(
    (safeTotal * gstRateBps) / (10000 + gstRateBps)
  );
  const taxablePaise = safeTotal - totalGstPaise;
  const isIntraState =
    customerState.trim().toLowerCase() === STORE_STATE.toLowerCase();

  if (isIntraState) {
    const cgstPaise = Math.floor(totalGstPaise / 2);
    const sgstPaise = totalGstPaise - cgstPaise;
    return {
      taxablePaise,
      cgstPaise,
      sgstPaise,
      igstPaise: 0,
      totalGstPaise,
      totalPaise: safeTotal,
    };
  }

  return {
    taxablePaise,
    cgstPaise: 0,
    sgstPaise: 0,
    igstPaise: totalGstPaise,
    totalGstPaise,
    totalPaise: safeTotal,
  };
}

export interface PosCartLineInput {
  unitPricePaise: number;
  quantity: number;
  gstRateBps: number;
}

export interface PosTotalsResult {
  grossPaise: number;
  discountPaise: number;
  netPayablePaise: number;
  taxablePaise: number;
  gstPaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
}

/**
 * Computes POS/order totals from line items, percentage/flat discount, and customer state.
 */
export function computeOrderAndGstTotals(
  lines: PosCartLineInput[],
  discountPaise: number,
  customerState: string = STORE_STATE,
  shippingPaise = 0
): PosTotalsResult {
  const grossPaise = lines.reduce(
    (sum, l) => sum + Math.round(l.unitPricePaise) * Math.max(1, Math.round(l.quantity)),
    0
  );
  const safeDiscount = Math.min(grossPaise, Math.max(0, Math.round(discountPaise)));
  const discountedMerchPaise = Math.max(0, grossPaise - safeDiscount);

  let gstTotal = 0;
  for (const line of lines) {
    const lineTotal = Math.round(line.unitPricePaise) * Math.max(1, Math.round(line.quantity));
    const prorated =
      grossPaise > 0
        ? Math.round((lineTotal / grossPaise) * discountedMerchPaise)
        : 0;
    gstTotal += Math.round((prorated * line.gstRateBps) / (10000 + line.gstRateBps));
  }

  const isIntra =
    customerState.trim().toLowerCase() === STORE_STATE.toLowerCase();
  const cgstPaise = isIntra ? Math.floor(gstTotal / 2) : 0;
  const sgstPaise = isIntra ? gstTotal - cgstPaise : 0;
  const igstPaise = isIntra ? 0 : gstTotal;
  const taxablePaise = Math.max(0, discountedMerchPaise - gstTotal);

  return {
    grossPaise,
    discountPaise: safeDiscount,
    netPayablePaise: discountedMerchPaise + Math.max(0, Math.round(shippingPaise)),
    taxablePaise,
    gstPaise: gstTotal,
    cgstPaise,
    sgstPaise,
    igstPaise,
  };
}
