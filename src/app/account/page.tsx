"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { formatINR } from "@/data/products";
import { TransitionLink } from "@/components/TransitionLink";

interface TrackedOrder {
  id: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  status: string;
  paymentMethod: string;
  paymentStatus: string;
  subtotalPaise: number;
  gstPaise: number;
  shippingPaise: number;
  discountPaise: number;
  totalPaise: number;
  billingInvoiceNumber: string | null;
  courierName: string | null;
  trackingNumber: string | null;
  shippingAddress: {
    line1: string;
    city: string;
    state: string;
    pincode: string;
    gstin?: string;
  };
  items: Array<{
    id: string;
    sku: string;
    productName: string;
    variantLabel: string;
    hsnCode: string;
    gstRateBps: number;
    quantity: number;
    totalPaise: number;
  }>;
  returns: Array<{
    id: string;
    reason: string;
    status: string;
    createdAt: string;
  }>;
}

function AccountContent() {
  const searchParams = useSearchParams();
  const [orderNumber, setOrderNumber] = useState(
    searchParams.get("order") || "FB-2026-1002"
  );
  const [contact, setContact] = useState(
    searchParams.get("contact") || "rohan.k@example.in"
  );
  const [order, setOrder] = useState<TrackedOrder | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [returnReason, setReturnReason] = useState("");
  const [returnFeedback, setReturnFeedback] = useState<string | null>(null);

  const lookupOrder = useCallback(async (num: string, c: string) => {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch(
        `/api/orders/track?orderNumber=${encodeURIComponent(
          num.trim()
        )}&contact=${encodeURIComponent(c.trim())}`
      );
      const json = await res.json();
      if (!res.ok) {
        setOrder(null);
        setError(json.error || "Order not found");
        return;
      }
      setOrder(json.order);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const qOrder = searchParams.get("order");
    const qContact = searchParams.get("contact");
    if (!qOrder || !qContact) return;
    let active = true;
    fetch(
      `/api/orders/track?orderNumber=${encodeURIComponent(
        qOrder.trim()
      )}&contact=${encodeURIComponent(qContact.trim())}`
    )
      .then(async (res) => {
        const json = await res.json();
        if (!active) return;
        if (!res.ok) {
          setOrder(null);
          setError(json.error || "Order not found");
          return;
        }
        setOrder(json.order);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [searchParams]);

  const handleReturnSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!order) return;
    setReturnFeedback(null);
    const res = await fetch("/api/orders/return", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        orderNumber: order.orderNumber,
        contact,
        reason: returnReason,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setReturnFeedback(json.error || "Could not submit return request.");
      return;
    }
    setReturnReason("");
    setReturnFeedback("Return request submitted. Our team will contact you shortly.");
    await lookupOrder(order.orderNumber, contact);
  };

  return (
    <div className="site-container space-y-10">
      <div className="border-b border-black pb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="type-label block mb-2">
            CUSTOMER PORTAL · TRACKING, GST INVOICE &amp; RETURNS
          </span>
          <h1 className="type-display uppercase">ORDERS</h1>
        </div>
        <TransitionLink href="/search" className="type-label link-underline">
          Browse Gear →
        </TransitionLink>
      </div>

      {/* Lookup Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          lookupOrder(orderNumber, contact);
        }}
        className="border border-black p-6 grid grid-cols-1 md:grid-cols-12 gap-4 items-end"
      >
        <div className="md:col-span-4">
          <label className="type-label block mb-1.5">Order Number</label>
          <input
            required
            value={orderNumber}
            onChange={(e) => setOrderNumber(e.target.value)}
            placeholder="FB-2026-1002"
            className="w-full border border-black px-3.5 py-2.5 font-mono text-sm"
          />
        </div>
        <div className="md:col-span-5">
          <label className="type-label block mb-1.5">
            Email or Phone Used at Checkout
          </label>
          <input
            required
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            placeholder="rohan.k@example.in"
            className="w-full border border-black px-3.5 py-2.5 text-sm"
          />
        </div>
        <div className="md:col-span-3">
          <button
            type="submit"
            disabled={loading}
            className="w-full btn-solid-black py-3 type-label"
          >
            {loading ? "Looking Up..." : "Track Order"}
          </button>
        </div>
      </form>

      {error && (
        <div className="border border-black bg-black text-white px-4 py-3 font-mono text-xs">
          {error}
        </div>
      )}

      {order && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 border border-black p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-black">
              <div>
                <span className="type-label text-black/60 block">
                  {order.orderNumber}
                </span>
                <h2 className="type-heading text-[26px] uppercase">
                  {order.status.replace("_", " ")}
                </h2>
              </div>
              <div className="text-right font-mono text-xs">
                <div>Payment: {order.paymentMethod.toUpperCase()}</div>
                <div className="uppercase">{order.paymentStatus}</div>
              </div>
            </div>

            {order.trackingNumber && (
              <div className="border border-black p-4 font-mono text-xs flex flex-wrap justify-between gap-2 bg-black/[0.02]">
                <span>Courier: {order.courierName}</span>
                <span>Tracking AWB: {order.trackingNumber}</span>
              </div>
            )}

            <div className="divide-y divide-black/15">
              {order.items.map((item) => (
                <div
                  key={item.id}
                  className="py-3 flex items-center justify-between gap-4 text-sm"
                >
                  <div>
                    <div className="font-medium">{item.productName}</div>
                    <div className="font-mono text-xs text-black/60">
                      {item.sku} · {item.variantLabel} · HSN {item.hsnCode} (GST{" "}
                      {(item.gstRateBps / 100).toFixed(0)}%) × {item.quantity}
                    </div>
                  </div>
                  <span className="font-mono font-medium">
                    {formatINR(Math.round(item.totalPaise / 100))}
                  </span>
                </div>
              ))}
            </div>

            <div className="border-t border-black pt-4 font-mono text-xs space-y-1">
              <div className="flex justify-between">
                <span>Taxable Value</span>
                <span>{formatINR(Math.round(order.subtotalPaise / 100))}</span>
              </div>
              <div className="flex justify-between">
                <span>Included GST</span>
                <span>{formatINR(Math.round(order.gstPaise / 100))}</span>
              </div>
              <div className="flex justify-between font-semibold pt-2 border-t border-black/15 text-sm">
                <span>Invoice Total</span>
                <span>{formatINR(Math.round(order.totalPaise / 100))}</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-6">
            {/* GST Invoice Summary */}
            <div className="border border-black p-6 space-y-3">
              <span className="type-label block">GST Tax Invoice</span>
              <p className="font-mono text-sm">
                {order.billingInvoiceNumber
                  ? `Invoice # ${order.billingInvoiceNumber}`
                  : "Invoice pending generation"}
              </p>
              <div className="text-xs text-black/70">
                Billed to: {order.customerName}
                {order.shippingAddress.gstin &&
                  ` · GSTIN ${order.shippingAddress.gstin}`}
              </div>
            </div>

            {/* Return Request */}
            <div className="border border-black p-6 space-y-4">
              <span className="type-label block">Request Return / Exchange</span>
              {order.returns.length > 0 && (
                <div className="space-y-2">
                  {order.returns.map((r) => (
                    <div
                      key={r.id}
                      className="border border-black/25 p-3 font-mono text-xs"
                    >
                      <div className="uppercase font-medium">
                        Status: {r.status.replace("_", " ")}
                      </div>
                      <div className="text-black/70 mt-1">{r.reason}</div>
                    </div>
                  ))}
                </div>
              )}
              <form onSubmit={handleReturnSubmit} className="space-y-3">
                <textarea
                  rows={3}
                  required
                  value={returnReason}
                  onChange={(e) => setReturnReason(e.target.value)}
                  placeholder="Describe reason for return or size exchange..."
                  className="w-full border border-black p-3 text-sm"
                />
                <button
                  type="submit"
                  className="w-full py-3 border border-black type-label hover:bg-black hover:text-white transition-colors"
                >
                  Submit Return Request
                </button>
              </form>
              {returnFeedback && (
                <p className="font-mono text-xs">{returnFeedback}</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AccountPage() {
  return (
    <div
      data-theme="light"
      className="min-h-screen bg-white text-black pt-[120px] pb-24"
    >
      <Suspense
        fallback={
          <div className="site-container type-label">LOADING ORDERS...</div>
        }
      >
        <AccountContent />
      </Suspense>
    </div>
  );
}
